import dotenv from "dotenv";

dotenv.config();

const parsedPort = Number(process.env.PORT ?? "10000");

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 10000,
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "",
};
