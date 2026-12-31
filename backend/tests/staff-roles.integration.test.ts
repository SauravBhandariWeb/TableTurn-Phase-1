import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth-crypto";

const app = createApp();
const unique = randomUUID();
const password = "TableTurnRoleIntegration2026!";

const roles = [
  "ADMINISTRATOR",
  "OUTLET_MANAGER",
  "WAITER",
  "CASHIER",
  "BANQUET_DESK",
  "VIEWER",
] as const;

type TestRole = (typeof roles)[number];

const tokens = new Map<TestRole, string>();
const staffIds: string[] = [];

let companyId = "";
let outletId = "";

before(async () => {
  const company = await prisma.company.create({
    data: {
      name: "Six Role Integration Test",
      slug: `six-role-${unique}`,
    },
  });

  companyId = company.id;

  const outlet = await prisma.outlet.create({
    data: {
      companyId,
      name: "Six Role Test Outlet",
      code: `ROLE-${unique.slice(0, 8)}`,
    },
  });

  outletId = outlet.id;

  const passwordHash = await hashPassword(password);

  for (const role of roles) {
    const staff = await prisma.staff.create({
      data: {
        companyId,
        outletId: role === "ADMINISTRATOR" ? null : outletId,
        fullName: `${role} Test`,
        loginId: `${role.toLowerCase()}-${unique}`,
        passwordHash,
        role,
      },
    });

    staffIds.push(staff.id);

    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        companySlug: company.slug,
        loginId: staff.loginId,
        password,
      });

    assert.equal(response.status, 200);
    tokens.set(role, response.body.data.token);
  }
});

after(async () => {
  try {
    if (staffIds.length > 0) {
      await prisma.staff.deleteMany({
        where: { id: { in: staffIds } },
      });
    }

    if (companyId) {
      await prisma.outlet.deleteMany({
        where: { companyId },
      });

      await prisma.company.deleteMany({
        where: { id: companyId },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

for (const role of roles) {
  test(`${role} actual API staff-list permission`, async () => {
    const response = await request(app)
      .get("/api/v1/staff")
      .set("Authorization", `Bearer ${tokens.get(role)}`);

    const expected = [
      "ADMINISTRATOR",
      "OUTLET_MANAGER",
      "VIEWER",
    ].includes(role) ? 200 : 403;

    assert.equal(response.status, expected);
  });
}

for (const role of roles) {
  test(`${role} actual API staff-create permission`, async () => {
    const response = await request(app)
      .post("/api/v1/staff")
      .set("Authorization", `Bearer ${tokens.get(role)}`)
      .send({
        fullName: `Created By ${role}`,
        loginId: `created-${role.toLowerCase()}-${unique}`,
        password,
        role: "WAITER",
        outletId,
      });

    const expected = [
      "ADMINISTRATOR",
      "OUTLET_MANAGER",
    ].includes(role) ? 201 : 403;

    assert.equal(response.status, expected);

    if (response.status === 201) {
      staffIds.push(response.body.data.id);
      assert.ok(!("passwordHash" in response.body.data));
    }
  });
}
