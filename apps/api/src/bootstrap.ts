import bcrypt from "bcryptjs";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { query } from "./db";

export async function runMigrations() {
  const migrationsDir = path.resolve(process.cwd(), "apps/api/db/migrations");
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
    await query(sql);
    console.log(`Applied migration: ${file}`);
  }
}

export async function ensureDefaultAdmin() {
  const userCount = await query<{ count: string }>("SELECT COUNT(*)::text AS count FROM users");
  if (Number(userCount.rows[0].count) > 0) {
    return;
  }

  const passwordHash = await bcrypt.hash(config.defaultAdminPassword, 12);
  await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, lower($2), $3, 'ADMIN')`,
    [config.defaultAdminName, config.defaultAdminEmail, passwordHash]
  );
  console.log(`Created default admin: ${config.defaultAdminEmail}`);
}

