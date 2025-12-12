# Waffles Game Server (Backend)

Real-time game orchestration service built with Fastify and Socket.io.

## Features

- **Game Orchestration**: Automated game lifecycle management
- **Real-time Broadcasting**: Socket.io for live question delivery
- **Redis Adapter**: Horizontal scaling support
- **Shared Database**: Uses Prisma schema from `../frontend`

## Tech Stack

- **Fastify** - High-performance web framework
- **Socket.io** - Real-time bidirectional communication
- **Prisma** - Type-safe database ORM
- **Redis** - Question window tracking & Socket.io adapter
- **TypeScript** - Type safety

## Setup

1. **Install Dependencies:**

   ```bash
   pnpm install
   ```

2. **Generate Prisma Client:**

   ```bash
   pnpm prisma:generate
   ```

3. **Configure Environment:**

   ```bash
   cp .env.example .env
   # Edit .env with your DATABASE_URL, REDIS_HOST, etc.
   ```

4. **Run Development Server:**
   ```bash
   pnpm dev
   ```

## Environment Variables

| Variable       | Description                  | Default                 |
| -------------- | ---------------------------- | ----------------------- |
| `DATABASE_URL` | PostgreSQL connection string | -                       |
| `REDIS_HOST`   | Redis hostname               | `localhost`             |
| `REDIS_PORT`   | Redis port                   | `6379`                  |
| `PORT`         | Server port                  | `3001`                  |
| `FRONTEND_URL` | Frontend URL for CORS        | `http://localhost:3000` |
| `LOG_LEVEL`    | Logging level                | `info`                  |

## Architecture

```
src/
├── index.ts          # Server entry point
├── orchestrator.ts   # Game loop management
├── db.ts             # Prisma client
└── redis.ts          # Redis client
```

### Game Flow

1. **Orchestrator** polls for `SCHEDULED` games every 10s
2. When `game.startsAt` is reached, transition to `LIVE`
3. Broadcast questions via Socket.io to `game:{gameId}` room
4. Track active question window in Redis
5. Calculate and broadcast leaderboard after each question
6. End game and calculate final rankings

## Socket.io Events

### Client → Server

| Event        | Payload      | Description     |
| ------------ | ------------ | --------------- |
| `join_game`  | `{ gameId }` | Join game room  |
| `leave_game` | `{ gameId }` | Leave game room |

### Server → Client

| Event          | Payload                            | Description             |
| -------------- | ---------------------------------- | ----------------------- |
| `game_state`   | `{ status, countdown }`            | Game starting countdown |
| `question`     | `{ id, text, options, expiresAt }` | New question            |
| `question_end` | `{ questionId, correctIndex }`     | Reveal answer           |
| `leaderboard`  | `{ rankings }`                     | Updated rankings        |
| `game_end`     | `{ rankings }`                     | Final results           |

## Deployment

### Railway

1. Connect this directory as a new service
2. Set environment variables
3. Railway will auto-detect `pnpm` and run `pnpm build && pnpm start`

## Development

```bash
# Watch mode
pnpm dev

# Build
pnpm build

# Production
pnpm start
```

## Notes

- Uses Prisma schema from `../frontend/prisma/schema.prisma`
- Shares database with Next.js frontend
- Redis is optional but recommended for scaling
