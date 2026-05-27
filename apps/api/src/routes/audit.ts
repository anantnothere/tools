import { Router } from "express";
import { query } from "../db";
import { asyncHandler } from "../lib/http";
import { authenticate, requireRoles } from "../middleware/auth";

const router = Router();

router.use(authenticate, requireRoles("ADMIN", "SUPERVISOR"));

router.get("/", asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const result = await query(
    `SELECT * FROM audit_events ORDER BY created_at DESC LIMIT $1`,
    [limit]
  );
  res.json({
    events: result.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      actorName: row.actor_name,
      entityType: row.entity_type,
      entityId: row.entity_id,
      action: row.action,
      metadata: row.metadata,
      createdAt: row.created_at
    }))
  });
}));

router.get("/scans", asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const result = await query(
    `SELECT s.*, b.name AS toolbox_name
     FROM scans s
     JOIN toolboxes b ON b.id = s.toolbox_id
     ORDER BY s.scanned_at DESC
     LIMIT $1`,
    [limit]
  );
  res.json({
    scans: result.rows.map((row) => ({
      id: row.id,
      toolboxId: row.toolbox_id,
      toolboxName: row.toolbox_name,
      userId: row.user_id,
      actorName: row.actor_name,
      action: row.action,
      token: row.token,
      scannedAt: row.scanned_at,
      userAgent: row.user_agent
    }))
  });
}));

export default router;

