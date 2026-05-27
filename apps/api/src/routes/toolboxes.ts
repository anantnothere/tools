import { Router } from "express";
import QRCode from "qrcode";
import { z } from "zod";
import { config } from "../config";
import { query } from "../db";
import { asyncHandler, notFound } from "../lib/http";
import { serializeTool, serializeToolbox } from "../lib/serializers";
import { createQrToken } from "../lib/tokens";
import { authenticate, requireRoles } from "../middleware/auth";
import { recordAudit } from "../services/audit";

const router = Router();

const toolboxSchema = z.object({
  name: z.string().min(2),
  location: z.string().optional().nullable(),
  description: z.string().optional().nullable()
});

const toolboxPatchSchema = toolboxSchema.partial();

const toolSchema = z.object({
  name: z.string().min(2),
  sku: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  expectedQuantity: z.number().int().min(0).default(1),
  currentQuantity: z.number().int().min(0).default(1),
  minQuantity: z.number().int().min(0).default(1),
  notes: z.string().optional().nullable()
});

const toolPatchSchema = toolSchema.partial();

router.use(authenticate);

router.get("/", asyncHandler(async (req, res) => {
  const search = typeof req.query.search === "string" ? `%${req.query.search}%` : null;
  const result = await query(
    `SELECT b.*,
            COUNT(t.id)::int AS tool_count,
            COALESCE(SUM(CASE WHEN t.current_quantity < t.expected_quantity THEN 1 ELSE 0 END), 0)::int AS missing_count,
            COALESCE(SUM(CASE WHEN t.current_quantity <= t.min_quantity THEN 1 ELSE 0 END), 0)::int AS low_stock_count
     FROM toolboxes b
     LEFT JOIN tools t ON t.toolbox_id = b.id AND t.deleted_at IS NULL
     WHERE b.deleted_at IS NULL
       AND ($1::text IS NULL OR b.name ILIKE $1 OR b.location ILIKE $1)
     GROUP BY b.id
     ORDER BY b.name ASC`,
    [search]
  );

  res.json({
    toolboxes: result.rows.map((row) => ({
      ...serializeToolbox(row),
      toolCount: row.tool_count,
      missingCount: row.missing_count,
      lowStockCount: row.low_stock_count
    }))
  });
}));

router.post("/", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const input = toolboxSchema.parse(req.body);
  const result = await query(
    `INSERT INTO toolboxes (name, location, description, take_qr_token, return_qr_token)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      input.name,
      input.location ?? null,
      input.description ?? null,
      createQrToken("take"),
      createQrToken("return")
    ]
  );
  await recordAudit(req.user, "toolbox", result.rows[0].id, "CREATE_TOOLBOX");
  res.status(201).json({ toolbox: serializeToolbox(result.rows[0]) });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const toolbox = await query(
    `SELECT * FROM toolboxes WHERE id = $1 AND deleted_at IS NULL`,
    [req.params.id]
  );
  if (!toolbox.rowCount) {
    throw notFound("Toolbox not found");
  }

  const tools = await query(
    `SELECT * FROM tools WHERE toolbox_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
    [req.params.id]
  );

  res.json({
    toolbox: {
      ...serializeToolbox(toolbox.rows[0]),
      tools: tools.rows.map(serializeTool)
    }
  });
}));

router.patch("/:id", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const input = toolboxPatchSchema.parse(req.body);
  const result = await query(
    `UPDATE toolboxes
     SET name = COALESCE($1, name),
         location = COALESCE($2, location),
         description = COALESCE($3, description),
         updated_at = now()
     WHERE id = $4 AND deleted_at IS NULL
     RETURNING *`,
    [input.name ?? null, input.location ?? null, input.description ?? null, req.params.id]
  );
  if (!result.rowCount) {
    throw notFound("Toolbox not found");
  }
  await recordAudit(req.user, "toolbox", req.params.id, "UPDATE_TOOLBOX");
  res.json({ toolbox: serializeToolbox(result.rows[0]) });
}));

router.delete("/:id", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const result = await query(
    `UPDATE toolboxes SET deleted_at = now(), updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING id`,
    [req.params.id]
  );
  if (!result.rowCount) {
    throw notFound("Toolbox not found");
  }
  await recordAudit(req.user, "toolbox", req.params.id, "DELETE_TOOLBOX");
  res.status(204).send();
}));

router.post("/:id/regenerate-qr", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const result = await query(
    `UPDATE toolboxes
     SET take_qr_token = $1, return_qr_token = $2, updated_at = now()
     WHERE id = $3 AND deleted_at IS NULL
     RETURNING *`,
    [createQrToken("take"), createQrToken("return"), req.params.id]
  );
  if (!result.rowCount) {
    throw notFound("Toolbox not found");
  }
  await recordAudit(req.user, "toolbox", req.params.id, "REGENERATE_QR");
  res.json({ toolbox: serializeToolbox(result.rows[0]) });
}));

router.get("/:id/qr", requireRoles("ADMIN", "SUPERVISOR"), asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT * FROM toolboxes WHERE id = $1 AND deleted_at IS NULL`,
    [req.params.id]
  );
  if (!result.rowCount) {
    throw notFound("Toolbox not found");
  }

  const toolbox = serializeToolbox(result.rows[0]);
  const forwardedProto = req.header("x-forwarded-proto");
  const requestHost = req.header("x-forwarded-host") ?? req.header("host");
  const requestBaseUrl = requestHost ? `${forwardedProto ?? req.protocol}://${requestHost}` : null;
  const publicAppUrl = config.publicAppUrl === "auto" && requestBaseUrl ? requestBaseUrl : config.publicAppUrl;
  const takeUrl = `${publicAppUrl}/scan/${encodeURIComponent(toolbox.takeQrToken)}`;
  const returnUrl = `${publicAppUrl}/scan/${encodeURIComponent(toolbox.returnQrToken)}`;

  res.json({
    toolbox,
    take: {
      url: takeUrl,
      pngDataUrl: await QRCode.toDataURL(takeUrl)
    },
    return: {
      url: returnUrl,
      pngDataUrl: await QRCode.toDataURL(returnUrl)
    }
  });
}));

router.get("/:toolboxId/tools", asyncHandler(async (req, res) => {
  const search = typeof req.query.search === "string" ? `%${req.query.search}%` : null;
  const status = typeof req.query.status === "string" ? req.query.status : null;

  const result = await query(
    `SELECT *
     FROM tools
     WHERE toolbox_id = $1
       AND deleted_at IS NULL
       AND ($2::text IS NULL OR name ILIKE $2 OR sku ILIKE $2 OR category ILIKE $2)
       AND (
         $3::text IS NULL
         OR ($3 = 'missing' AND current_quantity < expected_quantity)
         OR ($3 = 'low' AND current_quantity <= min_quantity)
         OR ($3 = 'available' AND current_quantity > 0)
       )
     ORDER BY name ASC`,
    [req.params.toolboxId, search, status]
  );

  res.json({ tools: result.rows.map(serializeTool) });
}));

router.post("/:toolboxId/tools", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const input = toolSchema.parse(req.body);
  const result = await query(
    `INSERT INTO tools
       (toolbox_id, name, sku, category, expected_quantity, current_quantity, min_quantity, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      req.params.toolboxId,
      input.name,
      input.sku ?? null,
      input.category ?? null,
      input.expectedQuantity,
      input.currentQuantity,
      input.minQuantity,
      input.notes ?? null
    ]
  );
  await recordAudit(req.user, "tool", result.rows[0].id, "CREATE_TOOL", { toolboxId: req.params.toolboxId });
  res.status(201).json({ tool: serializeTool(result.rows[0]) });
}));

router.patch("/:toolboxId/tools/:toolId", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const input = toolPatchSchema.parse(req.body);
  const result = await query(
    `UPDATE tools
     SET name = COALESCE($1, name),
         sku = COALESCE($2, sku),
         category = COALESCE($3, category),
         expected_quantity = COALESCE($4, expected_quantity),
         current_quantity = COALESCE($5, current_quantity),
         min_quantity = COALESCE($6, min_quantity),
         notes = COALESCE($7, notes),
         updated_at = now()
     WHERE toolbox_id = $8 AND id = $9 AND deleted_at IS NULL
     RETURNING *`,
    [
      input.name ?? null,
      input.sku ?? null,
      input.category ?? null,
      input.expectedQuantity ?? null,
      input.currentQuantity ?? null,
      input.minQuantity ?? null,
      input.notes ?? null,
      req.params.toolboxId,
      req.params.toolId
    ]
  );
  if (!result.rowCount) {
    throw notFound("Tool not found");
  }
  await recordAudit(req.user, "tool", req.params.toolId, "UPDATE_TOOL", { toolboxId: req.params.toolboxId });
  res.json({ tool: serializeTool(result.rows[0]) });
}));

router.delete("/:toolboxId/tools/:toolId", requireRoles("ADMIN"), asyncHandler(async (req, res) => {
  const result = await query(
    `UPDATE tools SET deleted_at = now(), updated_at = now()
     WHERE toolbox_id = $1 AND id = $2 AND deleted_at IS NULL
     RETURNING id`,
    [req.params.toolboxId, req.params.toolId]
  );
  if (!result.rowCount) {
    throw notFound("Tool not found");
  }
  await recordAudit(req.user, "tool", req.params.toolId, "DELETE_TOOL", { toolboxId: req.params.toolboxId });
  res.status(204).send();
}));

export default router;
