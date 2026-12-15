import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computeEffectiveSectorPrice, expireStaleBookings } from "@/lib/booking-service";

export async function GET() {
  try {
    await expireStaleBookings();
    const db = await getDb();

    const [matches, sectors, totalAvailableSeats] = await Promise.all([
      db.match.findMany({
        orderBy: { kickoffAt: "asc" },
        include: {
          sectorPrices: true,
          _count: {
            select: {
              tickets: {
                where: { status: { in: ["RESERVED", "ACTIVE", "USED"] } },
              },
            },
          },
        },
      }),
      db.sector.findMany({
        where: { isActive: true },
        select: { id: true, basePrice: true },
      }),
      db.seat.count({ where: { status: "AVAILABLE" } }),
    ]);

    const minBasePrice =
      sectors.length > 0 ? Math.min(...sectors.map((s) => s.basePrice)) : 35000;
    const maxBasePrice =
      sectors.length > 0 ? Math.max(...sectors.map((s) => s.basePrice)) : 180000;

    const payload = matches.map((m) => {
      const overridePrices = m.sectorPrices.map((p) => p.price);
      const minPrice =
        overridePrices.length > 0
          ? Math.min(
              ...sectors.map((s) =>
                computeEffectiveSectorPrice({
                  basePrice: s.basePrice,
                  multiplier: m.priceMultiplier,
                  overridePrice: m.sectorPrices.find((o) => o.sectorId === s.id)?.price,
                })
              )
            )
          : computeEffectiveSectorPrice({
              basePrice: minBasePrice,
              multiplier: m.priceMultiplier,
            });
      const maxPrice = computeEffectiveSectorPrice({
        basePrice: maxBasePrice,
        multiplier: m.priceMultiplier,
      });

      return {
        id: m.id,
        title: m.title,
        competition: m.competition,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        homeLogoColor: m.homeLogoColor,
        awayLogoColor: m.awayLogoColor,
        kickoffAt: m.kickoffAt.toISOString(),
        status: m.status,
        priceMultiplier: m.priceMultiplier,
        isFeatured: m.isFeatured,
        description: m.description,
        isPrototypeSchedule: m.isPrototypeSchedule,
        bookedCount: m._count.tickets,
        availableCount: Math.max(0, totalAvailableSeats - m._count.tickets),
        totalCapacity: totalAvailableSeats,
        minPrice,
        maxPrice,
      };
    });

    return NextResponse.json({ matches: payload });
  } catch (err) {
    console.error("GET /api/matches error:", err);
    return NextResponse.json({ error: "Failed to load matches." }, { status: 500 });
  }
}
