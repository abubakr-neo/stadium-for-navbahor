import { getDb } from "@/lib/db";
import { computeEffectiveSectorPrice, expireStaleBookings } from "@/lib/booking-service";
import { Footer } from "@/components/Footer";
import { NavbahorHubClient, type NavbahorMatchItem } from "@/components/NavbahorHubClient";

export const dynamic = "force-dynamic";

export default async function NavbahorPage() {
  await expireStaleBookings();
  const db = await getDb();

  const [matches, sectors, availableSeats] = await Promise.all([
    db.match.findMany({
      orderBy: [{ kickoffAt: "asc" }],
      include: {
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
      select: { basePrice: true },
    }),
    db.seat.count({ where: { status: "AVAILABLE" } }),
  ]);

  const minBase = sectors.length ? Math.min(...sectors.map((s) => s.basePrice)) : 35000;

  const matchItems: NavbahorMatchItem[] = matches.map((m) => ({
    id: m.id,
    title: m.title,
    competition: m.competition,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    homeLogoColor: m.homeLogoColor,
    awayLogoColor: m.awayLogoColor,
    kickoffAt: m.kickoffAt.toISOString(),
    status: m.status,
    isFeatured: m.isFeatured,
    description: m.description,
    availableCount: Math.max(0, availableSeats - m._count.tickets),
    minPrice: computeEffectiveSectorPrice({
      basePrice: minBase,
      multiplier: m.priceMultiplier,
    }),
  }));

  return (
    <>
      <NavbahorHubClient matches={matchItems} />
      <Footer />
    </>
  );
}
