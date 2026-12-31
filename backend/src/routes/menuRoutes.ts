import { Request, Response, Router } from "express";
import { menuService } from "../services/menuService";

export const menuRouter = Router();

menuRouter.get("/outlets", (_req: Request, res: Response) => {
  res.json({
    status: "success",
    outlets: menuService.getOutletsWithStations(),
    categories: menuService.getCategories(),
  });
});

menuRouter.get("/menu", async (req: Request, res: Response) => {
  try {
    const result = await menuService.listMenu({
      outlet: typeof req.query.outlet === "string" ? req.query.outlet : undefined,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      station: typeof req.query.station === "string" ? req.query.station : undefined,
      day: typeof req.query.day === "string" ? req.query.day : undefined,
      time: typeof req.query.time === "string" ? req.query.time : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      includeUnavailable: req.query.includeUnavailable !== "false",
    });

    res.json({
      status: "success",
      ...result,
    });
  } catch (err) {
    res.status(400).json({
      status: "error",
      error: err instanceof Error ? err.message : "Invalid menu query",
    });
  }
});

menuRouter.get("/outlets/:outletCode/menu", async (req: Request, res: Response) => {
  try {
    const outletCode = req.params.outletCode.trim().toUpperCase();
    const outlets = menuService.getOutletsWithStations();
    const outlet = outlets.find((o) => o.code === outletCode);
    if (!outlet) {
      res.status(404).json({ status: "error", error: `Outlet '${req.params.outletCode}' not found` });
      return;
    }

    const result = await menuService.listMenu({
      outlet: outletCode,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      station: typeof req.query.station === "string" ? req.query.station : undefined,
      day: typeof req.query.day === "string" ? req.query.day : undefined,
      time: typeof req.query.time === "string" ? req.query.time : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      includeUnavailable: req.query.includeUnavailable !== "false",
    });

    res.json({
      status: "success",
      outlet,
      ...result,
    });
  } catch (err) {
    res.status(400).json({
      status: "error",
      error: err instanceof Error ? err.message : "Invalid outlet menu query",
    });
  }
});

menuRouter.get("/menu/:code", async (req: Request, res: Response) => {
  const item = await menuService.getItemByCode(req.params.code);
  if (!item) {
    res.status(404).json({ status: "error", error: `Menu item '${req.params.code}' not found` });
    return;
  }
  res.json({ status: "success", item });
});

menuRouter.patch("/menu/:code", async (req: Request, res: Response) => {
  const body = req.body ?? {};
  if (body.fullPrice !== undefined && (typeof body.fullPrice !== "number" || body.fullPrice <= 0)) {
    res.status(400).json({ status: "error", error: "fullPrice must be a positive number" });
    return;
  }
  if (
    body.halfPrice !== undefined &&
    body.halfPrice !== null &&
    (typeof body.halfPrice !== "number" || body.halfPrice <= 0)
  ) {
    res.status(400).json({ status: "error", error: "halfPrice must be a positive number or null" });
    return;
  }

  const updated = await menuService.updateMenuItem(req.params.code, {
    fullPrice: body.fullPrice,
    halfPrice: body.halfPrice,
    isActive: body.isActive,
    timeSlotCode: body.timeSlotCode,
    timeSlotAvailable: body.timeSlotAvailable,
    timeSlotPriceOverride: body.timeSlotPriceOverride,
  });

  if (!updated) {
    res.status(404).json({ status: "error", error: `Menu item '${req.params.code}' not found` });
    return;
  }

  res.json({ status: "success", item: updated });
});

menuRouter.post("/orders/preview", async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    if (!body.outletCode || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({
        status: "error",
        error: "outletCode and a non-empty items array are required",
      });
      return;
    }

    const preview = await menuService.previewOrder({
      outletCode: body.outletCode,
      day: body.day,
      time: body.time,
      items: body.items,
    });

    res.json({ status: "success", preview });
  } catch (err) {
    res.status(400).json({
      status: "error",
      error: err instanceof Error ? err.message : "Could not calculate order preview",
    });
  }
});
