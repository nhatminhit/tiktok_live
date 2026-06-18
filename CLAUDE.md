# TikTok Live Comment Reader (TLCR)

Monorepo using Turborepo. Read TikTok live comments via Headless Browser → display on OBS overlay or manage via web dashboard.

## Architecture

```
tiktok-live-comment-reader/
├── apps/
│   ├── server/          # Fastify + Socket.IO backend (port 3001)
│   │   ├── prisma/      # SQLite database
│   │   └── src/
│   │       ├── main.ts                    # Entry: HTTP + Socket.IO
│   │       ├── config/                    # env.ts, constants.ts
│   │       ├── modules/
│   │       │   ├── tiktok/                # TikTok Live connection (zerody.one proxy)
│   │       │   │   ├── tiktok.service.ts  # Lifecycle + event orchestration
│   │       │   │   ├── tiktok.parser.ts   # DOM parsing (JSHandle evaluation)
│   │       │   │   └── tiktok.types.ts
│   │       │   ├── widget/                # Widget rendering + CRUD
│   │       │   ├── comment/               # Filtering + persistence
│   │       │   ├── tts/                   # Edge TTS (msedge-tts)
│   │       │   ├── auth/                  # JWT auth + demo mode
│   │       │   └── session/               # Browser session management
│   │       ├── socket/                    # socket.handler.ts, dashboard.socket.ts, widget.socket.ts
│   │       └── utils/                     # helpers.ts, logger.ts
│   └── web/             # Next.js 14 dashboard (port 3000, Tailwind)
└── packages/
    └── shared/          # @tlcr/shared (types + constants)
```

## Key Technologies

- **Backend**: Fastify, Socket.IO, Prisma (SQLite), Puppeteer-core
- **Frontend**: Next.js 14, React 18, Zustand, Socket.IO-client
- **TikTok**: Puppeteer-core + zerody.one proxy
- **TTS**: Edge TTS (msedge-tts) — free, no API key needed
- **Infra**: Turborepo, Chrome DevTools Protocol

## Running the Project

```bash
npm install
npm run dev          # Start server (3001) + web (3000) via turbo
```

Server auto-detects Chrome. Creates `default` widget automatically on startup.

## Database

SQLite at `apps/server/dev.db` (configurable via `DATABASE_URL` env var).
Use `npm run db:studio` for Prisma Studio.

## Conventions

- TypeScript strict mode
- ESM modules in server, CommonJS bundles for widget overlay HTML
- Environment config in `apps/server/.env` (gitignored)
- API responses wrapped in `{ success, data?, error?, message? }`
- All Socket.IO events prefixed per role: `session:*`, `widget:*`, `dashboard:*`
