import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { asyncHandler, notFound } from "../lib/http";
import { serializeUser } from "../lib/serializers";
import { authenticate, requireRoles } from "../middleware/auth";
import { recordAudit } from "../services/audit";

const router = Router();

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["ADMIN", "SUPERVISOR", "WORKER"])
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  role: z.enum(["ADMIN", "SUPERVISOR", "WORKER"]).optional(),
  isActive: z.boolean().optional()
});

router.use(authenticate, requireRoles("ADMIN"));

router.get("/", asyncHandler(async (_req, res) => {
  const result = await query(
    `SELECT id, name, email, role, is_active, created_at, updated_at
     FROM users
     ORDER BY name ASC`
  );
  res.json({
    users: result.rows.map((row) => ({
      ...serializeUser(row),
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
  });
}));

router.post("/", asyncHandler(async (req, res) => {
  const input = createUserSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(input.password, 12);
  const result = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, lower($2), $3, $4)
     RETURNING *`,
    [input.name, input.email, passwordHash, input.role]
  );
  await recordAudit(req.user, "user", result.rows[0].id, "CREATE_USER", { role: input.role });
  res.status(201).json({ user: serializeUser(result.rows[0]) });
}));

router.patch("/:id", asyncHandler(async (req, res) => {
  const input = updateUserSchema.parse(req.body);
  const existing = await query(`SELECT * FROM users WHERE id = $1`, [req.params.id]);
  if (!existing.rowCount) {
    throw notFound("User not found");
  }

  const passwordHash = input.password ? await bcrypt.hash(input.password, 12) : existing.rows[0].password_hash;
  const result = await query(
    `UPDATE users
     SET name = COALESCE($1, name),
         email = COALESCE(lower($2), email),
         password_hash = $3,
         role = COALESCE($4::user_role, role),
         is_active = COALESCE($5, is_active),
         updated_at = now()
     WHERE id = $6
     RETURNING *`,
    [
      input.name ?? null,
      input.email ?? null,
      passwordHash,
      input.role ?? null,
      input.isActive ?? null,
      req.params.id
    ]
  );

  await recordAudit(req.user, "user", req.params.id, "UPDATE_USER");
  res.json({ user: serializeUser(result.rows[0]) });
}));

export default router;

