# TableTurn Phase 1 — Friday Status Update (Week 2)

**Project:** TableTurn – Ordering and Kitchen Core (Release 1.0)  
**Client:** Nawabi Dastarkhwan Foods Pvt. Ltd.  
**Date:** Friday, 31 December 2026  
**GitHub Branch:** `feature/week2-menu-ordering` (Commit `1b4a977`)

---

## 1. Week 2 Work Completed

- **Database Schema & Migrations:** Extended `backend/prisma/schema.prisma` with `Outlet`, `KitchenStation`, `MenuCategory`, `MenuItem`, `OutletMenuItem`, `MenuItemPortion`, `MenuTimeSlot`, `MenuChoiceGroup`, and `MenuChoiceOption`. Applied migration `20261231082941_add_menu_models` to PostgreSQL (`tableturn_dev`) without deleting existing data.
- **Menu Data Loading:** Normalized and seeded all **63 unique outlet menu items** (from 67 raw rows in `DASTARKHWAN_MENU_AND_BANQUET.xlsx`, deduplicating `ND523`, `ND516`, `ND539`, `ND560`), along with **3 outlets**, **15 kitchen stations**, **6 categories**, **95 portions**, **123 time slots**, and **38 choice groups** into PostgreSQL via `backend/prisma/seed.ts`. Applied the confirmed `"half avl"` 60% rounding rule from `docs/DECISION_LOG.md`.
- **Backend Implementation:** Implemented `menuService.ts` (PostgreSQL-backed via Prisma with automatic fallback when DB is offline) and `menuRoutes.ts` under `/api/v1`:
  - `GET /api/v1/outlets`
  - `GET /api/v1/menu` and `GET /api/v1/outlets/:outletCode/menu` (filtering by outlet, category, kitchen station, day, time, and search)
  - `GET /api/v1/menu/:code` and `PATCH /api/v1/menu/:code`
  - `POST /api/v1/orders/preview` (server-side calculation of portion prices, customisation choices, batch plate deductions, and kitchen station routing)
- **Frontend Implementation:** Built the Core Ordering & Outlet Menu UI (`frontend/src/App.tsx`, `frontend/src/components/MenuItemModal.tsx`) with outlet switching (`Aminabad`, `Hazratganj`, `Gomti Nagar`), service time-slot presets, kitchen station & section filters, portion/choice selection modal, and live Order Ticket with station routing.
- **GitHub Delivery:** Committed `"Complete Week 2 Core Ordering and Menu Build"` and pushed `feature/week2-menu-ordering` to both personal (`origin`) and team (`team`) repositories.

---

## 2. Testing & Verification Results

- **Backend Tests (`npm test`):** **10/10 passed** against live PostgreSQL (`health.test.ts` and `menu.test.ts`), verifying `ND523` (Mutton Korma), `ND525` (Nihari), `ND529` (Paya), and `ND559` (Mutton Biryani Handi 5 kg) against the client Excel file.
- **Frontend Build (`npm run typecheck && npm run build`):** Passed with **0 TypeScript errors** (`vite build` succeeded).
- **Live PostgreSQL Verification:** Confirmed `GET /api/v1/menu` returns `"source": "postgres"` and `"total": 63`.

---

## 3. Next Steps (Week 3)

1. Obtain client sign-off on **CR-001** (`docs/CLIENT_CHANGE_REQUEST.md`) regarding Nihari/Paya time-slot rules and remaining open items in `docs/TableTurn_Phase_1_Design_Document.md` (kitchen station mapping confirmation `Q4`, duplicate row sign-off `Q1`, and banquet `14 Feb` collisions `Q6`).
2. Merge `feature/week2-menu-ordering` into `main` via reviewed Pull Request on both repositories.
3. Implement Week 3 features: staff authentication/RBAC, atomic `DumBatch` plate deduction on `POST /api/v1/orders`, takeaway handi bookings, and Socket.IO kitchen display screens.

---

## 4. Blockers / Open Points

- **Pending Client Confirmation (Non-blocking for Week 2, required before Week 3 full load):**
  - Exact Nihari & Paya morning hours and Hazratganj/Gomti Nagar availability (`CR-001` / `Q2`).
  - Confirmation of outlet-to-kitchen station mappings (`Q4` — e.g., Biryani items routed to `Sweet` or `Tawa` in the Excel sheet).
  - Banquet open items (`14 Feb` duplicate venue bookings, `"after Eid"` / `"Mar"` dates, `"paid"` advance amounts).
