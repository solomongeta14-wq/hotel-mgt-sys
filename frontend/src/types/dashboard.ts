export type PeriodPreset = 'today' | '7d' | '30d' | '90d' | '365d' | 'custom';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
}

export interface RoomStatusSummary {
  totalRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  reservedRooms: number;
  dirtyRooms: number;
  cleaningRooms: number;
  maintenanceRooms: number;
  outOfServiceRooms: number;
}

export interface OperationsSummary {
  date: string;
  arrivalsToday: number;
  departuresToday: number;
  checkInsToday: number;
  checkOutsToday: number;
  pendingReservations: number;
}

export interface OccupancyTrendPoint {
  date: string;
  label: string;
  occupiedRooms: number;
  totalActiveRooms: number;
  occupancyRate: number;
}

export interface OccupancySummary {
  occupancyRate: number;
  liveOccupancyRate: number;
  occupiedRoomNights: number;
  totalActiveRoomNights: number;
  dayCount: number;
  totalActiveRooms: number;
  currentlyOccupiedRooms: number;
  formula: string;
  periodStart: string;
  periodEnd: string;
  trend: OccupancyTrendPoint[];
}

export interface RevenueBucket {
  amount: number;
  count: number;
  startDate: string;
  endDate: string;
}

export interface RevenueTrendPoint {
  bucket: string;
  label: string;
  amount: number;
  count: number;
}

export interface RevenueByDepartmentItem {
  department: 'ROOMS' | 'RESTAURANT' | 'POS' | 'LAUNDRY' | 'SERVICES';
  label: string;
  amount: number;
  count: number;
  sharePercent: number;
}

export interface RevenueSummary {
  currency: string;
  summaries: {
    daily: RevenueBucket;
    weekly: RevenueBucket;
    monthly: RevenueBucket;
    annual: RevenueBucket;
    filtered: RevenueBucket;
  };
  trend: RevenueTrendPoint[];
  byDepartment: RevenueByDepartmentItem[];
}

export interface BookingItem {
  id: string;
  bookingReference: string;
  checkInDate: string;
  checkOutDate: string;
  actualCheckInAt: string | null;
  actualCheckOutAt: string | null;
  adults: number;
  children: number;
  status: string;
  channel: string;
  totalAmount: number;
  isSeeded: boolean;
  guest: { id: string; fullName: string; vipStatus: boolean; phone: string };
  roomCategory: { id: string; name: string; code: string };
  room: { id: string; roomNumber: string; floor: number } | null;
}

export interface PaymentItem {
  id: string;
  receiptNumber: string;
  department: string;
  amount: number;
  currency: string;
  method: string;
  status: string;
  reference: string | null;
  paidAt: string;
  isSeeded: boolean;
  guest: { id: string; fullName: string } | null;
  reservation: { id: string; bookingReference: string } | null;
}

export interface GuestActivityItem {
  id: string;
  type: string;
  title: string;
  description: string;
  occurredAt: string;
  isSeeded: boolean;
  guest: { id: string; fullName: string; vipStatus: boolean } | null;
  room: { id: string; roomNumber: string } | null;
  reservation?: { id: string; bookingReference: string } | null;
}

export interface OperationalAlertItem {
  id: string;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  category: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  targetRoute: string | null;
  createdAt: string;
  isSeeded: boolean;
  room: { id: string; roomNumber: string } | null;
  reservation: { id: string; bookingReference: string } | null;
}

export interface DataSourceInfo {
  mode: 'empty' | 'seeded' | 'mixed' | 'live';
  hasSeededData: boolean;
  seededCount: number;
  liveCount: number;
  label: string;
}

export interface DashboardOverview {
  hotelName: string;
  currency: string;
  period: {
    preset: PeriodPreset;
    startDate: string;
    endDate: string;
    referenceDate: string;
  };
  dataSource: DataSourceInfo;
  roomsSummary: RoomStatusSummary | null;
  operationsSummary: OperationsSummary | null;
  occupancy: OccupancySummary | null;
  revenue: RevenueSummary | null;
  recentBookings: BookingItem[] | null;
  recentPayments: PaymentItem[] | null;
  guestActivities: GuestActivityItem[] | null;
  operationalAlerts: OperationalAlertItem[] | null;
}

export interface RoomCategoryItem {
  id: string;
  code: string;
  categoryType: string;
  name: string;
  description: string | null;
  baseRate: number;
  weeklyRate: number | null;
  monthlyRate: number | null;
  maxAdults: number;
  maxChildren: number;
  bedType: string;
  amenities: string[];
  extraBedRate: number;
  extraGuestRate: number;
  childRate: number;
  taxRatePercent: number;
  serviceChargePercent: number;
  depositPercent: number;
  cancellationPolicy: string;
  isActive: boolean;
  _count?: { rooms: number };
}

export interface RateRuleItem {
  id: string;
  categoryId: string;
  name: string;
  ruleType: 'SEASONAL' | 'WEEKEND' | 'HOLIDAY' | 'DATE_SPECIFIC';
  adjustmentType: 'PERCENT' | 'FIXED' | 'OVERRIDE';
  adjustmentValue: number;
  startDate: string | null;
  endDate: string | null;
  daysOfWeek: number[];
  priority: number;
  isActive: boolean;
  category: { id: string; code: string; name: string };
}

export interface PromotionItem {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minNights: number;
  validFrom: string;
  validTo: string;
  isActive: boolean;
  category: { id: string; code: string; name: string } | null;
}

export interface RateChangeHistoryItem {
  id: string;
  categoryId: string;
  previousBaseRate: number;
  newBaseRate: number;
  previousWeeklyRate: number | null;
  newWeeklyRate: number | null;
  previousMonthlyRate: number | null;
  newMonthlyRate: number | null;
  reason: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  approvedAt: string | null;
  category: { id: string; code: string; name: string };
  requestedBy: { id: string; fullName: string };
  approvedBy: { id: string; fullName: string } | null;
}

export interface AvailabilityQuoteItem {
  category: RoomCategoryItem;
  operationalRoomCount: number;
  availableCount: number;
  quote: {
    nights: number;
    pricingPlan: 'NIGHTLY' | 'WEEKLY' | 'MONTHLY';
    roomSubtotal: number;
    extraGuestCharge: number;
    childCharge: number;
    extraBedCharge: number;
    discountAmount: number;
    appliedPromoCode: string | null;
    netSubtotal: number;
    taxAmount: number;
    serviceChargeAmount: number;
    grandTotal: number;
    depositRequired: number;
    depositPercent: number;
    taxRatePercent: number;
    serviceChargePercent: number;
    cancellationPolicy: string;
    nightlyBreakdown: Array<{
      date: string;
      baseRate: number;
      appliedRuleName: string | null;
      ruleType: string | null;
      nightlyRate: number;
    }>;
  };
}

export interface RoomStatusHistoryItem {
  id: string;
  previousStatus: string;
  newStatus: string;
  reason: string | null;
  createdAt: string;
  changedBy: { id: string; fullName: string; email: string } | null;
}

export interface RoomAssignmentHistoryItem {
  id: string;
  previousRoomId: string | null;
  notes: string | null;
  createdAt: string;
  assignedBy: { id: string; fullName: string } | null;
  reservation: {
    id: string;
    bookingReference: string;
    checkInDate: string;
    checkOutDate: string;
    status: string;
    guest: { id: string; fullName: string };
  };
}

export interface RoomDetailItem {
  id: string;
  roomNumber: string;
  floor: number;
  building: string;
  wing: string;
  categoryId: string;
  capacity: number;
  bedConfiguration: string;
  description: string | null;
  amenities: string[];
  facilities: string[];
  accessibilityFeatures: string[];
  photos: string[];
  status: string;
  outOfServiceReason: string | null;
  isActive: boolean;
  notes: string | null;
  isSeeded: boolean;
  category: {
    id: string;
    name: string;
    code: string;
    baseRate: number;
  };
  reservations?: Array<{
    id: string;
    bookingReference: string;
    checkInDate: string;
    checkOutDate: string;
    status: string;
    guest: { id: string; fullName: string; phone?: string; vipStatus?: boolean };
  }>;
}

export interface RoomFullDetail extends RoomDetailItem {
  statusHistory: RoomStatusHistoryItem[];
  assignmentHistory: RoomAssignmentHistoryItem[];
}

export interface AssignableReservation {
  id: string;
  bookingReference: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
  totalAmount: number;
  roomId: string | null;
  guest: { id: string; fullName: string; vipStatus: boolean };
  roomCategory: { id: string; name: string; code: string };
  room: { id: string; roomNumber: string } | null;
}

export interface CreateRoomPayload {
  roomNumber: string;
  floor: number;
  building: string;
  wing: string;
  categoryId: string;
  capacity: number;
  bedConfiguration: string;
  description?: string;
  amenities?: string[];
  facilities?: string[];
  accessibilityFeatures?: string[];
  photos?: string[];
  notes?: string;
}
