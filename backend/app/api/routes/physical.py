"""One panel per Inventory device. A scene stores placements, symbols and wiring."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified
from sqlalchemy.orm.exc import StaleDataError

from app.api.deps import get_current_user
from app.api.routes.racks import _device_label
from app.db.database import get_db
from app.db.models import Design, InventoryDevice, PhysicalModel, PhysicalPlacement, PhysicalScene

router = APIRouter(dependencies=[Depends(get_current_user)])
DB = Annotated[AsyncSession, Depends(get_db)]
Id = Annotated[str, Field(min_length=1, max_length=128)]


class Point(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    id: Id
    x: float
    y: float
    locked: bool = False


class Port(Point):
    group: str | None = None
    kind: str
    label: str
    angle: float


class Shape(BaseModel):
    width: float = Field(gt=0, le=10000)
    height: float = Field(gt=0, le=10000)
    fill: str | None = None
    frame: str | None = None
    radius: float | None = None


class Part(Point, Shape):
    group: str | None = None
    type: Literal["Panel", "Round grille", "Vent", "Fan", "Screw", "LED", "Text", "Rectangle", "Circle"]
    name: str


class Panel(Point, Shape):
    inventoryId: Id | None = None
    revision: str | None = None
    name: str
    parts: list[Part] = []
    ports: list[Port]
    locked: bool = False


class End(BaseModel):
    deviceId: Id
    portId: Id


class Wire(BaseModel):
    model_config = ConfigDict(populate_by_name=True, allow_inf_nan=False)
    id: Id
    source: End = Field(alias="from")
    to: End
    color: str
    note: str = ""
    label: str
    power: bool = False
    viaY: float | None = None


class Layout(BaseModel):
    panels: list[Panel] = []
    wires: list[Wire] = []
    patchOnly: bool = False
    revision: str | None = None


async def check_design(db: DB, design_id: str) -> None:
    design = await db.get(Design, design_id)
    if not design or design.design_type != "physical":
        raise HTTPException(404, "Physical canvas not found")


@router.get("/devices/{device_id}")
async def device_panel(device_id: str, db: DB) -> dict[str, Any]:
    device = await db.get(InventoryDevice, device_id)
    if not device:
        raise HTTPException(404, "Inventory device missing")
    model = await db.get(PhysicalModel, device_id)
    uses = await db.execute(
        select(Design.id, Design.name).join(PhysicalPlacement).where(PhysicalPlacement.device_id == device_id)
    )
    return {
        "name": device.label or _device_label(device),
        "inventoryId": device_id,
        "revision": model.revision if model else None,
        "designs": [dict(r._mapping) for r in uses],
        **(model.body if model else {}),
    }


@router.get("/{design_id}", response_model=Layout, response_model_exclude_none=True)
async def load(design_id: str, db: DB) -> dict[str, Any]:
    await check_design(db, design_id)
    scene = await db.get(PhysicalScene, design_id)
    if not scene:
        return {}
    rows = await db.execute(
        select(PhysicalPlacement, PhysicalModel, InventoryDevice)
        .join(InventoryDevice, InventoryDevice.id == PhysicalPlacement.device_id)
        .join(PhysicalModel, PhysicalModel.device_id == InventoryDevice.id)
        .where(PhysicalPlacement.design_id == design_id)
    )
    panels = [
        {**p.position, **m.body, "name": d.label or _device_label(d), "inventoryId": d.id, "revision": m.revision}
        for p, m, d in rows
    ]
    return {
        "revision": scene.revision,
        "panels": panels + scene.wiring["symbols"],
        "wires": scene.wiring["wires"],
        "patchOnly": scene.wiring["patchOnly"],
    }


def validate(layout: Layout) -> None:
    ids = [w.id for w in layout.wires]
    sockets: set[tuple[str,str]] = set()
    devices = []
    for p in layout.panels:
        ids.extend([p.id, *(s.id for s in p.ports), *(a.id for a in p.parts)])
        sockets.update((p.id, s.id) for s in p.ports)
        if p.inventoryId:
            devices.append(p.inventoryId)
    if len(set(ids)) != len(ids) or len(set(devices)) != len(devices):
        raise HTTPException(422, "Duplicate device or element")
    for w in layout.wires:
        for end in (w.source, w.to):
            key = (end.deviceId, end.portId)
            if key not in sockets:
                raise HTTPException(422, "Unknown or occupied port")
            sockets.remove(key)


async def _save(design_id: str, layout: Layout, db: DB) -> dict[str, Any]:
    await check_design(db, design_id)
    validate(layout)
    scene = await db.get(PhysicalScene, design_id)
    if (scene.revision if scene else None) != layout.revision:
        raise HTTPException(409, "Canvas changed. Reload before editing.")
    symbols = []
    models = {}
    placements = []
    for panel in layout.panels:
        data = panel.model_dump(exclude_none=True)
        device_id = panel.inventoryId
        if not device_id:
            symbols.append(data)
            continue
        if not await db.get(InventoryDevice, device_id):
            raise HTTPException(409, "Inventory device missing")
        position = {k: data.pop(k) for k in ("id", "x", "y")}
        for key in ("inventoryId", "revision", "name"):
            data.pop(key, None)
        model = await db.get(PhysicalModel, device_id)
        if (model.revision if model else None) != panel.revision:
            raise HTTPException(409, "Shared panel changed. Reload before editing.")
        if not model:
            model = PhysicalModel(device_id=device_id, body=data)
            db.add(model)
        elif model.body != data:
            removed = {s["id"] for s in model.body["ports"]} - {s.id for s in panel.ports}
            if removed:
                others = await db.execute(
                    select(PhysicalPlacement, PhysicalScene)
                    .join(PhysicalScene, PhysicalScene.design_id == PhysicalPlacement.design_id)
                    .where(PhysicalPlacement.device_id == device_id, PhysicalPlacement.design_id != design_id)
                )
                for other, canvas in others:
                    if any(
                        w[k]["deviceId"] == other.position["id"] and w[k]["portId"] in removed
                        for w in canvas.wiring["wires"]
                        for k in ("from", "to")
                    ):
                        raise HTTPException(409, "Port connected on another canvas. Undo the removal.")
            model.body = data
        models[device_id] = model
        placements.append(PhysicalPlacement(design_id=design_id, device_id=device_id, position=position))
    wiring = {
        "symbols": symbols,
        "wires": [w.model_dump(by_alias=True, exclude_none=True) for w in layout.wires],
        "patchOnly": layout.patchOnly,
    }
    if not scene:
        scene = PhysicalScene(design_id=design_id, wiring=wiring)
        db.add(scene)
    else:
        scene.wiring = wiring

        flag_modified(scene, "wiring")
    await db.execute(delete(PhysicalPlacement).where(PhysicalPlacement.design_id == design_id))
    db.add_all(placements)
    await db.commit()
    return {"revision": scene.revision, "models": {k: m.revision for k, m in models.items()}}


@router.put("/{design_id}")
async def save(design_id: str, layout: Layout, db: DB) -> dict[str, Any]:
    try:
        return await _save(design_id, layout, db)
    except (IntegrityError, StaleDataError) as exc:
        await db.rollback()
        raise HTTPException(409, "Concurrent edit. Reload before editing.") from exc
