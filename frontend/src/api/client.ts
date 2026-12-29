import type {
  AssignableReservation,
  AuthUser,
  AvailabilityQuoteItem,
  BookingItem,
  CreateRoomPayload,
  DashboardOverview,
  GuestActivityItem,
  OperationalAlertItem,
  PaymentItem,
  PeriodPreset,
  PromotionItem,
  RateChangeHistoryItem,
  RateRuleItem,
  RevenueSummary,
  RoomCategoryItem,
  RoomDetailItem,
  RoomFullDetail,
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

  // Module 02: Room Management APIs
  listRooms: (params: {
    search?: string;
    floor?: string;
    categoryId?: string;
    minCapacity?: string;
    status?: string;
    includeInactive?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.floor) qs.set('floor', params.floor);
    if (params.categoryId) qs.set('categoryId', params.categoryId);
    if (params.minCapacity) qs.set('minCapacity', params.minCapacity);
    if (params.status) qs.set('status', params.status);
    if (params.includeInactive) qs.set('includeInactive', 'true');
    return request<RoomDetailItem[]>(`/api/rooms?${qs.toString()}`);
  },

  getRoomDetail: (id: string) => request<RoomFullDetail>(`/api/rooms/${id}`),

  getRoomCategories: () => request<RoomCategoryItem[]>('/api/rooms/categories'),

  getAssignableReservations: () =>
    request<AssignableReservation[]>('/api/rooms/assignable-reservations'),

  createRoom: (payload: CreateRoomPayload) =>
    request<RoomDetailItem>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRoom: (id: string, payload: Partial<CreateRoomPayload>) =>
    request<RoomDetailItem>(`/api/rooms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  toggleRoomActive: (id: string, isActive: boolean, reason?: string) =>
    request<RoomDetailItem>(`/api/rooms/${id}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, reason }),
    }),

  updateRoomStatus: (id: string, status: string, reason?: string) =>
    request<RoomDetailItem>(`/api/rooms/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }),

  assignRoom: (id: string, reservationId: string, notes?: string) =>
    request<unknown>(`/api/rooms/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ reservationId, notes }),
    }),

  // Module 03: Room Categories & Pricing APIs
  listCategories: (includeInactive = false) =>
    request<RoomCategoryItem[]>(`/api/categories?includeInactive=${includeInactive}`),

  createCategory: (payload: Record<string, unknown>) =>
    request<RoomCategoryItem>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: string, payload: Record<string, unknown>) =>
    request<RoomCategoryItem>(`/api/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAvailabilityQuotes: (params: {
    checkInDate: string;
    checkOutDate: string;
    adults: number;
    children: number;
    extraBeds: number;
    promoCode?: string;
  }) => {
    const qs = new URLSearchParams({
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      adults: String(params.adults),
      children: String(params.children),
      extraBeds: String(params.extraBeds),
    });
    if (params.promoCode) qs.set('promoCode', params.promoCode);
    return request<AvailabilityQuoteItem[]>(`/api/categories/availability-quote?${qs.toString()}`);
  },

  listRateRules: () => request<RateRuleItem[]>('/api/categories/rate-rules'),

  createRateRule: (payload: Record<string, unknown>) =>
    request<RateRuleItem>('/api/categories/rate-rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleRateRule: (id: string, isActive: boolean) =>
    request<RateRuleItem>(`/api/categories/rate-rules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  listPromotions: () => request<PromotionItem[]>('/api/categories/promotions'),

  createPromotion: (payload: Record<string, unknown>) =>
    request<PromotionItem>('/api/categories/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listRateChanges: () => request<RateChangeHistoryItem[]>('/api/categories/rate-changes'),

  requestRateChange: (categoryId: string, payload: Record<string, unknown>) =>
    request<RateChangeHistoryItem>(`/api/categories/${categoryId}/rate-change`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewRateChange: (changeId: string, decision: 'APPROVED' | 'REJECTED') =>
    request<RateChangeHistoryItem>(`/api/categories/rate-changes/${changeId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    }),
};
