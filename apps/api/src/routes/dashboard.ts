import { Router } from "express";
import { query } from "../db";
import { asyncHandler } from "../lib/http";
import { serializeMovement, serializeTool } from "../lib/serializers";
import { authenticate, requireRoles } from "../middleware/auth";

const router = Router();

router.use(authenticate, requireRoles("ADMIN", "SUPERVISOR"));

router.get("/", asyncHandler(async (_req, res) => {
  const [missingTools, lowStockTools, mostUsedTools, movementByDay, recentMovements] = await Promise.all([
    query(
      `SELECT t.*
       FROM tools t
       JOIN toolboxes b ON b.id = t.toolbox_id
       WHERE t.deleted_at IS NULL
         AND b.deleted_at IS NULL
         AND t.current_quantity < t.expected_quantity
       ORDER BY (t.expected_quantity - t.current_quantity) DESC, t.name ASC
       LIMIT 50`
    ),
    query(
      `SELECT t.*
       FROM tools t
       JOIN toolboxes b ON b.id = t.toolbox_id
       WHERE t.deleted_at IS NULL
         AND b.deleted_at IS NULL
         AND t.current_quantity <= t.min_quantity
       ORDER BY t.current_quantity ASC, t.name ASC
       LIMIT 50`
    ),
    query(
      `SELECT t.id AS tool_id,
              t.name AS tool_name,
              b.name AS toolbox_name,
              SUM(m.quantity)::int AS total_taken
       FROM movements m
       JOIN tools t ON t.id = m.tool_id
       JOIN toolboxes b ON b.id = m.toolbox_id
       WHERE m.action = 'TAKE'
       GROUP BY t.id, t.name, b.name
       ORDER BY total_taken DESC
       LIMIT 10`
    ),
    query(
      `SELECT date_trunc('day', occurred_at)::date AS day,
              SUM(CASE WHEN action = 'TAKE' THEN quantity ELSE 0 END)::int AS take_quantity,
              SUM(CASE WHEN action = 'RETURN' THEN quantity ELSE 0 END)::int AS return_quantity
       FROM movements
       WHERE occurred_at >= now() - interval '30 days'
       GROUP BY day
       ORDER BY day ASC`
    ),
    query(
      `SELECT m.*, t.name AS tool_name, b.name AS toolbox_name
       FROM movements m
       JOIN tools t ON t.id = m.tool_id
       JOIN toolboxes b ON b.id = m.toolbox_id
       ORDER BY m.occurred_at DESC
       LIMIT 20`
    )
  ]);

  res.json({
    missingTools: missingTools.rows.map(serializeTool),
    lowStockTools: lowStockTools.rows.map(serializeTool),
    mostUsedTools: mostUsedTools.rows.map((row) => ({
      toolId: row.tool_id,
      toolName: row.tool_name,
      toolboxName: row.toolbox_name,
      totalTaken: Number(row.total_taken)
    })),
    movementByDay: movementByDay.rows.map((row) => ({
      day: row.day,
      takeQuantity: Number(row.take_quantity),
      returnQuantity: Number(row.return_quantity)
    })),
    recentMovements: recentMovements.rows.map((row) => ({
      ...serializeMovement(row),
      toolName: row.tool_name,
      toolboxName: row.toolbox_name
    }))
  });
}));

router.get("/notifications", asyncHandler(async (_req, res) => {
  const result = await query(
    `SELECT t.id,
            t.name AS tool_name,
            b.name AS toolbox_name,
            t.current_quantity,
            t.expected_quantity,
            t.min_quantity,
            CASE
              WHEN t.current_quantity = 0 THEN 'MISSING'
              WHEN t.current_quantity < t.expected_quantity THEN 'SHORT'
              WHEN t.current_quantity <= t.min_quantity THEN 'LOW_STOCK'
            END AS alert_type
     FROM tools t
     JOIN toolboxes b ON b.id = t.toolbox_id
     WHERE t.deleted_at IS NULL
       AND b.deleted_at IS NULL
       AND (t.current_quantity < t.expected_quantity OR t.current_quantity <= t.min_quantity)
     ORDER BY alert_type ASC, t.name ASC`
  );

  res.json({ notifications: result.rows });
}));

export default router;

