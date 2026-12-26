import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app";

test("GET /health returns success status and expected payload", async () => {
  const app = createApp();
  const response = await request(app).get("/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "success");
  assert.equal(response.body.message, "TableTurn API is running");
  assert.equal(response.body.service, "tableturn-backend");
  assert.equal(response.body.version, "1.0.0");
  assert.equal(typeof response.body.timestamp, "string");
  assert.ok(!Number.isNaN(Date.parse(response.body.timestamp)));
});

test("GET /api/v1/health returns success status", async () => {
  const app = createApp();
  const response = await request(app).get("/api/v1/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "success");
  assert.equal(response.body.message, "TableTurn API is running");
  assert.equal(typeof response.body.timestamp, "string");
});

test("unknown route returns 404 JSON", async () => {
  const app = createApp();
  const response = await request(app).get("/api/v1/does-not-exist");

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { status: "error", error: "Not found" });
});
