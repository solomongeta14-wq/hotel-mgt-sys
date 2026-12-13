import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import type { AuthUser, DashboardOverview } from '../types/dashboard';

const MANAGER_USER: AuthUser = {
  id: 'user-mgr',
  email: 'manager@grandhorizon.et',
  fullName: 'Dawit Mekonnen',
  roleCode: 'GENERAL_MANAGER',
  roleName: 'General Manager',
  permissions: [
    'dashboard:view',
    'dashboard:rooms:view',
    'dashboard:reservations:view',
    'dashboard:revenue:view',
    'dashboard:payments:view',
    'dashboard:activities:view',
    'dashboard:alerts:view',
    'dashboard:alerts:manage',
  ],
};

const HOUSEKEEPING_USER: AuthUser = {
  id: 'user-hk',
  email: 'housekeeping@grandhorizon.et',
  fullName: 'Meron Girma',
  roleCode: 'HOUSEKEEPING_SUPERVISOR',
  roleName: 'Housekeeping Supervisor',
  permissions: [
    'dashboard:view',
    'dashboard:rooms:view',
    'dashboard:alerts:view',
    'dashboard:alerts:manage',
  ],
};

const SAMPLE_OVERVIEW: DashboardOverview = {
  hotelName: 'Grand Horizon Hotel',
  currency: 'ETB',
  period: {
    preset: '30d',
    startDate: '2026-11-14',
    endDate: '2026-12-13',
    referenceDate: '2026-12-13',
  },
  dataSource: {
    mode: 'seeded',
    hasSeededData: true,
    seededCount: 46,
    liveCount: 0,
    label: 'Demo / Seeded Data (PostgreSQL)',
  },
  roomsSummary: {
    totalRooms: 20,
    availableRooms: 4,
    occupiedRooms: 7,
    reservedRooms: 3,
    dirtyRooms: 3,
    cleaningRooms: 1,
    maintenanceRooms: 2,
    outOfServiceRooms: 1,
  },
  operationsSummary: {
    date: '2026-12-13',
    arrivalsToday: 4,
    departuresToday: 2,
    checkInsToday: 2,
    checkOutsToday: 1,
    pendingReservations: 2,
  },
  occupancy: {
    occupancyRate: 35.0,
    liveOccupancyRate: 35.0,
    occupiedRoomNights: 210,
    totalActiveRoomNights: 600,
    dayCount: 30,
    totalActiveRooms: 20,
    currentlyOccupiedRooms: 7,
    formula: 'Occupancy Rate (%) = (Occupied Room-Nights / Total Active Room-Nights) × 100',
    periodStart: '2026-11-14',
    periodEnd: '2026-12-13',
    trend: [
      { date: '2026-12-12', label: 'Dec 12', occupiedRooms: 6, totalActiveRooms: 20, occupancyRate: 30 },
      { date: '2026-12-13', label: 'Dec 13', occupiedRooms: 7, totalActiveRooms: 20, occupancyRate: 35 },
    ],
  },
  revenue: {
    currency: 'ETB',
    summaries: {
      daily: { amount: 44450, count: 3, startDate: '2026-12-13', endDate: '2026-12-13' },
      weekly: { amount: 125650, count: 7, startDate: '2026-12-07', endDate: '2026-12-13' },
      monthly: { amount: 171650, count: 9, startDate: '2026-12-01', endDate: '2026-12-13' },
      annual: { amount: 272650, count: 11, startDate: '2026-01-01', endDate: '2026-12-13' },
      filtered: { amount: 171650, count: 9, startDate: '2026-11-14', endDate: '2026-12-13' },
    },
    trend: [{ bucket: '2026-12-13', label: 'Dec 13', amount: 44450, count: 3 }],
    byDepartment: [
      { department: 'ROOMS', label: 'Rooms & Accommodation', amount: 142600, count: 4, sharePercent: 83.1 },
      { department: 'RESTAURANT', label: 'Restaurant & Dining', amount: 11050, count: 2, sharePercent: 6.4 },
    ],
  },
  recentBookings: [],
  recentPayments: [],
  guestActivities: [],
  operationalAlerts: [],
};

function renderWithRouter(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Module 01 Frontend Dashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('logs in via LoginPage and renders live dashboard KPIs and seeded data badge', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/auth/login')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { token: 'fake-jwt-token', expiresIn: '8h', user: MANAGER_USER },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/api/dashboard/overview')) {
        return new Response(JSON.stringify({ success: true, data: SAMPLE_OVERVIEW }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/login');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId('data-source-badge')).toHaveTextContent(
        'Demo / Seeded Data (PostgreSQL)',
      );
    });

    expect(screen.getByText('Total Active Rooms')).toBeInTheDocument();
    expect(screen.getByText('Daily Revenue')).toBeInTheDocument();
    expect(screen.getByText('35%')).toBeInTheDocument();
  });

  it('respects role permissions in the UI by hiding unauthorized revenue widgets for housekeeping', async () => {
    localStorage.setItem('hms_auth_token', 'hk-token');

    const hkOverview: DashboardOverview = {
      ...SAMPLE_OVERVIEW,
      operationsSummary: null,
      revenue: null,
      recentBookings: null,
      recentPayments: null,
      guestActivities: null,
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/auth/me')) {
          return new Response(
            JSON.stringify({ success: true, data: { user: HOUSEKEEPING_USER } }),
            { status: 200 },
          );
        }
        if (url.includes('/api/dashboard/overview')) {
          return new Response(JSON.stringify({ success: true, data: hkOverview }), { status: 200 });
        }
        return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
      }),
    );

    renderWithRouter('/');

    await waitFor(() => {
      expect(screen.getByText('Total Active Rooms')).toBeInTheDocument();
    });

    expect(screen.queryByText('Daily Revenue')).not.toBeInTheDocument();
    expect(screen.queryByText('Recent Bookings')).not.toBeInTheDocument();
  });

  it('displays error state and retries when dashboard API fails', async () => {
    localStorage.setItem('hms_auth_token', 'mgr-token');
    let attempts = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/auth/me')) {
          return new Response(JSON.stringify({ success: true, data: { user: MANAGER_USER } }), {
            status: 200,
          });
        }
        attempts += 1;
        if (attempts === 1) {
          return new Response(
            JSON.stringify({
              success: false,
              error: { code: 'DB_DOWN', message: 'Database connection temporarily unavailable' },
            }),
            { status: 500 },
          );
        }
        return new Response(JSON.stringify({ success: true, data: SAMPLE_OVERVIEW }), {
          status: 200,
        });
      }),
    );

    renderWithRouter('/');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Database connection temporarily unavailable',
      );
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Total Active Rooms')).toBeInTheDocument();
    });
  });
});
