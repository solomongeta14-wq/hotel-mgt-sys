import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import type { AuthUser, RoomCategoryItem, RoomDetailItem } from '../types/dashboard';

const MANAGER_USER: AuthUser = {
  id: 'user-mgr',
  email: 'manager@grandhorizon.et',
  fullName: 'Dawit Mekonnen',
  roleCode: 'GENERAL_MANAGER',
  roleName: 'General Manager',
  permissions: [
    'dashboard:view',
    'dashboard:rooms:view',
    'room:manage',
    'room:status:update',
    'room:out_of_service',
    'room:assign',
  ],
};

const HOUSEKEEPING_USER: AuthUser = {
  id: 'user-hk',
  email: 'housekeeping@grandhorizon.et',
  fullName: 'Meron Girma',
  roleCode: 'HOUSEKEEPING_SUPERVISOR',
  roleName: 'Housekeeping Supervisor',
  permissions: ['dashboard:view', 'dashboard:rooms:view', 'room:status:update', 'room:out_of_service'],
};

const CATEGORIES: RoomCategoryItem[] = [
  {
    id: 'cat-1',
    code: 'DLX-DBL',
    categoryType: 'DELUXE',
    name: 'Deluxe Double',
    description: 'Spacious room',
    baseRate: 5400,
    weeklyRate: 33600,
    monthlyRate: 126000,
    maxAdults: 2,
    maxChildren: 1,
    bedType: 'Queen',
    amenities: ['Wi-Fi', 'Balcony'],
    extraBedRate: 1100,
    extraGuestRate: 1400,
    childRate: 650,
    taxRatePercent: 15,
    serviceChargePercent: 10,
    depositPercent: 30,
    cancellationPolicy: 'Free 48h',
    isActive: true,
  },
];

const SAMPLE_ROOMS: RoomDetailItem[] = [
  {
    id: 'room-102',
    roomNumber: '102',
    floor: 1,
    building: 'Main Building',
    wing: 'East',
    categoryId: 'cat-1',
    capacity: 2,
    bedConfiguration: '1 Queen Bed',
    description: 'Bright East Wing room',
    amenities: ['Wi-Fi', 'Smart TV'],
    facilities: ['Safe'],
    accessibilityFeatures: ['Step-free entrance'],
    photos: [],
    status: 'AVAILABLE',
    outOfServiceReason: null,
    isActive: true,
    notes: null,
    isSeeded: true,
    category: { id: 'cat-1', name: 'Deluxe Double', code: 'DLX-DBL', baseRate: 5400 },
  },
];

function renderRooms(user: AuthUser) {
  localStorage.setItem('hms_auth_token', 'test-token');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/auth/me')) {
        return new Response(JSON.stringify({ success: true, data: { user } }), { status: 200 });
      }
      if (url.includes('/api/rooms/categories')) {
        return new Response(JSON.stringify({ success: true, data: CATEGORIES }), { status: 200 });
      }
      if (url.includes('/api/rooms') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            success: true,
            data: { ...SAMPLE_ROOMS[0], id: 'room-601', roomNumber: '601' },
          }),
          { status: 201 },
        );
      }
      if (url.includes('/api/rooms')) {
        return new Response(JSON.stringify({ success: true, data: SAMPLE_ROOMS }), { status: 200 });
      }
      return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
    }),
  );

  return render(
    <MemoryRouter initialEntries={['/dashboard/rooms']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Module 02 Frontend Room Management', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders room cards, switches to table view, and opens Create Room modal for manager', async () => {
    renderRooms(MANAGER_USER);

    await waitFor(() => {
      expect(screen.getByText('Room #102')).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /table view/i }));
    expect(screen.getByText('#102')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add room/i }));
    expect(screen.getByRole('dialog', { name: /add new room/i })).toBeInTheDocument();
  });

  it('hides Add Room and Assign controls when logged in as Housekeeping Supervisor', async () => {
    renderRooms(HOUSEKEEPING_USER);

    await waitFor(() => {
      expect(screen.getByText('Room #102')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /add room/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^assign$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /status/i })).toBeInTheDocument();
  });
});
