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
let token = "";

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

  const staff = await prisma.staff.create({
    data: {
      companyId: companyAId,
      outletId: ownOutletId,
      fullName: "Outlet Test Manager",
      loginId: `manager-${unique}`,
      passwordHash: await hashPassword(password),
      role: "OUTLET_MANAGER",
    },
  });
  staffId = staff.id;

  const login = await request(app)
    .post("/api/v1/auth/login")
    .send({
      companySlug: companyA.slug,
      loginId: staff.loginId,
      password,
    });

  assert.equal(login.status, 200);
  token = login.body.data.token;
});

after(async () => {
  try {
    if (staffId) {
      await prisma.staff.deleteMany({
        where: { id: staffId },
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
