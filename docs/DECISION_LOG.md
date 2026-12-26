# TableTurn Phase 1 — Client Decision Log

**Client:** Nawabi Dastarkhwan Foods Pvt. Ltd.  
**Client Contact:** Zeba Rizvi  
**Date recorded:** 25 December 2026  
**Source:** Written replies in LogicVeda Client workspace.

## 1. Handi Collection

A handi booked at one outlet cannot be collected from another outlet.  
Collection must happen at the booking outlet.

## 2. Banquet Packages

- Silver: 1 biryani, 2 curries, 1 kebab, 2 breads and 1 dessert.
- Gold: Silver package plus 1 additional kebab and 1 additional dessert.
- Platinum: All Gold package items plus galouti and nihari.

## 3. Half-Plate Pricing

"Half avl" means that a half plate is available.

Half-plate price = 60% of the full-plate price, rounded to the nearest Rs 10.

## 4. Banquet Guest Count

For a guest-count range, use the higher number.

## 5. Banquet Dates

Dates without a year belong to the current 2026–27 wedding season:  
November 2026 to February 2027.

## 6. Design Review Feedback — 26 December 2026

**Source:** Written feedback from Zeba Rizvi in LogicVeda Client workspace.

### 6.1 Biryani Batch Data Model

- Each DumBatch must be associated with one outlet and one menu item.
- The proposed batch model must record:
  - `batchId`
  - `outletId`
  - `itemId`
  - `totalPlates`
  - `soldPlates`
  - `availablePlates`
  - `status`
- `availablePlates = totalPlates - soldPlates`.
- The system must prevent sales beyond the available plate count.
- An exhausted batch must stop accepting further sales.

### 6.2 First-Slice Scope

- The first implementation slice is limited to Companies, Outlets and Login.
- No development beyond this scope may proceed before written client approval.

### 6.3 Outlet-Level Data Isolation

- Each outlet's data must remain separate.
- One outlet must not access another outlet's data.
- This includes Hazratganj handi stock.

### 6.4 Handi Ownership

- Each handi must remain associated with its respective outlet.
- A handi must not be shared with another outlet.

### 6.5 Approval Status

- The revised design document must address all the above points.
- These changes have been requested by the client and are pending review.
- Written client approval is still required before development proceeds beyond the first slice.

## Note

These entries record client clarifications and design review feedback. The design document still requires separate written client approval before development goes beyond the first slice.
