-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "accessibilityFeatures" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "building" TEXT NOT NULL DEFAULT 'Main Building',
ADD COLUMN     "description" TEXT,
ADD COLUMN     "facilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "outOfServiceReason" TEXT,
ADD COLUMN     "photos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "RoomStatusHistory" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "previousStatus" "RoomStatus" NOT NULL,
    "newStatus" "RoomStatus" NOT NULL,
    "reason" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoomStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomAssignmentHistory" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "previousRoomId" TEXT,
    "assignedById" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoomAssignmentHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoomStatusHistory_roomId_createdAt_idx" ON "RoomStatusHistory"("roomId", "createdAt");

-- CreateIndex
CREATE INDEX "RoomAssignmentHistory_roomId_createdAt_idx" ON "RoomAssignmentHistory"("roomId", "createdAt");

-- CreateIndex
CREATE INDEX "RoomAssignmentHistory_reservationId_idx" ON "RoomAssignmentHistory"("reservationId");

-- AddForeignKey
ALTER TABLE "RoomStatusHistory" ADD CONSTRAINT "RoomStatusHistory_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomStatusHistory" ADD CONSTRAINT "RoomStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomAssignmentHistory" ADD CONSTRAINT "RoomAssignmentHistory_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomAssignmentHistory" ADD CONSTRAINT "RoomAssignmentHistory_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomAssignmentHistory" ADD CONSTRAINT "RoomAssignmentHistory_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
