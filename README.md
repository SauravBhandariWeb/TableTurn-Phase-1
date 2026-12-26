# TableTurn – Ordering and Kitchen Core (Phase 1)

**Restaurant Ordering and Kitchen Management System**

TableTurn is a web-based restaurant ordering and kitchen management system for **Nawabi Dastarkhwan Foods Pvt. Ltd.**

It is designed to manage:
- Customer orders
- Dum biryani batch-based stock limits
- Kitchen operations and real-time updates
- Menu management
- Banquet bookings
- Advance payments
- Daily kitchen planning

---

## Technology Stack

- **Runtime:** Node.js 22
- **Backend:** Express.js, TypeScript, Socket.IO, Helmet, CORS
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Database & Cache (Schema & Optional Services):** PostgreSQL, Prisma ORM, Redis (`ioredis`)
- **Containerization:** Docker & Docker Compose
- **Deployment:** Render (Staging Web Service)

---

## Folder Structure

```text
TableTurn-Phase-1/
├── .github/workflows/       # CI workflows (typecheck, Prisma, test, build)
├── backend/                 # Node.js 22 + Express + TypeScript backend
│   ├── prisma/              # Prisma schema and migrations
│   ├── src/                 # Backend source code (app.ts, server.ts, config/env.ts)
│   ├── tests/               # Backend automated tests
│   ├── .env.example         # Backend environment variable template
│   ├── Dockerfile           # Multi-stage production Dockerfile (Node.js 22)
│   ├── package.json         # Backend scripts and dependencies
│   └── tsconfig.json        # Backend TypeScript configuration (compiles to dist/)
├── database/                # Database documentation
├── frontend/                # React 18 + Vite + TypeScript frontend
├── .env.example             # Root Docker Compose environment variable template
├── .gitignore               # Excludes node_modules, dist, .env, logs, etc.
├── docker-compose.yml       # Docker Compose setup (backend + optional full profile)
├── render.yaml              # Render Blueprint configuration
└── README.md                # Project documentation
```

---

## Prerequisites

- **Node.js 22** (`>=22.0.0 <23.0.0`) and **npm**
- **Docker** and **Docker Compose** (for containerized local testing)
- **Git**

---

## Local Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/SauravBhandariWeb/TableTurn-Phase-1.git
   cd TableTurn-Phase-1
   ```

2. Install backend dependencies and generate the Prisma client:
   ```bash
   cd backend
   npm install
   npx prisma generate
   ```

3. (Optional) Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   > **Note:** Never commit `.env` files to Git. The backend health-check endpoint works out of the box without requiring PostgreSQL or Redis credentials.

---

## Backend Startup Instructions

From the `backend/` directory:

- **Development mode (watch):**
  ```bash
  npm run dev
  ```
- **Typecheck:**
  ```bash
  npm run typecheck
  ```
- **Build TypeScript (`dist/server.js`):**
  ```bash
  npm run build
  ```
- **Run tests:**
  ```bash
  npm test
  ```
- **Production start:**
  ```bash
  npm start
  ```

By default, the server listens on `process.env.PORT` with a local fallback port of **`10000`**.

---

## Docker Instructions

From the repository root:

1. Build and start the backend container:
   ```bash
   docker compose up --build
   ```
   This starts the `tableturn-backend` container on port `10000` without requiring PostgreSQL or Redis.

2. Test the health endpoint:
   ```bash
   curl http://localhost:10000/health
   ```

3. (Optional) Start with PostgreSQL and Redis (`full` profile):
   Copy `.env.example` to `.env`, set `POSTGRES_PASSWORD`, and run:
   ```bash
   docker compose --profile full up --build
   ```

4. Stop containers:
   ```bash
   docker compose down
   ```

---

## Health-Check Endpoint

- **Local URL:** `http://localhost:10000/health` (also aliased at `/api/v1/health`)
- **Method:** `GET`
- **Expected Status:** `200 OK`
- **Expected JSON Response:**
  ```json
  {
    "status": "success",
    "message": "TableTurn API is running",
    "service": "tableturn-backend",
    "version": "1.0.0",
    "timestamp": "2026-12-26T00:00:00.000Z"
  }
  ```

---

## Render Deployment Instructions

The repository includes `render.yaml` configured for Render:

1. Log in to [Render](https://dashboard.render.com/).
2. Click **New +** → **Web Service** (or **Blueprint** to use `render.yaml`).
3. Connect the GitHub repository `SauravBhandariWeb/TableTurn-Phase-1`.
4. If creating the Web Service manually, use these settings:
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:** `npm ci && npx prisma generate && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
   - **Environment Variables:**
     - `NODE_ENV` = `production`
     - `NODE_VERSION` = `22`
5. Click **Create Web Service** and wait for the deploy to finish.
6. Verify the live staging URL at `https://<your-service>.onrender.com/health`.

---

## Troubleshooting

- **Port `10000` already in use:** Stop any process using port `10000` or set `PORT=10001` in `.env` / environment variables before starting.
- **Prisma client missing error:** Run `npx prisma generate` inside `backend/`.
- **Docker Compose fails on `POSTGRES_PASSWORD`:** Ensure you run `docker compose up --build` (backend only) rather than `--profile full`, or create `.env` from `.env.example` and set `POSTGRES_PASSWORD`.
- **Render build fails on Node version:** Confirm `NODE_VERSION` is set to `22` in Render's environment settings or `render.yaml`.
