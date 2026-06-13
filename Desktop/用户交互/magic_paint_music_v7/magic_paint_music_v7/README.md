# Magic Paint Music

A real-time multi-player collaborative music painting web application for all ages. Draw to play music, drag strokes to change sounds, and enjoy ensemble collaboration with live projection support.

## Tech Stack

| Layer | Technology | Version |
|-------|------------|---------|
| Frontend | React 18 + TypeScript | 5.x |
| Build Tool | Vite 6 | 6.x |
| Graphics | Pixi.js 7 | 7.x |
| Audio Engine | Tone.js | 14.x |
| Backend | Node.js + Express 5 | 5.x |
| Real-time | Socket.IO | 4.8 |
| Validation | Zod | 3.x |
| Persistence | Redis | 5.x (Optional) |
| Mobile | Capacitor | 6.x |

## Quick Start

### Prerequisites
- Node.js 18+
- Redis 5.x (Optional, for room persistence)

### Start Services

```bash
# Terminal 1 - Redis (Optional)
redis-server --port 6379

# Terminal 2 - Backend Server
cd server && npm install && npm run dev    # http://localhost:3001

# Terminal 3 - Frontend Development
cd client && npm install && npm run dev    # http://localhost:5173
```

### Startup Checklist
- ✅ Frontend running at `http://localhost:5173`
- ✅ Backend running at `http://localhost:3001`
- ✅ Redis running at `localhost:6379` (Optional)

## Project Structure

```
magic_paint_music_v7/
├── client/                    # Frontend React Application
│   ├── src/
│   │   ├── canvas/           # Pixi.js canvas module
│   │   │   ├── strokeCore.ts       # Core stroke rendering
│   │   │   ├── usePaintCanvas.ts   # Canvas hook
│   │   │   └── history.ts          # Undo/redo system
│   │   ├── audio/            # Tone.js audio engine
│   │   │   ├── audioEngine.ts      # Audio playback engine
│   │   │   ├── scaleQuantizer.ts   # Pitch quantization
│   │   │   └── instruments/        # Instrument factories
│   │   ├── collaboration/    # Socket.IO collaboration
│   │   │   ├── collabClient.ts     # Socket.IO client
│   │   │   ├── deltaEncoder.ts     # Incremental sync
│   │   │   └── messageMerger.ts    # Message merging
│   │   ├── components/       # UI components
│   │   │   ├── Canvas/             # Responsive canvas
│   │   │   └── Toolbar/            # Toolbar components
│   │   ├── ui/               # Generic UI components
│   │   │   ├── Toolbar.tsx         # Main toolbar
│   │   │   ├── ChatPanel.tsx       # Real-time chat
│   │   │   └── OnboardingGuide.tsx # New user guide
│   │   ├── modes/            # Special modes
│   │   │   └── ProjectionBoard.tsx # Projection mode
│   │   ├── offline/          # Offline sync
│   │   │   ├── offlineManager.ts   # Local storage
│   │   │   └── offlineSyncManager.ts # Sync logic
│   │   ├── store/            # Zustand state management
│   │   └── utils/            # Utility functions
│   ├── android/              # Capacitor Android project
│   ├── public/               # Static assets
│   └── dist/                 # Build output
├── server/                    # Node.js Backend
│   ├── src/
│   │   ├── middleware/       # Middleware
│   │   │   ├── rateLimit.ts        # Rate limiting
│   │   │   └── validate.ts         # Zod validation
│   │   ├── sync/             # Offline sync management
│   │   │   └── offlineSyncManager.ts   # Server-side sync
│   │   ├── auth/             # Authentication
│   │   ├── roomManager.ts    # Room management
│   │   ├── roomPersistence.ts # Redis persistence
│   │   ├── redisClient.ts    # Redis client
│   │   └── index.ts          # Server entry
├── shared/                   # Shared Code
│   ├── events.ts             # Socket event names
│   ├── protocol.ts           # DTO definitions
│   ├── validation.ts         # Zod validation schemas
│   └── conflictStrategy.ts   # Conflict resolution
└── docs/                     # Documentation
    ├── ARCHITECTURE.md       # Architecture overview
    ├── CONCERT_GUIDE.md      # Performance guide
    └── DEMO.md               # Demo instructions
```

## Production Deployment

### Web Deployment
```bash
# Build frontend
cd client && npm run build

# Build and start backend
cd ../server && npm run build && npm start
# Server hosts client/dist static files + Socket.IO
```

### Docker Deployment
```bash
docker-compose up -d
```

### Mobile Packaging (Android/iOS)
```bash
cd client

# Update build
npm run build

# Sync to native projects
npx cap sync android
npx cap sync ios

# Open IDE for building
npx cap open android
npx cap open ios
```

## Configuration

### Environment Variables

**Backend `.env`:**
```env
PORT=3001
REDIS_URL=redis://localhost:6379
NODE_ENV=production
```

**Frontend `.env.production`:**
```env
VITE_SERVER_URL=http://your-server-ip:3001
```


## License

MIT