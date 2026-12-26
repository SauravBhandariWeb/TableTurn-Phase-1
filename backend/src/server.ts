import http from "http";
import { Server } from "socket.io";
import { createApp } from "./app";
import { env } from "./config/env";

const app = createApp();
const server = http.createServer(app);

// Real-time server (Socket.IO) ready for kitchen screens and live batch updates
const io = new Server(server, {
  cors: {
    origin: env.corsOrigin,
    credentials: true,
  },
});

io.on("connection", (socket) => {
  socket.emit("connected", { service: "tableturn-backend" });
});

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error("Server error:", error.message);
  process.exit(1);
});

server.listen(env.port, () => {
  console.log(`TableTurn backend listening on http://localhost:${env.port}`);
});

function shutdown() {
  io.close();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.message : reason);
});
