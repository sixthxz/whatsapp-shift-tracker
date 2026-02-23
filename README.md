# whatsapp-shift-tracker

Automates shift closing for courier delivery points that operate through WhatsApp. A stateless microservice listens for a closing command in the group chat, scans the message history, calculates the shift total, and persists the result — replacing a manual process that required physical presence and a paper slip.

---

## Architecture

Two independent processes:

```
WhatsApp Group
      │
      ▼
 Microservice (Node.js)          Dashboard (Next.js)
 ─────────────────────           ───────────────────
 Listens for command        ←──  Webhook: config refresh
 Scans chat history              
 Calculates shift total     ──►  POST /api/bot/turnos
 Sends report to owner           
                            ◄──  GET  /api/bot/config
```

The microservice holds no state. All operational data lives in PostgreSQL. If the WhatsApp account needs to reconnect or migrate, no data is at risk.

---

## Key decisions

**Synchronous processing** — the bot is invoked 2–5 times per day per group at shift close. No volume pressure justifies async complexity, and synchronous processing keeps the operational footprint minimal.

**Dynamic configuration via webhook** — the microservice pulls settings from the database on startup. When configuration changes in the dashboard, a webhook call invalidates the cache. Next invocation picks up the new values — no restarts, no redeploys.

**Query-level multi-tenancy** — every non-admin query is scoped to `usuario_id` extracted from the verified JWT. A misconfigured route cannot leak cross-tenant data.

**Financial calculations in PostgreSQL** — `corte_inicial` and `corte_final` are computed by database triggers via `calcular_monto_turno()`. Calculation logic stays consistent regardless of how data enters the system.

**WhatsApp integration** — the official WhatsApp Business API does not support group messaging. Since the existing workflow already relied on group chats, `whatsapp-web.js` was the only viable path without forcing a workflow change.

---

## Stack

| Layer | Tech |
|---|---|
| Dashboard | Next.js 16, React 18, TypeScript, Tailwind CSS, shadcn/ui, Recharts |
| Auth | JWT via httpOnly cookies |
| Backend | Next.js API Routes |
| Database | PostgreSQL (Neon) with custom functions and triggers |
| Microservice | Node.js, whatsapp-web.js, Express |
| PWA | Service Worker with offline support |

---

## Project structure

```
/
├── app/                  # Next.js app router
│   ├── api/
│   │   ├── auth/         # Login, logout, session
│   │   ├── bot/          # Config and turno endpoints (API key protected)
│   │   ├── grupos/       # Group management
│   │   ├── turnos/       # Shift history
│   │   ├── stats/        # Dashboard metrics
│   │   ├── income-chart/ # Chart data
│   │   └── export/       # CSV export
│   ├── admin/            # Admin panel
│   ├── dashboard/        # Client dashboard
│   └── login/
├── components/           # UI components
├── lib/                  # Auth, DB client, utilities
├── scripts/              # Database migrations
│   ├── 001-initial-schema.sql
│   └── 002-add-username-update-admin.mjs
└── microservice/         # Standalone Node.js bot
    ├── index.js          # Entry point + Express server
    ├── handlers.js       # Message processing
    ├── helpers.js        # Parser + calculations
    └── config.js         # Dynamic config with cache
```

---

## Environment variables

### Dashboard (Next.js)

```env
DATABASE_URL=
JWT_SECRET=
BOT_API_KEY=
BOT_URL=           # Optional — bot's public URL for webhook config refresh
```

### Microservice

```env
API_URL=           # Dashboard base URL
BOT_API_KEY=       # Must match dashboard
BOT_PORT=3001      # Optional, defaults to 3001
```

---

## Setup

### Database

```bash
# Run against your PostgreSQL instance
psql $DATABASE_URL -f scripts/001-initial-schema.sql
```

Default admin credentials: `admin` / `admin` — change on first login.

### Dashboard

```bash
npm install
npm run dev
```

### Microservice

```bash
cd microservice
npm install
node index.js
```

On first run, scan the QR code with the WhatsApp account that will be added to the groups.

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