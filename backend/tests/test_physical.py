import pytest
from httpx import AsyncClient

pytestmark = pytest.mark.asyncio
API = "/api/v1"


async def test_shared_panel_and_private_placement(client: AsyncClient, headers):
    async def create(path, **data):
        response = await client.post(API + path, headers=headers, json=data)
        assert response.status_code == 201, response.text
        return response.json()["id"]

    async def load(key):
        return (await client.get(f"{API}/physical/{key}", headers=headers)).raise_for_status().json()

    async def save(key, body, expected=200):
        result = await client.put(f"{API}/physical/{key}", headers=headers, json=body)
        assert result.status_code == expected, result.text

    device = await create("/scan/pending", hostname="test-nas")
    a = await create("/designs", name="One", design_type="physical")
    panel = dict(
        id="box",
        inventoryId=device,
        name="ignored",
        width=300,
        height=200,
        x=1,
        y=2,
        ports=[dict(id="usb", label="USB", kind="USB-A", x=75, y=50, angle=0)],
    )
    symbol = dict(
        id="external",
        name="UPS",
        width=200,
        height=100,
        x=500,
        y=0,
        ports=[dict(id="in", label="in", kind="USB-B", x=40, y=45, angle=0)],
    )
    cable = {
        "id": "c",
        "label": "USB",
        "color": "#000000",
        "from": {"deviceId": "box", "portId": "usb"},
        "to": {"deviceId": "external", "portId": "in"},
    }
    await save(a, dict(panels=[panel, symbol], wires=[cable]))
    b = await create(f"/designs/{a}/copy", name="Two")
    original, stale = await load(a), await load(b)
    assert original["panels"][0]["name"] == "test-nas"
    assert stale["wires"] == original["wires"]
    original["panels"][0]["x"] = 20
    original["panels"][0]["ports"][0]["label"] = "USB 3"
    await save(a, original)
    await save(b, stale, 409)
    other = await load(b)
    assert other["panels"][0]["x"] == 1
    assert other["panels"][0]["ports"][0]["label"] == "USB 3"
    other["panels"][0]["ports"] = []
    await save(b, other, 422)
    other["wires"] = []
    await save(b, other, 409)
    assert (await client.delete(f"{API}/scan/pending/{device}", headers=headers)).status_code == 409
    await save(b, dict(revision=other["revision"], panels=[], wires=[]))
    assert (await client.delete(f"{API}/designs/{a}", headers=headers)).is_success
    detail = (await client.get(f"{API}/physical/devices/{device}", headers=headers)).json()
    assert detail["designs"] == [] and detail["ports"][0]["id"] == "usb"


async def test_wrong_design_and_auth(client: AsyncClient, headers):
    key = (await client.post(f"{API}/designs", headers=headers, json={"name": "Test"})).json()["id"]
    url = f"{API}/physical/{key}"
    assert (await client.get(url)).status_code in (401, 403)
    assert (await client.put(url, headers=headers, json={})).status_code == 404
