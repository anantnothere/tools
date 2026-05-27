import type { AuthResponse, OfflineTransactionInput, QrScanInfo, UserSummary } from "@toolbox/shared";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000/api";

export type MobileSession = {
  token: string;
  user: UserSummary;
};

export class MobileApi {
  constructor(private token: string | null) {}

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

    return response.json() as Promise<T>;
  }

  login(email: string, password: string) {
    return this.request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  }

  getQrContext(token: string) {
    return this.request<QrScanInfo>(`/qr/${encodeURIComponent(token)}`);
  }

  logScan(token: string) {
    return this.request<QrScanInfo>(`/qr/${encodeURIComponent(token)}/scan`, {
      method: "POST"
    });
  }

  moveFromQr(token: string, toolId: string, quantity: number, notes: string, clientId: string) {
    return this.request(`/qr/${encodeURIComponent(token)}/move`, {
      method: "POST",
      body: JSON.stringify({ toolId, quantity, notes, clientId })
    });
  }

  sync(transactions: OfflineTransactionInput[]) {
    return this.request<{ results: Array<{ clientId: string; ok: boolean; duplicate?: boolean; error?: string }> }>("/sync/transactions", {
      method: "POST",
      body: JSON.stringify({ transactions })
    });
  }
}

export function extractQrToken(value: string) {
  const trimmed = value.trim();
  const marker = "/scan/";
  const markerIndex = trimmed.indexOf(marker);
  if (markerIndex >= 0) {
    return decodeURIComponent(trimmed.slice(markerIndex + marker.length).split(/[?#]/)[0]);
  }
  return trimmed;
}

