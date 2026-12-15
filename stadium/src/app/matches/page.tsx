import Link from "next/link";
import { ArrowRight, Calendar, MapPin, Ticket } from "lucide-react";
import { getDb } from "@/lib/db";
import { computeEffectiveSectorPrice, expireStaleBookings } from "@/lib/booking-service";
import { formatMatchDate, formatMatchTime, formatUzs } from "@/lib/format";
import { Footer } from "@/components/Footer";
import { Reveal } from "@/components/ui/Reveal";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  await expireStaleBookings();
  const db = await getDb();

  const [matches, sectors, availableSeats] = await Promise.all([
    db.match.findMany({
      orderBy: { kickoffAt: "asc" },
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
    db.sector.findMany({ where: { isActive: true }, select: { basePrice: true } }),
    db.seat.count({ where: { status: "AVAILABLE" } }),
  ]);

  const minBase = sectors.length ? Math.min(...sectors.map((s) => s.basePrice)) : 35000;
  const maxBase = sectors.length ? Math.max(...sectors.map((s) => s.basePrice)) : 180000;

  return (
    <>
      <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              Navbahor Central Stadium • Namangan
            </span>
            <h1 className="mt-1 text-3xl font-black text-white sm:text-4xl">
              Match Schedule & Tickets
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Select a fixture to enter the interactive 3D stadium, inspect sightlines,
              and reserve seats. (Configurable prototype schedule)
            </p>
          </div>
          <Link
            href="/stadium"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white hover:border-emerald-400"
          >
            Open 3D Stadium
            <ArrowRight className="h-4 w-4 text-emerald-400" />
          </Link>
        </div>

        <div className="mt-8 space-y-4">
          {matches.map((m, idx) => {
            const minPrice = computeEffectiveSectorPrice({
              basePrice: minBase,
              multiplier: m.priceMultiplier,
            });
            const maxPrice = computeEffectiveSectorPrice({
              basePrice: maxBase,
              multiplier: m.priceMultiplier,
            });
            const remaining = Math.max(0, availableSeats - m._count.tickets);

            return (
              <Reveal key={m.id} delay={Math.min(idx, 6) * 0.06} hover>
              <div
                className="glass-card flex flex-col justify-between gap-5 rounded-2xl p-6 transition-colors hover:border-emerald-400/40 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      {m.status}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      {m.competition}
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-white">{m.title}</h2>
                  {m.description && (
                    <p className="max-w-2xl text-xs text-slate-400">
                      {m.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                      {formatMatchDate(m.kickoffAt)} at {formatMatchTime(m.kickoffAt)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-sky-400" />
                      Markaziy Stadium, Namangan
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-300">
                      <Ticket className="h-3.5 w-3.5" />
                      {remaining.toLocaleString()} seats available
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  <div className="text-xs text-slate-400">Ticket Range</div>
                  <div className="text-base font-extrabold text-white">
                    {formatUzs(minPrice)} – {formatUzs(maxPrice)}
                  </div>
                  <Link
                    href={`/stadium?matchId=${m.id}`}
                    className="mt-1 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                  >
                    Buy Tickets in 3D
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
              </Reveal>
            );
          })}
        </div>
      </main>
      <Footer />
    </>
  );
}
