import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { computeEffectiveSectorPrice, expireStaleBookings } from "@/lib/booking-service";
import { preparePaymentHandoff, type SupportedProvider } from "@/lib/payments";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await expireStaleBookings();
  const db = await getDb();

  const bookings = await db.booking.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      match: true,
      tickets: {
        include: {
          seat: {
            include: {
              row: true,
              sector: {
                include: {
                  tribune: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const enriched = bookings.map((b) => ({
    ...b,
    paymentHandoff:
      b.paymentStatus === "PENDING_PAYMENT"
        ? preparePaymentHandoff({
            provider: b.paymentProvider,
            referenceCode: b.referenceCode,
            amountUzs: b.totalAmount,
            returnUrl: `${appUrl}/my-tickets?ref=${b.referenceCode}`,
          })
        : null,
  }));

  return NextResponse.json({ bookings: enriched });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in or create an account to book tickets." },
      { status: 401 }
    );
  }

  let body: {
    matchId?: string;
    seatIds?: string[];
    paymentProvider?: SupportedProvider;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const matchId = body.matchId;
  const uniqueSeatIds = Array.from(new Set(body.seatIds || []));
  const paymentProvider: SupportedProvider =
    body.paymentProvider === "PAYME" ||
    body.paymentProvider === "CLICK" ||
    body.paymentProvider === "BANK_TRANSFER"
      ? body.paymentProvider
      : "CLICK";

  if (!matchId || uniqueSeatIds.length === 0) {
    return NextResponse.json(
      { error: "Match and at least one seat must be selected." },
      { status: 400 }
    );
  }

  if (uniqueSeatIds.length > 10) {
    return NextResponse.json(
      { error: "Maximum 10 seats can be booked in a single transaction." },
      { status: 400 }
    );
  }

  await expireStaleBookings();
  const db = await getDb();

  try {
    const result = await db.$transaction(
      async (tx) => {
        const match = await tx.match.findUnique({
          where: { id: matchId },
          include: { sectorPrices: true },
        });
        if (!match || match.status !== "UPCOMING") {
          throw new Error("MATCH_NOT_BOOKABLE");
        }

        // Row-level lock on requested seats inside PostgreSQL transaction
        const lockedSeats = await tx.$queryRawUnsafe<
          Array<{ id: string; sectorId: string; status: string }>
        >(
          `SELECT "id", "sectorId", "status" FROM "Seat" WHERE "id" = ANY($1::text[]) FOR UPDATE`,
          uniqueSeatIds
        );

        if (lockedSeats.length !== uniqueSeatIds.length) {
          throw new Error("SEAT_NOT_FOUND");
        }

        const sectors = await tx.sector.findMany({
          where: { id: { in: lockedSeats.map((s) => s.sectorId) } },
        });
        const sectorMap = new Map(sectors.map((s) => [s.id, s]));
        const overrideMap = new Map(
          match.sectorPrices.map((sp) => [sp.sectorId, sp.price])
        );

        for (const seat of lockedSeats) {
          if (seat.status !== "AVAILABLE") {
            throw new Error("SEAT_UNAVAILABLE");
          }
          const sec = sectorMap.get(seat.sectorId);
          if (!sec || !sec.isActive) {
            throw new Error("SECTOR_UNAVAILABLE");
          }
        }

        const existingActive = await tx.ticket.findMany({
          where: {
            matchId,
            seatId: { in: uniqueSeatIds },
            status: { in: ["RESERVED", "ACTIVE", "USED"] },
          },
          select: { seatId: true },
        });

        if (existingActive.length > 0) {
          throw new Error("SEAT_ALREADY_BOOKED");
        }

        let totalAmount = 0;
        const ticketPayloads = lockedSeats.map((seat) => {
          const sec = sectorMap.get(seat.sectorId)!;
          const price = computeEffectiveSectorPrice({
            basePrice: sec.basePrice,
            multiplier: match.priceMultiplier,
            overridePrice: overrideMap.get(sec.id),
          });
          totalAmount += price;
          return {
            matchId,
            seatId: seat.id,
            price,
            qrToken: `NAV-QR-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
            status: "RESERVED" as const,
            activeLockKey: `${matchId}:${seat.id}`,
          };
        });

        const referenceCode = `NAV-${new Date().getFullYear()}-${crypto
          .randomBytes(3)
          .toString("hex")
          .toUpperCase()}`;
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        const booking = await tx.booking.create({
          data: {
            referenceCode,
            userId: user.id,
            matchId,
            totalAmount,
            paymentProvider,
            paymentStatus: "PENDING_PAYMENT",
            expiresAt,
            tickets: {
              create: ticketPayloads,
            },
          },
          include: {
            match: true,
            tickets: {
              include: {
                seat: {
                  include: {
                    row: true,
                    sector: { include: { tribune: true } },
                  },
                },
              },
            },
          },
        });

        return booking;
      },
      { isolationLevel: "Serializable" }
    );

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const paymentHandoff = preparePaymentHandoff({
      provider: paymentProvider,
      referenceCode: result.referenceCode,
      amountUzs: result.totalAmount,
      returnUrl: `${appUrl}/my-tickets?ref=${result.referenceCode}`,
    });

    return NextResponse.json(
      {
        booking: result,
        paymentHandoff,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "";
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";

    if (
      message === "SEAT_ALREADY_BOOKED" ||
      code === "P2002" ||
      message.includes("unique")
    ) {
      return NextResponse.json(
        {
          error:
            "One or more selected seats were just reserved or booked by another supporter. Please refresh seats.",
        },
        { status: 409 }
      );
    }
    if (message === "SEAT_UNAVAILABLE" || message === "SECTOR_UNAVAILABLE") {
      return NextResponse.json(
        { error: "Selected seat or sector is currently unavailable." },
        { status: 409 }
      );
    }
    if (message === "MATCH_NOT_BOOKABLE") {
      return NextResponse.json(
        { error: "This match is no longer open for booking." },
        { status: 400 }
      );
    }
    if (message === "SEAT_NOT_FOUND") {
      return NextResponse.json(
        { error: "One or more seats do not exist." },
        { status: 404 }
      );
    }

    console.error("POST /api/bookings error:", err);
    return NextResponse.json(
      { error: "Booking transaction failed. Please try again." },
      { status: 500 }
    );
  }
}
