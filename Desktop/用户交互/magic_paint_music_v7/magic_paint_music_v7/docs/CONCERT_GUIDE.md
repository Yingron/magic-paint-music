# Concert Mode Operation Guide

For event hosts and projection operators, to be used with Magic Paint Music multi-player rooms.

## Preparation

1. Start backend: `cd server && npm run dev` (port 3001)
2. Start frontend: `cd client && npm run dev` (port 5173), or access production URL after deployment
3. At least one participant **creates a room** in multiplayer mode, note the 6-digit room code

## Projection Display (Audience Screen)

Open on projection computer or second screen:

```
http://localhost:5173/?mode=projection&room=ROOM_CODE
```

- Fullscreen browser (F11), hide bookmarks bar
- First click "Tap to Start Projection" to unlock audio
- Projection mode is **read-only**: displays all participants' strokes and ensemble, cannot draw

## Host Console

Under the same room code, host opens:

```
http://localhost:5173/?mode=projection&room=ROOM_CODE&host=1
```

| Control | Function |
|---------|----------|
| Master Volume Slider | Adjust global mix volume on projection |
| Mute | Toggle mute/unmute |
| Clear Canvas | Broadcast clear to entire room (clears server stroke state) |
| Online Users List | View current participants' nicknames and colors |

## Recommended On-Site Flow

1. **Warm-up**: Host creates room, projection opens pure projection URL first
2. **Guide**: Instruct audience to join with phone/tablet using the same room code (Multiplayer → Join Room)
3. **Demo**: Host or guest draws a **blue circle** (piano loop) + **green dot** (drum hit)
4. **Ensemble**: Multiple people doodle simultaneously with different colors, projection aggregates display
5. **Living Sheet Music**: Select existing strokes, drag/rotate/stretch, audience sees light and sound interaction
6. **End**: Participants click "Leave Room"; empty rooms auto-recycled after 1 hour of inactivity

## Modes & Harmony

- Default "Pentatonic Harmony": Any doodle falls within pleasant pentatonic scale
- Free pitch mode may produce dissonance; pentatonic/major recommended for public events

## Troubleshooting

| Symptom | Action |
|---------|--------|
| No strokes on projection | Verify `room=` in URL matches participants' room code |
| No sound | Projection page requires user click to start; check browser not muted |
| Room full | Max 10 people per room, create new room or wait for others to leave |
| Significant delay | Use same WiFi if possible; close other bandwidth-heavy apps |

## Quick Link Templates

- Audience Projection: `?mode=projection&room=XXXXXX`
- Host: `?mode=projection&room=XXXXXX&host=1`
- Participants: `/` (default multiplayer mode)