# Physical canvas

Choose **New Canvas → Physical** to map freestanding devices and trace cables. In server mode, use **From Inventory** to place existing hardware or **New device** to register hardware without an IP address. **Symbol** adds a local endpoint such as the provider side of a connection.

Select a device and choose **Device details** to open its Inventory record. In the record, **Physical** lists the ports and links to the canvases where the panel can be edited. Save a newly placed device first.

A device has one rear panel shared across Physical canvases. Changing the panel, including its ports, decorations and locks, changes that model everywhere. Reopen other canvases to load the latest version. Each canvas owns placement, symbols and cables. Copying a canvas preserves these links to Inventory. Removing a panel from a canvas leaves its device and model intact.

- Drag a device by its header. Drag the lower right corner to resize it.
- Select a device and choose a connector from the inspector. Drag the connector within the panel, rename it or rotate it.
- Click two free ports to patch. Escape cancels. Different connector types are allowed for adapters. A port accepts one cable.
- Select a cable on the drawing or in the inspector to change its label, description or color. Unplug cable releases both ports. The inspector footer stays visible while scrolling. Delete or Backspace acts on the selection outside text fields. Deleting a device or port asks for confirmation.
- Removing a device or connector also removes its cables. Undo and redo retain up to 50 steps within the current session.

Save with **Ctrl+S** or enable autosave in Settings. A stale save is rejected. Preserve unsaved edits before reloading. If a port is wired elsewhere, undo its removal and disconnect it on the other canvas first.

Standalone builds keep each canvas in browser storage, including all its panel data. Clearing site data removes these drawings. The earlier preview URL has a separate storage key. Rack faceplates and Git sync of Physical scenes are outside this preview.

Run `npm test -- src/physical` in frontend and `python -m pytest tests/test_physical.py` in backend.

## Editing a device

Select its header to open Appearance, Panels, Decorations and Add port. Use Layers to reach small or covered elements. A mounting panel sits behind decorations and ports. Drag a part to move it, select it and drag its corner to resize, or enter coordinates and dimensions in pixels. Press Enter or leave a numeric field to apply it. The origin is the upper left of the device, including its 44 pixel header. Changes that would place elements outside the device or collide with another socket are rejected.

- Place a mounting panel behind sockets and choose **Group ports inside**. It picks up unassigned, unlocked ports whose centers are within the panel. **Ungroup ports** releases unlocked members.
- For an individual port or decoration, choose **Mounting panel** in its inspector. A decoration must fit entirely inside. Select **None** to release it. Moving a mount translates all members and connected cable ends. Removing a mount leaves its members and cables in place.
- Use **Lock** on a device, mount, decoration or socket to protect it relative to its parent. Select the parent to unlock inherited locks. **Lock layout** protects the entire drawing while leaving patching and cable editing available. **Unlock layout** preserves individual locks.

## Cable layers

The cable layer selector filters paths. Connections remain occupied when their layer is hidden. New links involving C13, C14, DC or Type E default to Power. Select a cable to change its layer, or set a horizontal route at a specific Y coordinate. Clear the route field to restore automatic curves. These are drawing conventions only. They do not validate electrical compatibility or read live device state.
