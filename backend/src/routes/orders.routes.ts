import {
  Router,
  type Request,
  type Response,
  type NextFunction,
  type RequestHandler,
} from "express";

import type {
  OrderSource,
  OrderStatus,
  OrderType,
} from "@prisma/client";

import { authenticate } from "../middleware/authenticate";
import {
  OrderServiceError,
  createStaffOrder,
  createTableQrOrder,
  getOrderForStaff,
  listOrdersForStaff,
  updateOrderStatus,
  type CreateOrderInput,
} from "../services/orders.service";

export const orderRouter = Router();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCreateOrderInput(value: unknown): CreateOrderInput | null {
  if (!isRecord(value)) return null;

  const sources = ["COUNTER", "CAPTAIN", "TABLE_QR"];
  const orderTypes = ["DINE_IN", "TAKEAWAY"];

  if (
    typeof value.source !== "string" ||
    !sources.includes(value.source) ||
    typeof value.orderType !== "string" ||
    !orderTypes.includes(value.orderType) ||
    !Array.isArray(value.items) ||
    value.items.length === 0
  ) {
    return null;
  }

  for (const field of ["outletCode", "tableCode", "notes"]) {
    if (value[field] !== undefined && typeof value[field] !== "string") {
      return null;
    }
  }

  const items: CreateOrderInput["items"] = [];

  for (const rawItem of value.items) {
    if (!isRecord(rawItem)) return null;

    if (
      typeof rawItem.code !== "string" ||
      !rawItem.code.trim() ||
      (rawItem.portionCode !== "FULL" && rawItem.portionCode !== "HALF") ||
      !Number.isInteger(rawItem.quantity) ||
      (rawItem.quantity as number) <= 0
    ) {
      return null;
    }

    let choices: NonNullable<CreateOrderInput["items"][number]["choices"]> | undefined;

    if (rawItem.choices !== undefined) {
      if (!Array.isArray(rawItem.choices)) return null;

      choices = [];

      for (const rawChoice of rawItem.choices) {
        if (
          !isRecord(rawChoice) ||
          typeof rawChoice.groupName !== "string" ||
          !rawChoice.groupName.trim() ||
          !Array.isArray(rawChoice.optionNames) ||
          !rawChoice.optionNames.every(
            (name): name is string => typeof name === "string",
          )
        ) {
          return null;
        }

        choices.push({
          groupName: rawChoice.groupName,
          optionNames: rawChoice.optionNames,
        });
      }
    }

    items.push({
      code: rawItem.code,
      portionCode: rawItem.portionCode,
      quantity: rawItem.quantity as number,
      ...(choices !== undefined ? { choices } : {}),
    });
  }

  return {
    source: value.source as OrderSource,
    orderType: value.orderType as OrderType,
    ...(typeof value.outletCode === "string"
      ? { outletCode: value.outletCode }
      : {}),
    ...(typeof value.tableCode === "string"
      ? { tableCode: value.tableCode }
      : {}),
    ...(typeof value.notes === "string" ? { notes: value.notes } : {}),
    items,
  };
}

function sendOrderError(
  error: unknown,
  res: Response,
  next: NextFunction,
) {
  if (error instanceof OrderServiceError) {
    return res.status(error.statusCode).json({
      status: "error",
      message: error.message,
    });
  }

  if (error instanceof Error) {
    const clientErrors = [
      "Invalid time format",
      "Invalid day format",
      "Invalid quantity",
      "Menu item ",
      "Portion ",
      "Selection required",
      "Too many options",
      "Invalid option ",
      "Invalid or unavailable option ",
      "Unknown choice group ",
      "Choice group ",
      "Duplicate or empty option ",
      "Duplicate choice group configuration",
      "Invalid selection limits",
      "An order must contain",
    ];

    if (error.message === "Outlet not found" ||
        error.message === "Dining table not found") {
      return res.status(404).json({
        status: "error",
        message: error.message,
      });
    }

    if (clientErrors.some((prefix) => error.message.startsWith(prefix))) {
      return res.status(400).json({
        status: "error",
        message: error.message,
      });
    }
  }

  return next(error);
}

// Staff uses Bearer authentication.
// TABLE_QR uses a separate table-bound token.
const authenticateOrderRequest: RequestHandler = (req, res, next) => {
  if (isRecord(req.body) && req.body.source === "TABLE_QR") {
    return next();
  }

  return authenticate(req, res, next);
};

// POST /api/v1/orders
orderRouter.post(
  "/",
  authenticateOrderRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = parseCreateOrderInput(req.body);

      if (!input) {
        return res.status(400).json({
          status: "error",
          message: "Invalid order request",
        });
      }

      let order;

      if (input.source === "TABLE_QR") {
        const token = req.header("x-table-qr-token");

        if (!token) {
          return res.status(401).json({
            status: "error",
            message: "Table QR token required",
          });
        }

        order = await createTableQrOrder(token, input);
      } else {
        if (!req.auth) {
          return res.status(401).json({
            status: "error",
            message: "Authentication required",
          });
        }

        order = await createStaffOrder(req.auth, input);
      }

      return res.status(201).json({
        status: "success",
        order,
      });
    } catch (error) {
      return sendOrderError(error, res, next);
    }
  },
);

// GET /api/v1/orders?limit=25
orderRouter.get(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      const rawLimit = req.query.limit;
      let limit = 25;

      if (rawLimit !== undefined) {
        if (
          typeof rawLimit !== "string" ||
          !/^[0-9]+$/.test(rawLimit) ||
          Number(rawLimit) < 1
        ) {
          return res.status(400).json({
            status: "error",
            message: "Invalid limit. Use a number between 1 and 50.",
          });
        }

        limit = Math.min(Number(rawLimit), 50);
      }

      const orders = await listOrdersForStaff(req.auth, limit);

      return res.status(200).json({
        status: "success",
        orders,
      });
    } catch (error) {
      return sendOrderError(error, res, next);
    }
  },
);

// GET /api/v1/orders/:id
orderRouter.get(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      const order = await getOrderForStaff(req.auth, req.params.id);

      if (!order) {
        return res.status(404).json({
          status: "error",
          message: "Order not found",
        });
      }

      return res.status(200).json({
        status: "success",
        order,
      });
    } catch (error) {
      return sendOrderError(error, res, next);
    }
  },
);

// POST /api/v1/orders/:id/status
orderRouter.post(
  "/:id/status",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      if (
        !isRecord(req.body) ||
        typeof req.body.status !== "string" ||
        !["PLACED", "PREPARING", "READY", "SERVED", "VOIDED"].includes(
          req.body.status,
        ) ||
        (req.body.note !== undefined && typeof req.body.note !== "string")
      ) {
        return res.status(400).json({
          status: "error",
          message: "Invalid order status request",
        });
      }

      const order = await updateOrderStatus(
        req.auth,
        req.params.id,
        req.body.status as OrderStatus,
        typeof req.body.note === "string" ? req.body.note : undefined,
      );

      if (!order) {
        return res.status(404).json({
          status: "error",
          message: "Order not found",
        });
      }

      return res.status(200).json({
        status: "success",
        order,
      });
    } catch (error) {
      return sendOrderError(error, res, next);
    }
  },
);
