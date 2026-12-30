import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import request from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import {
  hashPassword,
  hashSessionToken,
} from "../src/lib/auth-crypto";

const app = createApp();
const unique = randomUUID();
const password = "TableTurnIntegrationPassword2026!";

let companyId = "";
let companySlug = "";
let loginId = "";
let staffId = "";
let sessionToken = "";

before(async () => {
  const company = await prisma.company.create({
    data: {
      name: "Authentication Integration Test",
      slug: `auth-test-${unique}`,
    },
  });

  companyId = company.id;
  companySlug = company.slug;
  loginId = `admin-${unique}`;

  const staff = await prisma.staff.create({
    data: {
      companyId,
      fullName: "Integration Test Administrator",
      loginId,
      passwordHash: await hashPassword(password),
      role: "ADMINISTRATOR",
    },
  });

  staffId = staff.id;
});

after(async () => {
  try {
    if (staffId) {
      await prisma.staff.deleteMany({
        where: { id: staffId },
      });
    }

    if (companyId) {
      await prisma.company.deleteMany({
        where: { id: companyId },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test("login rejects missing credentials", async () => {
  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({});

  assert.equal(response.status, 400);
});

test("login rejects an incorrect password", async () => {
  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({
      companySlug,
      loginId,
      password: "WrongIntegrationPassword2026!",
    });

  assert.equal(response.status, 401);
});

test("login creates a database-backed session", async () => {
  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({ companySlug, loginId, password });

  assert.equal(response.status, 200);

  sessionToken = response.body.data.token;

  assert.equal(typeof sessionToken, "string");
  assert.equal(response.body.data.staff.role, "ADMINISTRATOR");
  assert.equal(response.body.data.staff.companyId, companyId);

  const session = await prisma.staffSession.findUnique({
    where: { tokenHash: hashSessionToken(sessionToken) },
  });

  assert.ok(session);
  assert.equal(session.staffId, staffId);
  assert.equal(session.revokedAt, null);
});

test("me rejects requests without a token", async () => {
  const response = await request(app)
    .get("/api/v1/auth/me");

  assert.equal(response.status, 401);
});

test("me returns authenticated staff context", async () => {
  const response = await request(app)
    .get("/api/v1/auth/me")
    .set("Authorization", `Bearer ${sessionToken}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.data.staffId, staffId);
  assert.equal(response.body.data.companyId, companyId);
});

test("logout revokes the current session", async () => {
  const response = await request(app)
    .post("/api/v1/auth/logout")
    .set("Authorization", `Bearer ${sessionToken}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.message, "Logged out successfully");

  const session = await prisma.staffSession.findUnique({
    where: { tokenHash: hashSessionToken(sessionToken) },
  });

  assert.ok(session?.revokedAt);
});

test("revoked session cannot access me", async () => {
  const response = await request(app)
    .get("/api/v1/auth/me")
    .set("Authorization", `Bearer ${sessionToken}`);

  assert.equal(response.status, 401);
});
