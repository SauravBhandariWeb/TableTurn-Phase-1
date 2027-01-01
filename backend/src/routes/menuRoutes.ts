import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";

import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import {
  menuService,
  type MenuAccessContext,
  type OrderPreviewInput,
} from "../services/menuService";

export const menuRouter = Router();

type MenuContextResolution =
  | {
      ok: true;
      context: MenuAccessContext;
      outlet: { id: string; code: string; name: string };
    }
  | {
      ok: false;
      status: 400 | 401 | 404;
      message: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function resolveMenuContext(
  req: Request,
  requestedOutletCode?: string,
): Promise<MenuContextResolution> {
  const auth = req.auth;

  if (!auth) {
    return { ok: false, status: 401, message: "Authentication required" };
  }

  const normalizedCode = requestedOutletCode?.trim().toUpperCase() || undefined;

  if (!auth.outletId && !normalizedCode) {
    return {
      ok: false,
      status: 400,
      message: "Select an outlet using the outlet query parameter",
    };
  }

  const outlet = await prisma.outlet.findFirst({
    where: {
      companyId: auth.companyId,
      isActive: true,
      ...(auth.outletId ? { id: auth.outletId } : {}),
      ...(normalizedCode ? { code: normalizedCode } : {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
    },
  });

  if (!outlet) {
    return { ok: false, status: 404, message: "Outlet not found" };
  }

  return {
    ok: true,
    context: {
      companyId: auth.companyId,
      outletId: outlet.id,
    },
    outlet,
  };
}

function sendContextFailure(
  res: Response,
  result: Extract<MenuContextResolution, { ok: false }>,
) {
  return res.status(result.status).json({
    status: "error",
    message: result.message,
  });
}

function handleMenuError(
  error: unknown,
  res: Response,
  next: NextFunction,
) {
  if (error instanceof Error) {
    const clientErrorPrefixes = [
      "Invalid time format",
      "Invalid day format",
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
    ];

    if (clientErrorPrefixes.some((prefix) => error.message.startsWith(prefix))) {
      return res.status(400).json({
        status: "error",
        message: error.message,
      });
    }

    if (error.message === "Menu time slot not found") {
      return res.status(404).json({
        status: "error",
        message: error.message,
      });
    }
  }

  return next(error);
}

function queryString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

// Existing GET /api/v1/outlets remains the authoritative outlet-list endpoint.
// Menu routes do not register a duplicate /outlets endpoint.

// GET /api/v1/menu?outlet=OUTLET_CODE
menuRouter.get(
  "/menu",
  authenticate,
  authorize("menu:read"),
  async (req, res, next) => {
    try {
      const resolved = await resolveMenuContext(
        req,
        queryString(req.query.outlet),
      );

      if (!resolved.ok) return sendContextFailure(res, resolved);

      const result = await menuService.listMenu(resolved.context, {
        outlet: resolved.outlet.code,
        category: queryString(req.query.category),
        station: queryString(req.query.station),
        day: queryString(req.query.day),
        time: queryString(req.query.time),
        search: queryString(req.query.search),
        includeUnavailable: req.query.includeUnavailable !== "false",
      });

      const categories = Array.from(
        new Map(
          result.items.map((item) => [
            item.categoryCode,
            { code: item.categoryCode, name: item.categoryName },
          ]),
        ).values(),
      );

      return res.status(200).json({
        status: "success",
        outlet: resolved.outlet,
        categories,
        ...result,
      });
    } catch (error) {
      return handleMenuError(error, res, next);
    }
  },
);

// GET /api/v1/outlets/:outletCode/menu
menuRouter.get(
  "/outlets/:outletCode/menu",
  authenticate,
  authorize("menu:read"),
  async (req, res, next) => {
    try {
      const resolved = await resolveMenuContext(req, req.params.outletCode);

      if (!resolved.ok) return sendContextFailure(res, resolved);

      const result = await menuService.listMenu(resolved.context, {
        outlet: resolved.outlet.code,
        category: queryString(req.query.category),
        station: queryString(req.query.station),
        day: queryString(req.query.day),
        time: queryString(req.query.time),
        search: queryString(req.query.search),
        includeUnavailable: req.query.includeUnavailable !== "false",
      });

      return res.status(200).json({
        status: "success",
        outlet: resolved.outlet,
        ...result,
      });
    } catch (error) {
      return handleMenuError(error, res, next);
    }
  },
);

// GET /api/v1/menu/:code?outlet=OUTLET_CODE
menuRouter.get(
  "/menu/:code",
  authenticate,
  authorize("menu:read"),
  async (req, res, next) => {
    try {
      const resolved = await resolveMenuContext(
        req,
        queryString(req.query.outlet),
      );

      if (!resolved.ok) return sendContextFailure(res, resolved);

      const item = await menuService.getItemByCode(
        resolved.context,
        req.params.code,
      );

      if (!item) {
        return res.status(404).json({
          status: "error",
          message: "Menu item not found",
        });
      }

      return res.status(200).json({ status: "success", item });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/v1/orders/preview
menuRouter.post(
  "/orders/preview",
  authenticate,
  authorize("menu:read"),
  async (req, res, next) => {
    try {
      if (!isRecord(req.body)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid request body",
        });
      }

      const body = req.body;

      if (
        typeof body.outletCode !== "string" ||
        !Array.isArray(body.items) ||
        body.items.length === 0 ||
        body.items.length > 50
      ) {
        return res.status(400).json({
          status: "error",
          message: "A valid outletCode and 1 to 50 order items are required",
        });
      }

      if (
        ("day" in body && typeof body.day !== "string") ||
        ("time" in body && typeof body.time !== "string")
      ) {
        return res.status(400).json({
          status: "error",
          message: "day and time must be strings",
        });
      }

      const items: OrderPreviewInput["items"] = [];

      for (const value of body.items) {
        if (!isRecord(value)) {
          return res.status(400).json({
            status: "error",
            message: "Each order item must be an object",
          });
        }

        if (
          typeof value.code !== "string" ||
          (value.portionCode !== "FULL" && value.portionCode !== "HALF") ||
          typeof value.quantity !== "number" ||
          !Number.isSafeInteger(value.quantity) ||
          value.quantity <= 0
        ) {
          return res.status(400).json({
            status: "error",
            message: "Each item requires a code, valid portionCode and positive integer quantity",
          });
        }

        let choices: NonNullable<OrderPreviewInput["items"][number]["choices"]> | undefined;

        if ("choices" in value) {
          if (!Array.isArray(value.choices)) {
            return res.status(400).json({
              status: "error",
              message: "choices must be an array",
            });
          }

          choices = [];

          for (const choice of value.choices) {
            if (
              !isRecord(choice) ||
              typeof choice.groupName !== "string" ||
              !choice.groupName.trim() ||
              !Array.isArray(choice.optionNames) ||
              !choice.optionNames.every((name) => typeof name === "string")
            ) {
              return res.status(400).json({
                status: "error",
                message: "Invalid choice selection",
              });
            }

            choices.push({
              groupName: choice.groupName,
              optionNames: choice.optionNames as string[],
            });
          }
        }

        items.push({
          code: value.code,
          portionCode: value.portionCode,
          quantity: value.quantity,
          ...(choices ? { choices } : {}),
        });
      }

      const input: OrderPreviewInput = {
        outletCode: body.outletCode,
        ...(typeof body.day === "string" ? { day: body.day } : {}),
        ...(typeof body.time === "string" ? { time: body.time } : {}),
        items,
      };

      const resolved = await resolveMenuContext(req, input.outletCode);

      if (!resolved.ok) return sendContextFailure(res, resolved);

      const preview = await menuService.previewOrder(resolved.context, input);

      return res.status(200).json({ status: "success", preview });
    } catch (error) {
      return handleMenuError(error, res, next);
    }
  },
);
