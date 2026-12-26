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

- The revised design and first-slice scope were presented to Zeba Rizvi for review.
- Zeba initially requested the changes listed above.
- The requested changes and assumptions have been recorded in this decision log.
- Written approval for the first slice was subsequently received on 26 December 2026.
- Approval is limited to Companies, Outlets and Login.

### 6.6 First-Slice Design Approval — 26 December 2026

**Source:** Written approval from Zeba Rizvi in LogicVeda Client workspace.

- Zeba Rizvi approved the design for the first implementation slice on 26 December 2026 at 2:49 PM.
- The approval was based on the summary shared in the client workspace. Zeba stated that she had not yet reviewed the document itself.
- The approved first slice is limited to Companies, Outlets and Login.
- The approval does not authorize development beyond the first slice.
- Any work beyond the first slice requires further written client approval.

### 6.7 Client Confirmation and SPOC Acceptance — 26 December 2026

**Source:** Written confirmation from Zeba Rizvi in LogicVeda Client workspace.

Zeba Rizvi confirmed that the team's understanding of all eight clarification points is correct and accepted Saurav Bhandari as the Single Point of Contact (SPOC).

The following points are confirmed:

1. **Handi Collection:** A handi booked at one outlet must be collected from that outlet only.
2. **Banquet Packages:**
   - Silver: 1 biryani, 2 curries, 1 kebab, 2 breads and 1 dessert.
   - Gold: Silver package plus 1 additional kebab and 1 additional dessert.
   - Platinum: Gold package plus galouti and nihari.
3. **Half-Plate Pricing:** "Half avl" means a half plate is available at 60% of the full-plate price, rounded to the nearest Rs 10.
4. **Banquet Guest Count:** For a guest-count range, use the higher number.
5. **Banquet Dates:** Dates without a year belong to the November 2026 to February 2027 wedding season.
6. **Biryani Dum Batches:** Sales must stop when a dum batch is exhausted.
7. **First-Slice Scope:** The first slice covers only Companies, Outlets and Login.
8. **Outlet-Level Isolation:** Outlet data, including Hazratganj handi stock, must remain separate.

**SPOC Confirmation:** Saurav Bhandari is accepted by the client as the Single Point of Contact for project communication.


## Note

These entries record client clarifications, design review feedback, assumptions and approval status.

The first-slice design for Companies, Outlets and Login has received written client approval. Development must remain within this approved scope. No work beyond the first slice may proceed until further written approval is received from the client.
