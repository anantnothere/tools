import type {
  AuthResponse,
  DashboardSummary,
  Movement,
  QrScanInfo,
  Tool,
  Toolbox,
  ToolboxWithTools,
  UserSummary
} from "@toolbox/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

export type Session = {
  token: string;
  user: UserSummary;
};

export type ToolboxListItem = Toolbox & {
  toolCount: number;
  missingCount: number;
  lowStockCount: number;
};

export type ManagedUser = UserSummary & {
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export class ApiClient {
  private token: string | null;

  constructor(token: string | null) {
    this.token = token;
  }

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        ...init.headers
      }
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(error.message ?? "Request failed");
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  login(email: string, password: string) {
    return this.request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  }

  getDashboard() {
    return this.request<DashboardSummary>("/dashboard");
  }

  getNotifications() {
    return this.request<{ notifications: Array<Record<string, unknown>> }>("/dashboard/notifications");
  }

  listToolboxes(search = "") {
    return this.request<{ toolboxes: ToolboxListItem[] }>(`/toolboxes?search=${encodeURIComponent(search)}`);
  }

  createToolbox(input: Partial<Toolbox>) {
    return this.request<{ toolbox: Toolbox }>("/toolboxes", {
      method: "POST",
      body: JSON.stringify(input)
    });
  }

  updateToolbox(id: string, input: Partial<Toolbox>) {
    return this.request<{ toolbox: Toolbox }>(`/toolboxes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  }

  deleteToolbox(id: string) {
    return this.request<void>(`/toolboxes/${id}`, { method: "DELETE" });
  }

  getToolbox(id: string) {
    return this.request<{ toolbox: ToolboxWithTools }>(`/toolboxes/${id}`);
  }

  createTool(toolboxId: string, input: Partial<Tool>) {
    return this.request<{ tool: Tool }>(`/toolboxes/${toolboxId}/tools`, {
      method: "POST",
      body: JSON.stringify(input)
    });
  }

  updateTool(toolboxId: string, toolId: string, input: Partial<Tool>) {
    return this.request<{ tool: Tool }>(`/toolboxes/${toolboxId}/tools/${toolId}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  }

  deleteTool(toolboxId: string, toolId: string) {
    return this.request<void>(`/toolboxes/${toolboxId}/tools/${toolId}`, { method: "DELETE" });
  }

  getQr(toolboxId: string) {
    return this.request<{
      toolbox: Toolbox;
      take: { url: string; pngDataUrl: string };
      return: { url: string; pngDataUrl: string };
    }>(`/toolboxes/${toolboxId}/qr`);
  }

  getQrContext(token: string) {
    return this.request<QrScanInfo>(`/qr/${encodeURIComponent(token)}`);
  }

  logScan(token: string) {
    return this.request<QrScanInfo>(`/qr/${encodeURIComponent(token)}/scan`, { method: "POST" });
  }

  moveFromQr(token: string, toolId: string, quantity: number, notes?: string) {
    return this.request(`/qr/${encodeURIComponent(token)}/move`, {
      method: "POST",
      body: JSON.stringify({
        toolId,
        quantity,
        notes,
        clientId: crypto.randomUUID()
      })
    });
  }

  listMovements() {
    return this.request<{ movements: Array<Movement & { toolName: string; toolboxName: string }> }>("/movements?limit=200");
  }

  listAudit() {
    return this.request<{ events: Array<Record<string, unknown>> }>("/audit?limit=120");
  }

  listScans() {
    return this.request<{ scans: Array<Record<string, unknown>> }>("/audit/scans?limit=120");
  }

  listUsers() {
    return this.request<{ users: ManagedUser[] }>("/users");
  }

  createUser(input: { name: string; email: string; password: string; role: UserSummary["role"] }) {
    return this.request<{ user: UserSummary }>("/users", {
      method: "POST",
      body: JSON.stringify(input)
    });
  }

  updateUser(id: string, input: Partial<{ name: string; email: string; password: string; role: UserSummary["role"]; isActive: boolean }>) {
    return this.request<{ user: UserSummary }>(`/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  }

  async downloadReport(format: "xlsx" | "pdf") {
    const response = await fetch(`${API_URL}/reports/usage.${format}`, {
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {}
    });
    if (!response.ok) {
      throw new Error("Report export failed");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `toolbox-usage.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  }
}

export const storage = {
  getSession(): Session | null {
    const raw = localStorage.getItem("toolbox.session");
    return raw ? JSON.parse(raw) : null;
  },
  setSession(session: Session | null) {
    if (session) {
      localStorage.setItem("toolbox.session", JSON.stringify(session));
    } else {
      localStorage.removeItem("toolbox.session");
    }
  }
};
