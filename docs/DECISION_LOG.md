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

### 6.8 Import and Load-Testing Clarifications — 26 December 2026

**Source:** Written responses from Zeba Rizvi in LogicVeda Client workspace.

#### 6.8.1 Section 10 Load Testing

- The client confirmed that the Friday-night Aminabad workload of approximately 500 covers should be used as the test target.
- The client did not prescribe a test duration or peak order rate.
- The following figures are team-selected assumptions for the initial load-test profile:
  - Test duration: 4 hours.
  - Total workload: approximately 500 covers.
  - Peak order rate: 5 order submissions per minute, sustained for 15 minutes.
- These duration and order-rate figures are project assumptions, not client-prescribed or client-approved service-level commitments.

#### 6.8.2 Import Exception Policy

- Ambiguous or incomplete rows must be held for clarification.
- Every such row must be included in the import report.
- Rows must not be guessed or silently dropped.

#### 6.8.3 Duplicate Menu Codes

- Menu records must be matched using the combination of outlet and menu code.
- Exact duplicate rows must be imported only once.
- Conflicting duplicate rows must be held for manual review.
- Existing records must not be overwritten by conflicting rows.

#### 6.8.4 Advance Values

- The value "paid" means that the banquet booking is paid in full.
- A blank advance value means missing information.
- Blank advance values must be held for clarification, not treated as zero.

#### 6.8.5 Import Report Format

The client requires both report formats:

- Excel/CSV format.
- PDF format.

**Implementation boundary:** These clarifications are recorded for the relevant future implementation and data-loading stages. They do not expand the currently approved first slice of Companies, Outlets and Login.

### 6.9 Final Client Confirmation — 26 December 2026, 3:41 PM

**Source:** Written confirmation from Zeba Rizvi in LogicVeda Client workspace.

- Zeba confirmed that the eight clarification points and five additional answers have been recorded and are agreed.
- Zeba confirmed that the first-slice scope of Companies, Outlets and Login is agreed.
- Zeba stated that she had nothing further to add at this stage.
- This confirmation does not expand the approved first-slice implementation scope.
- Any development beyond the first slice still requires further written approval.

## Note

These entries record client clarifications, design review feedback, assumptions and approval status.

The first-slice design for Companies, Outlets and Login has received written client approval. Development must remain within this approved scope. No work beyond the first slice may proceed until further written approval is received from the client.

## Future Change Requests – 30 December 2026

### 1. Online Banquet Calendar

- Requested by: Sajid Rizvi
- Request: Add an online banquet calendar allowing customers to view venue availability and book venues themselves.
- Decision: Deferred to a future release.
- Current arrangement: The banquet desk will continue handling bookings.
- Scope impact: Requires an online calendar, venue availability management, customer booking functionality and booking management.
- Reason: Protect the approved first-release scope and delivery timeline (Companies, Outlets and Login).
- Revisit: After completion of the first release.
- Status: Future request only. Not approved for current implementation.

### 2. Friday Nihari Advance Reservation

- Requested by: Zeba Rizvi
- Request: Allow customers to reserve a table for Friday Nihari one week in advance, with the required Nihari quantity kept aside.
- Preliminary estimated effort: Approximately 5 person-days.
- Risks: Stock conflicts with regular counter sales, over-reservation, cancellation handling and incorrect availability.
- Scope impact: No approved first-slice features will be removed. Including the feature would require additional development time.
- Decision: Deferred to a future release.
- Reason: Protect the approved first-slice scope (Companies, Outlets and Login) and delivery timeline.
- Client confirmation: Zeba Rizvi accepted the recommendation to defer.
- Status: Not approved for current implementation.

---

## Production Database and Hosting — 31 December 2026

**Source:** Written confirmation from Zeba Rizvi.

### Client Confirmation

- The production hosting budget has not yet been decided.
- The cloud hosting provider has not yet been selected.
- No paid production resources are approved at this stage.
- Development must continue using the existing local PostgreSQL setup.
- No production database or hosting may be provisioned until written confirmation is received from the client.

### Implementation Impact

- Continue local backend and frontend development using the existing PostgreSQL setup.
- Do not purchase or provision paid production database or hosting resources.
- Do not configure production infrastructure without written client approval.
- Revisit the production deployment plan after the client confirms the hosting provider and budget.

**Status:** Production database and hosting approval pending.

**Next Action:** Obtain written confirmation from Zeba Rizvi before provisioning production infrastructure.

## Menu Management Scope Decision — 31 December 2026

**Source:** Written confirmation from Zeba Rizvi in the LogicVeda Client workspace.

### Client Confirmation

- Menu Management is not approved for the current release.
- Menu Management must not be integrated or deployed with the Companies, Outlets and Login scope.
- The existing approved first-slice scope remains unchanged:
  - Companies
  - Outlets
  - Login and Authentication
- Additional Menu Management work must remain separate from the release branch.
- No integration or deployment of Menu Management is permitted until written approval is received from the client.

### Implementation Impact

- Continue development only within the approved Companies, Outlets and Login scope.
- Preserve the additional Menu Management implementation separately.
- Do not apply its Prisma migrations or add its APIs and frontend components to the current release.
- Revisit Menu Management only after receiving written client approval.

**Status:** Deferred to a future release. Not approved for current implementation.

**Next Action:** Continue the approved first-slice development and obtain written approval before integrating Menu Management.
