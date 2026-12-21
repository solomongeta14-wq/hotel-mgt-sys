import {
  ActivityType,
  AlertCategory,
  AlertSeverity,
  AlertStatus,
  Prisma,
  ReservationStatus,
  RoomStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';

export interface RoomFilters {
  search?: string;
  floor?: number;
  categoryId?: string;
  minCapacity?: number;
  status?: RoomStatus;
  includeInactive?: boolean;
}

export interface CreateRoomInput {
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
  status?: RoomStatus;
  notes?: string;
}

export type UpdateRoomInput = Partial<Omit<CreateRoomInput, 'status'>>;

export async function listRooms(filters: RoomFilters) {
  const rooms = await prisma.room.findMany({
    where: {
      ...(filters.includeInactive ? {} : { isActive: true }),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.floor !== undefined ? { floor: filters.floor } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.minCapacity !== undefined ? { capacity: { gte: filters.minCapacity } } : {}),
      ...(filters.search
        ? {
            OR: [
              { roomNumber: { contains: filters.search, mode: 'insensitive' } },
              { building: { contains: filters.search, mode: 'insensitive' } },
              { wing: { contains: filters.search, mode: 'insensitive' } },
              { description: { contains: filters.search, mode: 'insensitive' } },
              { category: { name: { contains: filters.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      category: {
        select: { id: true, code: true, name: true, baseRate: true },
      },
      reservations: {
        where: {
          status: { in: [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN] },
        },
        orderBy: { checkInDate: 'asc' },
        take: 1,
        include: {
          guest: { select: { id: true, fullName: true } },
        },
      },
    },
    orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
  });

  return rooms.map((room) => ({
    ...room,
    category: {
      ...room.category,
      baseRate: Number(room.category.baseRate),
    },
  }));
}

export async function getRoomById(id: string) {
  const room = await prisma.room.findUnique({
    where: { id },
    include: {
      category: true,
      statusHistory: {
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          changedBy: { select: { id: true, fullName: true, email: true } },
        },
      },
      assignmentHistory: {
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          assignedBy: { select: { id: true, fullName: true } },
          reservation: {
            select: {
              id: true,
              bookingReference: true,
              checkInDate: true,
              checkOutDate: true,
              status: true,
              guest: { select: { id: true, fullName: true } },
            },
          },
        },
      },
      reservations: {
        where: {
          status: {
            in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN],
          },
        },
        orderBy: { checkInDate: 'asc' },
        include: {
          guest: { select: { id: true, fullName: true, phone: true, vipStatus: true } },
        },
      },
    },
  });

  if (!room) {
    throw new NotFoundError('Room not found');
  }

  return {
    ...room,
    category: {
      ...room.category,
      baseRate: Number(room.category.baseRate),
    },
    reservations: room.reservations.map((res) => ({
      ...res,
      totalAmount: Number(res.totalAmount),
    })),
  };
}

export async function createRoom(input: CreateRoomInput, userId: string) {
  const category = await prisma.roomCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) {
    throw new NotFoundError('Selected room category does not exist');
  }

  const existingNumber = await prisma.room.findUnique({
    where: { roomNumber: input.roomNumber.trim() },
  });
  if (existingNumber) {
    throw new ConflictError(`Room number ${input.roomNumber} already exists`);
  }

  const initialStatus = input.status ?? RoomStatus.AVAILABLE;

  const created = await prisma.$transaction(async (tx) => {
    const room = await tx.room.create({
      data: {
        roomNumber: input.roomNumber.trim(),
        floor: input.floor,
        building: input.building.trim(),
        wing: input.wing.trim(),
        categoryId: input.categoryId,
        capacity: input.capacity,
        bedConfiguration: input.bedConfiguration.trim(),
        description: input.description?.trim() ?? null,
        amenities: input.amenities ?? [],
        facilities: input.facilities ?? [],
        accessibilityFeatures: input.accessibilityFeatures ?? [],
        photos: input.photos ?? [],
        status: initialStatus,
        notes: input.notes?.trim() ?? null,
        isSeeded: false,
      },
      include: {
        category: { select: { id: true, code: true, name: true, baseRate: true } },
      },
    });

    await tx.roomStatusHistory.create({
      data: {
        roomId: room.id,
        previousStatus: initialStatus,
        newStatus: initialStatus,
        reason: 'Room record created',
        changedById: userId,
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: 'ROOM_CREATED',
        resource: 'Room',
        details: { roomId: room.id, roomNumber: room.roomNumber },
      },
    });

    return room;
  });

  return {
    ...created,
    category: {
      ...created.category,
      baseRate: Number(created.category.baseRate),
    },
  };
}

export async function updateRoom(id: string, input: UpdateRoomInput, userId: string) {
  const existing = await prisma.room.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Room not found');
  }

  if (input.categoryId) {
    const cat = await prisma.roomCategory.findUnique({ where: { id: input.categoryId } });
    if (!cat) {
      throw new NotFoundError('Selected room category does not exist');
    }
  }

  if (input.roomNumber && input.roomNumber.trim() !== existing.roomNumber) {
    const dup = await prisma.room.findUnique({ where: { roomNumber: input.roomNumber.trim() } });
    if (dup) {
      throw new ConflictError(`Room number ${input.roomNumber} already exists`);
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const room = await tx.room.update({
      where: { id },
      data: {
        ...(input.roomNumber !== undefined ? { roomNumber: input.roomNumber.trim() } : {}),
        ...(input.floor !== undefined ? { floor: input.floor } : {}),
        ...(input.building !== undefined ? { building: input.building.trim() } : {}),
        ...(input.wing !== undefined ? { wing: input.wing.trim() } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
        ...(input.bedConfiguration !== undefined
          ? { bedConfiguration: input.bedConfiguration.trim() }
          : {}),
        ...(input.description !== undefined ? { description: input.description.trim() || null } : {}),
        ...(input.amenities !== undefined ? { amenities: input.amenities } : {}),
        ...(input.facilities !== undefined ? { facilities: input.facilities } : {}),
        ...(input.accessibilityFeatures !== undefined
          ? { accessibilityFeatures: input.accessibilityFeatures }
          : {}),
        ...(input.photos !== undefined ? { photos: input.photos } : {}),
        ...(input.notes !== undefined ? { notes: input.notes.trim() || null } : {}),
      },
      include: {
        category: { select: { id: true, code: true, name: true, baseRate: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: 'ROOM_UPDATED',
        resource: 'Room',
        details: { roomId: room.id, roomNumber: room.roomNumber },
      },
    });

    return room;
  });

  return {
    ...updated,
    category: {
      ...updated.category,
      baseRate: Number(updated.category.baseRate),
    },
  };
}

export async function toggleRoomActive(
  id: string,
  isActive: boolean,
  reason: string | undefined,
  userId: string,
) {
  const existing = await prisma.room.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Room not found');
  }

  if (!isActive && existing.status === RoomStatus.OCCUPIED) {
    throw new ConflictError('Cannot deactivate an occupied room while a guest is checked in');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const room = await tx.room.update({
      where: { id },
      data: {
        isActive,
        notes: reason ? `${isActive ? 'Reactivated' : 'Deactivated'}: ${reason}` : existing.notes,
      },
      include: {
        category: { select: { id: true, code: true, name: true, baseRate: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: isActive ? 'ROOM_REACTIVATED' : 'ROOM_DEACTIVATED',
        resource: 'Room',
        details: { roomId: id, roomNumber: room.roomNumber, reason: reason ?? null },
      },
    });

    return room;
  });

  return {
    ...updated,
    category: {
      ...updated.category,
      baseRate: Number(updated.category.baseRate),
    },
  };
}

export async function updateRoomStatus(
  id: string,
  newStatus: RoomStatus,
  reason: string | undefined,
  userId: string,
) {
  const existing = await prisma.room.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Room not found');
  }
  if (!existing.isActive) {
    throw new ConflictError('Reactivate this room before updating its operational status');
  }

  const requiresReason =
    newStatus === RoomStatus.OUT_OF_SERVICE || newStatus === RoomStatus.MAINTENANCE;
  const trimmedReason = reason?.trim();

  if (requiresReason && (!trimmedReason || trimmedReason.length < 3)) {
    throw new ValidationError(
      'A clear reason (at least 3 characters) is required when marking a room Out of Service or Maintenance',
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const room = await tx.room.update({
      where: { id },
      data: {
        status: newStatus,
        outOfServiceReason: requiresReason ? trimmedReason : null,
      },
      include: {
        category: { select: { id: true, code: true, name: true, baseRate: true } },
      },
    });

    await tx.roomStatusHistory.create({
      data: {
        roomId: room.id,
        previousStatus: existing.status,
        newStatus,
        reason: trimmedReason ?? `Status updated to ${newStatus}`,
        changedById: userId,
      },
    });

    await tx.guestActivity.create({
      data: {
        type: ActivityType.ROOM_STATUS_CHANGED,
        title: `Room #${room.roomNumber} → ${newStatus}`,
        description: trimmedReason
          ? `Status changed from ${existing.status} to ${newStatus}: ${trimmedReason}`
          : `Status changed from ${existing.status} to ${newStatus}`,
        roomId: room.id,
        recordedById: userId,
        isSeeded: false,
      },
    });

    if (requiresReason) {
      await tx.operationalAlert.create({
        data: {
          title: `Room #${room.roomNumber} marked ${newStatus}`,
          message: trimmedReason!,
          severity: newStatus === RoomStatus.OUT_OF_SERVICE ? AlertSeverity.CRITICAL : AlertSeverity.WARNING,
          category: AlertCategory.MAINTENANCE,
          status: AlertStatus.OPEN,
          targetRoute: `/dashboard/rooms?status=${newStatus}`,
          roomId: room.id,
          isSeeded: false,
        },
      });
    } else if (newStatus === RoomStatus.AVAILABLE) {
      await tx.operationalAlert.updateMany({
        where: {
          roomId: room.id,
          status: { in: [AlertStatus.OPEN, AlertStatus.ACKNOWLEDGED] },
          category: { in: [AlertCategory.HOUSEKEEPING, AlertCategory.MAINTENANCE] },
        },
        data: {
          status: AlertStatus.RESOLVED,
          resolvedById: userId,
          resolvedAt: new Date(),
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId,
        action: 'ROOM_STATUS_UPDATED',
        resource: 'Room',
        details: {
          roomId: room.id,
          roomNumber: room.roomNumber,
          previousStatus: existing.status,
          newStatus,
          reason: trimmedReason ?? null,
        },
      },
    });

    return room;
  });

  return {
    ...updated,
    category: {
      ...updated.category,
      baseRate: Number(updated.category.baseRate),
    },
  };
}

export async function assignRoomToReservation(
  roomId: string,
  reservationId: string,
  notes: string | undefined,
  userId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      const room = await tx.room.findUnique({ where: { id: roomId } });
      if (!room) {
        throw new NotFoundError('Room not found');
      }
      if (!room.isActive) {
        throw new ConflictError(`Room #${room.roomNumber} is deactivated`);
      }
      if (
        room.status === RoomStatus.OUT_OF_SERVICE ||
        room.status === RoomStatus.MAINTENANCE
      ) {
        throw new ConflictError(
          `Room #${room.roomNumber} is currently ${room.status} and cannot be assigned`,
        );
      }

      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { guest: { select: { fullName: true } } },
      });
      if (!reservation) {
        throw new NotFoundError('Reservation not found');
      }
      if (
        reservation.status !== ReservationStatus.CONFIRMED &&
        reservation.status !== ReservationStatus.CHECKED_IN
      ) {
        throw new ValidationError(
          'Only CONFIRMED or CHECKED_IN reservations can be assigned a room',
        );
      }

      // Database-level conflict check: overlapping CONFIRMED or CHECKED_IN reservations on this room
      const conflict = await tx.reservation.findFirst({
        where: {
          id: { not: reservationId },
          roomId,
          status: { in: [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN] },
          checkInDate: { lt: reservation.checkOutDate },
          checkOutDate: { gt: reservation.checkInDate },
        },
        select: {
          bookingReference: true,
          checkInDate: true,
          checkOutDate: true,
        },
      });

      if (conflict) {
        throw new ConflictError(
          `Room #${room.roomNumber} already has overlapping booking ${conflict.bookingReference}`,
          { conflictingBooking: conflict },
        );
      }

      const previousRoomId = reservation.roomId;

      await tx.reservation.update({
        where: { id: reservationId },
        data: { roomId },
      });

      const targetStatus =
        reservation.status === ReservationStatus.CHECKED_IN
          ? RoomStatus.OCCUPIED
          : room.status === RoomStatus.OCCUPIED
            ? RoomStatus.OCCUPIED
            : RoomStatus.RESERVED;

      if (room.status !== targetStatus) {
        await tx.room.update({
          where: { id: roomId },
          data: { status: targetStatus },
        });

        await tx.roomStatusHistory.create({
          data: {
            roomId,
            previousStatus: room.status,
            newStatus: targetStatus,
            reason: `Assigned to reservation ${reservation.bookingReference}`,
            changedById: userId,
          },
        });
      }

      const assignment = await tx.roomAssignmentHistory.create({
        data: {
          roomId,
          reservationId,
          previousRoomId,
          assignedById: userId,
          notes: notes?.trim() ?? null,
        },
      });

      await tx.guestActivity.create({
        data: {
          type: ActivityType.ROOM_STATUS_CHANGED,
          title: `Room #${room.roomNumber} assigned to ${reservation.bookingReference}`,
          description: `${reservation.guest.fullName} assigned to Room #${room.roomNumber}`,
          guestId: reservation.guestId,
          reservationId,
          roomId,
          recordedById: userId,
          isSeeded: false,
        },
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: 'ROOM_ASSIGNED',
          resource: 'Room',
          details: {
            roomId,
            roomNumber: room.roomNumber,
            reservationId,
            bookingReference: reservation.bookingReference,
            previousRoomId,
          },
        },
      });

      return assignment;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function listRoomCategories() {
  const rows = await prisma.roomCategory.findMany({
    orderBy: { baseRate: 'asc' },
  });
  return rows.map((c) => ({ ...c, baseRate: Number(c.baseRate) }));
}

export async function listAssignableReservations() {
  const rows = await prisma.reservation.findMany({
    where: {
      status: { in: [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN] },
    },
    include: {
      guest: { select: { id: true, fullName: true, vipStatus: true } },
      roomCategory: { select: { id: true, name: true, code: true } },
      room: { select: { id: true, roomNumber: true } },
    },
    orderBy: { checkInDate: 'asc' },
  });
  return rows.map((r) => ({ ...r, totalAmount: Number(r.totalAmount) }));
}
