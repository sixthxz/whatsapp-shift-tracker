# whatsapp-shift-tracker

Automates shift closing for courier delivery points that operate through WhatsApp. A stateless service listens for a closing command in the group chat, scans the message history, calculates the shift total, and persists the result — replacing a manual process that required physical presence and a paper slip.

This directory is a workspace containing two independent git repositories:

- `dashboard/` — "Centro de Ganancias": Next.js multi-tenant admin panel + API, deployed on Vercel.
- `service/` — "lurnelly": Node.js WhatsApp bot, self-hosted on Windows under PM2.

---

## Architecture

Two independent processes. All traffic flows bot → dashboard; the bot is self-hosted behind NAT and is intentionally not reachable from the internet:

```
WhatsApp Group
      │
      ▼
 Service "lurnelly" (Node.js)     Dashboard (Next.js on Vercel)
 ────────────────────────────     ─────────────────────────────
 Listens for command         ──►  GET  /api/bot/config   (once, on startup)
 Scans chat history          ──►  POST /api/bot/turnos   (closed shifts)
 Calculates shift total      ──►  GET  /api/bot/version  (update policy)
 Sends report to owner
```

The service holds no business state. All operational data lives in PostgreSQL. If the WhatsApp account needs to reconnect or migrate, no data is at risk.

---

## Key decisions

**Synchronous processing** — the bot is invoked 2–5 times per day per group at shift close. No volume pressure justifies async complexity, and synchronous processing keeps the operational footprint minimal.

**Configuration on startup, refreshed on demand** — the bot is not exposed to the internet, so the dashboard cannot push config to it. The bot pulls settings from the dashboard once at startup and holds them in memory. Changes made in the dashboard are applied by restarting the bot or by pressing "Actualizar config" on the bot's local control panel (`http://localhost:3001`, loopback-only). There is no periodic polling and no inbound webhook.

**Per-instance bot tokens with a single-runner lease** — each bot install authenticates with a `sixbot_…` instance token (sent as `x-bot-token`; the dashboard stores only its SHA-256 hash and shows the plaintext exactly once when minted) plus a stable device id. The dashboard grants a short lease (default 90 s) to one device per token, answering 409 to any second runner — so the same token can't accidentally run on two machines. Introduced in migrations 002–004.

**Query-level multi-tenancy** — every non-admin query is scoped to `usuario_id` extracted from the verified JWT. A misconfigured route cannot leak cross-tenant data.

**Financial calculations in PostgreSQL** — `corte_inicial` and `corte_final` are computed by database triggers via `calcular_monto_turno()`. Calculation logic stays consistent regardless of how data enters the system.

**WhatsApp integration** — the official WhatsApp Business API does not support group messaging. Since the existing workflow already relied on group chats, `whatsapp-web.js` was the only viable path without forcing a workflow change.

---

## Stack

| Layer | Tech |
|---|---|
| Dashboard | Next.js 16, React 19.2, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts |
| Auth | JWT via httpOnly cookies; per-instance hashed bot tokens with device lease |
| Backend | Next.js API Routes |
| Database | PostgreSQL (Neon) with custom functions and triggers |
| Service | Node.js, whatsapp-web.js, Express, PM2 |
| PWA | Service Worker with offline support |

---

## Project structure

```
/                          # workspace root (not a git repo)
├── dashboard/             # git repo — admin panel + API (package manager: pnpm)
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/          # Login, logout, session
│   │   │   ├── bot/           # config / turnos / version (instance-token protected)
│   │   │   ├── bot-instances/ # Admin: mint and manage bot tokens
│   │   │   ├── grupos/        # Group management
│   │   │   ├── turnos/        # Shift history
│   │   │   ├── stats/         # Dashboard metrics
│   │   │   ├── income-chart/  # Chart data
│   │   │   └── export/        # CSV export
│   │   ├── admin/             # Admin panel
│   │   ├── dashboard/         # Client dashboard
│   │   └── login/
│   ├── components/            # UI components
│   ├── lib/                   # Auth, bot auth, DB client, utilities
│   ├── proxy.ts               # Gateway (Next 16 replacement for middleware.ts)
│   └── scripts/               # SQL migrations, applied manually in order
│       ├── 001-initial-schema.sql
│       ├── 002-add-bot-instances.sql
│       ├── 003-assign-groups-to-bot-instances.sql
│       └── 004-add-bot-instance-lease.sql
└── service/               # git repo — WhatsApp bot (package manager: npm)
    ├── index.js           # Entry point + Express local control panel
    ├── src/
    │   ├── handlers.js    # Message processing
    │   ├── helpers.js     # Parser + calculations
    │   ├── config.js      # Config fetch (once on startup) + API client
    │   ├── device-id.js   # Stable device identity for the token lease
    │   └── pending-state.js
    └── installer/         # Inno Setup script (npm run package:installer)
```

---

## Environment variables

### Dashboard (Next.js)

```env
DATABASE_URL=
JWT_SECRET=
BOT_LEASE_SECONDS=           # Optional — single-runner lease duration (default 90)
ALLOW_LEGACY_BOT_API_KEY=    # Optional — enable legacy x-api-key bot auth (default off)
BOT_API_KEY=                 # Legacy only, used with ALLOW_LEGACY_BOT_API_KEY=true
```

### Service

```env
API_URL=                 # Dashboard base URL
BOT_INSTANCE_TOKEN=      # Instance token minted in the dashboard (shown once)
BOT_PORT=3001            # Optional, defaults to 3001
BOT_HOST=127.0.0.1       # Local panel binds loopback only by default
VERSION_POLL_MS=1800000  # Optional — update-policy check interval
BOT_ADMIN_KEY=           # Optional — protects /status and /groups
```

The bot also keeps local runtime state next to `index.js`: `.bot_device_id` (device identity for the lease — never copy between machines), `.bot_state.json` (pending conteo), and `.wwebjs_auth`/`.wwebjs_cache` (WhatsApp session).

---

## Setup

### Database

```bash
# Run against your PostgreSQL instance, in filename order
psql $DATABASE_URL -f scripts/001-initial-schema.sql
psql $DATABASE_URL -f scripts/002-add-bot-instances.sql
psql $DATABASE_URL -f scripts/003-assign-groups-to-bot-instances.sql
psql $DATABASE_URL -f scripts/004-add-bot-instance-lease.sql
```

Default admin credentials: `admin` / `admin` — change on first login.

### Dashboard

```bash
cd dashboard
pnpm install
pnpm dev
```

### Service

```bash
cd service
npm install
npm start
```

On first run, scan the QR code with the WhatsApp account that will be added to the groups (printed to the terminal and shown at `http://localhost:3001`). Mint a bot instance token in the dashboard admin and put it in `.env` as `BOT_INSTANCE_TOKEN`.

For a production Windows install, use the packaged installer (`service/dist/LurnellySetup-<version>.exe`, built with `npm run package:installer`) or `install.bat` — both set up PM2. See `service/INSTALL.md`.

---

## How a shift works

1. Couriers send messages in the WhatsApp group throughout the shift
2. At shift close, someone sends `conteo` — the bot scans the last N messages and replies with a full breakdown
3. Sending `.` confirms and closes the shift: report is sent to the owner, data is persisted to PostgreSQL
4. If a correction is needed, the user deletes the `.`, sends `conteo` again, and sends `.` again — the system detects a previous closing for the same day and marks it as discarded, preventing duplicate reports

---

## Planned

- Evidence storage — persist delivery media per shift
- OCR on delivery photos — extract tracking numbers for package lookup
- Dispute resolution — link media to package records, resolvable from the dashboard

---

## License

Source-available with royalty clause. You may view and fork this repository for personal and non-commercial use. Commercial use requires a written agreement with the author. See [LICENSE](./LICENSE) for details.
