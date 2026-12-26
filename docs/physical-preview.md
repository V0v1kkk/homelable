# Physical canvas preview

Sketch the rear panels of freestanding equipment and trace individual cables. This experiment runs in standalone mode with one browser-local drawing. It does not create a server design or modify rack data.

From the frontend directory, run `npm ci` and `VITE_STANDALONE=true npm run dev`. Append `?physical` to the local URL or use the preview link in New Canvas. For a static build run `VITE_STANDALONE=true npm run build` and serve dist over HTTP.

- Drag a device by its header. Drag the lower right corner to resize it.
- Select a device and choose a connector from the inspector. Drag the connector within the panel, rename it or rotate it.
- Click two free ports to patch. Escape cancels. Different connector types are allowed for adapters. A port accepts one cable.
- Select a cable on the drawing or in the inspector to change its label, description or color. Disconnect releases both ports.
- Removing a device or connector also removes its cables. Undo and redo retain up to 50 steps within the current session. Reset example replaces the current layout and can be undone.

Use the same browser profile and origin to reopen your drawing. Clearing site data removes it. No sync, inventory integration or export is provided. Cable curves do not avoid intervening objects automatically.

Run `npm test -- src/physical` for the model tests.
