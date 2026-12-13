import type {
  AuthUser,
  BookingItem,
  DashboardOverview,
  GuestActivityItem,
  OperationalAlertItem,
  PaymentItem,
  PeriodPreset,
  RevenueSummary,
  RoomDetailItem,
} from '../types/dashboard';

const TOKEN_KEY = 'hms_auth_token';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const code = json?.error?.code ?? 'REQUEST_FAILED';
    const message = json?.error?.message ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, code, message);
  }

  return json.data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; expiresIn: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<{ user: AuthUser }>('/api/auth/me'),

  logout: () =>
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${getStoredToken() ?? ''}` },
    }),

  getDashboardOverview: (params: {
    period: PeriodPreset;
    startDate?: string;
    endDate?: string;
    referenceDate?: string;
  }) => {
    const qs = new URLSearchParams({ period: params.period });
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.referenceDate) qs.set('referenceDate', params.referenceDate);
    return request<DashboardOverview>(`/api/dashboard/overview?${qs.toString()}`);
  },

  getRooms: (params: { status?: string; floor?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.floor) qs.set('floor', params.floor);
    if (params.search) qs.set('search', params.search);
    return request<RoomDetailItem[]>(`/api/dashboard/rooms?${qs.toString()}`);
  },

  getOperations: (params: { filter?: string; referenceDate?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params.filter) qs.set('filter', params.filter);
    if (params.referenceDate) qs.set('referenceDate', params.referenceDate);
    if (params.search) qs.set('search', params.search);
    return request<BookingItem[]>(`/api/dashboard/operations?${qs.toString()}`);
  },

  getRevenue: (params: {
    period: PeriodPreset;
    startDate?: string;
    endDate?: string;
    referenceDate?: string;
  }) => {
    const qs = new URLSearchParams({ period: params.period });
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.referenceDate) qs.set('referenceDate', params.referenceDate);
    return request<RevenueSummary>(`/api/dashboard/revenue?${qs.toString()}`);
  },

  getPayments: (params: { department?: string; startDate?: string; endDate?: string }) => {
    const qs = new URLSearchParams();
    if (params.department) qs.set('department', params.department);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    return request<PaymentItem[]>(`/api/dashboard/payments?${qs.toString()}`);
  },

  getActivities: () => request<GuestActivityItem[]>('/api/dashboard/activities'),

  getAlerts: (params: { status?: string; severity?: string }) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.severity) qs.set('severity', params.severity);
    return request<OperationalAlertItem[]>(`/api/dashboard/alerts?${qs.toString()}`);
  },

  updateAlertStatus: (id: string, status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED') =>
    request<OperationalAlertItem>(`/api/dashboard/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
