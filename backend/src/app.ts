import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";

import { env } from "./config/env";
import authRoutes from "./routes/auth.routes";
import outletRoutes from "./routes/outlet.routes";
import staffRoutes from "./routes/staff.routes";
import { menuRouter } from "./routes/menuRoutes";
import { orderRouter } from "./routes/orders.routes";

export function createApp() {
  const app = express();

  app.use(helmet());

  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: "1mb" }));

  // Health-check endpoints
  const healthCheck = (_req: Request, res: Response) => {
    res.status(200).json({
      status: "success",
      message: "TableTurn API is running",
      service: "tableturn-backend",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
    });
  };

  app.get("/health", healthCheck);
  app.get("/api/v1/health", healthCheck);

  // Authentication routes
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/outlets", outletRoutes);
  app.use("/api/v1/staff", staffRoutes);
  app.use("/api/v1/orders", orderRouter);
  app.use("/api/v1", menuRouter);

  // Unknown route handler
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      status: "error",
      error: "Not found",
    });
  });

  // Central error handler
  app.use(
    (err: Error, _req: Request, res: Response, _next: NextFunction) => {
      console.error("Unhandled request error:", err.message);

      res.status(500).json({
        status: "error",
        message: "Internal server error",
      });
    },
  );

  return app;
}
