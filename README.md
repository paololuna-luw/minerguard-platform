# MinerGuard Platform

MinerGuard monitors underground mining operations. Devices report telemetry, the platform estimates each person's last known zone, opens alerts, and shows the shift on a web console.

**Live site:** [minerguard-platform-frontend.vercel.app](https://minerguard-platform-frontend.vercel.app)  
**API:** [minerguard-backend.onrender.com](https://minerguard-backend.onrender.com) · health at `/api/health`

## What it does

- Tracks mines, people, wearables, and LoRa nodes for one company.
- Estimates location by zone or nearest node.
- Opens and follows operational alerts.
- Lets an operator filter the whole console by mine.

## Repository

```txt
apps/frontend     Next.js console
apps/backend      NestJS API, MQTT consumer, Prisma
packages/shared   Telemetry contract
packages/config   MQTT topics and shared constants
docs/             Product and operator docs (Spanish)
infra/            Local Docker config
database/schema   Pointer to the Prisma schema
```

**Data path:** a device publishes MQTT or `POST /api/telemetry`. The API validates the shared contract and stores the event when the device is already registered. The console reads `GET /api/dashboard` every 3 seconds. Unity can also push a full simulated state to `POST /api/simulation/state`. The API publishes Socket.IO events on `/realtime`; the console does not subscribe to them yet.

### Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, Tailwind CSS |
| Backend | NestJS 10, Prisma, Socket.IO, MQTT.js, Zod |
| Database | PostgreSQL |
| Messaging | Eclipse Mosquitto (local Docker) |
| Deploy | Vercel (frontend), Render (API) |

npm workspaces. Node.js 20 and npm 10.

## Run locally

Requirements: Node.js 20, npm 10, Docker Desktop.

```bash
npm install
npm run infra:up
npm run dev:backend
npm run dev:frontend
```

Console: `http://localhost:3000`  
Health: `http://localhost:4000/api/health`

The full local sequence (env file, migrations, seed, phone on the same network) is in [docs/LEVANTAMIENTO.md](docs/LEVANTAMIENTO.md).

| Script | What it does |
|---|---|
| `npm run dev:frontend` | Console on port 3000 |
| `npm run dev:backend` | API on port 4000 |
| `npm run infra:up` / `infra:down` / `infra:logs` | Postgres and Mosquitto |
| `npm run build` | Shared packages, console, and API |
| `npm run lint` / `npm run typecheck` | All workspaces |

## Docs

Read them in order from [docs/README.md](docs/README.md).

## Deploy

Render build and start commands, the live URLs, and the CORS origin are in [docs/DESPLIEGUE_RENDER_BACKEND.md](docs/DESPLIEGUE_RENDER_BACKEND.md).

## License

[MIT](LICENSE).
