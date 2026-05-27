import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config";
import { query } from "../db";
import { asyncHandler, HttpError } from "../lib/http";
import { serializeUser } from "../lib/serializers";
import { authenticate } from "../middleware/auth";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

router.post("/login", asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const result = await query(
    `SELECT * FROM users WHERE lower(email) = lower($1) AND is_active = TRUE`,
    [input.email]
  );

  if (!result.rowCount) {
    throw new HttpError(401, "Invalid email or password");
  }

  const user = result.rows[0];
  const matches = await bcrypt.compare(input.password, user.password_hash);
  if (!matches) {
    throw new HttpError(401, "Invalid email or password");
  }

  const serializedUser = serializeUser(user);
  const token = jwt.sign(
    {
      name: serializedUser.name,
      email: serializedUser.email,
      role: serializedUser.role
    },
    config.jwtSecret,
    {
      subject: serializedUser.id,
      expiresIn: "12h"
    }
  );

  res.json({ token, user: serializedUser });
}));

router.get("/me", authenticate, asyncHandler(async (req, res) => {
  res.json({ user: req.user });
}));

export default router;

