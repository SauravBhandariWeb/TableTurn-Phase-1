import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app";

test("GET /api/v1/outlets returns all 3 client outlets and 5 kitchen stations each", async () => {
  const app = createApp();
  const res = await request(app).get("/api/v1/outlets");

  assert.equal(res.status, 200);
  assert.equal(res.body.status, "success");
  assert.equal(res.body.outlets.length, 3);
  assert.deepEqual(
    res.body.outlets.map((o: { code: string }) => o.code),
    ["AMINABAD", "HAZRATGANJ", "GOMTINAGAR"],
  );
  for (const outlet of res.body.outlets) {
    assert.equal(outlet.stations.length, 5);
  }
});

test("GET /api/v1/menu loads all 63 unique menu items from client Excel file", async () => {
  const app = createApp();
  const res = await request(app).get("/api/v1/menu");

  assert.equal(res.status, 200);
  assert.equal(res.body.status, "success");
  assert.equal(res.body.total, 63);
});

test("Verify Item 1 (ND523 Mutton Korma - Hazratganj) and outlet-specific price/station differences", async () => {
  const app = createApp();

  const hazratganj = await request(app).get("/api/v1/menu/ND523");
  assert.equal(hazratganj.status, 200);
  assert.equal(hazratganj.body.item.dishName, "Mutton Korma");
  assert.equal(hazratganj.body.item.outletCode, "HAZRATGANJ");
  assert.equal(hazratganj.body.item.fullPrice, 360);
  assert.equal(hazratganj.body.item.halfPrice, 220);
  assert.equal(hazratganj.body.item.kitchenName, "Main");

  const aminabad = await request(app).get("/api/v1/menu/ND522");
  assert.equal(aminabad.status, 200);
  assert.equal(aminabad.body.item.outletCode, "AMINABAD");
  assert.equal(aminabad.body.item.fullPrice, 360);
  assert.equal(aminabad.body.item.kitchenName, "Sweet");

  const gomtiNagar = await request(app).get("/api/v1/menu/ND524");
  assert.equal(gomtiNagar.status, 200);
  assert.equal(gomtiNagar.body.item.outletCode, "GOMTINAGAR");
  assert.equal(gomtiNagar.body.item.fullPrice, 390);
  assert.equal(gomtiNagar.body.item.isHalfAvailable, false);
  assert.equal(gomtiNagar.body.item.kitchenName, "Dum");
});

test("Verify Item 2 (ND525 Nihari - Aminabad) time slot availability and kitchen station", async () => {
  const app = createApp();

  // Available on Friday 09:00
  const friMorning = await request(app).get("/api/v1/outlets/AMINABAD/menu?day=FRI&time=09:00&search=ND525");
  assert.equal(friMorning.status, 200);
  assert.equal(friMorning.body.items.length, 1);
  assert.equal(friMorning.body.items[0].dishName, "Nihari");
  assert.equal(friMorning.body.items[0].fullPrice, 380);
  assert.equal(friMorning.body.items[0].halfPrice, 230);
  assert.equal(friMorning.body.items[0].kitchenName, "Tawa");
  assert.equal(friMorning.body.items[0].isAvailableForSlot, true);

  // Unavailable on Monday 09:00
  const monMorning = await request(app).get("/api/v1/outlets/AMINABAD/menu?day=MON&time=09:00&search=ND525");
  assert.equal(monMorning.status, 200);
  assert.equal(monMorning.body.items[0].isAvailableForSlot, false);

  // Unavailable on Friday 20:00 (evening)
  const friEvening = await request(app).get("/api/v1/outlets/AMINABAD/menu?day=FRI&time=20:00&search=ND525");
  assert.equal(friEvening.status, 200);
  assert.equal(friEvening.body.items[0].isAvailableForSlot, false);
});

test("Verify Item 3 (ND529 Paya - Gomti Nagar) Friday-only rule and half-avl Item 4 (ND559)", async () => {
  const app = createApp();

  const payaFri = await request(app).get("/api/v1/outlets/GOMTINAGAR/menu?day=FRI&time=13:00&search=ND529");
  assert.equal(payaFri.status, 200);
  assert.equal(payaFri.body.items[0].dishName, "Paya");
  assert.equal(payaFri.body.items[0].fullPrice, 330);
  assert.equal(payaFri.body.items[0].halfPrice, 200);
  assert.equal(payaFri.body.items[0].kitchenName, "Sweet");
  assert.equal(payaFri.body.items[0].isAvailableForSlot, true);

  const payaSun = await request(app).get("/api/v1/outlets/GOMTINAGAR/menu?day=SUN&time=09:00&search=ND529");
  assert.equal(payaSun.status, 200);
  assert.equal(payaSun.body.items[0].isAvailableForSlot, false);

  // ND559 Mutton Biryani Handi (5 kg) at Hazratganj: 4600 full, "half avl" -> 60% = 2760, Dum
  const handi = await request(app).get("/api/v1/menu/ND559");
  assert.equal(handi.status, 200);
  assert.equal(handi.body.item.dishName, "Mutton Biryani Handi (5 kg)");
  assert.equal(handi.body.item.fullPrice, 4600);
  assert.equal(handi.body.item.halfPrice, 2760);
  assert.equal(handi.body.item.isHalfInferred, true);
  assert.equal(handi.body.item.kitchenName, "Dum");
});

test("POST /api/v1/orders/preview computes server-side prices, choices, portions, and station routing", async () => {
  const app = createApp();

  const res = await request(app)
    .post("/api/v1/orders/preview")
    .send({
      outletCode: "HAZRATGANJ",
      day: "FRI",
      time: "20:00",
      items: [
        {
          code: "ND523",
          portionCode: "HALF",
          quantity: 2,
          choices: [{ groupName: "Spice Level", optionNames: ["Spicy"] }],
        },
        {
          code: "ND505",
          portionCode: "FULL",
          quantity: 1,
          choices: [{ groupName: "Spice Level", optionNames: ["Medium (Standard)"] }],
        },
      ],
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.preview.subtotal, 220 * 2 + 300);
  assert.equal(res.body.preview.totalPlateDeduction, 2.2);
  assert.equal(res.body.preview.lines[0].kitchenName, "Main");
  assert.equal(res.body.preview.lines[1].kitchenName, "Sweet");
});

test("PATCH /api/v1/menu/:code updates time-slot price override and availability", async () => {
  const app = createApp();

  const patchRes = await request(app)
    .patch("/api/v1/menu/ND542")
    .send({ timeSlotCode: "DINNER", timeSlotPriceOverride: 35 });

  assert.equal(patchRes.status, 200);

  const dinnerCheck = await request(app).get("/api/v1/outlets/HAZRATGANJ/menu?day=FRI&time=20:00&search=ND542");
  assert.equal(dinnerCheck.status, 200);
  assert.equal(dinnerCheck.body.items[0].effectiveFullPrice, 35);

  const lunchCheck = await request(app).get("/api/v1/outlets/HAZRATGANJ/menu?day=FRI&time=13:00&search=ND542");
  assert.equal(lunchCheck.status, 200);
  assert.equal(lunchCheck.body.items[0].effectiveFullPrice, 30);

  // Restore original priceOverride
  await request(app).patch("/api/v1/menu/ND542").send({ timeSlotCode: "DINNER", timeSlotPriceOverride: null });
});
