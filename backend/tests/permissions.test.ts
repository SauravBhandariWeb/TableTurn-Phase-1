import assert from "node:assert/strict";
import test from "node:test";

import type { StaffRole } from "@prisma/client";

import {
  ALL_PERMISSIONS,
  hasPermission,
  type Permission,
} from "../src/auth/permissions";

const expectedPermissions: Record<
  StaffRole,
  readonly Permission[]
> = {
  ADMINISTRATOR: [
    "outlet:read",
    "outlet:manage",
    "staff:read",
    "staff:manage",
  ],

  OUTLET_MANAGER: [
    "outlet:read",
    "staff:read",
    "staff:manage",
  ],

  WAITER: [
    "outlet:read",
  ],

  CASHIER: [
    "outlet:read",
  ],

  BANQUET_DESK: [
    "outlet:read",
  ],

  VIEWER: [
    "outlet:read",
    "staff:read",
  ],
};

for (const [role, allowed] of Object.entries(expectedPermissions) as [
  StaffRole,
  readonly Permission[],
][]) {
  test(`${role} can perform only its allowed actions`, () => {
    for (const permission of ALL_PERMISSIONS) {
      assert.equal(
        hasPermission(role, permission),
        allowed.includes(permission),
        `${role} permission mismatch: ${permission}`,
      );
    }
  });
}
