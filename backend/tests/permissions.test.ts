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
    "menu:read",
    "menu:manage",
    "order:create",
    "order:read",
    "order:status",
    "order:void",
  ],

  OUTLET_MANAGER: [
    "outlet:read",
    "staff:read",
    "staff:manage",
    "menu:read",
    "menu:manage",
    "order:create",
    "order:read",
    "order:status",
    "order:void",
  ],

  WAITER: [
    "outlet:read",
    "menu:read",
    "order:create",
    "order:read",
  ],

  CASHIER: [
    "outlet:read",
    "menu:read",
    "order:create",
    "order:read",
  ],

  BANQUET_DESK: [
    "outlet:read",
    "menu:read",
  ],

  VIEWER: [
    "outlet:read",
    "staff:read",
    "menu:read",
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
