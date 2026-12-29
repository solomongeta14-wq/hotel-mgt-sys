import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import type { AuthUser, RoomCategoryItem } from '../types/dashboard';

const MANAGER_USER: AuthUser = {
  id: 'user-mgr',
  email: 'manager@grandhorizon.et',
  fullName: 'Dawit Mekonnen',
  roleCode: 'GENERAL_MANAGER',
  roleName: 'General Manager',
  permissions: ['dashboard:view', 'category:view', 'category:manage', 'pricing:approve'],
};

const RECEPTIONIST_USER: AuthUser = {
  id: 'user-rec',
  email: 'reception@grandhorizon.et',
  fullName: 'Tigist Haile',
  roleCode: 'RECEPTIONIST',
  roleName: 'Front Desk Receptionist',
  permissions: ['dashboard:view', 'category:view'],
};

const SAMPLE_CATEGORIES: RoomCategoryItem[] = [
  {
    id: 'cat-1',
    code: 'DLX-DBL',
    categoryType: 'DELUXE',
    name: 'Deluxe Double',
    description: 'Spacious balcony room',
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
    _count: { rooms: 8 },
  },
];

function renderCategories(user: AuthUser) {
  localStorage.setItem('hms_auth_token', 'test-token');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/auth/me')) {
        return new Response(JSON.stringify({ success: true, data: { user } }), { status: 200 });
      }
      if (url.includes('/api/categories/availability-quote')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                category: SAMPLE_CATEGORIES[0],
                operationalRoomCount: 8,
                availableCount: 4,
                quote: {
                  nights: 3,
                  pricingPlan: 'NIGHTLY',
                  roomSubtotal: 16200,
                  extraGuestCharge: 0,
                  childCharge: 0,
                  extraBedCharge: 0,
                  discountAmount: 2430,
                  appliedPromoCode: 'HORIZON15',
                  netSubtotal: 13770,
                  taxAmount: 2065.5,
                  serviceChargeAmount: 1377,
                  grandTotal: 17212.5,
                  depositRequired: 5163.75,
                  depositPercent: 30,
                  taxRatePercent: 15,
                  serviceChargePercent: 10,
                  cancellationPolicy: 'Free 48h',
                  nightlyBreakdown: [],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/api/categories/rate-rules')) {
        return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
      }
      if (url.includes('/api/categories/promotions')) {
        return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
      }
      if (url.includes('/api/categories/rate-changes')) {
        return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
      }
      if (url.includes('/api/categories')) {
        return new Response(JSON.stringify({ success: true, data: SAMPLE_CATEGORIES }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
    }),
  );

  return render(
    <MemoryRouter initialEntries={['/dashboard/categories']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Module 03 Frontend Categories & Pricing', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('displays room categories and calculates live availability quote with promo discount', async () => {
    renderCategories(MANAGER_USER);

    await waitFor(() => {
      expect(screen.getByText('Deluxe Double')).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /availability & price quote/i }));

    await waitFor(() => {
      expect(screen.getByText(/4 of 8 rooms available/i)).toBeInTheDocument();
      expect(screen.getByText(/Promo \(HORIZON15\)/i)).toBeInTheDocument();
    });
  });

  it('hides category creation and rate adjustment controls for Receptionist', async () => {
    renderCategories(RECEPTIONIST_USER);

    await waitFor(() => {
      expect(screen.getByText('Deluxe Double')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /new category/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /adjust \/ propose rate/i })).not.toBeInTheDocument();
  });
});
