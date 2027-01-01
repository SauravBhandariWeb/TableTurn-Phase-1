const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export interface StaffInfo {
  id: string;
  fullName: string;
  loginId: string;
  role: string;
  companyId: string;
  outletId: string | null;
  outlet: { id: string; name: string } | null;
}

export interface LoginData {
  token: string;
  expiresAt: string;
  staff: StaffInfo;
}

export interface OutletDTO {
  id: string;
  companyId: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface ApiResponse<T> {
  status: "success" | "error";
  data: T;
  message?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Unable to connect to TableTurn server. Please check your connection.",
      0,
    );
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      result?.message || `Request failed (${response.status})`,
      response.status,
    );
  }

  return result as T;
}

export const authApi = {
  login: (credentials: {
    companySlug: string;
    loginId: string;
    password: string;
  }) =>
    apiRequest<ApiResponse<LoginData>>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),

  me: (token: string) =>
    apiRequest<ApiResponse<{
      staffId: string;
      loginId: string;
      role: string;
      companyId: string;
      outletId: string | null;
    }>>("/api/v1/auth/me", {}, token),

  logout: (token: string) =>
    apiRequest<ApiResponse<null>>(
      "/api/v1/auth/logout",
      { method: "POST" },
      token,
    ),
};

export const outletApi = {
  list: (token: string) =>
    apiRequest<ApiResponse<OutletDTO[]>>(
      "/api/v1/outlets",
      {},
      token,
    ),
};

export const menuApi = {
  list: (token: string, outletCode: string) =>
    apiRequest<{
      status: string;
      outlet: { id: string; code: string; name: string };
      categories: Array<{ code: string; name: string }>;
      total: number;
      items: import("../types/menu").MenuItemDTO[];
    }>(
      `/api/v1/menu?outlet=${encodeURIComponent(outletCode)}`,
      {},
      token,
    ),

  preview: (
    token: string,
    payload: {
      outletCode: string;
      items: Array<{
        code: string;
        portionCode: "FULL" | "HALF";
        quantity: number;
        choices: Array<{ groupName: string; optionNames: string[] }>;
      }>;
    },
  ) =>
    apiRequest<{
      status: string;
      preview: import("../types/menu").OrderPreviewResponse;
    }>(
      "/api/v1/orders/preview",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token,
    ),
};

export const orderApi = {
  create: (
    token: string,
    payload: {
      source: "COUNTER";
      orderType: import("../types/order").OrderType;
      outletCode: string;
      items: Array<{
        code: string;
        portionCode: "FULL" | "HALF";
        quantity: number;
        choices: Array<{ groupName: string; optionNames: string[] }>;
      }>;
    },
  ) =>
    apiRequest<{
      status: "success";
      order: import("../types/order").OrderDTO;
    }>(
      "/api/v1/orders",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token,
    ),

  list: (token: string, limit = 25) =>
    apiRequest<{
      status: "success";
      orders: import("../types/order").OrderDTO[];
    }>(
      `/api/v1/orders?limit=${limit}`,
      {},
      token,
    ),
};
