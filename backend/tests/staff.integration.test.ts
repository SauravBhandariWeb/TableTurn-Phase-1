import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth-crypto";

const app = createApp();
const unique = randomUUID();
const password = "TableTurnStaffIntegration2026!";

let companyAId = "";
let companyBId = "";
let outletA1Id = "";
let outletA2Id = "";
let outletBId = "";

let adminToken = "";
let managerToken = "";
let waiterToken = "";

const staffIds: string[] = [];

async function createTestStaff(
  companyId: string,
  outletId: string | null,
  name: string,
  loginId: string,
  role: "ADMINISTRATOR" | "OUTLET_MANAGER" | "WAITER" | "VIEWER",
) {
  const staff = await prisma.staff.create({
    data: {
      companyId,
      outletId,
      fullName: name,
      loginId,
      passwordHash: await hashPassword(password),
      role,
    },
  });

  staffIds.push(staff.id);
  return staff;
}

async function login(companySlug: string, loginId: string) {
  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({
      companySlug,
      loginId,
      password,
    });

  assert.equal(response.status, 200);
  return response.body.data.token as string;
}

before(async () => {
  const companyA = await prisma.company.create({
    data: {
      name: "Staff Test Company A",
      slug: `staff-test-a-${unique}`,
    },
  });
  companyAId = companyA.id;

  const companyB = await prisma.company.create({
    data: {
      name: "Staff Test Company B",
      slug: `staff-test-b-${unique}`,
    },
  });
  companyBId = companyB.id;

  const outletA1 = await prisma.outlet.create({
    data: {
      companyId: companyAId,
      name: "Company A Outlet One",
      code: "STAFF-A1",
    },
  });
  outletA1Id = outletA1.id;

  const outletA2 = await prisma.outlet.create({
    data: {
      companyId: companyAId,
      name: "Company A Outlet Two",
      code: "STAFF-A2",
    },
  });
  outletA2Id = outletA2.id;

  const outletB = await prisma.outlet.create({
    data: {
      companyId: companyBId,
      name: "Company B Outlet",
      code: "STAFF-B1",
    },
  });
  outletBId = outletB.id;

  const admin = await createTestStaff(
    companyAId,
    null,
    "Test Administrator",
    `admin-${unique}`,
    "ADMINISTRATOR",
  );

  await createTestStaff(
    companyAId,
    outletA1Id,
    "Test Manager",
    `manager-${unique}`,
    "OUTLET_MANAGER",
  );

  await createTestStaff(
    companyAId,
    outletA1Id,
    "Test Waiter One",
    `waiter-a1-${unique}`,
    "WAITER",
  );

  await createTestStaff(
    companyAId,
    outletA2Id,
    "Test Waiter Two",
    `waiter-a2-${unique}`,
    "WAITER",
  );

  await createTestStaff(
    companyBId,
    outletBId,
    "Foreign Company Viewer",
    `viewer-b-${unique}`,
    "VIEWER",
  );

  adminToken = await login(
    `staff-test-a-${unique}`,
    admin.loginId,
  );

  managerToken = await login(
    `staff-test-a-${unique}`,
    `manager-${unique}`,
  );

  waiterToken = await login(
    `staff-test-a-${unique}`,
    `waiter-a1-${unique}`,
  );
});

after(async () => {
  try {
    if (staffIds.length > 0) {
      await prisma.staff.deleteMany({
        where: { id: { in: staffIds } },
      });
    }

    const companyIds = [companyAId, companyBId].filter(Boolean);

    if (companyIds.length > 0) {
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

test("administrator lists staff from their company only", async () => {
  const response = await request(app)
    .get("/api/v1/staff")
    .set("Authorization", `Bearer ${adminToken}`);

  assert.equal(response.status, 200);
  assert.ok(response.body.data.length >= 4);

  assert.ok(
    response.body.data.every(
      (staff: { companyId: string }) =>
        staff.companyId === companyAId,
    ),
  );

  assert.ok(
    response.body.data.every(
      (staff: { passwordHash?: string }) =>
        !("passwordHash" in staff),
    ),
  );
});

test("outlet manager sees only assigned outlet staff", async () => {
  const response = await request(app)
    .get("/api/v1/staff")
    .set("Authorization", `Bearer ${managerToken}`);

  assert.equal(response.status, 200);
  assert.ok(response.body.data.length >= 2);

  assert.ok(
    response.body.data.every(
      (staff: { outletId: string | null }) =>
        staff.outletId === outletA1Id,
    ),
  );
});

test("waiter cannot list staff", async () => {
  const response = await request(app)
    .get("/api/v1/staff")
    .set("Authorization", `Bearer ${waiterToken}`);

  assert.equal(response.status, 403);
});

test("unauthenticated request cannot list staff", async () => {
  const response = await request(app)
    .get("/api/v1/staff");

  assert.equal(response.status, 401);
});

test("outlet manager can create staff in assigned outlet", async () => {
  const response = await request(app)
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({
      fullName: "New Test Waiter",
      loginId: `new-waiter-${unique}`,
      password,
      role: "WAITER",
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.data.companyId, companyAId);
  assert.equal(response.body.data.outletId, outletA1Id);

  assert.ok(!("passwordHash" in response.body.data));
  staffIds.push(response.body.data.id);
});

test("outlet manager cannot assign staff to another outlet", async () => {
  const response = await request(app)
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({
      fullName: "Invalid Outlet Staff",
      loginId: `invalid-outlet-${unique}`,
      password,
      role: "WAITER",
      outletId: outletA2Id,
    });

  assert.equal(response.status, 404);
});

test("outlet manager cannot create an administrator", async () => {
  const response = await request(app)
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({
      fullName: "Unauthorized Administrator",
      loginId: `unauthorized-admin-${unique}`,
      password,
      role: "ADMINISTRATOR",
    });

  assert.equal(response.status, 403);
});

test("administrator cannot assign staff to another company's outlet", async () => {
  const response = await request(app)
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      fullName: "Foreign Outlet Staff",
      loginId: `foreign-staff-${unique}`,
      password,
      role: "WAITER",
      outletId: outletBId,
    });

  assert.equal(response.status, 404);
});

test("duplicate login ID within a company is rejected", async () => {
  const loginId = `duplicate-${unique}`;

  const first = await request(app)
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      fullName: "Duplicate Test One",
      loginId,
      password,
      role: "WAITER",
      outletId: outletA1Id,
    });

  assert.equal(first.status, 201);
  staffIds.push(first.body.data.id);

  const second = await request(app)
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      fullName: "Duplicate Test Two",
      loginId,
      password,
      role: "WAITER",
      outletId: outletA1Id,
    });

  assert.equal(second.status, 409);
});
