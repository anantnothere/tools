import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { asyncHandler } from "../lib/http";
import { serializeMovement } from "../lib/serializers";
import { authenticate } from "../middleware/auth";
import { applyMovement } from "../services/inventory";

const router = Router();

const movementSchema = z.object({
  quantity: z.number().int().positive().default(1),
  notes: z.string().optional().nullable(),
  clientId: z.string().optional().nullable()
});

router.use(authenticate);

router.get("/", asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const result = await query(
    `SELECT m.*, t.name AS tool_name, b.name AS toolbox_name
     FROM movements m
     JOIN tools t ON t.id = m.tool_id
     JOIN toolboxes b ON b.id = m.toolbox_id
     WHERE ($1::uuid IS NULL OR m.toolbox_id = $1)
       AND ($2::uuid IS NULL OR m.tool_id = $2)
       AND ($3::movement_action IS NULL OR m.action = $3)
       AND ($4::timestamptz IS NULL OR m.occurred_at >= $4)
       AND ($5::timestamptz IS NULL OR m.occurred_at <= $5)
     ORDER BY m.occurred_at DESC
     LIMIT $6`,
    [
      req.query.toolboxId ?? null,
      req.query.toolId ?? null,
      req.query.action ?? null,
      req.query.from ?? null,
      req.query.to ?? null,
      limit
    ]
  );

  res.json({
    movements: result.rows.map((row) => ({
      ...serializeMovement(row),
      toolName: row.tool_name,
      toolboxName: row.toolbox_name
    }))
  });
}));

router.post("/toolboxes/:toolboxId/tools/:toolId/take", asyncHandler(async (req, res) => {
  const input = movementSchema.parse(req.body);
  const result = await applyMovement({
    toolboxId: req.params.toolboxId,
    toolId: req.params.toolId,
    action: "TAKE",
    quantity: input.quantity,
    notes: input.notes,
    clientId: input.clientId,
    user: req.user
  });
  res.status(result.duplicate ? 200 : 201).json(result);
}));

router.post("/toolboxes/:toolboxId/tools/:toolId/return", asyncHandler(async (req, res) => {
  const input = movementSchema.parse(req.body);
  const result = await applyMovement({
    toolboxId: req.params.toolboxId,
    toolId: req.params.toolId,
    action: "RETURN",
    quantity: input.quantity,
    notes: input.notes,
    clientId: input.clientId,
    user: req.user
  });
  res.status(result.duplicate ? 200 : 201).json(result);
}));

export default router;

