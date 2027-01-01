import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
} from "../src/lib/auth-crypto";

const app = createApp();
const unique = randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
const password = "TableTurnOrderTestPassword2027!";

const roles = ["ADMINISTRATOR", "OUTLET_MANAGER", "WAITER"] as const;
type TestRole = (typeof roles)[number];

const tokens = new Map<TestRole, string>();
const staffIds: string[] = [];
const orderIds: string[] = [];

let companyId = "";
let foreignCompanyId = "";
let outletId = "";
let foreignOutletId = "";
let outletCode = "";
let menuCode = "";
let tableId = "";
let qrToken = "";

let adminOrderId = "";

before(async () => {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
  const databaseName = decodeURIComponent(
    databaseUrl.pathname.replace(/^\/+/, ""),
  );

  if (
    databaseName !== "tableturn_menu_sandbox" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error(
      "SAFETY BLOCK: Order integration tests only run against tableturn_menu_sandbox on localhost.",
    );
  }

  const company = await prisma.company.create({
    data: {
      name: `Order Test Company ${unique}`,
      slug: `order-test-${unique.toLowerCase()}`,
    },
  });
  companyId = company.id;

  const foreignCompany = await prisma.company.create({
    data: {
      name: `Foreign Order Test Company ${unique}`,
      slug: `foreign-order-test-${unique.toLowerCase()}`,
    },
  });
  foreignCompanyId = foreignCompany.id;

  outletCode = `OT${unique}`;
  menuCode = `OI${unique}`;

  const outlet = await prisma.outlet.create({
    data: {
      companyId,
      name: "Order Test Outlet",
      code: outletCode,
    },
  });
  outletId = outlet.id;

  const foreignOutlet = await prisma.outlet.create({
    data: {
      companyId: foreignCompanyId,
      name: "Foreign Order Test Outlet",
      code: `FO${unique}`,
    },
  });
  foreignOutletId = foreignOutlet.id;

  const station = await prisma.station.create({
    data: {
      companyId,
      outletId,
      name: "Order Test Kitchen",
      code: "MAIN",
    },
  });

  const category = await prisma.menuCategory.create({
    data: {
      companyId,
      code: `CAT${unique}`,
      name: "Order Test Category",
    },
  });

  const menuItem = await prisma.menuItem.create({
    data: {
      companyId,
      categoryId: category.id,
      name: `Order Test Dish ${unique}`,
    },
  });

  const outletMenuItem = await prisma.outletMenuItem.create({
    data: {
      companyId,
      outletId,
      menuItemId: menuItem.id,
      stationId: station.id,
      code: menuCode,
      fullPrice: 200,
      activeRule: "Y",
    },
  });

  await prisma.menuItemPortion.create({
    data: {
      outletMenuItemId: outletMenuItem.id,
      code: "FULL",
      label: "Full Plate",
      price: 200,
      plateDeduction: 1,
      isDefault: true,
      isAvailable: true,
    },
  });

  await prisma.menuTimeSlot.create({
    data: {
      outletMenuItemId: outletMenuItem.id,
      code: "ALL_DAY",
      label: "All Day",
      daysOfWeek: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
      startTime: "00:00",
      endTime: "23:59",
      isAvailable: true,
    },
  });

  const table = await prisma.diningTable.create({
    data: {
      companyId,
      outletId,
      code: "T01",
      name: "Table 01",
    },
  });
  tableId = table.id;

  qrToken = createSessionToken();

  await prisma.tableQrToken.create({
    data: {
      companyId,
      outletId,
      diningTableId: tableId,
      tokenHash: hashSessionToken(qrToken),
    },
  });

  const foreignOrder = await prisma.order.create({
    data: {
      companyId: foreignCompanyId,
      outletId: foreignOutletId,
      source: "COUNTER",
      orderType: "TAKEAWAY",
      subtotal: 100,
      total: 100,
    },
  });
  orderIds.push(foreignOrder.id);

  const passwordHash = await hashPassword(password);

  for (const role of roles) {
    const staff = await prisma.staff.create({
      data: {
        companyId,
        outletId,
        fullName: `Order Test ${role}`,
        loginId: `order-${role.toLowerCase()}-${unique}`,
        passwordHash,
        role,
      },
    });

    staffIds.push(staff.id);

    const token = createSessionToken();

    await prisma.staffSession.create({
      data: {
        staffId: staff.id,
        tokenHash: hashSessionToken(token),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    tokens.set(role, token);
  }
});

after(async () => {
  try {
    const companyIds = [companyId, foreignCompanyId].filter(Boolean);

    if (companyIds.length > 0) {
      await prisma.orderItemChoice.deleteMany({
        where: {
          orderItem: {
            companyId: { in: companyIds },
          },
        },
      });

      await prisma.orderStatusHistory.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.orderItem.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.order.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.tableQrToken.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.diningTable.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      if (staffIds.length > 0) {
        await prisma.staffSession.deleteMany({
          where: { staffId: { in: staffIds } },
        });
      }

      await prisma.staff.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.outletMenuItem.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.menuItem.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.menuCategory.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.station.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.outlet.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.company.deleteMany({
        where: { id: { in: companyIds } },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

function auth(role: TestRole) {
  return {
    Authorization: `Bearer ${tokens.get(role)}`,
  };
}

function staffOrder() {
  return {
    source: "COUNTER",
    orderType: "TAKEAWAY",
    outletCode,
    items: [
      {
        code: menuCode,
        portionCode: "FULL",
        quantity: 2,
      },
    ],
  };
}

test("Order creation rejects unauthenticated staff requests", async () => {
  const response = await request(app)
    .post("/api/v1/orders")
    .send(staffOrder());

  assert.equal(response.status, 401);
});

test("Waiter can create a server-priced order and persist its snapshots", async () => {
  const response = await request(app)
    .post("/api/v1/orders")
    .set(auth("WAITER"))
    .send({
      ...staffOrder(),
      total: 1,
      subtotal: 1,
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.status, "success");
  assert.equal(response.body.order.total, 400);
  assert.equal(response.body.order.subtotal, 400);
  assert.equal(response.body.order.status, "PLACED");
  assert.equal(response.body.order.items.length, 1);
  assert.equal(response.body.order.items[0].itemName, `Order Test Dish ${unique}`);
  assert.equal(response.body.order.items[0].quantity, 2);
  assert.equal(response.body.order.statusHistory.length, 1);

  adminOrderId = response.body.order.id;
  orderIds.push(adminOrderId);
});

test("Staff can retrieve the saved order after creation", async () => {
  assert.ok(adminOrderId);

  const response = await request(app)
    .get(`/api/v1/orders/${adminOrderId}`)
    .set(auth("WAITER"));

  assert.equal(response.status, 200);
  assert.equal(response.body.order.id, adminOrderId);
  assert.equal(response.body.order.total, 400);
});

test("A waiter cannot change order status", async () => {
  const response = await request(app)
    .post(`/api/v1/orders/${adminOrderId}/status`)
    .set(auth("WAITER"))
    .send({ status: "PREPARING" });

  assert.equal(response.status, 403);
});

test("Outlet manager can advance an order through valid statuses", async () => {
  const preparing = await request(app)
    .post(`/api/v1/orders/${adminOrderId}/status`)
    .set(auth("OUTLET_MANAGER"))
    .send({ status: "PREPARING" });

  assert.equal(preparing.status, 200);
  assert.equal(preparing.body.order.status, "PREPARING");
  assert.ok(preparing.body.order.kitchenStartedAt);

  const ready = await request(app)
    .post(`/api/v1/orders/${adminOrderId}/status`)
    .set(auth("OUTLET_MANAGER"))
    .send({ status: "READY" });

  assert.equal(ready.status, 200);
  assert.equal(ready.body.order.status, "READY");

  const served = await request(app)
    .post(`/api/v1/orders/${adminOrderId}/status`)
    .set(auth("OUTLET_MANAGER"))
    .send({ status: "SERVED" });

  assert.equal(served.status, 200);
  assert.equal(served.body.order.status, "SERVED");
  assert.equal(served.body.order.statusHistory.length, 4);
});

test("Invalid order status transitions are rejected", async () => {
  const response = await request(app)
    .post(`/api/v1/orders/${adminOrderId}/status`)
    .set(auth("OUTLET_MANAGER"))
    .send({ status: "PREPARING" });

  assert.equal(response.status, 409);
});

test("Staff cannot retrieve another company's order", async () => {
  const foreignOrderId = orderIds[0];

  const response = await request(app)
    .get(`/api/v1/orders/${foreignOrderId}`)
    .set(auth("ADMINISTRATOR"));

  assert.equal(response.status, 404);
});

test("Table QR token can create an order for its own dining table", async () => {
  const response = await request(app)
    .post("/api/v1/orders")
    .set("X-Table-QR-Token", qrToken)
    .send({
      source: "TABLE_QR",
      orderType: "DINE_IN",
      items: [
        {
          code: menuCode,
          portionCode: "FULL",
          quantity: 1,
        },
      ],
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.order.source, "TABLE_QR");
  assert.equal(response.body.order.orderType, "DINE_IN");
  assert.equal(response.body.order.tableId, tableId);
  assert.equal(response.body.order.tableQrTokenId !== null, true);
  assert.equal(response.body.order.createdByStaffId, null);
  orderIds.push(response.body.order.id);
});

test("Invalid Table QR token is rejected", async () => {
  const response = await request(app)
    .post("/api/v1/orders")
    .set("X-Table-QR-Token", createSessionToken())
    .send({
      source: "TABLE_QR",
      orderType: "DINE_IN",
      items: [
        {
          code: menuCode,
          portionCode: "FULL",
          quantity: 1,
        },
      ],
    });

  assert.equal(response.status, 401);
});

test("A QR order cannot select a different table or outlet", async () => {
  const response = await request(app)
    .post("/api/v1/orders")
    .set("X-Table-QR-Token", qrToken)
    .send({
      source: "TABLE_QR",
      orderType: "DINE_IN",
      tableCode: "OTHER-TABLE",
      outletCode: "OTHER-OUTLET",
      items: [
        {
          code: menuCode,
          portionCode: "FULL",
          quantity: 1,
        },
      ],
    });

  assert.equal(response.status, 400);
});

test("Outlet manager can void an order after kitchen preparation has started", async () => {
  const create = await request(app)
    .post("/api/v1/orders")
    .set(auth("WAITER"))
    .send(staffOrder());

  assert.equal(create.status, 201);
  const id = create.body.order.id;
  orderIds.push(id);

  const preparing = await request(app)
    .post(`/api/v1/orders/${id}/status`)
    .set(auth("OUTLET_MANAGER"))
    .send({ status: "PREPARING" });

  assert.equal(preparing.status, 200);

  const voided = await request(app)
    .post(`/api/v1/orders/${id}/status`)
    .set(auth("OUTLET_MANAGER"))
    .send({ status: "VOIDED", note: "Integration test cancellation" });

  assert.equal(voided.status, 200);
  assert.equal(voided.body.order.status, "VOIDED");
  assert.equal(voided.body.order.statusHistory.length, 3);
});
