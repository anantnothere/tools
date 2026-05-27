import type { PoolClient } from "pg";
import { withTransaction } from "../db";
import { HttpError, notFound } from "../lib/http";
import { serializeMovement, serializeTool } from "../lib/serializers";
import type { AuthUser } from "../middleware/auth";

export type MovementInput = {
  toolboxId: string;
  toolId: string;
  action: "TAKE" | "RETURN";
  quantity: number;
  notes?: string | null;
  clientId?: string | null;
  occurredAt?: string | null;
  user?: AuthUser;
};

async function applyMovementWithClient(client: PoolClient, input: MovementInput) {
  if (input.clientId) {
    const existing = await client.query(
      `SELECT * FROM movements WHERE client_id = $1`,
      [input.clientId]
    );
    if (existing.rowCount) {
      return { movement: serializeMovement(existing.rows[0]), duplicate: true };
    }
  }

  const toolResult = await client.query(
    `SELECT t.*, b.name AS toolbox_name
     FROM tools t
     JOIN toolboxes b ON b.id = t.toolbox_id
     WHERE t.id = $1 AND t.toolbox_id = $2 AND t.deleted_at IS NULL AND b.deleted_at IS NULL
     FOR UPDATE OF t`,
    [input.toolId, input.toolboxId]
  );

  if (!toolResult.rowCount) {
    throw notFound("Tool not found in toolbox");
  }

  const tool = toolResult.rows[0];
  const quantity = Number(input.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new HttpError(400, "Quantity must be a positive integer");
  }

  const currentQuantity = Number(tool.current_quantity);
  const nextQuantity = input.action === "TAKE"
    ? currentQuantity - quantity
    : currentQuantity + quantity;

  if (nextQuantity < 0) {
    throw new HttpError(409, `Only ${currentQuantity} available for ${tool.name}`);
  }

  await client.query(
    `UPDATE tools
     SET current_quantity = $1, updated_at = now()
     WHERE id = $2`,
    [nextQuantity, input.toolId]
  );

  const movement = await client.query(
    `INSERT INTO movements
       (toolbox_id, tool_id, user_id, actor_name, action, quantity, occurred_at, notes, client_id)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, now()), $8, $9)
     RETURNING *`,
    [
      input.toolboxId,
      input.toolId,
      input.user?.id ?? null,
      input.user?.name ?? "Unknown user",
      input.action,
      quantity,
      input.occurredAt ?? null,
      input.notes ?? null,
      input.clientId ?? null
    ]
  );

  const updatedTool = await client.query(`SELECT * FROM tools WHERE id = $1`, [input.toolId]);

  return {
    movement: serializeMovement(movement.rows[0]),
    tool: serializeTool(updatedTool.rows[0]),
    duplicate: false
  };
}

export async function applyMovement(input: MovementInput) {
  return withTransaction((client) => applyMovementWithClient(client, input));
}

