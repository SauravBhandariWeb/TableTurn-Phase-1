# Client Change Request — CR-001: Standardize Nihari & Paya Availability Windows and Morning Service Hours

**Project:** TableTurn – Phase 1 (Nawabi Dastarkhwan Foods Pvt. Ltd.)  
**Prepared For:** Ms. Zeba Rizvi, General Manager (Client SPOC)  
**Date:** 31 December 2026  
**Source Evidence:** `documents/DASTARKHWAN_MENU_AND_BANQUET.xlsx` (`MENU` and `Read me` sheets), `docs/DECISION_LOG.md`, `backend/src/data/clientMenuData.ts`  
**Approval Requested:** Within **two (2) working days**

---

## Current Situation

During the Week 2 menu data loading and validation of `DASTARKHWAN_MENU_AND_BANQUET.xlsx` (67 raw rows, 63 unique outlet menu items loaded into PostgreSQL), a discrepancy was identified between the `MENU` sheet and the `Read me` sheet regarding **Nihari** and **Paya** availability:

1. The `Read me` sheet (Row 3) states: *"Nihari and paya: Friday and Sunday mornings only at Aminabad."*
2. In the `MENU` sheet:
   - `ND525` (**Nihari**, Aminabad) and `ND528` (**Paya**, Aminabad) are marked `ACTIVE = Y` with no time-slot restriction in the row itself.
   - `ND529` (**Paya**, Gomti Nagar) is marked `ACTIVE = Fri only`, whereas `ND527` (**Nihari**, Gomti Nagar) and `ND526` (**Nihari**, Hazratganj) are marked `ACTIVE = Y`.
   - Exact morning start and end times (currently configured in the system as `07:00–11:30` for Aminabad `FRI_SUN_MORNING` and `07:00–23:00` for Gomti Nagar `FRI_ONLY`) are not explicitly defined in the workbook.

## Proposed Change

Confirm and lock the exact outlet-level day and time-slot rules for **Nihari** (`ND525`, `ND526`, `ND527`) and **Paya** (`ND528`, `ND529`), specifically:
1. Confirm the exact morning cut-off hours for Aminabad (`ND525`, `ND528`) on Friday and Sunday (e.g., `07:00–11:30`).
2. Confirm whether `ND529` (Paya, Gomti Nagar) is available all day Friday or Friday morning only, and whether `ND526` (Nihari, Hazratganj) and `ND527` (Nihari, Gomti Nagar) are genuinely available all day every day (`Y`) or also morning-restricted.

---

## 1. Impact

- **Menu Accuracy:** Ensures the digital menu displayed to cashiers, waiters, and guests reflects actual kitchen availability per outlet and time slot rather than showing unavailable slow-cooked morning dishes during lunch or dinner.
- **Outlet Operations:** Prevents floor staff at Aminabad, Hazratganj, and Gomti Nagar from accepting orders for Nihari or Paya outside permitted hours, eliminating manual order cancellations and guest dissatisfaction.
- **Kitchen Staff:** Protects the `Tawa` (Aminabad `ND525`), `Main` (Aminabad `ND528`), and `Sweet` (Hazratganj `ND526`, Gomti Nagar `ND529`) stations from receiving unexpected off-schedule KOTs.
- **Customers:** Provides clear, predictable availability windows on the ordering screen before an order is placed.

## 2. Effort

- **Estimated Effort:** **Low** (approximately 1–2 hours).
- **Justification:** The `MenuTimeSlot` model (`daysOfWeek`, `startTime`, `endTime`, `isAvailable`) and `PATCH /api/v1/menu/:code` / `seed.ts` pipeline are already implemented and verified in PostgreSQL (`123` time-slot records seeded). Updating the schedule requires only adjusting the slot definitions in `backend/src/data/clientMenuData.ts` (or via database update) and re-running the idempotent seed and existing test suite.

## 3. Risk

- **If Not Made:** Guests or waiters at Hazratganj (`ND526`) and Gomti Nagar (`ND527`, `ND529`) may place orders for Nihari or Paya during hours when the kitchen has not prepared them, causing order rejections, voids, and friction during peak service. Conversely, if Aminabad's `07:00–11:30` window is narrower than actual service hours, valid morning orders near 11:30–12:00 could be blocked.
- **Implementation Risks:** Minimal. Changing time-slot rules only updates `MenuTimeSlot` records without altering menu codes, pricing, or order history. The existing 10/10 automated backend test suite will be updated and re-run to verify the confirmed hours.

---

**Client Approval:** Please confirm your decision on `CR-001` within **two (2) working days** so the confirmed time-slot rules can be locked before Week 3 full ordering and UAT.
