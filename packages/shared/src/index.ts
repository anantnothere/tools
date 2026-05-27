export const USER_ROLES = ["ADMIN", "SUPERVISOR", "WORKER"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const MOVEMENT_ACTIONS = ["TAKE", "RETURN", "ADJUSTMENT"] as const;
export type MovementAction = (typeof MOVEMENT_ACTIONS)[number];

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: UserSummary;
}

export interface Toolbox {
  id: string;
  name: string;
  location: string | null;
  description: string | null;
  takeQrToken: string;
  returnQrToken: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tool {
  id: string;
  toolboxId: string;
  name: string;
  sku: string | null;
  category: string | null;
  expectedQuantity: number;
  currentQuantity: number;
  minQuantity: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Movement {
  id: string;
  toolboxId: string;
  toolId: string;
  userId: string | null;
  actorName: string;
  action: MovementAction;
  quantity: number;
  occurredAt: string;
  notes: string | null;
  clientId: string | null;
}

export interface ToolboxWithTools extends Toolbox {
  tools: Tool[];
}

export interface QrScanInfo {
  token: string;
  action: Extract<MovementAction, "TAKE" | "RETURN">;
  toolbox: ToolboxWithTools;
}

export interface OfflineTransactionInput {
  clientId: string;
  toolboxId: string;
  toolId: string;
  action: Extract<MovementAction, "TAKE" | "RETURN">;
  quantity: number;
  occurredAt: string;
  notes?: string;
}

export interface DashboardSummary {
  missingTools: Tool[];
  lowStockTools: Tool[];
  mostUsedTools: Array<{
    toolId: string;
    toolName: string;
    toolboxName: string;
    totalTaken: number;
  }>;
  movementByDay: Array<{
    day: string;
    takeQuantity: number;
    returnQuantity: number;
  }>;
  recentMovements: Array<Movement & {
    toolName: string;
    toolboxName: string;
  }>;
}

export function qrPath(token: string) {
  return `/scan/${encodeURIComponent(token)}`;
}

