import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? "postgres://toolbox:toolbox@localhost:5432/toolbox_inventory",
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-me",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  publicAppUrl: process.env.PUBLIC_APP_URL ?? "http://localhost:5173",
  defaultAdminName: process.env.DEFAULT_ADMIN_NAME ?? "Admin",
  defaultAdminEmail: process.env.DEFAULT_ADMIN_EMAIL ?? "admin@toolbox.local",
  defaultAdminPassword: process.env.DEFAULT_ADMIN_PASSWORD ?? "ChangeMe123!"
};

