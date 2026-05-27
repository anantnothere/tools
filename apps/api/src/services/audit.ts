import { query } from "../db";
import type { AuthUser } from "../middleware/auth";

export async function recordAudit(
  user: AuthUser | undefined,
  entityType: string,
  entityId: string | null,
  action: string,
  metadata: Record<string, unknown> = {}
) {
  await query(
    `INSERT INTO audit_events (user_id, actor_name, entity_type, entity_id, action, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [user?.id ?? null, user?.name ?? "System", entityType, entityId, action, metadata]
  );
}

