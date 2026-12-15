"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  Box,
  Calendar,
  Compass,
  Eye,
  Info,
  MapPin,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { Reveal, CountUp } from "@/components/ui/Reveal";
import { formatMatchDate, formatMatchTime, formatUzs } from "@/lib/format";
import { STADIUM_SPEC } from "@/lib/stadium-geometry";

const ScrollFootball3D = dynamic(
  () => import("@/components/ScrollFootball3D").then((m) => m.ScrollFootball3D),
  { ssr: false }
);

export interface HomeMatchCard {
  id: string;
  title: string;
  competition: string;
  homeTeam: string;
  awayTeam: string;
  homeLogoColor: string;
  awayLogoColor: string;
  kickoffAt: string;
  status: string;
  isFeatured: boolean;
  description: string | null;
  bookedCount: number;
  availableCount: number;
  minPrice: number;
  maxPrice: number;
}

export function HomeClient({
  matches,
  totalPrototypeSeats,
}: {
  matches: HomeMatchCard[];
  totalPrototypeSeats: number;
}) {
  const featuredMatch = matches.find((m) => m.isFeatured) || matches[0];
  const { scrollYProgress } = useScroll();
  const scrollBarWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const heroHintOpacity = useTransform(scrollYProgress, [0, 0.14], [1, 0]);

  return (
    <main className="relative min-h-screen overflow-x-clip">
      {/* Scroll-driven 3D Football floating cleanly across the glass UI and disappearing at bottom */}
      <ScrollFootball3D />

      {/* Top subtle scroll progress line */}
      <motion.div
        style={{ width: scrollBarWidth }}
        className="fixed top-16 left-0 z-40 h-[2px] bg-gradient-to-r from-emerald-400 via-yellow-400 to-sky-400"
      />

      {/* HERO SECTION */}
      <section className="relative border-b border-white/10 pt-12 pb-24 sm:pt-20 sm:pb-32">
        {/* Ambient Layered Glass Orbs */}
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.6, 0.9, 0.6] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-28 left-1/3 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-emerald-500/18 blur-[140px]"
        />
        <motion.div
          animate={{ x: [0, 25, 0], y: [0, -20, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute top-24 right-0 h-[380px] w-[420px] rounded-full bg-sky-500/15 blur-[130px]"
        />

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7"
          >
            <div className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold tracking-wide text-emerald-300 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
              PFC Navbahor Namangan • Markaziy Stadion 3D
            </div>

            <h1 className="mt-6 text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
              O&apos;yindan oldin{" "}
              <span className="gradient-pan bg-gradient-to-r from-yellow-300 via-emerald-300 to-sky-400 to-yellow-300 bg-clip-text text-transparent">
                Navbahor 3D Stadioniga
              </span>{" "}
              tashrif buyuring.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300/95 sm:text-lg">
              Namangandagi Markaziy Stadionni shaffof 3D ko&apos;rinishda aylaning:
              istalgan tribuna, sektor va qatorga uching, aynan o&apos;z
              o&apos;rindig&apos;ingizdan maydon manzarasini ko&apos;ring va elektron
              QR chiptani onlayn band qiling.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={featuredMatch ? `/stadium?matchId=${featuredMatch.id}` : "/stadium"}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:scale-[1.02] active:scale-95"
              >
                <Ticket className="h-4 w-4" />
                Chipta Sotib Olish
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/stadium"
                className="glass-pill inline-flex items-center gap-2.5 rounded-2xl px-6 py-3.5 text-sm font-bold text-white transition hover:border-emerald-400/60 hover:bg-white/10"
              >
                <Box className="h-4 w-4 text-emerald-400" />
                3D Stadionni Ochish
              </Link>

              <Link
                href="/navbahor"
                className="glass-pill inline-flex items-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold text-yellow-200 transition hover:border-yellow-400/60 hover:bg-yellow-400/10"
              >
                <Newspaper className="h-4 w-4 text-yellow-400" />
                Navbahor Yangiliklari
              </Link>
            </div>

            {/* Key Venue Metrics */}
            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 sm:max-w-lg">
              <div className="glass-card rounded-2xl p-3.5">
                <div className="text-xl font-black text-white sm:text-2xl">
                  ~<CountUp value={21913} />
                </div>
                <div className="text-[11px] text-slate-400">Rasmiy sig&apos;im</div>
              </div>
              <div className="glass-card rounded-2xl p-3.5">
                <div className="text-xl font-black text-emerald-400 sm:text-2xl">
                  <CountUp value={totalPrototypeSeats} />
                </div>
                <div className="text-[11px] text-slate-400">Interaktiv 3D joy</div>
              </div>
              <div className="glass-card rounded-2xl p-3.5">
                <div className="text-xl font-black text-yellow-300 sm:text-2xl">
                  112×72m
                </div>
                <div className="text-[11px] text-slate-400">Haqiqiy maydon</div>
              </div>
            </div>
          </motion.div>

          {/* Featured Match Frosted Glass Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="float-slow relative z-30 lg:col-span-5"
          >
            {featuredMatch ? (
              <div className="glass-panel rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-yellow-400/30 bg-yellow-400/15 px-3 py-1 text-[11px] font-bold tracking-wider text-yellow-300 uppercase">
                    Markaziy Uchrashuv
                  </span>
                  <span className="text-xs font-semibold text-emerald-400">
                    {featuredMatch.availableCount.toLocaleString()} joy bo&apos;sh
                  </span>
                </div>

                <div className="mt-5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  {featuredMatch.competition}
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/45 p-4 backdrop-blur-md">
                  <div className="flex-1 text-center">
                    <div
                      className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-black text-slate-950 shadow-lg"
                      style={{ backgroundColor: featuredMatch.homeLogoColor }}
                    >
                      NAV
                    </div>
                    <div className="mt-2 text-xs font-bold text-white">
                      {featuredMatch.homeTeam}
                    </div>
                  </div>

                  <div className="text-xs font-black tracking-widest text-slate-500">
                    VS
                  </div>

                  <div className="flex-1 text-center">
                    <div
                      className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-black text-slate-950 shadow-lg"
                      style={{ backgroundColor: featuredMatch.awayLogoColor }}
                    >
                      AWY
                    </div>
                    <div className="mt-2 text-xs font-bold text-white">
                      {featuredMatch.awayTeam}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                    {formatMatchDate(featuredMatch.kickoffAt)} •{" "}
                    {formatMatchTime(featuredMatch.kickoffAt)}
                  </span>
                  <span className="font-bold text-emerald-300">
                    {formatUzs(featuredMatch.minPrice)} dan
                  </span>
                </div>

                <Link
                  href={`/stadium?matchId=${featuredMatch.id}`}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-green-500 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
                >
                  <Eye className="h-4 w-4" />
                  3D Joy Tanlashni Boshlash
                </Link>
              </div>
            ) : null}
          </motion.div>
        </div>

        {/* Scroll invitation pill */}
        <motion.div
          style={{ opacity: heroHintOpacity }}
          className="relative z-10 mt-12 flex justify-center"
        >
          <div className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs text-slate-300">
            <ArrowDown className="h-3.5 w-3.5 animate-bounce text-emerald-400" />
            3D to&apos;p bilan pastga aylantiring
          </div>
        </motion.div>
      </section>

      {/* UPCOMING MATCHES */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              Uchrashuvlar Taqvimi
            </span>
            <h2 className="mt-1 text-3xl font-black text-white">
              Markaziy Stadiondagi Navbatdagi O&apos;yinlar
            </h2>
          </div>
          <Link
            href="/matches"
            className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-emerald-300 transition hover:border-emerald-400/50"
          >
            Barcha o&apos;yinlar
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {matches.map((match, idx) => (
            <Reveal key={match.id} delay={idx * 0.08} hover className="h-full">
              <div className="glass-card group flex h-full flex-col justify-between rounded-3xl p-6 transition-all duration-300 hover:border-emerald-400/45 hover:shadow-2xl hover:shadow-emerald-500/10">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-400">
                      {match.competition}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-slate-200">
                      {match.availableCount.toLocaleString()} joy bo&apos;sh
                    </span>
                  </div>
                  <h3 className="mt-3 text-xl font-bold text-white">
                    {match.title}
                  </h3>
                  {match.description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {match.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div className="text-xs text-slate-300">
                    <div className="font-semibold text-white">
                      {formatMatchDate(match.kickoffAt)} •{" "}
                      {formatMatchTime(match.kickoffAt)}
                    </div>
                    <div className="text-emerald-400">
                      {formatUzs(match.minPrice)} – {formatUzs(match.maxPrice)}
                    </div>
                  </div>

                  <Link
                    href={`/stadium?matchId=${match.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                  >
                    3Dda Joy Tanlash
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* NAVBAHOR HUB TEASER BANNER */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <Reveal>
          <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-yellow-400/15 blur-[90px]" />
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-1 text-[11px] font-bold text-yellow-300 uppercase">
                  <Trophy className="h-3.5 w-3.5" />
                  Yangi Bo&apos;lim • Navbahor Hub
                </div>
                <h2 className="mt-3 text-2xl font-black text-white sm:text-3xl">
                  Navbahor yangiliklari, eski arxiv va futbol olami
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Klubning eng so&apos;nggi yangiliklari, keyingi o&apos;yin sanasigacha
                  jonli taymer, tarixiy arxiv xabarlar hamda O&apos;zbekiston va
                  jahon futbolidan muhim xabarlar bitta shaffof sahifada.
                </p>
              </div>
              <Link
                href="/navbahor"
                className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-400 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-yellow-400/20 transition hover:brightness-110"
              >
                Navbahor Sahifasiga O&apos;tish
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 5-STEP 3D CAMERA WORKFLOW */}
      <section className="relative z-10 border-y border-white/10 bg-white/[0.02] py-16 backdrop-blur-lg">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="text-xs font-bold tracking-widest text-yellow-400 uppercase">
              Kinematografik 3D Ko&apos;rish
            </span>
            <h2 className="mt-1 text-3xl font-black text-white">
              Yuqori Ko&apos;rinishdan O&apos;rindiq Nigohigacha 5 Qadam
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                step: "01",
                title: "Stadion Panoramasi",
                desc: "Navbahor arenasining to'liq ikki yarusli kosasi, yugurish yo'lagi va chimini yuqoridan ko'ring.",
              },
              {
                step: "02",
                title: "Tribuna Tanlash",
                desc: "G'arbiy VIP tom osti, Sharqiy, Shimoliy Fan yoki Janubiy tribunaga silliq uching.",
              },
              {
                step: "03",
                title: "Sektor va Qatorlar",
                desc: "Narx toifalari va har bir qatordagi joylashuvni real vaqtda solishtiring.",
              },
              {
                step: "04",
                title: "Yaqin O'rindiq",
                desc: "Qatorga yaqinlashib, yashil bo'sh joylarni savatchaga qo'shing.",
              },
              {
                step: "05",
                title: "Joydan Maydon Ko'rinishi",
                desc: "Aynan o'rindiq balandligidan darvozalar, masofa va burchakni tekshiring.",
              },
            ].map((item, idx) => (
              <Reveal key={item.step} delay={idx * 0.07} hover>
                <div className="glass-card h-full rounded-2xl p-4 transition-colors hover:border-emerald-400/45">
                  <div className="text-xs font-black text-emerald-400">
                    QADAM {item.step}
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-white">
                    {item.title}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* STADIUM INFORMATION & VERIFIED SPECS */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              Haqiqiy Arena Mosligi
            </span>
            <h2 className="mt-1 text-3xl font-black text-white">
              {STADIUM_SPEC.localName} (Namangan)
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              1956-yil 11-avgustda ochilgan va 2009 hamda 2013–2014-yillarda OFK
              va FIFA standartlari asosida tubdan rekonstruksiya qilingan Markaziy
              Stadion PFC Navbahor (&ldquo;Lochinlar&rdquo;) uy maydonidir. Rasmiy
              sig&apos;imi ~21,913–22,000 tomoshabin, tabiiy chim maydon hududi{" "}
              <strong className="text-white">
                {STADIUM_SPEC.fieldAreaLengthMeters}m × {STADIUM_SPEC.fieldAreaWidthMeters}m
              </strong>{" "}
              (o&apos;yin chizig&apos;i{" "}
              <strong className="text-white">
                {STADIUM_SPEC.pitchLengthMeters}m × {STADIUM_SPEC.pitchWidthMeters}m
              </strong>
              ), 8 yo&apos;lakli yugurish yo&apos;lagi, G&apos;arbiy VIP arka tomi va 4 ta
              yoritish minorasiga ega.
            </p>

            <div className="glass-card mt-6 rounded-2xl border-amber-400/25 p-4 text-xs leading-relaxed text-amber-100">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <Info className="h-4 w-4" />
                3D Model va Haqiqiy Stadion Tekshiruvi
              </div>
              <p className="mt-1.5 text-slate-300">
                3D sahnada Markaziy Stadionning haqiqiy{" "}
                <strong className="text-white">112×72m</strong> maydoni, 2 yarusli
                ~22,000 o&apos;rindiqqa teng kosa arxitekturasi (shundan{" "}
                <strong className="text-emerald-300">
                  {totalPrototypeSeats.toLocaleString()} ta interaktiv band
                  qilinadigan joy
                </strong>
                ), ko&apos;k-sariq-qizil-yashil o&apos;rindiq bloklari hamda G&apos;arbiy
                VIP arka tomi modellashtirilgan.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
            {[
              {
                icon: Users,
                label: "Rasmiy Sig'im",
                value: "~21,913 – 22,000 o'rin",
              },
              {
                icon: Compass,
                label: "Maydon O'lchami",
                value: "112m × 72m (FIFA 105×68m)",
              },
              {
                icon: MapPin,
                label: "Manzil",
                value: "Namangan, O'zbekiston",
              },
              {
                icon: ShieldCheck,
                label: "To'lov Tizimlari",
                value: "Click, Payme va Kassa (UZS)",
              },
            ].map((stat, idx) => (
              <Reveal key={stat.label} delay={idx * 0.07} hover>
                <div className="glass-card h-full rounded-2xl p-4 transition-colors hover:border-emerald-400/40">
                  <stat.icon className="h-5 w-5 text-emerald-400" />
                  <div className="mt-3 text-xs text-slate-400">{stat.label}</div>
                  <div className="mt-1 text-sm font-bold text-white">
                    {stat.value}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
