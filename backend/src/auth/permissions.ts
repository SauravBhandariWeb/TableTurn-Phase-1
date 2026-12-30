import type { StaffRole } from "@prisma/client";

// Provisional least-privilege permissions.
// Station permissions are intentionally excluded from this slice.

export type Permission =
  | "outlet:read"
  | "outlet:manage"
  | "staff:read"
  | "staff:manage";

export const ALL_PERMISSIONS: readonly Permission[] = [
  "outlet:read",
  "outlet:manage",
  "staff:read",
  "staff:manage",
];

export const ROLE_PERMISSIONS: Record<
  StaffRole,
  ReadonlySet<Permission>
> = {
  ADMINISTRATOR: new Set([
    "outlet:read",
    "outlet:manage",
    "staff:read",
    "staff:manage",
  ]),

  OUTLET_MANAGER: new Set([
    "outlet:read",
    "staff:read",
    "staff:manage",
  ]),

  WAITER: new Set([
    "outlet:read",
  ]),

  CASHIER: new Set([
    "outlet:read",
  ]),

  BANQUET_DESK: new Set([
    "outlet:read",
  ]),

  VIEWER: new Set([
    "outlet:read",
    "staff:read",
  ]),
};

export function hasPermission(
  role: StaffRole,
  permission: Permission,
): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}
