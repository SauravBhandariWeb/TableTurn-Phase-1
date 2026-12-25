import cors from "cors";
import express, { Request, Response } from "express";
import helmet from "helmet";
import { env } from "./config/env";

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

  // Fixed health-check endpoint required by LogicVeda BRD Annexure A.3
  const healthCheck = (_req: Request, res: Response) => {
    res.status(200).json({
      status: "ok",
      service: "tableturn-backend",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
    });
  };

  app.get("/health", healthCheck);
  app.get("/api/v1/health", healthCheck);
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}
