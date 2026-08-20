# MinerGuard Platform

MinerGuard is a real-time monitoring platform for underground mining operations. It ingests telemetry from devices carried by miners and installed on nodes and gateways, estimates each person's last known zone, raises alerts, and displays operational status on a live web dashboard.

**Live demo:** [minerguard-platform-frontend.vercel.app](https://minerguard-platform-frontend.vercel.app)

## Problem

Underground mines are low-connectivity, high-risk environments where knowing a worker's last known location during an incident (gas leak, collapse, lost signal) can determine response time. MinerGuard is built to track that state continuously and surface it to a control room in real time, instead of relying on manual check-ins.

## Architecture

```txt
apps/
  frontend/      Next.js dashboard (real-time UI)
  backend/       NestJS API, MQTT consumer, WebSocket gateway, Prisma ORM
packages/
  shared/        Shared TypeScript types and telemetry contracts
  config/        Shared constants
database/        Migrations, seeds, schema documentation
infra/           Local service configuration (Docker)
docs/            Functional and technical documentation
```

**Data flow:** IoT devices (miners, nodes, gateways) publish telemetry over **MQTT** → the NestJS backend consumes it, persists it through **Prisma/PostgreSQL**, and pushes live updates to the frontend over a **Socket.IO** WebSocket gateway → the Next.js dashboard renders miner status, zones, and alerts in real time.

### Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, Tailwind CSS |
| Backend | NestJS 10, Socket.IO, MQTT.js, Zod, class-validator |
| Database | PostgreSQL + Prisma ORM |
| Messaging | MQTT (Eclipse Mosquitto via Docker) |
| Infra (dev) | Docker Compose |
| Deployment | Render (backend), Vercel (frontend) |

The codebase is an npm workspaces monorepo, so the frontend, backend, and shared packages are versioned and typed together.

## Getting Started

### Requirements

- Node.js 20+
- npm 10+
- Docker Desktop or Docker Engine with Docker Compose

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

See [.env.example](.env.example) for every variable used (database credentials, MQTT connection, API/WebSocket URLs, ports). Nothing sensitive is committed — `.env` is gitignored.

### 3. Start local infrastructure

```bash
npm run infra:up
```

This starts, via Docker Compose:

- PostgreSQL on `localhost:55432`
- MQTT broker on `localhost:1883`
- MQTT over WebSocket on `localhost:19001`

### 4. Run the apps

Backend:

```bash
npm run dev:backend
```

Frontend:

```bash
npm run dev:frontend
```

Expected URLs:

- Frontend: `http://localhost:3000`
- Backend health check: `http://localhost:4000/api/health`

### Other useful scripts

```bash
npm run build          # build all workspaces
npm run lint           # lint all workspaces
npm run typecheck      # typecheck all workspaces
npm run infra:down     # stop local infrastructure
npm run infra:logs     # tail infra container logs
```

## Deployment

The backend is deployed to **Render** and the frontend to **Vercel**. Render build/start commands are exposed as root scripts (`render:backend:build`, `render:backend:start`) so the platform can build the shared packages, generate the Prisma client, run migrations, and start the API in one step. Full deployment notes: [docs/DESPLIEGUE_RENDER_BACKEND.md](docs/DESPLIEGUE_RENDER_BACKEND.md).

## Documentation

- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) — architecture decisions
- [docs/BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md) — database schema
- [docs/COMUNICACION_IOT.md](docs/COMUNICACION_IOT.md) — IoT/MQTT communication contract
- [docs/DASHBOARD.md](docs/DASHBOARD.md) — dashboard functional spec
- [docs/SIMULACION_UNITY.md](docs/SIMULACION_UNITY.md) — Unity-based simulation notes
- [docs/ROADMAP.md](docs/ROADMAP.md) / [docs/PROGRESO.md](docs/PROGRESO.md) — roadmap and progress tracking

## Contributing

1. Create a descriptive branch.
2. Keep changes small and focused.
3. Update `docs/PROGRESO.md` when a significant task is closed.
4. Document architecture changes in `docs/ARQUITECTURA.md`.
5. Add or update shared contracts in `packages/shared`.

## License

Distributed under the [MIT License](LICENSE).
