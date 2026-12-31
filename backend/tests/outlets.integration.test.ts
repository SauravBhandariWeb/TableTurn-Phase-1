import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth-crypto";

const app = createApp();
const unique = randomUUID();
const password = "TableTurnOutletAccessTest2026!";

let companyAId = "";
let companyBId = "";
let ownOutletId = "";
let secondOutletId = "";
let foreignOutletId = "";
let staffId = "";
let adminStaffId = "";
let token = "";
let adminToken = "";
let createdOutletId = "";

before(async () => {
  const companyA = await prisma.company.create({
    data: {
      name: "Outlet Test Company A",
      slug: `outlet-test-a-${unique}`,
    },
  });
  companyAId = companyA.id;

  const companyB = await prisma.company.create({
    data: {
      name: "Outlet Test Company B",
      slug: `outlet-test-b-${unique}`,
    },
  });
  companyBId = companyB.id;

  const ownOutlet = await prisma.outlet.create({
    data: {
      companyId: companyAId,
      name: "Assigned Test Outlet",
      code: "ASSIGNED",
    },
  });
  ownOutletId = ownOutlet.id;

  const secondOutlet = await prisma.outlet.create({
    data: {
      companyId: companyAId,
      name: "Other Test Outlet",
      code: "OTHER",
    },
  });
  secondOutletId = secondOutlet.id;

  const foreignOutlet = await prisma.outlet.create({
    data: {
      companyId: companyBId,
      name: "Foreign Test Outlet",
      code: "FOREIGN",
    },
  });
  foreignOutletId = foreignOutlet.id;

  const passwordHash = await hashPassword(password);

  const staff = await prisma.staff.create({
    data: {
      companyId: companyAId,
      outletId: ownOutletId,
      fullName: "Outlet Test Manager",
      loginId: `manager-${unique}`,
      passwordHash,
      role: "OUTLET_MANAGER",
    },
  });
  staffId = staff.id;

  const admin = await prisma.staff.create({
    data: {
      companyId: companyAId,
      outletId: null,
      fullName: "Outlet Test Administrator",
      loginId: `admin-${unique}`,
      passwordHash,
      role: "ADMINISTRATOR",
    },
  });
  adminStaffId = admin.id;

  const login = await request(app)
    .post("/api/v1/auth/login")
    .send({
      companySlug: companyA.slug,
      loginId: staff.loginId,
      password,
    });

  assert.equal(login.status, 200);
  token = login.body.data.token;

  const adminLogin = await request(app)
    .post("/api/v1/auth/login")
    .send({
      companySlug: companyA.slug,
      loginId: admin.loginId,
      password,
    });

  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.data.token;
});

after(async () => {
  try {
    const staffIds = [staffId, adminStaffId].filter(Boolean);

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

// Existing outlet access tests

test("staff can access their assigned outlet", async () => {
  const response = await request(app)
    .get(`/api/v1/outlets/${ownOutletId}`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.data.id, ownOutletId);
  assert.equal(response.body.data.companyId, companyAId);
});

test("staff cannot access another outlet in their company", async () => {
  const response = await request(app)
    .get(`/api/v1/outlets/${secondOutletId}`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 404);
});

test("staff cannot access an outlet belonging to another company", async () => {
  const response = await request(app)
    .get(`/api/v1/outlets/${foreignOutletId}`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 404);
  assert.equal(response.body.message, "Outlet not found");
});

test("outlet endpoint rejects unauthenticated requests", async () => {
  const response = await request(app)
    .get(`/api/v1/outlets/${ownOutletId}`);

  assert.equal(response.status, 401);
});

// Outlet listing tests

test("outlet manager sees only their assigned outlet in the list", async () => {
  const response = await request(app)
    .get("/api/v1/outlets")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].id, ownOutletId);
});

test("administrator lists all outlets belonging to their company only", async () => {
  const response = await request(app)
    .get("/api/v1/outlets")
    .set("Authorization", `Bearer ${adminToken}`);

  assert.equal(response.status, 200);

  const outletIds: string[] = response.body.data.map(
    (outlet: { id: string }) => outlet.id,
  );

  assert.deepEqual(
    outletIds.sort(),
    [ownOutletId, secondOutletId].sort(),
  );

  assert.ok(
    response.body.data.every(
      (outlet: { companyId: string }) => outlet.companyId === companyAId,
    ),
  );

  assert.ok(!outletIds.includes(foreignOutletId));
});

test("outlet list rejects unauthenticated requests", async () => {
  const response = await request(app)
    .get("/api/v1/outlets");

  assert.equal(response.status, 401);
});

// Outlet creation tests

test("administrator can create an outlet inside their own company", async () => {
  const response = await request(app)
    .post("/api/v1/outlets")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "New Test Outlet",
      code: "  fresh-north  ",
      companyId: companyBId,
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.data.name, "New Test Outlet");
  assert.equal(response.body.data.code, "FRESH-NORTH");

  // The request cannot override the authenticated company.
  assert.equal(response.body.data.companyId, companyAId);

  createdOutletId = response.body.data.id;

  // Verify that the newly created outlet appears in the administrator's list.
  const listResponse = await request(app)
    .get("/api/v1/outlets")
    .set("Authorization", `Bearer ${adminToken}`);

  assert.equal(listResponse.status, 200);

  const listedOutletIds: string[] = listResponse.body.data.map(
    (outlet: { id: string }) => outlet.id,
  );

  assert.ok(listedOutletIds.includes(createdOutletId));
});

test("administrator cannot create an outlet with a duplicate company code", async () => {
  const response = await request(app)
    .post("/api/v1/outlets")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Duplicate Test Outlet",
      code: "fresh-north",
    });

  assert.equal(response.status, 409);
  assert.equal(
    response.body.message,
    "Outlet code already exists in this company",
  );
});

test("outlet manager cannot create an outlet", async () => {
  const response = await request(app)
    .post("/api/v1/outlets")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Unauthorized Test Outlet",
      code: "UNAUTHORIZED",
    });

  assert.equal(response.status, 403);
});

test("outlet creation rejects unauthenticated requests", async () => {
  const response = await request(app)
    .post("/api/v1/outlets")
    .send({
      name: "Unauthenticated Test Outlet",
      code: "NOAUTH",
    });

  assert.equal(response.status, 401);
});

test("administrator cannot access an outlet belonging to another company", async () => {
  const response = await request(app)
    .get(`/api/v1/outlets/${foreignOutletId}`)
    .set("Authorization", `Bearer ${adminToken}`);

  assert.equal(response.status, 404);
  assert.equal(response.body.message, "Outlet not found");
});
