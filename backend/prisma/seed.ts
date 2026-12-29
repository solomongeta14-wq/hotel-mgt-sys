import {
  ActivityType,
  AdjustmentType,
  AlertCategory,
  AlertSeverity,
  AlertStatus,
  BookingChannel,
  Department,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  RateChangeStatus,
  RateRuleType,
  ReservationStatus,
  RoomStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PERMISSIONS, ROLE_PERMISSION_MAP, ROLES } from '../src/constants/permissions.js';

const prisma = new PrismaClient();

function utcDayOffset(daysOffset: number, hour = 12): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset, hour, 0, 0, 0),
  );
}

export async function seedDatabase(): Promise<void> {
  // 1. System Settings
  const existingSetting = await prisma.systemSetting.findFirst();
  if (!existingSetting) {
    await prisma.systemSetting.create({
      data: {
        hotelName: 'Grand Horizon Hotel',
        defaultCurrency: 'ETB',
        taxRatePercent: 15.0,
        serviceChargePercent: 10.0,
        checkInTime: '14:00',
        checkOutTime: '12:00',
        timezone: 'Africa/Addis_Ababa',
      },
    });
  }

  // 2. Permissions
  const permissionDefs = [
    { code: PERMISSIONS.DASHBOARD_VIEW, name: 'View Dashboard', module: 'dashboard' },
    { code: PERMISSIONS.DASHBOARD_ROOMS_VIEW, name: 'View Room KPIs', module: 'dashboard' },
    {
      code: PERMISSIONS.DASHBOARD_RESERVATIONS_VIEW,
      name: 'View Operations & Bookings',
      module: 'dashboard',
    },
    { code: PERMISSIONS.DASHBOARD_REVENUE_VIEW, name: 'View Revenue Analytics', module: 'dashboard' },
    { code: PERMISSIONS.DASHBOARD_PAYMENTS_VIEW, name: 'View Recent Payments', module: 'dashboard' },
    {
      code: PERMISSIONS.DASHBOARD_ACTIVITIES_VIEW,
      name: 'View Guest Activities',
      module: 'dashboard',
    },
    {
      code: PERMISSIONS.DASHBOARD_ALERTS_VIEW,
      name: 'View Operational Alerts',
      module: 'dashboard',
    },
    {
      code: PERMISSIONS.DASHBOARD_ALERTS_MANAGE,
      name: 'Acknowledge & Resolve Alerts',
      module: 'dashboard',
    },
    { code: PERMISSIONS.ROOM_MANAGE, name: 'Create, Edit & Deactivate Rooms', module: 'rooms' },
    { code: PERMISSIONS.ROOM_STATUS_UPDATE, name: 'Update Room Cleaning Status', module: 'rooms' },
    { code: PERMISSIONS.ROOM_OUT_OF_SERVICE, name: 'Mark Rooms Out of Service', module: 'rooms' },
    { code: PERMISSIONS.ROOM_ASSIGN, name: 'Assign Rooms to Reservations', module: 'rooms' },
    { code: PERMISSIONS.CATEGORY_VIEW, name: 'View Room Categories & Rates', module: 'categories' },
    { code: PERMISSIONS.CATEGORY_MANAGE, name: 'Manage Categories, Rules & Promotions', module: 'categories' },
    { code: PERMISSIONS.PRICING_APPROVE, name: 'Approve Room Rate Changes', module: 'categories' },
  ];

  const permissionMap = new Map<string, string>();
  for (const p of permissionDefs) {
    const rec = await prisma.permission.upsert({
      where: { code: p.code },
      update: { name: p.name, module: p.module },
      create: p,
    });
    permissionMap.set(p.code, rec.id);
  }

  // 3. Roles & RolePermissions
  const roleNames: Record<string, { name: string; description: string }> = {
    [ROLES.GENERAL_MANAGER]: {
      name: 'General Manager',
      description: 'Full access across hotel operations, financials, and analytics',
    },
    [ROLES.RECEPTIONIST]: {
      name: 'Front Desk Receptionist',
      description: 'Manages arrivals, departures, room readiness, bookings, and guest activities',
    },
    [ROLES.ACCOUNTANT]: {
      name: 'Hotel Accountant',
      description: 'Accesses financial summaries, department revenue, and payment reconciliation',
    },
    [ROLES.HOUSEKEEPING_SUPERVISOR]: {
      name: 'Housekeeping Supervisor',
      description: 'Monitors room cleaning status, maintenance blocks, and housekeeping alerts',
    },
  };

  const roleIdMap = new Map<string, string>();
  for (const [roleCode, permCodes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const meta = roleNames[roleCode];
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: { name: meta.name, description: meta.description },
      create: { code: roleCode, name: meta.name, description: meta.description },
    });
    roleIdMap.set(roleCode, role.id);

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: permCodes.map((code) => ({
        roleId: role.id,
        permissionId: permissionMap.get(code)!,
      })),
    });
  }

  // 4. Demo Users (password: HotelPass123!)
  const passwordHash = await bcrypt.hash('HotelPass123!', 10);
  const demoUsers = [
    {
      email: 'manager@grandhorizon.et',
      fullName: 'Dawit Mekonnen',
      phone: '+251911223344',
      roleCode: ROLES.GENERAL_MANAGER,
    },
    {
      email: 'reception@grandhorizon.et',
      fullName: 'Tigist Haile',
      phone: '+251911334455',
      roleCode: ROLES.RECEPTIONIST,
    },
    {
      email: 'accountant@grandhorizon.et',
      fullName: 'Yonas Tadesse',
      phone: '+251911445566',
      roleCode: ROLES.ACCOUNTANT,
    },
    {
      email: 'housekeeping@grandhorizon.et',
      fullName: 'Meron Girma',
      phone: '+251911556677',
      roleCode: ROLES.HOUSEKEEPING_SUPERVISOR,
    },
  ];

  let managerUserId = '';
  let accountantUserId = '';
  for (const u of demoUsers) {
    const upserted = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        fullName: u.fullName,
        phone: u.phone,
        roleId: roleIdMap.get(u.roleCode)!,
        isActive: true,
      },
      create: {
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        passwordHash,
        roleId: roleIdMap.get(u.roleCode)!,
        isActive: true,
      },
    });
    if (u.roleCode === ROLES.GENERAL_MANAGER) {
      managerUserId = upserted.id;
    }
    if (u.roleCode === ROLES.ACCOUNTANT) {
      accountantUserId = upserted.id;
    }
  }

  // Clear previously seeded operational records idempotently
  await prisma.rateChangeHistory.deleteMany({});
  await prisma.rateRule.deleteMany({ where: { isSeeded: true } });
  await prisma.promotion.deleteMany({ where: { isSeeded: true } });
  await prisma.roomAssignmentHistory.deleteMany({});
  await prisma.roomStatusHistory.deleteMany({});
  await prisma.operationalAlert.deleteMany({ where: { isSeeded: true } });
  await prisma.guestActivity.deleteMany({ where: { isSeeded: true } });
  await prisma.payment.deleteMany({ where: { isSeeded: true } });
  await prisma.reservation.deleteMany({ where: { isSeeded: true } });
  await prisma.guest.deleteMany({ where: { isSeeded: true } });

  // 5. Room Categories (upserted by code so non-seeded rooms never break FK)
  const categorySeeds = [
    {
      code: 'STD-SGL',
      categoryType: 'SINGLE',
      name: 'Standard Single',
      description: 'Cozy city-view room ideal for solo business travelers',
      baseRate: 3200,
      weeklyRate: 19500,
      monthlyRate: 74000,
      maxAdults: 1,
      maxChildren: 0,
      bedType: 'Single',
      amenities: ['Wi-Fi', 'Work Desk', 'Smart TV', 'Coffee Maker'],
      extraBedRate: 750,
      extraGuestRate: 900,
      childRate: 450,
      taxRatePercent: 15,
      serviceChargePercent: 10,
      depositPercent: 25,
      cancellationPolicy: 'Free cancellation up to 24 hours before check-in; 1 night penalty thereafter.',
    },
    {
      code: 'DLX-DBL',
      categoryType: 'DELUXE',
      name: 'Deluxe Double',
      description: 'Spacious double room with balcony and lounge seating',
      baseRate: 5400,
      weeklyRate: 33600,
      monthlyRate: 126000,
      maxAdults: 2,
      maxChildren: 1,
      bedType: 'Queen',
      amenities: ['Wi-Fi', 'Balcony', 'Minibar', 'Rain Shower', 'Safe'],
      extraBedRate: 1100,
      extraGuestRate: 1400,
      childRate: 650,
      taxRatePercent: 15,
      serviceChargePercent: 10,
      depositPercent: 30,
      cancellationPolicy: 'Free cancellation up to 48 hours before arrival; 50% deposit retained after.',
    },
    {
      code: 'EXEC-SUITE',
      categoryType: 'EXECUTIVE',
      name: 'Executive Suite',
      description: 'Separate living area, dining nook, and club lounge access',
      baseRate: 9800,
      weeklyRate: 61500,
      monthlyRate: 230000,
      maxAdults: 3,
      maxChildren: 2,
      bedType: 'King',
      amenities: ['Wi-Fi', 'Club Access', 'Espresso Machine', 'Bathtub', 'Airport Shuttle'],
      extraBedRate: 1600,
      extraGuestRate: 2000,
      childRate: 900,
      taxRatePercent: 15,
      serviceChargePercent: 10,
      depositPercent: 40,
      cancellationPolicy: 'Free cancellation up to 72 hours before check-in; non-refundable inside 72h.',
    },
    {
      code: 'PRES-SUITE',
      categoryType: 'SUITE',
      name: 'Presidential Suite',
      description: 'Panoramic top-floor suite with private terrace and concierge',
      baseRate: 18500,
      weeklyRate: 118000,
      monthlyRate: 440000,
      maxAdults: 4,
      maxChildren: 2,
      bedType: 'King + Twin',
      amenities: ['Private Terrace', 'Butler Service', 'Jacuzzi', 'Meeting Room'],
      extraBedRate: 2500,
      extraGuestRate: 3000,
      childRate: 1200,
      taxRatePercent: 15,
      serviceChargePercent: 10,
      depositPercent: 50,
      cancellationPolicy: '50% advance deposit required; free modification up to 7 days prior.',
    },
  ];

  const categories = await Promise.all(
    categorySeeds.map((cat) =>
      prisma.roomCategory.upsert({
        where: { code: cat.code },
        update: { ...cat, isActive: true, isSeeded: true },
        create: { ...cat, isActive: true, isSeeded: true },
      }),
    ),
  );

  // 5b. Rate Rules (Seasonal, Weekend, Holiday)
  await prisma.rateRule.createMany({
    data: [
      {
        categoryId: categories[1].id,
        name: 'Weekend Premium (Fri & Sat)',
        ruleType: RateRuleType.WEEKEND,
        adjustmentType: AdjustmentType.PERCENT,
        adjustmentValue: 15,
        daysOfWeek: [5, 6],
        priority: 20,
        isActive: true,
        isSeeded: true,
      },
      {
        categoryId: categories[2].id,
        name: 'African Union Summit Peak Season',
        ruleType: RateRuleType.SEASONAL,
        adjustmentType: AdjustmentType.PERCENT,
        adjustmentValue: 20,
        startDate: utcDayOffset(-5, 0),
        endDate: utcDayOffset(45, 23),
        priority: 30,
        isActive: true,
        isSeeded: true,
      },
      {
        categoryId: categories[0].id,
        name: 'New Year Holiday Flat Surcharge',
        ruleType: RateRuleType.HOLIDAY,
        adjustmentType: AdjustmentType.FIXED,
        adjustmentValue: 500,
        startDate: utcDayOffset(5, 0),
        endDate: utcDayOffset(20, 23),
        priority: 25,
        isActive: true,
        isSeeded: true,
      },
    ],
  });

  // 5c. Promotions & Discounts
  await prisma.promotion.upsert({
    where: { code: 'HORIZON15' },
    update: {
      name: 'Direct Booking 15% Off',
      categoryId: null,
      discountType: AdjustmentType.PERCENT,
      discountValue: 15,
      minNights: 2,
      validFrom: utcDayOffset(-30, 0),
      validTo: utcDayOffset(180, 23),
      isActive: true,
      isSeeded: true,
    },
    create: {
      code: 'HORIZON15',
      name: 'Direct Booking 15% Off',
      categoryId: null,
      discountType: AdjustmentType.PERCENT,
      discountValue: 15,
      minNights: 2,
      validFrom: utcDayOffset(-30, 0),
      validTo: utcDayOffset(180, 23),
      isActive: true,
      isSeeded: true,
    },
  });

  await prisma.promotion.upsert({
    where: { code: 'CORP500' },
    update: {
      name: 'Corporate Partner Fixed Discount',
      categoryId: categories[1].id,
      discountType: AdjustmentType.FIXED,
      discountValue: 500,
      minNights: 1,
      validFrom: utcDayOffset(-30, 0),
      validTo: utcDayOffset(180, 23),
      isActive: true,
      isSeeded: true,
    },
    create: {
      code: 'CORP500',
      name: 'Corporate Partner Fixed Discount',
      categoryId: categories[1].id,
      discountType: AdjustmentType.FIXED,
      discountValue: 500,
      minNights: 1,
      validFrom: utcDayOffset(-30, 0),
      validTo: utcDayOffset(180, 23),
      isActive: true,
      isSeeded: true,
    },
  });

  // 5d. Rate Change History (1 approved, 1 pending approval)
  await prisma.rateChangeHistory.createMany({
    data: [
      {
        categoryId: categories[1].id,
        previousBaseRate: 5000,
        newBaseRate: 5400,
        previousWeeklyRate: 31500,
        newWeeklyRate: 33600,
        previousMonthlyRate: 118000,
        newMonthlyRate: 126000,
        reason: 'Q4 inflation and utility adjustment',
        status: RateChangeStatus.APPROVED,
        requestedById: accountantUserId,
        approvedById: managerUserId,
        approvedAt: utcDayOffset(-14, 10),
      },
      {
        categoryId: categories[2].id,
        previousBaseRate: 9800,
        newBaseRate: 10500,
        previousWeeklyRate: 61500,
        newWeeklyRate: 66000,
        previousMonthlyRate: 230000,
        newMonthlyRate: 245000,
        reason: 'Proposed Q1 executive lounge upgrade pricing',
        status: RateChangeStatus.PENDING_APPROVAL,
        requestedById: accountantUserId,
      },
    ],
  });

  // 6. Rooms (20 rooms across statuses)
  const roomSpecs: Array<{
    roomNumber: string;
    floor: number;
    wing: string;
    categoryIdx: number;
    status: RoomStatus;
    notes?: string;
  }> = [
    { roomNumber: '101', floor: 1, wing: 'East', categoryIdx: 0, status: RoomStatus.OCCUPIED },
    { roomNumber: '102', floor: 1, wing: 'East', categoryIdx: 0, status: RoomStatus.AVAILABLE },
    { roomNumber: '103', floor: 1, wing: 'East', categoryIdx: 0, status: RoomStatus.DIRTY },
    { roomNumber: '104', floor: 1, wing: 'West', categoryIdx: 0, status: RoomStatus.RESERVED },
    { roomNumber: '105', floor: 1, wing: 'West', categoryIdx: 0, status: RoomStatus.CLEANING },
    { roomNumber: '201', floor: 2, wing: 'East', categoryIdx: 1, status: RoomStatus.OCCUPIED },
    { roomNumber: '202', floor: 2, wing: 'East', categoryIdx: 1, status: RoomStatus.OCCUPIED },
    { roomNumber: '203', floor: 2, wing: 'East', categoryIdx: 1, status: RoomStatus.AVAILABLE },
    { roomNumber: '204', floor: 2, wing: 'West', categoryIdx: 1, status: RoomStatus.RESERVED },
    { roomNumber: '205', floor: 2, wing: 'West', categoryIdx: 1, status: RoomStatus.DIRTY },
    {
      roomNumber: '206',
      floor: 2,
      wing: 'West',
      categoryIdx: 1,
      status: RoomStatus.MAINTENANCE,
      notes: 'HVAC thermostat replacement scheduled',
    },
    { roomNumber: '301', floor: 3, wing: 'East', categoryIdx: 1, status: RoomStatus.OCCUPIED },
    { roomNumber: '302', floor: 3, wing: 'East', categoryIdx: 1, status: RoomStatus.AVAILABLE },
    { roomNumber: '303', floor: 3, wing: 'West', categoryIdx: 2, status: RoomStatus.OCCUPIED },
    { roomNumber: '304', floor: 3, wing: 'West', categoryIdx: 2, status: RoomStatus.RESERVED },
    { roomNumber: '305', floor: 3, wing: 'West', categoryIdx: 2, status: RoomStatus.AVAILABLE },
    { roomNumber: '401', floor: 4, wing: 'Tower', categoryIdx: 2, status: RoomStatus.OCCUPIED },
    { roomNumber: '402', floor: 4, wing: 'Tower', categoryIdx: 2, status: RoomStatus.DIRTY },
    {
      roomNumber: '403',
      floor: 4,
      wing: 'Tower',
      categoryIdx: 2,
      status: RoomStatus.OUT_OF_SERVICE,
      notes: 'Balcony railing repainting',
    },
    { roomNumber: '501', floor: 5, wing: 'Penthouse', categoryIdx: 3, status: RoomStatus.OCCUPIED },
  ];

  const ROOM_PHOTOS_BY_CAT = [
    [
      'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80',
    ],
    [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=900&q=80',
    ],
    [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=900&q=80',
    ],
    [
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80',
    ],
  ];

  const rooms = await Promise.all(
    roomSpecs.map((r) => {
      const cat = categories[r.categoryIdx];
      const isAccessible = r.floor === 1 || r.roomNumber === '203' || r.roomNumber === '305';
      const roomPayload = {
        roomNumber: r.roomNumber,
        floor: r.floor,
        building: r.floor >= 4 ? 'Skyline Tower' : 'Main Building',
        wing: r.wing,
        categoryId: cat.id,
        capacity: cat.maxAdults + cat.maxChildren,
        bedConfiguration: cat.bedType,
        description: `${cat.name} located on Floor ${r.floor} (${r.wing} Wing) with modern hospitality finishes.`,
        amenities: cat.amenities,
        facilities: ['High-Speed Wi-Fi', 'Climate Control', '24/7 Room Service', 'In-Room Safe'],
        accessibilityFeatures: isAccessible
          ? ['Step-free entrance', 'Roll-in shower', 'Grab bars']
          : [],
        photos: ROOM_PHOTOS_BY_CAT[r.categoryIdx],
        status: r.status,
        outOfServiceReason:
          r.status === RoomStatus.OUT_OF_SERVICE || r.status === RoomStatus.MAINTENANCE
            ? r.notes ?? 'Scheduled engineering work'
            : null,
        notes: r.notes ?? null,
        isActive: true,
        isSeeded: true,
      };
      return prisma.room.upsert({
        where: { roomNumber: r.roomNumber },
        update: roomPayload,
        create: roomPayload,
      });
    }),
  );

  const roomByNum = new Map(rooms.map((r) => [r.roomNumber, r]));

  // 7. Guests
  const guests = await Promise.all([
    prisma.guest.create({
      data: {
        fullName: 'Abebe Bikila',
        email: 'abebe.b@example.et',
        phone: '+251911000101',
        nationality: 'Ethiopian',
        vipStatus: true,
        preferences: 'High floor, quiet corner, Ethiopian coffee service',
        isSeeded: true,
      },
    }),
    prisma.guest.create({
      data: {
        fullName: 'Sarah Jenkins',
        email: 's.jenkins@globalcorp.com',
        phone: '+447700900112',
        nationality: 'British',
        vipStatus: true,
        preferences: 'Late check-out requested, hypoallergenic pillows',
        isSeeded: true,
      },
    }),
    prisma.guest.create({
      data: {
        fullName: 'Samuel Tesfaye',
        email: 'samuel.t@example.et',
        phone: '+251922112233',
        nationality: 'Ethiopian',
        vipStatus: false,
        isSeeded: true,
      },
    }),
    prisma.guest.create({
      data: {
        fullName: 'Amina Hassan',
        email: 'amina.hassan@example.org',
        phone: '+254712345678',
        nationality: 'Kenyan',
        vipStatus: false,
        preferences: 'Vegetarian breakfast',
        isSeeded: true,
      },
    }),
    prisma.guest.create({
      data: {
        fullName: 'Dr. Daniel Bekele',
        email: 'd.bekele@au-mission.org',
        phone: '+251913998877',
        nationality: 'Ethiopian',
        vipStatus: true,
        isSeeded: true,
      },
    }),
    prisma.guest.create({
      data: {
        fullName: 'Claire Dubois',
        email: 'claire.dubois@example.fr',
        phone: '+33612345678',
        nationality: 'French',
        vipStatus: false,
        isSeeded: true,
      },
    }),
  ]);

  // 8. Reservations (Current check-ins, today's arrivals/departures/check-ins/check-outs, pending, historical stays)
  const reservationsData = [
    // Checked-in guests (occupying rooms today)
    {
      bookingReference: 'GH-2026-1001',
      guestId: guests[0].id,
      roomCategoryId: categories[3].id,
      roomId: roomByNum.get('501')!.id,
      checkInDate: utcDayOffset(-2, 14),
      checkOutDate: utcDayOffset(2, 12),
      actualCheckInAt: utcDayOffset(-2, 14),
      adults: 2,
      children: 0,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.STAFF,
      totalAmount: 74000,
    },
    {
      bookingReference: 'GH-2026-1002',
      guestId: guests[1].id,
      roomCategoryId: categories[2].id,
      roomId: roomByNum.get('401')!.id,
      checkInDate: utcDayOffset(0, 14),
      checkOutDate: utcDayOffset(3, 12),
      actualCheckInAt: utcDayOffset(0, 11), // Checked in today!
      adults: 1,
      children: 0,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.WEBSITE,
      totalAmount: 29400,
    },
    {
      bookingReference: 'GH-2026-1003',
      guestId: guests[2].id,
      roomCategoryId: categories[1].id,
      roomId: roomByNum.get('201')!.id,
      checkInDate: utcDayOffset(0, 14),
      checkOutDate: utcDayOffset(2, 12),
      actualCheckInAt: utcDayOffset(0, 13), // Checked in today!
      adults: 2,
      children: 1,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.WALK_IN,
      totalAmount: 10800,
    },
    {
      bookingReference: 'GH-2026-1004',
      guestId: guests[3].id,
      roomCategoryId: categories[1].id,
      roomId: roomByNum.get('202')!.id,
      checkInDate: utcDayOffset(-3, 14),
      checkOutDate: utcDayOffset(0, 12), // Scheduled departure today (still checked-in)
      actualCheckInAt: utcDayOffset(-3, 15),
      adults: 1,
      children: 0,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.PHONE,
      totalAmount: 16200,
    },
    {
      bookingReference: 'GH-2026-1005',
      guestId: guests[4].id,
      roomCategoryId: categories[2].id,
      roomId: roomByNum.get('303')!.id,
      checkInDate: utcDayOffset(-1, 14),
      checkOutDate: utcDayOffset(1, 12),
      actualCheckInAt: utcDayOffset(-1, 16),
      adults: 1,
      children: 0,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.EMAIL,
      totalAmount: 19600,
    },
    {
      bookingReference: 'GH-2026-1006',
      guestId: guests[5].id,
      roomCategoryId: categories[1].id,
      roomId: roomByNum.get('301')!.id,
      checkInDate: utcDayOffset(-1, 14),
      checkOutDate: utcDayOffset(4, 12),
      actualCheckInAt: utcDayOffset(-1, 14),
      adults: 2,
      children: 0,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.WEBSITE,
      totalAmount: 27000,
    },
    {
      bookingReference: 'GH-2026-1007',
      guestId: guests[2].id,
      roomCategoryId: categories[0].id,
      roomId: roomByNum.get('101')!.id,
      checkInDate: utcDayOffset(-2, 14),
      checkOutDate: utcDayOffset(1, 12),
      actualCheckInAt: utcDayOffset(-2, 15),
      adults: 1,
      children: 0,
      status: ReservationStatus.CHECKED_IN,
      channel: BookingChannel.STAFF,
      totalAmount: 9600,
    },
    // Today's check-out completed
    {
      bookingReference: 'GH-2026-1008',
      guestId: guests[5].id,
      roomCategoryId: categories[0].id,
      roomId: roomByNum.get('103')!.id,
      checkInDate: utcDayOffset(-3, 14),
      checkOutDate: utcDayOffset(0, 12),
      actualCheckInAt: utcDayOffset(-3, 14),
      actualCheckOutAt: utcDayOffset(0, 10),
      adults: 1,
      children: 0,
      status: ReservationStatus.COMPLETED,
      channel: BookingChannel.WEBSITE,
      totalAmount: 9600,
    },
    // Expected arrivals today (confirmed)
    {
      bookingReference: 'GH-2026-1009',
      guestId: guests[4].id,
      roomCategoryId: categories[2].id,
      roomId: roomByNum.get('304')!.id,
      checkInDate: utcDayOffset(0, 14),
      checkOutDate: utcDayOffset(3, 12),
      adults: 2,
      children: 0,
      status: ReservationStatus.CONFIRMED,
      channel: BookingChannel.WEBSITE,
      totalAmount: 29400,
    },
    {
      bookingReference: 'GH-2026-1010',
      guestId: guests[0].id,
      roomCategoryId: categories[1].id,
      roomId: roomByNum.get('204')!.id,
      checkInDate: utcDayOffset(0, 15),
      checkOutDate: utcDayOffset(2, 12),
      adults: 2,
      children: 0,
      status: ReservationStatus.CONFIRMED,
      channel: BookingChannel.PHONE,
      totalAmount: 10800,
    },
    // Pending reservations
    {
      bookingReference: 'GH-2026-1011',
      guestId: guests[3].id,
      roomCategoryId: categories[0].id,
      roomId: roomByNum.get('104')!.id,
      checkInDate: utcDayOffset(1, 14),
      checkOutDate: utcDayOffset(4, 12),
      adults: 1,
      children: 0,
      status: ReservationStatus.PENDING,
      channel: BookingChannel.WEBSITE,
      totalAmount: 9600,
    },
    {
      bookingReference: 'GH-2026-1012',
      guestId: guests[1].id,
      roomCategoryId: categories[2].id,
      roomId: null,
      checkInDate: utcDayOffset(2, 14),
      checkOutDate: utcDayOffset(5, 12),
      adults: 2,
      children: 1,
      status: ReservationStatus.PENDING,
      channel: BookingChannel.EMAIL,
      totalAmount: 29400,
    },
    // Historical completed stays over the past 60 days for realistic occupancy/revenue trends
    {
      bookingReference: 'GH-2026-0985',
      guestId: guests[0].id,
      roomCategoryId: categories[2].id,
      roomId: roomByNum.get('305')!.id,
      checkInDate: utcDayOffset(-14, 14),
      checkOutDate: utcDayOffset(-10, 12),
      actualCheckInAt: utcDayOffset(-14, 14),
      actualCheckOutAt: utcDayOffset(-10, 11),
      adults: 2,
      children: 0,
      status: ReservationStatus.COMPLETED,
      channel: BookingChannel.STAFF,
      totalAmount: 39200,
    },
    {
      bookingReference: 'GH-2026-0972',
      guestId: guests[1].id,
      roomCategoryId: categories[1].id,
      roomId: roomByNum.get('203')!.id,
      checkInDate: utcDayOffset(-22, 14),
      checkOutDate: utcDayOffset(-17, 12),
      actualCheckInAt: utcDayOffset(-22, 15),
      actualCheckOutAt: utcDayOffset(-17, 11),
      adults: 2,
      children: 0,
      status: ReservationStatus.COMPLETED,
      channel: BookingChannel.WEBSITE,
      totalAmount: 27000,
    },
    {
      bookingReference: 'GH-2026-0950',
      guestId: guests[4].id,
      roomCategoryId: categories[3].id,
      roomId: roomByNum.get('501')!.id,
      checkInDate: utcDayOffset(-45, 14),
      checkOutDate: utcDayOffset(-40, 12),
      actualCheckInAt: utcDayOffset(-45, 14),
      actualCheckOutAt: utcDayOffset(-40, 12),
      adults: 2,
      children: 1,
      status: ReservationStatus.COMPLETED,
      channel: BookingChannel.EMAIL,
      totalAmount: 92500,
    },
  ];

  const createdReservations = [];
  for (const r of reservationsData) {
    const created = await prisma.reservation.create({
      data: { ...r, isSeeded: true },
    });
    createdReservations.push(created);
  }

  // Confirmed reservation awaiting room assignment (for Module 02 assignment workflow)
  const awaitingAssignment = await prisma.reservation.create({
    data: {
      bookingReference: 'GH-2026-1013',
      guestId: guests[5].id,
      roomCategoryId: categories[1].id,
      roomId: null,
      checkInDate: utcDayOffset(1, 14),
      checkOutDate: utcDayOffset(4, 12),
      adults: 2,
      children: 0,
      status: ReservationStatus.CONFIRMED,
      channel: BookingChannel.WEBSITE,
      totalAmount: 16200,
      specialRequests: 'Quiet room away from elevator',
      isSeeded: true,
    },
  });
  createdReservations.push(awaitingAssignment);

  // Seed Room Status & Assignment History
  await prisma.roomStatusHistory.createMany({
    data: [
      {
        roomId: roomByNum.get('206')!.id,
        previousStatus: RoomStatus.AVAILABLE,
        newStatus: RoomStatus.MAINTENANCE,
        reason: 'HVAC thermostat replacement scheduled',
        changedById: managerUserId,
      },
      {
        roomId: roomByNum.get('403')!.id,
        previousStatus: RoomStatus.DIRTY,
        newStatus: RoomStatus.OUT_OF_SERVICE,
        reason: 'Balcony railing repainting',
        changedById: managerUserId,
      },
      {
        roomId: roomByNum.get('103')!.id,
        previousStatus: RoomStatus.OCCUPIED,
        newStatus: RoomStatus.DIRTY,
        reason: 'Guest checked out of GH-2026-1008',
        changedById: managerUserId,
      },
    ],
  });

  await prisma.roomAssignmentHistory.createMany({
    data: [
      {
        roomId: roomByNum.get('501')!.id,
        reservationId: createdReservations[0].id,
        assignedById: managerUserId,
        notes: 'VIP Presidential Suite pre-assignment',
      },
      {
        roomId: roomByNum.get('401')!.id,
        reservationId: createdReservations[1].id,
        assignedById: managerUserId,
        notes: 'Early check-in room allocation',
      },
    ],
  });

  // 9. Payments across departments and time buckets (daily, weekly, monthly, annual)
  const paymentSeeds = [
    {
      receiptNumber: 'RCP-2026-9001',
      reservationId: createdReservations[1].id,
      guestId: guests[1].id,
      department: Department.ROOMS,
      amount: 29400,
      method: PaymentMethod.CARD,
      status: PaymentStatus.PAID,
      reference: 'TXN-CHAPA-8831',
      paidAt: utcDayOffset(0, 11),
    },
    {
      receiptNumber: 'RCP-2026-9002',
      reservationId: createdReservations[2].id,
      guestId: guests[2].id,
      department: Department.ROOMS,
      amount: 10800,
      method: PaymentMethod.MOBILE_MONEY,
      status: PaymentStatus.PAID,
      reference: 'TELEBIRR-44901',
      paidAt: utcDayOffset(0, 13),
    },
    {
      receiptNumber: 'RCP-2026-9003',
      reservationId: createdReservations[0].id,
      guestId: guests[0].id,
      department: Department.RESTAURANT,
      amount: 4250,
      method: PaymentMethod.CARD,
      status: PaymentStatus.PAID,
      reference: 'REST-POS-102',
      paidAt: utcDayOffset(0, 14),
    },
    {
      receiptNumber: 'RCP-2026-9004',
      reservationId: createdReservations[4].id,
      guestId: guests[4].id,
      department: Department.POS,
      amount: 2150,
      method: PaymentMethod.CASH,
      status: PaymentStatus.PAID,
      reference: 'BAR-098',
      paidAt: utcDayOffset(-1, 20),
    },
    {
      receiptNumber: 'RCP-2026-9005',
      reservationId: createdReservations[0].id,
      guestId: guests[0].id,
      department: Department.LAUNDRY,
      amount: 1450,
      method: PaymentMethod.CARD,
      status: PaymentStatus.PAID,
      reference: 'LND-311',
      paidAt: utcDayOffset(-2, 16),
    },
    {
      receiptNumber: 'RCP-2026-9006',
      reservationId: createdReservations[0].id,
      guestId: guests[0].id,
      department: Department.ROOMS,
      amount: 74000,
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PAID,
      reference: 'CBE-992011',
      paidAt: utcDayOffset(-2, 14),
    },
    {
      receiptNumber: 'RCP-2026-9007',
      reservationId: createdReservations[5].id,
      guestId: guests[5].id,
      department: Department.SERVICES,
      amount: 3600,
      method: PaymentMethod.CARD,
      status: PaymentStatus.PAID,
      reference: 'SPA-504',
      paidAt: utcDayOffset(-4, 15),
    },
    {
      receiptNumber: 'RCP-2026-9008',
      reservationId: createdReservations[12].id,
      guestId: guests[0].id,
      department: Department.ROOMS,
      amount: 39200,
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PAID,
      reference: 'CBE-881209',
      paidAt: utcDayOffset(-10, 11),
    },
    {
      receiptNumber: 'RCP-2026-9009',
      reservationId: createdReservations[13].id,
      guestId: guests[1].id,
      department: Department.RESTAURANT,
      amount: 6800,
      method: PaymentMethod.CARD,
      status: PaymentStatus.PAID,
      reference: 'REST-POS-077',
      paidAt: utcDayOffset(-18, 19),
    },
    {
      receiptNumber: 'RCP-2026-9010',
      reservationId: createdReservations[14].id,
      guestId: guests[4].id,
      department: Department.ROOMS,
      amount: 92500,
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PAID,
      reference: 'CBE-772100',
      paidAt: utcDayOffset(-40, 12),
    },
    {
      receiptNumber: 'RCP-2026-9011',
      reservationId: createdReservations[14].id,
      guestId: guests[4].id,
      department: Department.SERVICES,
      amount: 8500,
      method: PaymentMethod.CARD,
      status: PaymentStatus.PAID,
      reference: 'CONF-209',
      paidAt: utcDayOffset(-75, 16),
    },
  ];

  await prisma.payment.createMany({
    data: paymentSeeds.map((p) => ({ ...p, isSeeded: true })),
  });

  // 10. Guest Activities
  await prisma.guestActivity.createMany({
    data: [
      {
        type: ActivityType.CHECK_IN,
        title: 'VIP Guest Checked In',
        description: 'Sarah Jenkins checked into Executive Suite 401 (early arrival approved)',
        guestId: guests[1].id,
        reservationId: createdReservations[1].id,
        roomId: roomByNum.get('401')!.id,
        recordedById: managerUserId,
        occurredAt: utcDayOffset(0, 11),
        isSeeded: true,
      },
      {
        type: ActivityType.CHECK_OUT,
        title: 'Morning Check-Out Completed',
        description: 'Claire Dubois checked out of Room 103; room queued for departure cleaning',
        guestId: guests[5].id,
        reservationId: createdReservations[7].id,
        roomId: roomByNum.get('103')!.id,
        recordedById: managerUserId,
        occurredAt: utcDayOffset(0, 10),
        isSeeded: true,
      },
      {
        type: ActivityType.PAYMENT_RECEIVED,
        title: 'Telebirr Settlement Posted',
        description: 'ETB 10,800 received from Samuel Tesfaye for Room 201',
        guestId: guests[2].id,
        reservationId: createdReservations[2].id,
        roomId: roomByNum.get('201')!.id,
        recordedById: managerUserId,
        occurredAt: utcDayOffset(0, 13),
        isSeeded: true,
      },
      {
        type: ActivityType.SERVICE_REQUEST,
        title: 'Airport Shuttle Confirmed',
        description: 'VIP transfer arranged for Dr. Daniel Bekele arriving today at 14:00',
        guestId: guests[4].id,
        reservationId: createdReservations[8].id,
        roomId: roomByNum.get('304')!.id,
        recordedById: managerUserId,
        occurredAt: utcDayOffset(0, 9),
        isSeeded: true,
      },
      {
        type: ActivityType.BOOKING_CREATED,
        title: 'New Web Reservation Pending',
        description: 'Booking GH-2026-1011 created via website awaiting deposit verification',
        guestId: guests[3].id,
        reservationId: createdReservations[10].id,
        roomId: roomByNum.get('104')!.id,
        occurredAt: utcDayOffset(-1, 17),
        isSeeded: true,
      },
    ],
  });

  // 11. Operational Alerts
  await prisma.operationalAlert.createMany({
    data: [
      {
        title: 'HVAC Maintenance Blocking Room 206',
        message: 'Room 206 is marked Maintenance while technician replaces thermostat valve.',
        severity: AlertSeverity.CRITICAL,
        category: AlertCategory.MAINTENANCE,
        status: AlertStatus.OPEN,
        targetRoute: '/dashboard/rooms?status=MAINTENANCE',
        roomId: roomByNum.get('206')!.id,
        isSeeded: true,
      },
      {
        title: '3 Dirty Rooms Awaiting Housekeeping Inspection',
        message: 'Rooms 103, 205, and 402 require departure cleaning before afternoon arrivals.',
        severity: AlertSeverity.WARNING,
        category: AlertCategory.HOUSEKEEPING,
        status: AlertStatus.OPEN,
        targetRoute: '/dashboard/rooms?status=DIRTY',
        roomId: roomByNum.get('103')!.id,
        isSeeded: true,
      },
      {
        title: '2 Pending Reservations Require Confirmation',
        message: 'Website/Email bookings GH-2026-1011 and GH-2026-1012 are awaiting confirmation.',
        severity: AlertSeverity.WARNING,
        category: AlertCategory.RESERVATION,
        status: AlertStatus.OPEN,
        targetRoute: '/dashboard/operations?filter=pending',
        reservationId: createdReservations[10].id,
        isSeeded: true,
      },
      {
        title: 'VIP Arrival Scheduled at 14:00',
        message: 'Dr. Daniel Bekele arriving for Executive Suite 304. Welcome amenities ready.',
        severity: AlertSeverity.INFO,
        category: AlertCategory.RESERVATION,
        status: AlertStatus.ACKNOWLEDGED,
        targetRoute: '/dashboard/operations?filter=arrivals',
        reservationId: createdReservations[8].id,
        roomId: roomByNum.get('304')!.id,
        isSeeded: true,
      },
    ],
  });
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seedDatabase()
    .then(async () => {
      console.log('Seed completed successfully');
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
