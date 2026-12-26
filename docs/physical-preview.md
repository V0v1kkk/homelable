# Physical canvas preview

Sketch the rear panels of freestanding equipment and trace individual cables. This experiment runs in standalone mode with browser-local drawings. It does not create a server design or modify rack data.

From the frontend directory, run `npm ci` and `VITE_STANDALONE=true npm run dev`. Append `?physical` to the local URL or use the preview link in New Canvas. For a static build run `VITE_STANDALONE=true npm run build` and serve dist over HTTP.

- Drag a device by its header. Drag the lower right corner to resize it.
- Select a device and choose a connector from the inspector. Drag the connector within the panel, rename it or rotate it.
- Click two free ports to patch. Escape cancels. Different connector types are allowed for adapters. A port accepts one cable.
- Select a cable on the drawing or in the inspector to change its label, description or color. Unplug cable releases both ports. The inspector footer stays visible while scrolling. Delete or Backspace acts on the selection outside text fields. Deleting a device or port asks for confirmation.
- Removing a device or connector also removes its cables. Undo and redo retain up to 50 steps within the current session. Reset example replaces the current layout and can be undone.

Use a different query value (for example `?physical=desk`) to keep a separate drawing. Use the same URL, browser profile and origin to reopen your drawing. Clearing site data removes it. No sync, inventory integration or export is provided. Cable curves do not avoid intervening objects automatically.

Run `npm test -- src/physical` for the model tests.

## Editing a device

Select its header to open Appearance, Panels, Decorations and Add port. Use Layers to reach small or covered elements. A mounting panel sits behind decorations and ports. Drag a part to move it, select it and drag its corner to resize, or enter coordinates and dimensions in pixels. Press Enter or leave a numeric field to apply it. The origin is the upper left of the device, including its 44 pixel header. Changes that would place elements outside the device or collide with another socket are rejected.

- Place a mounting panel behind sockets and choose **Group ports inside**. It picks up unassigned, unlocked ports whose centers are within the panel. **Ungroup ports** releases unlocked members.
- For an individual port or decoration, choose **Mounting panel** in its inspector. A decoration must fit entirely inside. Select **None** to release it. Moving a mount translates all members and connected cable ends. Removing a mount leaves its members and cables in place.
- Use **Lock** on a device, mount, decoration or socket to protect it relative to its parent. Select the parent to unlock inherited locks. **Lock layout** protects the entire drawing while leaving patching and cable editing available. **Unlock layout** preserves individual locks.
- Old drawings without parts or appearance fields remain usable. All parts, group references and locks are stored with the drawing.

## Inventory and power

Open **Inventory** or select **Device details** in the inspector. Search names, notes, port labels and cable descriptions. Expand the ports summary to jump to a port or cable. **Add record** creates a reference without placing hardware on the canvas. Notes accept text, heading lines starting with # and bundled image references such as `![Rear view](./rear.png)`. Notes and records use the same local storage as the drawing. Do not store credentials.

The cable layer selector filters paths. Connections remain occupied when their layer is hidden. New links involving C13, C14, DC or Type E default to Power. Select a cable to change its layer, or set a horizontal route at a specific Y coordinate. Clear the route field to restore automatic curves. These are drawing conventions only. They do not validate electrical compatibility or read live device state.
