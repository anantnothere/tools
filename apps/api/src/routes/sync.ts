import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/http";
import { authenticate } from "../middleware/auth";
import { applyMovement } from "../services/inventory";

const router = Router();

const syncSchema = z.object({
  transactions: z.array(z.object({
    clientId: z.string().min(4),
    toolboxId: z.string().uuid(),
    toolId: z.string().uuid(),
    action: z.enum(["TAKE", "RETURN"]),
    quantity: z.number().int().positive(),
    occurredAt: z.string().datetime(),
    notes: z.string().optional().nullable()
  })).max(100)
});

router.post("/transactions", authenticate, asyncHandler(async (req, res) => {
  const input = syncSchema.parse(req.body);
  const results = [];

  for (const transaction of input.transactions) {
    try {
      const result = await applyMovement({
        ...transaction,
        user: req.user
      });
      results.push({ clientId: transaction.clientId, ok: true, duplicate: result.duplicate, movement: result.movement });
    } catch (error) {
      results.push({
        clientId: transaction.clientId,
        ok: false,
        error: error instanceof Error ? error.message : "Sync failed"
      });
    }
  }

  res.json({ results });
}));

export default router;

