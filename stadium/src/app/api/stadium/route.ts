import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computeEffectiveSectorPrice, expireStaleBookings } from "@/lib/booking-service";

export async function GET(request: Request) {
  try {
    await expireStaleBookings();
    const { searchParams } = new URL(request.url);
    const matchIdParam = searchParams.get("matchId");

    const db = await getDb();

    const match = matchIdParam
      ? await db.match.findUnique({
          where: { id: matchIdParam },
          include: { sectorPrices: true },
        })
      : await db.match.findFirst({
          where: { status: "UPCOMING" },
          orderBy: [{ isFeatured: "desc" }, { kickoffAt: "asc" }],
          include: { sectorPrices: true },
        });

    const [tribunes, sectors, rows, seats, activeTickets] = await Promise.all([
      db.tribune.findMany({ orderBy: { code: "asc" } }),
      db.sector.findMany({ orderBy: { sortOrder: "asc" } }),
      db.row.findMany({ orderBy: [{ sectorId: "asc" }, { rowNumber: "asc" }] }),
      db.seat.findMany({
        orderBy: [{ sectorId: "asc" }, { rowId: "asc" }, { seatNumber: "asc" }],
      }),
      match
        ? db.ticket.findMany({
            where: {
              matchId: match.id,
              status: { in: ["RESERVED", "ACTIVE", "USED"] },
            },
            select: { seatId: true, status: true },
          })
        : Promise.resolve([]),
    ]);

    const bookedSeatIds = new Set(activeTickets.map((t) => t.seatId));
    // A spectator is drawn only for CONFIRMED tickets (ACTIVE/USED). Unpaid holds (RESERVED)
    // block the seat but show no spectator unless SPECTATOR_SHOW_RESERVED=true is configured.
    const showReserved = process.env.SPECTATOR_SHOW_RESERVED === "true";
    const ticketStateBySeat = new Map<string, "PENDING" | "CONFIRMED">();
    for (const t of activeTickets) {
      const state = t.status === "RESERVED" ? "PENDING" : "CONFIRMED";
      if (ticketStateBySeat.get(t.seatId) !== "CONFIRMED") ticketStateBySeat.set(t.seatId, state);
    }
    const overrideMap = new Map(
      (match?.sectorPrices ?? []).map((sp) => [sp.sectorId, sp.price])
    );
    const multiplier = match?.priceMultiplier ?? 1;

    const enrichedSectors = sectors.map((s) => ({
      ...s,
      effectivePrice: computeEffectiveSectorPrice({
        basePrice: s.basePrice,
        multiplier,
        overridePrice: overrideMap.get(s.id),
      }),
    }));

    const sectorActiveMap = new Map(sectors.map((s) => [s.id, s.isActive]));

    const enrichedSeats = seats.map((seat) => {
      const sectorActive = sectorActiveMap.get(seat.sectorId) ?? true;
      let matchStatus: "AVAILABLE" | "BOOKED" | "UNAVAILABLE" = "AVAILABLE";
      if (!sectorActive || seat.status === "UNAVAILABLE") {
        matchStatus = "UNAVAILABLE";
      } else if (bookedSeatIds.has(seat.id)) {
        matchStatus = "BOOKED";
      }

      const ticketState =
        matchStatus === "BOOKED" ? ticketStateBySeat.get(seat.id) ?? "PENDING" : "NONE";
      const hasSpectator =
        ticketState === "CONFIRMED" || (showReserved && ticketState === "PENDING");

      return {
        id: seat.id,
        sectorId: seat.sectorId,
        rowId: seat.rowId,
        seatNumber: seat.seatNumber,
        label: seat.label,
        posX: seat.posX,
        posY: seat.posY,
        posZ: seat.posZ,
        rotY: seat.rotY,
        masterStatus: seat.status,
        matchStatus,
        ticketState,
        hasSpectator,
      };
    });

    return NextResponse.json({
      match: match
        ? {
            id: match.id,
            title: match.title,
            competition: match.competition,
            homeTeam: match.homeTeam,
            awayTeam: match.awayTeam,
            kickoffAt: match.kickoffAt.toISOString(),
            status: match.status,
            priceMultiplier: match.priceMultiplier,
            isPrototypeSchedule: match.isPrototypeSchedule,
          }
        : null,
      tribunes,
      sectors: enrichedSectors,
      rows,
      seats: enrichedSeats,
    });
  } catch (err) {
    console.error("GET /api/stadium error:", err);
    return NextResponse.json(
      { error: "Failed to load stadium data." },
      { status: 500 }
    );
  }
}
