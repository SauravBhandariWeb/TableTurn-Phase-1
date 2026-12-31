# TableTurn – Phase 1: System Design Document

| Document Field | Details |
| :--- | :--- |
| **Project Name** | TableTurn – Ordering and Kitchen Core (Phase 1 / Release 1.0) |
| **Client Organization** | Nawabi Dastarkhwan Foods Pvt. Ltd., Lucknow |
| **Prepared For** | Ms. Zeba Rizvi, General Manager |
| **Reference BRD** | LogicVeda BRD `LV/DEL/BRD/2026-244` (v1.0) |
| **Document Version** | `1.0` |
| **Preparation Date** | `26 December 2026` |
| **Target Approval Date** | `28 December 2026` |
| **Approval Status** | **Submitted for Client Review – Pending Approval** |

---

## 1. Executive Summary

### Executive Summary for Ms. Zeba Rizvi (General Manager)
**Nawabi Dastarkhwan Foods Pvt. Ltd.** operates three high-volume outlets in Lucknow (Aminabad, Hazratganj, and Gomti Nagar), two banquet venues (Hall A at Gomti Nagar and the Hazratganj Terrace), and outdoor catering. Currently, paper order pads, manual handi diaries, and separate banquet registers lead to four recurring operational losses: selling dum biryani after a batch has run out, double-booked or forgotten takeaway handis, unrecorded phone changes to banquet guest counts, and unverified advance payments.

**TableTurn – Phase 1** replaces these manual registers with a centralized, multi-tenant web platform built on **Node.js 22**, **TypeScript**, **Express.js**, **React 18**, and **PostgreSQL**. It enforces real-time dum-batch plate tracking (preventing overselling), reserves takeaway handis directly against batches, prevents banquet double-bookings, tracks advances and day-close totals per outlet, and imports your existing menu and banquet workbook (`DASTARKHWAN_MENU_AND_BANQUET.xlsx`) with a full row-by-row audit report.

Per your instruction, **no features beyond the foundational infrastructure and health-check slice have been built yet**. Development beyond the First Development Slice (Section 12) will proceed only after your written approval of this Design Document.

### 1.1 Project Purpose
To design and deliver Release 1.0 of TableTurn, a unified restaurant ordering, dum-batch inventory, kitchen routing, takeaway handi booking, banquet management, and day-close reporting system for Nawabi Dastarkhwan Foods Pvt. Ltd.

### 1.2 Business Problem
- **Biryani Batch Overselling:** Waiters take orders on paper pads without knowing when a 10 kg dum handi (~28 plates) is exhausted, resulting in disappointed guests.
- **Handi Pre-Booking Errors:** Takeaway handis (2 kg and 5 kg) are tracked in a paper diary, causing double-bookings or missed collections.
- **Banquet Discrepancies:** Banquets (~40% of peak wedding season revenue from November to February) are recorded in a physical register; phone changes to guest counts and partial advances are not consistently communicated to the kitchen or Accounts.
- **Inconsistent Pricing & Reconciliation:** Half-plate pricing and daily advance reconciliation across three outlets require manual end-of-day totaling.

### 1.3 Proposed Solution
A role-based, outlet-scoped web application with:
1. **Atomic Dum-Batch Control:** Server-side transactional plate deduction (`1.0` full plate, `0.6` half plate, `6` plates per 2 kg handi, `15` plates per 5 kg handi) and immediate chef-triggered batch closure.
2. **Kitchen Display & Routing:** Real-time order routing via Socket.IO to outlet kitchen stations.
3. **Banquet & Handi Lifecycle Management:** Slot-locked venue scheduling, 72-hour guest count cut-off enforcement, and advance/balance tracking.
4. **Idempotent Client Data Loader:** Automated ingestion of `DASTARKHWAN_MENU_AND_BANQUET.xlsx` with normalization, duplicate detection, and row-by-row reporting.

### 1.4 Phase 1 Scope
- **In Scope:** Multi-tenant foundation (`Company`), outlets, venues, kitchen stations, staff RBAC, menu with outlet-specific pricing and day/time availability, dum batches, dine-in/takeaway orders, handi pre-bookings, banquet bookings, day-close summary, and one-time idempotent Excel data import.
- **Out of Scope (Phase 1):** Third-party food delivery app integrations, banquet hall decoration/inventory, and raw material stock management (deferred to Release 2.0 per BRD Section 5.2).

---

## 2. Business Requirements

Requirements below are derived from `Dastarkhwan-BRD-v1.0.pdf` and confirmed client clarifications in `docs/DECISION_LOG.md` (recorded `25 December 2026`). Unresolved items are marked **Pending Client Confirmation**.

| Area | Business Requirement & Rules | Status / Source |
| :--- | :--- | :--- |
| **Restaurant Ordering Workflow** | Support dine-in (by table) and takeaway orders; route order items to assigned kitchen stations; enforce manager approval for voids after kitchen preparation begins; calculate all prices and GST-inclusive totals on the server. | Confirmed (BRD R7–R9, Rule 1, Annexure A.4). Table QR ordering in Release 1.0: **Pending Client Confirmation** (`Q15`). |
| **Dum-Batch Biryani Availability** | 10 kg dum handis are cooked at fixed times (`11:00`, `14:00`, `18:00`, `20:30`), yielding ~28 full plates each. Deductions: `1.0` plate (full), `0.6` plate (half), `6` plates (2 kg handi), `15` plates (5 kg handi). | Confirmed (BRD Section 2, R4–R5, Rule 2). Separate batches per biryani type (Mutton/Chicken/Veg): **Pending Client Confirmation** (`Q12`). |
| **Batch Stock Exhaustion** | Orders and handi bookings are blocked if remaining plates are insufficient. Head Chef can close a batch early (burnt/short), setting remaining plates to `0`. | Confirmed (BRD R8, R11, Rule 5). Handling pre-booked handis on early batch close & decimal display: **Pending Client Confirmation** (`Q13`, `Q14`). |
| **Kitchen Operations** | Kitchen station screens display open tickets and active batch counts. Banquets appear to the kitchen by date with dish plate counts. | Confirmed (BRD R16, Section 6 & 10). Exact 9-screen outlet-to-station mapping: **Pending Client Confirmation** (`Q4`). |
| **Menu Management** | Outlet-specific pricing (Gomti Nagar +Rs 30 on non-handi items); `"half avl"` = 60% of full price rounded to nearest Rs 10; day-restricted items (Nihari/Paya on Fri/Sun mornings at Aminabad). | Confirmed (`docs/DECISION_LOG.md`, `Read me` sheet). Exact morning hours & Hazratganj/Gomti Nagar Nihari/Paya conflict: **Pending Client Confirmation** (`Q2`, `Q3`). |
| **Banquet Booking (Paper Replacement)** | Replace paper register with digital booking: venue, date, slot, occasion, package (`Silver` Rs 650, `Gold` Rs 850, `Platinum` Rs 1,200, or custom), guest count, advance, balance. Prevent double-booking same venue + slot. Guest count changes allowed up to 72 hours before event; within 72 hours only upward with Manager approval. | Confirmed (BRD R13–R15, Rule 4, `docs/DECISION_LOG.md`). Exact slot definitions & outdoor catering concurrency: **Pending Client Confirmation** (`Q7`, `Q9`, `Q10`). |
| **Advance Payments & Records** | Handi booking requires >= 50% advance; collected only at the booking outlet (`docs/DECISION_LOG.md`). Banquet requires >= 25% advance. Nothing is deleted (Rule 6). Day close reconciles bills, takings by mode, advances, and voids per outlet and locks the closed day. | Confirmed (BRD R10, R12, R17–R18, Rule 3, Rule 6). Payment modes & cancellation/refund rules: **Pending Client Confirmation** (`Q8`, `Q17`). |

---

## 3. System Architecture

### 3.1 Actual Implemented Architecture (Current Repository State)
- **Frontend (`frontend/`):** React 18.3.1, TypeScript 5.7.2, Vite 6.0.3, Tailwind CSS 3.4.16, and `socket.io-client` 4.8.1. Currently renders the starter workspace UI (`App.tsx`) with a full-screen restaurant background (`frontend/public/restaurant-bg.png` styled in `frontend/src/index.css`) and a backend health-check trigger.
- **Backend (`backend/`):** Node.js 22 (`>=22.0.0 <23.0.0` in `package.json`), TypeScript 5.7.2, Express 4.21.2, `helmet` 8.0.0, `cors` 2.8.5, `dotenv` 16.4.7, and `socket.io` 4.8.1. Compiles to `backend/dist/server.js` via `backend/tsconfig.json`. Listens on `process.env.PORT` (fallback `10000`).
- **API Communication:** JSON over HTTP/HTTPS (REST endpoints under `/health` and `/api/v1/*`) and Socket.IO WebSocket server initialized in `backend/src/server.ts`.
- **Database:** PostgreSQL 16 (configured in `docker-compose.yml` under `--profile full`) accessed via Prisma ORM (`@prisma/client` 5.22.0 and `prisma` 5.22.0 in `backend/prisma/schema.prisma`). Currently only the multi-tenant `Company` model is defined.
- **Redis Usage:** `ioredis` 5.4.2 is installed in `backend/package.json` and Redis 7 (`redis:7-alpine`) is defined in `docker-compose.yml` under `--profile full`. **Redis and BullMQ are not yet wired into application code** (planned for background menu import jobs and real-time pub/sub per BRD Annexure A.1).
- **Docker Configuration:** Multi-stage production `backend/Dockerfile` (`node:22-alpine`), running as non-root user `node`, exposing port `10000`, with a built-in `/health` `HEALTHCHECK`. Root `docker-compose.yml` starts `backend` standalone by default and includes `postgres` and `redis` under `--profile full`.
- **Render Deployment:** Configured in `render.yaml` with `tableturn-backend` (`runtime: node`, `rootDir: backend`, `NODE_VERSION: 22`, `healthCheckPath: /health`) and `tableturn-frontend` (`runtime: static`, `rootDir: frontend`).

### 3.2 Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Devices"]
        W["Waiter / Cashier / Manager Browser\n(React 18 + Vite + Tailwind)"]
        K["Kitchen Station Tablet\n(React 18 + Socket.IO Client)"]
    end

    subgraph Render["Hosting / Container Runtime (Render / Docker)"]
        FE["Static Frontend\n(tableturn-frontend)"]
        BE["Node.js 22 + Express + Socket.IO\n(tableturn-backend :10000)"]
        WK["BullMQ Worker (Planned)\nAsync Excel Import"]
    end

    subgraph Data["Data & Cache Layer (Optional Profile / Managed)"]
        PG["PostgreSQL 16\n(Prisma ORM)"]
        RD["Redis 7 (Installed / Planned)\nQueue & Socket Adapter"]
    end

    W -- "HTTPS REST (/api/v1/*)" --> BE
    K -- "WSS (Socket.IO)" --> BE
    W -. "Loads SPA" .-> FE
    BE -- "Prisma Client (Implemented: Company; Proposed: Domain)" --> PG
    BE -. "ioredis / BullMQ (Planned)" .-> RD
    WK -. "Processes Jobs (Planned)" .-> RD
    WK -. "Inserts Rows (Planned)" .-> PG
```

---

## 4. Data Model

### 4.1 Implementation Status Distinction
- **Implemented Entity (`backend/prisma/schema.prisma`):**
  - `Company`: `id` (PK, cuid), `name` (String), `slug` (String, unique), `isActive` (Boolean), `createdAt` (DateTime), `updatedAt` (DateTime). Serves as the multi-tenant isolation anchor (`companyId` on all tenant records).
- **Proposed Entities (Pending Design Approval — Not Yet in `schema.prisma`):**
  - `Outlet`, `Venue`, `KitchenStation`, `User`, `MenuCategory`, `MenuItem`, `OutletMenuItem`, `DumBatch`, `HandiBooking`, `Order`, `OrderItem`, `BanquetPackage`, `BanquetBooking`, `Payment`, `DayClose`, `ImportJob`, `AuditLog`.

### 4.2 Proposed Entity Summary

| Entity | Status | Primary Key | Key Foreign Keys | Core Fields & Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `Company` | **Implemented** | `id` | — | `name`, `slug`, `isActive`. Multi-tenant root. |
| `Outlet` | Proposed | `id` | `companyId` | `code`, `name` (Aminabad, Hazratganj, Gomti Nagar), `address`, `gstin`, `fssaiNo`. |
| `Venue` | Proposed | `id` | `companyId`, `outletId?` | `name` (Hall A, Terrace, Outdoor Catering), `isPhysicalHall` (enforces slot uniqueness). |
| `KitchenStation` | Proposed | `id` | `outletId` | `name` (Dum, Main, Sweet, Tandoor, Tawa), `screenCode`. |
| `User` | Proposed | `id` | `companyId`, `outletId?` | `email`, `passwordHash`, `role` (Admin, Manager, Waiter, Cashier, Kitchen, BanquetDesk, Viewer), `isAllOutlets`. |
| `MenuCategory` | Proposed | `id` | `companyId` | `name` (Biryani, Handi, Kebab, Curry, Bread, Dessert). |
| `MenuItem` | Proposed | `id` | `companyId`, `categoryId` | `code` (e.g., `ND501`), `dishName`, `isBiryani`, `biryaniType`. |
| `OutletMenuItem` | Proposed | `id` | `outletId`, `menuItemId`, `stationId` | `fullPrice`, `halfPrice`, `isHalfAvailable`, `activeRule` (`Y`, `N`, `FRI_SUN_MORNING`), `isActive`. |
| `DumBatch` | Proposed | `id` | `outletId` | `batchDate`, `slotTime` (`11:00`, `14:00`, `18:00`, `20:30`), `biryaniType`, `initialPlates` (28.0), `remainingPlates` (Decimal), `status` (`OPEN`, `CLOSED_EMPTY`, `CLOSED_EARLY`). |
| `HandiBooking` | Proposed | `id` | `outletId`, `batchId`, `createdById` | `slipNo` (e.g., `H-118`), `customerName`, `customerPhone`, `handiSize` (`2KG`/`5KG`), `plateEquivalent` (6/15), `collectionTime`, `totalAmount`, `advanceAmount`, `status`. |
| `Order` | Proposed | `id` | `companyId`, `outletId`, `createdById` | `orderNo`, `channel` (`DINE_IN`, `TAKEAWAY`, `QR`), `tableNo`, `status` (`PLACED`, `IN_KITCHEN`, `READY`, `SERVED`, `PAID`, `VOIDED`), `totalAmount`. |
| `OrderItem` | Proposed | `id` | `orderId`, `outletMenuItemId`, `stationId`, `batchId?` | `portion` (`FULL`, `HALF`), `quantity`, `unitPrice`, `plateDeduction` (`1.0` or `0.6`), `ticketStatus`. |
| `BanquetPackage` | Proposed | `id` | `companyId` | `name` (`Silver`, `Gold`, `Platinum`, `Custom`), `ratePerPlate` (650, 850, 1200). |
| `BanquetBooking` | Proposed | `id` | `companyId`, `venueId`, `packageId`, `createdById` | `bookingCode` (`BQ001`), `eventDate`, `slot`, `occasion`, `guestCount`, `totalAmount`, `advanceAmount`, `status`, `needsConfirmation`. |
| `Payment` | Proposed | `id` | `companyId`, `outletId`, `orderId?`, `handiBookingId?`, `banquetBookingId?` | `paymentType` (`ADVANCE`, `BALANCE`, `FULL`), `mode` (`CASH`, `UPI`, `CARD`, `BANK`), `amount`, `paidAt`. |
| `DayClose` | Proposed | `id` | `outletId`, `closedById` | `businessDate`, `totalBills`, `totalTakings`, `totalAdvances`, `totalVoids`, `isLocked`. |

### 4.3 Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    Company ||--o{ Outlet : owns
    Company ||--o{ User : employs
    Company ||--o{ MenuCategory : defines
    Company ||--o{ BanquetPackage : offers
    Outlet ||--o{ KitchenStation : has
    Outlet ||--o{ OutletMenuItem : prices
    Outlet ||--o{ DumBatch : cooks
    Outlet ||--o{ Order : processes
    Outlet ||--o{ DayClose : reconciles
    MenuCategory ||--o{ MenuItem : groups
    MenuItem ||--o{ OutletMenuItem : mapped_to
    KitchenStation ||--o{ OutletMenuItem : prepares
    DumBatch ||--o{ HandiBooking : reserves
    DumBatch ||--o{ OrderItem : fulfills
    Order ||--|{ OrderItem : contains
    Venue ||--o{ BanquetBooking : hosts
    BanquetPackage ||--o{ BanquetBooking : applied_to
    Order ||--o{ Payment : settled_by
    HandiBooking ||--o{ Payment : paid_via
    BanquetBooking ||--o{ Payment : paid_via
```

---

## 5. Client File Loading Strategy

### 5.1 Inspected Source File Format
Inspection of `documents/DASTARKHWAN_MENU_AND_BANQUET.xlsx` confirms an **Excel `.xlsx` workbook** with three sheets:
1. **`MENU`** (67 data rows, columns `A:H`): `CODE`, `OUTLET`, `SECTION`, `DISH`, `FULL_PRICE`, `HALF_PRICE`, `KITCHEN`, `ACTIVE`.
2. **`BANQUET BOOKINGS`** (35 data rows, columns `A:G`): `BOOKING`, `VENUE`, `OCCASION`, `GUESTS`, `PACKAGE`, `ADVANCE`, `WHEN`.
3. **`Read me`** (4 operational notes from Imran, Accounts).

### 5.2 Ingestion Pipeline
1. **Data Extraction:** Parse `.xlsx` server-side (via `POST /api/v1/imports/menu` queued as a background job) reading `MENU`, `BANQUET BOOKINGS`, and `Read me` deterministically by header name.
2. **Normalization & Field Mapping:**
   - **Outlets:** Normalize `GOMTINAGAR` → `Gomti Nagar`, `AMINABAD` → `Aminabad`, `HAZRATGANJ` → `Hazratganj`.
   - **Prices:** Strip `/-`, `Rs `, and commas (`300/-` → `300`, `Rs 330` → `330`, `1 lakh` → `100000`, `20,000` → `20000`).
   - **Half Price (`"half avl"`):** Per `docs/DECISION_LOG.md`, compute `round((fullPrice * 0.6) / 10) * 10`.
   - **Guest Ranges (`"150-200"`):** Per `docs/DECISION_LOG.md`, store upper bound (`200`).
   - **Dates Without Year:** Per `docs/DECISION_LOG.md`, map to `2026–27` wedding season (`Nov 2026–Feb 2027`).
   - **Unresolved Anomalies (`Pending Client Confirmation`):** `"after Eid"`, `"Mar"` dates, missing `SLOT`, `"paid"` advance strings, `"Gold + extra kebab"` / `"custom"` packages, and `14 Feb` multi-bookings (`BQ003/015/023/030` and `BQ004/012/014/033`) will be flagged `needsConfirmation = true` so no row is silently dropped.
3. **Validation & Duplicate Detection:**
   - Validate required fields (`CODE`, `OUTLET`, `DISH`, `FULL_PRICE`, `BOOKING`, `VENUE`).
   - Detect exact duplicates in `MENU` (observed 4 duplicates: `ND523`, `ND516`, `ND539`, `ND560` — **Pending Client Confirmation** `Q1` to skip duplicates and load 63 unique items).
   - Enforce idempotency using unique keys (`(outletId, code)` for menu items; `bookingCode` for banquets) so re-running the import updates or skips without creating duplicate records.
4. **Error Handling & Row-by-Row Verification:**
   - Generate a downloadable/viewable import report accounting for all **67 `MENU` rows** and **35 `BANQUET BOOKINGS` rows** with per-row status (`INSERTED`, `UPDATED`, `SKIPPED_DUPLICATE`, `FLAGGED_NEEDS_CONFIRMATION`, `ERROR`).
5. **Database Insertion, Backup & Rollback:**
   - Run import inside a PostgreSQL transaction (or batch-tracked `ImportJob`). Take a `pg_dump` snapshot before production/staging data load; on fatal schema/constraint error, roll back the transaction cleanly and preserve the audit log.

---

## 6. Ordering and Kitchen Workflow

1. **Order Creation (`POST /api/v1/orders`):** Waiter, Cashier, or Table QR (if confirmed in `Q15`) submits outlet, channel (`DINE_IN` / `TAKEAWAY`), table number, and line items (`outletMenuItemId`, `portion`, `quantity`).
2. **Server-Side Validation & Pricing:** Backend verifies item is active at the outlet and valid for the current day/time (e.g., Nihari/Paya schedule) and computes unit prices and GST-inclusive totals from the database (never trusting client-sent totals).
3. **Atomic Dum-Batch Check & Deduction:**
   - For biryani items, the server acquires a row-level lock (`SELECT ... FOR UPDATE` inside a Prisma transaction) on the active `DumBatch` for that outlet.
   - Required plates = `1.0` (full) or `0.6` (half) × `quantity`.
   - If `remainingPlates < requiredPlates` or `status !== 'OPEN'`, the order is **rejected** with `409 Conflict` ("Batch exhausted").
   - Otherwise, `remainingPlates` is decremented atomically; if `remainingPlates == 0`, status becomes `CLOSED_EMPTY`.
4. **Kitchen Station Routing:** Order items create kitchen tickets routed to their assigned `KitchenStation` and broadcast via Socket.IO to the outlet's kitchen screens (`GET /api/v1/kitchen/tickets?station=`).
5. **Preparation, Ready & Early Closure:**
   - Kitchen marks tickets ready (`POST /api/v1/kitchen/tickets/{id}/ready`), emitting live updates to floor staff.
   - Head Chef can trigger **Early Batch Close**, setting `remainingPlates = 0` (`CLOSED_EARLY`) immediately.
6. **Voids & Settlement:** Voids after `IN_KITCHEN` require an Outlet Manager credential/override (BRD R9). Payments are recorded against the order for Day Close.

---

## 7. Banquet Booking Workflow

1. **Booking Creation:** Banquet desk enters venue, date, slot, occasion, package, guest count, and customer contact details.
2. **Availability & Slot Lock:** For physical venues (`Terrace (Hazratganj)`, `Hall A (Gomti Nagar)`), a unique constraint on `(venueId, eventDate, slot)` for non-cancelled bookings blocks double-booking. *(Outdoor catering concurrency is **Pending Client Confirmation**, `Q10`.)*
3. **Menu & Package Selection:** Select `Silver` (Rs 650/plate), `Gold` (Rs 850/plate), `Platinum` (Rs 1,200/plate) per `docs/DECISION_LOG.md`, or custom. *(Custom pricing & `"Gold + extra kebab"` add-on rate are **Pending Client Confirmation**, `Q9`.)*
4. **Advance Payment:** Enforce minimum **25% advance** of estimated total at booking time (`Rule 3`). Generate `Banquet Confirmation` PDF/print view (`BQ-xxx`).
5. **Modification (72-Hour Cut-Off Rule):**
   - `> 72 hours` before event: Banquet desk may increase or decrease `guestCount`; all changes are logged with `userId` and timestamp.
   - `<= 72 hours` before event: Decreasing `guestCount` is blocked; increasing `guestCount` requires Outlet Manager / Admin approval (`Rule 4`).
6. **Cancellation & Unconfirmed Rules:** Per Rule 6, bookings are never hard-deleted; cancellation sets `status = CANCELLED`. **Pending Client Confirmation:** valid banquet slot timings (`Q7`), customer name/phone requirements (`Q7`), and refund/forfeiture rules for cancelled advances (`Q17`).

---

## 8. API Design

### 8.1 Existing Implemented Endpoints (Verified in `backend/src/app.ts`)

| HTTP Method | URL | Purpose | Request Data | Response | Auth Required |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service health check (independent of DB/Redis; used by Docker & Render) | None | `200 OK` JSON: `{"status":"success","message":"TableTurn API is running","service":"tableturn-backend","version":"1.0.0","timestamp":"<ISO-8601>"}` | None (Public) |
| `GET` | `/api/v1/health` | Versioned health check alias (BRD Annexure A.3) | None | Same `200 OK` JSON payload as `/health` | None (Public) |
| `ALL` | `/*` (unmatched) | Fallback 404 handler | Any | `404 Not Found` JSON: `{"status":"error","error":"Not found"}` | None |

### 8.2 Proposed Phase 1 Endpoints (Planned per BRD Annexure A.3 — Not Yet Implemented)
- `POST /api/v1/auth/login` — Staff authentication (returns JWT/session scoped to `companyId`, `outletId`, `role`).
- `GET /api/v1/outlets/{id}/menu` — Active outlet menu filtered by current day/time.
- `POST /api/v1/orders` & `GET /api/v1/orders/{id}` & `POST /api/v1/orders/{id}/status` — Order placement, retrieval, and state transitions.
- `GET /api/v1/kitchen/tickets?station=` & `POST /api/v1/kitchen/tickets/{id}/ready` — Kitchen Display Screen operations.
- `POST /api/v1/imports/menu` — Async Excel import job trigger.
- `GET /api/v1/reports/day?outletId=&date=` — Outlet day-close report.

---

## 9. Security, Deployment and Reliability

- **Authentication & Authorization (Proposed):** Password hashing using `bcrypt`/`argon2` (never plaintext, BRD Section 10). Server-side RBAC enforcing single-outlet scope for Managers, Waiters, Cashiers, and Kitchen, and multi-outlet scope for Admin/Viewer/Banquet Desk (`Q16` pending confirmation). Strict `companyId` tenant isolation returning `404 Not Found` for cross-tenant requests (BRD Annexure A.2).
- **Environment Variables:** Managed via `.env` locally (excluded in `.gitignore`) and platform environment settings in Render. Templates provided in `.env.example` and `backend/.env.example` with no hardcoded secrets.
- **Database Security:** Parameterized queries via Prisma ORM (preventing SQL injection); SSL/TLS connections in production; daily automated backups with a demonstrated restore test (BRD Section 10).
- **Error Handling:** Express global error middleware in `backend/src/app.ts` returns sanitized `500` JSON without stack traces or secrets; `backend/src/server.ts` handles `SIGINT`/`SIGTERM` graceful shutdown and `unhandledRejection`.
- **Docker & Render Deployment:**
  - `backend/Dockerfile` builds a minimal `node:22-alpine` image running as non-root user `node` on port `10000` with a `/health` `HEALTHCHECK`.
  - `docker-compose.yml` runs `backend` standalone by default and supports `--profile full` for local PostgreSQL 16 and Redis 7.
  - `render.yaml` configures Render Web Service (`rootDir: backend`, `runtime: node`, `NODE_VERSION: 22`, `healthCheckPath: /health`) and static frontend.

---

## 10. Measurable Targets and Acceptance Criteria

> **Note:** All targets below are **Proposed – Pending Client Approval** by Ms. Zeba Rizvi.

| Area | Metric | Target Value | How It Will Be Tested | Pass / Fail Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **Application Availability** | `/health` uptime during staging/UAT | >= 99.5% | Automated health probe every 60s on Render & Docker `HEALTHCHECK` | **Pass:** `/health` returns HTTP `200` with `"status": "success"` on >= 99.5% of probes. |
| **API Response Time** | P95 latency for `/health`, menu, and order endpoints | <= 300 ms (local/staging warm) | Supertest / k6 load test simulating 500-cover Friday night peak | **Pass:** 95% of requests complete in <= 300 ms with 0 unhandled `5xx` errors. |
| **Order Creation** | End-to-end order submission to KDS broadcast | <= 1.0 s | Integration test + Socket.IO listener timing | **Pass:** Order persists in DB and appears on target station screen within 1.0 s. |
| **Batch Availability Accuracy** | Remaining plates after mixed deductions | 100% exact decimal match | Automated test: 28 plates - (3 × 2 kg handis) - (5 × 0.6 half plates) = 7.0 | **Pass:** Database `remainingPlates` equals exact expected decimal (`7.0`). |
| **Prevention of Overselling** | Orders exceeding remaining batch plates | 0 oversold plates | Concurrent `Promise.all` API requests targeting last `1.0` plate | **Pass:** Exactly 1 order succeeds (`201`); all excess concurrent orders return `409 Conflict`. |
| **Banquet Booking Accuracy** | Double-booking & 72h cut-off enforcement | 0 double-booked slots; 100% cut-off enforcement | Automated test: duplicate `(venue, date, slot)` & `-48h` guest reduction | **Pass:** Duplicate slot returns `409`; `-48h` reduction without manager returns `403`. |
| **File Import Validation** | Row accounting for client Excel file | 100% of 67 menu + 35 banquet rows accounted for; 0 duplicates on re-run | Run `POST /api/v1/imports/menu` twice on `DASTARKHWAN_MENU_AND_BANQUET.xlsx` | **Pass:** Report sums to 67 + 35 rows; second run creates 0 duplicate records. |
| **Data Integrity** | Multi-tenant isolation & server-side pricing | 0 cross-tenant leaks; 0 client price tampering | Request Company A record as Company B; send tampered total in `POST /orders` | **Pass:** Cross-tenant returns `404`; order total always equals server-computed price. |
| **Error Handling** | Graceful handling of invalid payloads & server errors | 100% structured JSON errors; 0 stack traces exposed | Negative API tests (invalid JSON, missing fields, unknown routes) | **Pass:** Returns `400`/`404`/`409` JSON with no secrets or stack traces. |

---

## 11. Risks and Mitigation

| ID | Risk | Probability | Impact | Mitigation Strategy | Owner |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | **Incorrect menu/banquet data import** (duplicates, `"half avl"`, `"after Eid"`, `"paid"` advances) | High | High | Normalize known formats, flag ambiguous rows as `needsConfirmation`, generate row-by-row report, and obtain client sign-off before production load. | Backend Lead / Client (IK, ZR) |
| **R2** | **Duplicate banquet bookings** (8 existing `14 Feb` rows & concurrent desk entry) | Medium | High | Enforce DB unique constraint on `(venueId, eventDate, slot)` for active bookings; clarify `14 Feb` rows with ZR before Day 14 import. | Backend Lead / Banquet Desk |
| **R3** | **Biryani batch overselling** (sales after batch empty or chef early close) | Medium | High | Perform atomic DB deduction inside a `SERIALIZABLE` / `FOR UPDATE` transaction; provide instant 1-tap Chef early close button. | Backend Lead / Head Chef (AQ) |
| **R4** | **Concurrent orders** racing for the last plate during Friday peak (~500 covers) | High | Medium | Use PostgreSQL row-level locking on `DumBatch` row; return clear `409 Conflict` message to waiter UI so guest can choose an alternative. | Backend Lead |
| **R5** | **Payment reconciliation mismatch** between cash, UPI, advances, and Day Close | Medium | High | Store immutable `Payment` ledger rows linked to `Order`/`HandiBooking`/`BanquetBooking`; lock `DayClose` once verified by Manager/Cashier. | Accounts (IK) / Backend Lead |
| **R6** | **Database failure or accidental corruption** | Low | Critical | Automated daily PostgreSQL backups, migration testing in CI, and a verified restore drill prior to release (BRD Section 10). | DevOps / Backend Lead |
| **R7** | **Outlet network / Wi-Fi instability** on kitchen tablets or floor devices | High | Medium | Keep payloads lightweight, use Socket.IO automatic reconnection with state re-sync on reconnect, and expose `/health` monitoring. | Frontend / DevOps Lead |
| **R8** | **Unauthorized access** (cross-outlet/cross-tenant data or unauthorized voids) | Low | Critical | Enforce server-side JWT/session RBAC, `companyId` scoping on every query, bcrypt/argon2 password hashing, and Manager PIN/approval for voids. | Backend Lead |

---

## 12. First Development Slice

Per BRD Section 13 (Day 10 milestone), the **First Development Slice** is the smallest end-to-end vertical slice that can be demonstrated and tested:

- **Features Included:**
  1. Staff login (`POST /api/v1/auth/login`) for a single outlet (`Aminabad`).
  2. Viewing active menu items (`GET /api/v1/outlets/{id}/menu`) and one active 10 kg `DumBatch` (28 plates).
  3. Placing one biryani order (`POST /api/v1/orders`) that atomically deducts `1.0` (full) or `0.6` (half) plate from the batch and blocks ordering once `remainingPlates` reaches `0`.
  4. Health check (`GET /health`, `GET /api/v1/health`) — **already implemented and verified**.
- **Features Excluded from First Slice:**
  - Full Excel menu & banquet bulk importer (Day 14).
  - Takeaway handi pre-booking & slip printing (Day 20).
  - Banquet bookings, 72-hour cut-off, and confirmation slips (Day 20).
  - Multi-station KDS workflow & Day Close reports (Day 20).
- **Dependencies:**
  - PostgreSQL database provisioned and Prisma schema extended (`User`, `Outlet`, `MenuItem`, `OutletMenuItem`, `DumBatch`, `Order`, `OrderItem`).
  - **Written client approval of this Design Document by Ms. Zeba Rizvi (target: 28 December 2026)** before writing code beyond the first slice.
- **Slice Acceptance Criteria:**
  1. Authenticated staff member at Aminabad logs in and sees the active menu.
  2. Placing an order for 1 full Mutton Biryani deducts `1.0` plate from the active batch (28.0 → 27.0).
  3. Attempting to order when `remainingPlates < requiredPlates` is rejected with HTTP `409`.
  4. `GET /health` returns HTTP `200` with `"status": "success"`.

---

## Appendix: Information Still Pending Client Confirmation

The following items from `reports/day-3-client-questions.md` remain **Pending Client Confirmation** and should be confirmed by **Ms. Zeba Rizvi / Ustad Abdul Qadir / Mr. Imran Khan** prior to Day 14 data loading and full feature build:

1. **Duplicate `MENU` rows (`Q1`):** Confirm skipping the 4 exact duplicate rows (`ND523`, `ND516`, `ND539`, `ND560`) to load 63 unique items.
2. **Nihari & Paya schedule (`Q2`):** Confirm exact outlets, days, and morning start/end hours.
3. **Half-portion applicability (`Q3`):** Confirm whether `"half avl"` applies to breads, desserts, and takeaway handis (and plate deduction for half handis if applicable).
4. **Kitchen station mapping (`Q4`):** Confirm the 9 kitchen station screens across the 3 outlets and correct dish-to-station mappings.
5. **Banquet `14 Feb` collisions, `"after Eid"` / `"Mar"` dates, slots & customer contacts (`Q6`, `Q7`):** Confirm valid slot names/timings and how to handle ambiguous dates/contacts.
6. **Banquet `"paid"` advances, `"Gold + extra kebab"`, `"custom"`, and outdoor catering (`Q8`, `Q9`, `Q10`):** Confirm whether `"paid"` means full payment or advance only, add-on pricing, and outdoor catering concurrency.
7. **Printed slip fields & GST/FSSAI details (`Q11`):** Confirm real GSTIN/FSSAI numbers and missing fields on Handi/Banquet slips.
8. **Separate vs. shared dum batches & early close with pre-booked handis (`Q12`, `Q13`, `Q14`):** Confirm separate batches per biryani type, handling of pre-booked handis on early batch close, and decimal display.
9. **Table QR ordering, multi-outlet roles, order statuses, payment modes & cancellations (`Q15`, `Q16`, `Q17`):** Confirm QR ordering in Release 1.0, cross-outlet role scope, payment modes, and cancellation/refund rules.
