import type { StaffRole } from "@prisma/client";

// Provisional least-privilege permissions.
// Menu permissions are for the separate future-release branch.

export type Permission =
  | "outlet:read"
  | "outlet:manage"
  | "staff:read"
  | "staff:manage"
  | "menu:read"
  | "menu:manage"
  | "order:create"
  | "order:read"
  | "order:status"
  | "order:void";

export const ALL_PERMISSIONS: readonly Permission[] = [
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
    "menu:read",
    "menu:manage",
      "order:create",
    "order:read",
    "order:status",
    "order:void",
]),

  OUTLET_MANAGER: new Set([
    "outlet:read",
    "staff:read",
    "staff:manage",
    "menu:read",
    "menu:manage",
      "order:create",
    "order:read",
    "order:status",
    "order:void",
]),

  WAITER: new Set([
    "outlet:read",
    "menu:read",
      "order:create",
    "order:read",
]),

  CASHIER: new Set([
    "outlet:read",
    "menu:read",
      "order:create",
    "order:read",
]),

  BANQUET_DESK: new Set([
    "outlet:read",
    "menu:read",
  ]),

  VIEWER: new Set([
    "outlet:read",
    "staff:read",
    "menu:read",
  ]),
};

export function hasPermission(
  role: StaffRole,
  permission: Permission,
): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}
