import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import helmet from "helmet";
import morgan from "morgan";
import { ZodError } from "zod";
import { config } from "./config";
import { pool } from "./db";
import auditRoutes from "./routes/audit";
import authRoutes from "./routes/auth";
import dashboardRoutes from "./routes/dashboard";
import movementRoutes from "./routes/movements";
import qrRoutes from "./routes/qr";
import reportRoutes from "./routes/reports";
import syncRoutes from "./routes/sync";
import toolboxRoutes from "./routes/toolboxes";
import userRoutes from "./routes/users";
import { HttpError } from "./lib/http";
import { ensureDefaultAdmin, runMigrations } from "./bootstrap";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, service: "toolbox-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/toolboxes", toolboxRoutes);
app.use("/api/movements", movementRoutes);
app.use("/api/qr", qrRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/sync", syncRoutes);
app.use("/api/audit", auditRoutes);

const webDistPath = path.resolve(process.cwd(), "apps/web/dist");
const webIndexPath = path.join(webDistPath, "index.html");

if (fs.existsSync(webIndexPath)) {
  app.use(express.static(webDistPath));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }
    return res.sendFile(webIndexPath);
  });
}

app.use((_req, _res, next) => {
  next(new HttpError(404, "Route not found"));
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof ZodError) {
    return res.status(400).json({
      message: "Validation failed",
      details: error.flatten()
    });
  }

  if (error instanceof HttpError) {
    return res.status(error.status).json({
      message: error.message,
      details: error.details
    });
  }

  console.error(error);
  return res.status(500).json({ message: "Internal server error" });
});

async function start() {
  await runMigrations();
  await ensureDefaultAdmin();

  app.listen(config.port, "0.0.0.0", () => {
    console.log(`Toolbox API listening on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
