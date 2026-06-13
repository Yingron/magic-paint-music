# Dual-Device Sync Demo Script

Used to verify multi-player synchronization between 2 devices (or 2 browser windows).

## Environment Setup

```bash
# Terminal 1
cd server && npm install && npm run dev

# Terminal 2
cd client && npm install && npm run dev
```

## Steps

1. **Device A** opens http://localhost:5173 → Multiplayer → **Create Room**, record the 6-digit room code (e.g., `AB3K9M`)
2. **Device B** opens the same URL → Multiplayer → Enter room code → **Join Room**
3. Device A draws a circle with blue, Device B should **see** the drawing process in real-time (incremental sync) and **hear** the piano loop
4. Device B taps with green to draw dots, Device A sees and hears drum hits synchronously
5. Either device selects and drags a stroke, the other device sees the transformation sync
6. Device A clicks "Open Projection (Host)" → A new tab should display the same room content

## Acceptance Criteria

- [ ] Both devices show "2 Online"
- [ ] Remote strokes visible during drawing (not just after release)
- [ ] Both can hear instruments corresponding to each other's strokes
- [ ] User list shows different color identifiers
- [ ] Projection mode content matches drawing client