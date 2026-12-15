import { getDb } from "@/lib/db";
import { computeEffectiveSectorPrice, expireStaleBookings } from "@/lib/booking-service";
import { HomeClient, type HomeMatchCard } from "@/components/HomeClient";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await expireStaleBookings();
  const db = await getDb();

  const [matches, sectors, totalPrototypeSeats, availableMasterSeats] =
    await Promise.all([
      db.match.findMany({
        where: { status: "UPCOMING" },
        orderBy: [{ isFeatured: "desc" }, { kickoffAt: "asc" }],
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
      db.seat.count(),
      db.seat.count({ where: { status: "AVAILABLE" } }),
    ]);

  const minBase =
    sectors.length > 0 ? Math.min(...sectors.map((s) => s.basePrice)) : 35000;
  const maxBase =
    sectors.length > 0 ? Math.max(...sectors.map((s) => s.basePrice)) : 180000;

  const cards: HomeMatchCard[] = matches.map((m) => ({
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
    bookedCount: m._count.tickets,
    availableCount: Math.max(0, availableMasterSeats - m._count.tickets),
    minPrice: computeEffectiveSectorPrice({
      basePrice: minBase,
      multiplier: m.priceMultiplier,
    }),
    maxPrice: computeEffectiveSectorPrice({
      basePrice: maxBase,
      multiplier: m.priceMultiplier,
    }),
  }));

  return (
    <>
      <HomeClient matches={cards} totalPrototypeSeats={totalPrototypeSeats} />
      <Footer />
    </>
  );
}
