-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "SeatMasterStatus" AS ENUM ('AVAILABLE', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('UPCOMING', 'LIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('CLICK', 'PAYME', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING_PAYMENT', 'PAID', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('RESERVED', 'ACTIVE', 'USED', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tribune" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "hasRoof" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL,
    "cameraPosX" DOUBLE PRECISION NOT NULL,
    "cameraPosY" DOUBLE PRECISION NOT NULL,
    "cameraPosZ" DOUBLE PRECISION NOT NULL,
    "cameraTargetX" DOUBLE PRECISION NOT NULL,
    "cameraTargetY" DOUBLE PRECISION NOT NULL,
    "cameraTargetZ" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Tribune_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sector" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tribuneId" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "basePrice" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "startAngle" DOUBLE PRECISION NOT NULL,
    "endAngle" DOUBLE PRECISION NOT NULL,
    "cameraPosX" DOUBLE PRECISION NOT NULL,
    "cameraPosY" DOUBLE PRECISION NOT NULL,
    "cameraPosZ" DOUBLE PRECISION NOT NULL,
    "cameraTargetX" DOUBLE PRECISION NOT NULL,
    "cameraTargetY" DOUBLE PRECISION NOT NULL,
    "cameraTargetZ" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Row" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "elevationY" DOUBLE PRECISION NOT NULL,
    "radiusOffset" DOUBLE PRECISION NOT NULL,
    "cameraPosX" DOUBLE PRECISION NOT NULL,
    "cameraPosY" DOUBLE PRECISION NOT NULL,
    "cameraPosZ" DOUBLE PRECISION NOT NULL,
    "cameraTargetX" DOUBLE PRECISION NOT NULL,
    "cameraTargetY" DOUBLE PRECISION NOT NULL,
    "cameraTargetZ" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Row_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Seat" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "rowId" TEXT NOT NULL,
    "seatNumber" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "posX" DOUBLE PRECISION NOT NULL,
    "posY" DOUBLE PRECISION NOT NULL,
    "posZ" DOUBLE PRECISION NOT NULL,
    "rotY" DOUBLE PRECISION NOT NULL,
    "status" "SeatMasterStatus" NOT NULL DEFAULT 'AVAILABLE',

    CONSTRAINT "Seat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "competition" TEXT NOT NULL,
    "homeTeam" TEXT NOT NULL DEFAULT 'PFC Navbahor Namangan',
    "awayTeam" TEXT NOT NULL,
    "homeLogoColor" TEXT NOT NULL DEFAULT '#FACC15',
    "awayLogoColor" TEXT NOT NULL DEFAULT '#38BDF8',
    "kickoffAt" TIMESTAMP(3) NOT NULL,
    "status" "MatchStatus" NOT NULL DEFAULT 'UPCOMING',
    "priceMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "isPrototypeSchedule" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchSectorPrice" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "price" INTEGER NOT NULL,

    CONSTRAINT "MatchSectorPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "totalAmount" INTEGER NOT NULL,
    "paymentProvider" "PaymentProvider" NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "providerTxId" TEXT,
    "providerPayload" TEXT,
    "verifiedByAdminId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "verificationNote" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "seatId" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "qrToken" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'RESERVED',
    "activeLockKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Tribune_code_key" ON "Tribune"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Sector_code_key" ON "Sector"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Row_sectorId_rowNumber_key" ON "Row"("sectorId", "rowNumber");

-- CreateIndex
CREATE INDEX "Seat_sectorId_idx" ON "Seat"("sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "Seat_rowId_seatNumber_key" ON "Seat"("rowId", "seatNumber");

-- CreateIndex
CREATE UNIQUE INDEX "MatchSectorPrice_matchId_sectorId_key" ON "MatchSectorPrice"("matchId", "sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_referenceCode_key" ON "Booking"("referenceCode");

-- CreateIndex
CREATE INDEX "Booking_userId_idx" ON "Booking"("userId");

-- CreateIndex
CREATE INDEX "Booking_matchId_idx" ON "Booking"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_qrToken_key" ON "Ticket"("qrToken");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_activeLockKey_key" ON "Ticket"("activeLockKey");

-- CreateIndex
CREATE INDEX "Ticket_matchId_seatId_idx" ON "Ticket"("matchId", "seatId");

-- AddForeignKey
ALTER TABLE "Sector" ADD CONSTRAINT "Sector_tribuneId_fkey" FOREIGN KEY ("tribuneId") REFERENCES "Tribune"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Row" ADD CONSTRAINT "Row_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "Sector"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seat" ADD CONSTRAINT "Seat_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "Sector"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seat" ADD CONSTRAINT "Seat_rowId_fkey" FOREIGN KEY ("rowId") REFERENCES "Row"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchSectorPrice" ADD CONSTRAINT "MatchSectorPrice_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchSectorPrice" ADD CONSTRAINT "MatchSectorPrice_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "Sector"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_seatId_fkey" FOREIGN KEY ("seatId") REFERENCES "Seat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
