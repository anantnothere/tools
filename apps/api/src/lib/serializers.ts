export function serializeUser(row: any) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role
  };
}

export function serializeToolbox(row: any) {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    description: row.description,
    takeQrToken: row.take_qr_token,
    returnQrToken: row.return_qr_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function serializeTool(row: any) {
  return {
    id: row.id,
    toolboxId: row.toolbox_id,
    name: row.name,
    sku: row.sku,
    category: row.category,
    expectedQuantity: Number(row.expected_quantity),
    currentQuantity: Number(row.current_quantity),
    minQuantity: Number(row.min_quantity),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function serializeMovement(row: any) {
  return {
    id: row.id,
    toolboxId: row.toolbox_id,
    toolId: row.tool_id,
    userId: row.user_id,
    actorName: row.actor_name,
    action: row.action,
    quantity: Number(row.quantity),
    occurredAt: row.occurred_at,
    notes: row.notes,
    clientId: row.client_id
  };
}

