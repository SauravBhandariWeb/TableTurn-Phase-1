import assert from "node:assert/strict";
import test from "node:test";

import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  hashSessionToken,
} from "../src/lib/auth-crypto";

test("password hashing verifies the correct password", async () => {
  const password = "TableTurnSecurePassword2026!";
  const storedHash = await hashPassword(password);

  assert.notEqual(storedHash, password);
  assert.equal(await verifyPassword(password, storedHash), true);
});

test("password verification rejects an incorrect password", async () => {
  const storedHash = await hashPassword("TableTurnSecurePassword2026!");

  assert.equal(
    await verifyPassword("WrongPassword2026!", storedHash),
    false,
  );
});

test("password hashing rejects passwords shorter than 12 characters", async () => {
  await assert.rejects(
    () => hashPassword("short"),
    /at least 12 characters/,
  );
});

test("session tokens are random and stored as hashes", () => {
  const firstToken = createSessionToken();
  const secondToken = createSessionToken();

  assert.notEqual(firstToken, secondToken);
  assert.notEqual(hashSessionToken(firstToken), firstToken);
  assert.equal(hashSessionToken(firstToken).length, 64);
});
