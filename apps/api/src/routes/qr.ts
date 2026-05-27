import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { asyncHandler, notFound } from "../lib/http";
import { serializeTool, serializeToolbox } from "../lib/serializers";
import { authenticate } from "../middleware/auth";
import { applyMovement } from "../services/inventory";

const router = Router();

const moveSchema = z.object({
  toolId: z.string().uuid(),
  quantity: z.number().int().positive().default(1),
  notes: z.string().optional().nullable(),
  clientId: z.string().optional().nullable()
});

async function getQrContext(token: string) {
  const result = await query(
    `SELECT *,
            CASE
              WHEN take_qr_token = $1 THEN 'TAKE'
              WHEN return_qr_token = $1 THEN 'RETURN'
            END AS qr_action
     FROM toolboxes
     WHERE deleted_at IS NULL
       AND (take_qr_token = $1 OR return_qr_token = $1)`,
    [token]
  );

  if (!result.rowCount) {
    throw notFound("QR code is invalid or expired");
  }

  const toolbox = result.rows[0];
  const tools = await query(
    `SELECT * FROM tools WHERE toolbox_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
    [toolbox.id]
  );

  return {
    token,
    action: toolbox.qr_action as "TAKE" | "RETURN",
    toolbox: {
      ...serializeToolbox(toolbox),
      tools: tools.rows.map(serializeTool)
    }
  };
}

router.get("/:token", asyncHandler(async (req, res) => {
  res.json(await getQrContext(req.params.token));
}));

router.post("/:token/scan", authenticate, asyncHandler(async (req, res) => {
  const context = await getQrContext(req.params.token);
  await query(
    `INSERT INTO scans (toolbox_id, user_id, actor_name, action, token, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      context.toolbox.id,
      req.user?.id ?? null,
      req.user?.name ?? null,
      context.action,
      req.params.token,
      req.header("user-agent") ?? null
    ]
  );
  res.status(201).json(context);
}));

router.post("/:token/move", authenticate, asyncHandler(async (req, res) => {
  const context = await getQrContext(req.params.token);
  const input = moveSchema.parse(req.body);
  const result = await applyMovement({
    toolboxId: context.toolbox.id,
    toolId: input.toolId,
    action: context.action,
    quantity: input.quantity,
    notes: input.notes,
    clientId: input.clientId,
    user: req.user
  });
  res.status(result.duplicate ? 200 : 201).json(result);
}));

export default router;

