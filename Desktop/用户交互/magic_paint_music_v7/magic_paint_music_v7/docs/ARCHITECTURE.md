# Technical Architecture: Multiplayer Collaborative Music Painting Board

## 1. Product Goals

Users draw on a shared canvas where brush strokes and graphic parameters are mapped to music in real-time (pitch, timbre, rhythm, etc.). Multiple users can create simultaneously and hear each other's "sound brushes".

## 2. System Architecture

```mermaid
flowchart TB
    subgraph clients [Browser Clients]
        UI[UI Layer]
        Canvas[Canvas Module Pixi.js]
        Audio[Audio Module Tone.js]
        Collab[Collaboration Socket.IO Client]
        UI --> Canvas
        UI --> Audio
        Canvas --> Collab
        Audio --> Collab
    end

    subgraph server [Node.js Server]
        HTTP[Express HTTP]
        SIO[Socket.IO Hub]
        Rooms[Room Manager]
        Sync[State Sync Service]
        HTTP --> SIO
        SIO --> Rooms
        Rooms --> Sync
    end

    Collab <-->|WebSocket| SIO
```

## 3. Core Data Flow

### 3.1 Painting Sync

1. User `pointerdown/move/up` → Canvas generates `StrokeEvent` (point sequence, color, thickness, tool)
2. Collaboration sends `stroke:start` / `stroke:move` / `stroke:end` via Socket
3. Server validates room permissions then broadcasts to other clients in the same room
4. Remote Canvas replays stroke on independent Layer (distinguished by `userId`)

### 3.2 Music Mapping

| Painting Property | Audio Parameter (Example) |
|-------------------|---------------------------|
| Y Coordinate | Pitch (MIDI note) |
| X Coordinate / Speed | Volume or filter |
| Color HSL | Timbre / Oscillator type |
| Stroke Length | Note duration |
| Multi-player | Per-user independent `Tone.Channel` + panning |

Local playback first (low latency), then optionally broadcast `note:trigger` for others to mix.

### 3.3 Room Model

- `roomId`: 6-digit short code or UUID
- State: `users[]`, `strokes[]` (or incremental sequence), `canvasMeta` (width, height, background)
- New user `join` → Server pushes `room:state` snapshot + subsequent increments

## 4. Module Structure

### 4.1 Frontend `client/src`

| Module | Responsibility |
|--------|----------------|
| `app/` | Application entry, routing (single-page can use only App root component) |
| `canvas/` | Pixi Application, layers, stroke rendering, tools (pen/eraser) |
| `audio/` | Tone initialization, painting→note mapping, mixing & master volume |
| `collaboration/` | Socket connection, room joining, event sending/receiving & optimistic updates |
| `ui/` | Toolbar, color palette, room code, online users list |
| `stores/` | Session state (roomId, user, remote users) |
| `types/` | Frontend-specific types |
| `utils/` | Coordinate transformation, throttling, ID generation |

### 4.2 Backend `server/src`

| Module | Responsibility |
|--------|----------------|
| `config/` | Port, CORS, environment variables |
| `socket/` | Socket.IO mounting, middleware, event registration |
| `rooms/` | Room CRUD, user entry/exit, empty room recycling |
| `services/` | State merging, broadcasting, rate limiting |
| `types/` | Server-side events & entity types |

### 4.3 Shared `shared/`

- `events.ts`: Socket event name constants
- `protocol.ts`: DTOs like `StrokeEvent`, `NoteEvent`, `RoomState`

## 5. Socket Event Protocol (Draft)

| Direction | Event | Payload Summary |
|-----------|-------|-----------------|
| C→S | `room:create` | `{ name? }` |
| C→S | `room:join` | `{ roomId, userName }` |
| S→C | `room:state` | Room snapshot |
| C→S | `stroke:*` | Stroke increments |
| S→C | `stroke:*` | Broadcast |
| C→S | `note:trigger` | Optional note sync |
| S→C | `user:joined` / `user:left` | Online list |

## 6. Non-Functional Requirements

- **Latency**: Use incremental strokes + client-side interpolation; audio plays locally first
- **Scalability**: Redis Adapter for multi-instance Socket.IO; PostgreSQL for persistent works
- **Security**: Room join tokens, per-IP rate limiting, max stroke point count
- **Compatibility**: Tone.js requires user gesture before `start()` audio context

## 7. Implementation Phases

1. **MVP**: Single room, stroke sync, local music mapping
2. **Collaboration Enhancement**: Remote strokes + note broadcasting, user cursors
3. **Productization**: Room list, export PNG/MIDI, account system