import type {
  OrderSource,
  OrderStatus,
  OrderType,
  Prisma,
} from "@prisma/client";

import { hasPermission } from "../auth/permissions";
import type { AuthContext } from "../middleware/authenticate";
import { hashSessionToken } from "../lib/auth-crypto";
import { prisma } from "../lib/prisma";
import {
  menuService,
  type OrderPreviewInput,
} from "./menuService";

const orderInclude = {
  items: {
    include: {
      choices: true,
    },
  },
  statusHistory: {
    orderBy: {
      changedAt: "asc",
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithDetails = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

export class OrderServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "OrderServiceError";
  }
}

export interface CreateOrderInput {
  source: OrderSource;
  orderType: OrderType;
  outletCode?: string;
  tableCode?: string;
  notes?: string;
  items: OrderPreviewInput["items"];
}

interface OrderOrigin {
  companyId: string;
  outletId: string;
  outletCode: string;
  createdByStaffId: string | null;
  tableId: string | null;
  tableQrTokenId: string | null;
}

function serializeOrder(order: OrderWithDetails) {
  return {
    ...order,
    items: order.items.map((item) => ({
      ...item,
      plateDeduction: Number(item.plateDeduction),
    })),
  };
}

function currentIndiaDayAndTime(): {
  day: string;
  time: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const days: Record<string, string> = {
    Mon: "MON",
    Tue: "TUE",
    Wed: "WED",
    Thu: "THU",
    Fri: "FRI",
    Sat: "SAT",
    Sun: "SUN",
  };

  const weekday = get("weekday");
  const hour = get("hour");
  const minute = get("minute");

  if (!days[weekday] || !/^\d{2}$/.test(hour) || !/^\d{2}$/.test(minute)) {
    throw new OrderServiceError(500, "Could not resolve outlet business time");
  }

  return {
    day: days[weekday],
    time: `${hour}:${minute}`,
  };
}

async function resolveActiveOutlet(
  companyId: string,
  assignedOutletId: string | null,
  requestedOutletCode?: string,
) {
  if (!assignedOutletId && !requestedOutletCode?.trim()) {
    throw new OrderServiceError(
      400,
      "An outlet code is required for company-wide staff",
    );
  }

  const normalizedCode = requestedOutletCode?.trim().toUpperCase();

  const outlet = await prisma.outlet.findFirst({
    where: {
      companyId,
      isActive: true,
      ...(assignedOutletId ? { id: assignedOutletId } : {}),
      ...(normalizedCode ? { code: normalizedCode } : {}),
    },
    select: {
      id: true,
      companyId: true,
      code: true,
      name: true,
    },
  });

  if (!outlet) {
    throw new OrderServiceError(404, "Outlet not found");
  }

  return outlet;
}

async function buildItemSnapshots(
  companyId: string,
  outletId: string,
  preview: Awaited<ReturnType<typeof menuService.previewOrder>>,
) {
  const codes = [...new Set(preview.lines.map((line) => line.code))];

  const menuRows = await prisma.outletMenuItem.findMany({
    where: {
      companyId,
      outletId,
      code: {
        in: codes,
      },
      isActive: true,
    },
    include: {
      station: true,
      menuItem: {
        include: {
          choiceGroups: {
            include: {
              options: true,
            },
          },
        },
      },
    },
  });

  const menuByCode = new Map(menuRows.map((row) => [row.code, row]));

  return preview.lines.map((line) => {
    const menuRow = menuByCode.get(line.code);

    if (!menuRow) {
      throw new OrderServiceError(
        409,
        `Menu item ${line.code} changed while creating the order. Please retry.`,
      );
    }

    const choiceSnapshots = line.selectedChoices.flatMap((selectedGroup) => {
      const group = menuRow.menuItem.choiceGroups.find(
        (candidate) =>
          candidate.name.trim().toLowerCase() ===
          selectedGroup.groupName.trim().toLowerCase(),
      );

      if (!group) {
        throw new OrderServiceError(
          409,
          "Menu choices changed while creating the order. Please retry.",
        );
      }

      return selectedGroup.optionNames.map((optionName) => {
        const option = group.options.find(
          (candidate) =>
            candidate.name.trim().toLowerCase() ===
            optionName.trim().toLowerCase(),
        );

        if (!option || !option.isAvailable) {
          throw new OrderServiceError(
            409,
            "A selected menu option is no longer available. Please retry.",
          );
        }

        return {
          choiceGroupName: group.name,
          optionName: option.name,
          priceDelta: option.priceDelta,
        };
      });
    });

    return {
      companyId,
      outletId,
      outletMenuItemId: menuRow.id,
      stationId: menuRow.stationId,
      itemCode: line.code,
      itemName: line.dishName,
      stationName: menuRow.station.name,
      portionCode: line.portionCode,
      portionLabel: line.portionLabel,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      choiceDelta: line.choiceDelta,
      lineTotal: line.lineTotal,
      plateDeduction: line.plateDeduction,
      choices: {
        create: choiceSnapshots,
      },
    };
  });
}

async function createOrderAtOrigin(
  origin: OrderOrigin,
  input: CreateOrderInput,
): Promise<ReturnType<typeof serializeOrder>> {
  if (input.source === "TABLE_QR" && input.orderType !== "DINE_IN") {
    throw new OrderServiceError(400, "Table QR orders must be dine-in orders");
  }

  if (input.source !== "TABLE_QR" && !origin.createdByStaffId) {
    throw new OrderServiceError(401, "Authenticated staff required");
  }

  if (input.notes && input.notes.trim().length > 500) {
    throw new OrderServiceError(400, "Order notes cannot exceed 500 characters");
  }

  let tableId = origin.tableId;

  if (input.orderType === "DINE_IN" && !tableId) {
    if (!input.tableCode?.trim()) {
      throw new OrderServiceError(400, "A table code is required for dine-in orders");
    }

    const table = await prisma.diningTable.findFirst({
      where: {
        companyId: origin.companyId,
        outletId: origin.outletId,
        code: input.tableCode.trim().toUpperCase(),
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!table) {
      throw new OrderServiceError(404, "Dining table not found");
    }

    tableId = table.id;
  }

  if (input.orderType === "TAKEAWAY" && (tableId || input.tableCode?.trim())) {
    throw new OrderServiceError(400, "Takeaway orders cannot be assigned to a table");
  }

  const businessTime = currentIndiaDayAndTime();

  const preview = await menuService.previewOrder(
    {
      companyId: origin.companyId,
      outletId: origin.outletId,
    },
    {
      outletCode: origin.outletCode,
      day: businessTime.day,
      time: businessTime.time,
      items: input.items,
    },
  );

  if (preview.lines.length === 0) {
    throw new OrderServiceError(400, "An order must contain at least one item");
  }

  const itemSnapshots = await buildItemSnapshots(
    origin.companyId,
    origin.outletId,
    preview,
  );

  const notes = input.notes?.trim() || null;

  const created = await prisma.$transaction(async (tx) => {
    if (origin.tableQrTokenId) {
      const now = new Date();

      const tokenUpdate = await tx.tableQrToken.updateMany({
        where: {
          id: origin.tableQrTokenId,
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: now } },
          ],
        },
        data: {
          lastUsedAt: now,
        },
      });

      if (tokenUpdate.count !== 1) {
        throw new OrderServiceError(401, "Table QR token is expired or revoked");
      }
    }

    const order = await tx.order.create({
      data: {
        companyId: origin.companyId,
        outletId: origin.outletId,
        createdByStaffId: origin.createdByStaffId,
        tableId,
        tableQrTokenId: origin.tableQrTokenId,
        source: input.source,
        orderType: input.orderType,
        status: "PLACED",
        subtotal: preview.subtotal,
        total: preview.subtotal,
        notes,
      },
    });

    for (const snapshot of itemSnapshots) {
      const { choices, ...itemData } = snapshot;

      const createdItem = await tx.orderItem.create({
        data: {
          ...itemData,
          orderId: order.id,
        },
      });

      if (choices.create.length > 0) {
        await tx.orderItemChoice.createMany({
          data: choices.create.map((choice) => ({
            ...choice,
            orderItemId: createdItem.id,
          })),
        });
      }
    }

    await tx.orderStatusHistory.create({
      data: {
        companyId: origin.companyId,
        outletId: origin.outletId,
        orderId: order.id,
        changedByStaffId: origin.createdByStaffId,
        fromStatus: null,
        toStatus: "PLACED",
      },
    });

    const savedOrder = await tx.order.findUnique({
      where: { id: order.id },
      include: orderInclude,
    });

    if (!savedOrder) {
      throw new OrderServiceError(500, "Created order could not be retrieved");
    }

    return savedOrder;
  });

  return serializeOrder(created);
}

export async function createStaffOrder(
  auth: AuthContext,
  input: CreateOrderInput,
) {
  if (!hasPermission(auth.role, "order:create")) {
    throw new OrderServiceError(403, "You do not have permission to create orders");
  }

  if (input.source === "TABLE_QR") {
    throw new OrderServiceError(400, "Table QR orders require QR authentication");
  }

  const outlet = await resolveActiveOutlet(
    auth.companyId,
    auth.outletId,
    input.outletCode,
  );

  return createOrderAtOrigin(
    {
      companyId: auth.companyId,
      outletId: outlet.id,
      outletCode: outlet.code,
      createdByStaffId: auth.staffId,
      tableId: null,
      tableQrTokenId: null,
    },
    input,
  );
}

export async function createTableQrOrder(
  rawToken: string,
  input: CreateOrderInput,
) {
  if (input.source !== "TABLE_QR") {
    throw new OrderServiceError(400, "Table QR authentication requires TABLE_QR source");
  }

  if (input.orderType !== "DINE_IN") {
    throw new OrderServiceError(400, "Table QR orders must be dine-in orders");
  }

  if (input.outletCode || input.tableCode) {
    throw new OrderServiceError(400, "Outlet and table are determined by the QR token");
  }

  if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
    throw new OrderServiceError(401, "Invalid table QR token");
  }

  const now = new Date();

  const qrRecord = await prisma.tableQrToken.findFirst({
    where: {
      tokenHash: hashSessionToken(rawToken),
      revokedAt: null,
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
    },
    include: {
      diningTable: {
        include: {
          outlet: {
            include: {
              company: {
                select: {
                  isActive: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (
    !qrRecord ||
    !qrRecord.diningTable.isActive ||
    !qrRecord.diningTable.outlet.isActive ||
    !qrRecord.diningTable.outlet.company.isActive
  ) {
    throw new OrderServiceError(401, "Table QR token is invalid or inactive");
  }

  return createOrderAtOrigin(
    {
      companyId: qrRecord.companyId,
      outletId: qrRecord.outletId,
      outletCode: qrRecord.diningTable.outlet.code,
      createdByStaffId: null,
      tableId: qrRecord.diningTableId,
      tableQrTokenId: qrRecord.id,
    },
    input,
  );
}

export async function getOrderForStaff(
  auth: AuthContext,
  orderId: string,
) {
  if (!hasPermission(auth.role, "order:read")) {
    throw new OrderServiceError(403, "You do not have permission to read orders");
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      companyId: auth.companyId,
      ...(auth.outletId ? { outletId: auth.outletId } : {}),
    },
    include: orderInclude,
  });

  return order ? serializeOrder(order) : null;
}

export async function listOrdersForStaff(
  auth: AuthContext,
  limit = 25,
) {
  if (!hasPermission(auth.role, "order:read")) {
    throw new OrderServiceError(403, "You do not have permission to read orders");
  }

  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 50);

  const orders = await prisma.order.findMany({
    where: {
      companyId: auth.companyId,
      ...(auth.outletId ? { outletId: auth.outletId } : {}),
    },
    orderBy: {
      createdAt: "desc",
    },
    take: safeLimit,
    include: orderInclude,
  });

  return orders.map(serializeOrder);
}

const allowedTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["PREPARING", "VOIDED"],
  PREPARING: ["READY", "VOIDED"],
  READY: ["SERVED"],
  SERVED: [],
  VOIDED: [],
};

export async function updateOrderStatus(
  auth: AuthContext,
  orderId: string,
  nextStatus: OrderStatus,
  note?: string,
) {
  const permission =
    nextStatus === "VOIDED" ? "order:void" : "order:status";

  if (!hasPermission(auth.role, permission)) {
    throw new OrderServiceError(403, "You do not have permission to change this order status");
  }

  if (note && note.trim().length > 500) {
    throw new OrderServiceError(400, "Status note cannot exceed 500 characters");
  }

  const where = {
    id: orderId,
    companyId: auth.companyId,
    ...(auth.outletId ? { outletId: auth.outletId } : {}),
  };

  const existing = await prisma.order.findFirst({ where });

  if (!existing) {
    return null;
  }

  if (!allowedTransitions[existing.status].includes(nextStatus)) {
    throw new OrderServiceError(
      409,
      `Invalid order status transition: ${existing.status} -> ${nextStatus}`,
    );
  }

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      where: {
        id: existing.id,
        companyId: auth.companyId,
        outletId: existing.outletId,
        status: existing.status,
      },
      data: {
        status: nextStatus,
        ...(nextStatus === "PREPARING" && !existing.kitchenStartedAt
          ? { kitchenStartedAt: now }
          : {}),
      },
    });

    if (changed.count !== 1) {
      throw new OrderServiceError(
        409,
        "Order status changed concurrently. Refresh and retry.",
      );
    }

    await tx.orderStatusHistory.create({
      data: {
        companyId: existing.companyId,
        outletId: existing.outletId,
        orderId: existing.id,
        changedByStaffId: auth.staffId,
        fromStatus: existing.status,
        toStatus: nextStatus,
        note: note?.trim() || null,
      },
    });

    const order = await tx.order.findFirst({
      where: {
        id: existing.id,
        companyId: auth.companyId,
        outletId: existing.outletId,
      },
      include: orderInclude,
    });

    if (!order) {
      throw new OrderServiceError(404, "Order not found");
    }

    return order;
  });

  return serializeOrder(updated);
}
