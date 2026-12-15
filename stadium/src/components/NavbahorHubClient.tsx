"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArrowRight,
  Calendar,
  Clock,
  Flame,
  Globe2,
  MapPin,
  Newspaper,
  Search,
  Sparkles,
  Ticket,
  Trophy,
  X,
} from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { formatMatchDate, formatMatchTime, formatUzs } from "@/lib/format";

export interface NavbahorMatchItem {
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
  availableCount: number;
  minPrice: number;
}

type NewsCategory = "ALL" | "NAVBAHOR" | "ARCHIVE" | "WORLD_FOOTBALL";

interface NewsArticle {
  id: string;
  category: Exclude<NewsCategory, "ALL">;
  badge: string;
  title: string;
  summary: string;
  body: string[];
  dateLabel: string;
  readTime: string;
  accent: string;
}

const NEWS_ARTICLES: NewsArticle[] = [
  {
    id: "nav-prep-markaziy",
    category: "NAVBAHOR",
    badge: "Navbahor Yangiligi",
    title: "Navbahor Markaziy Stadiondagi navbatdagi uy o'yiniga tayyorgarlikni kuchaytirdi",
    summary:
      "Namanganlik 'Lochinlar' Timur Kapadze boshchiligida maydondagi taktik mashg'ulotlarni jadallashtirdi va muxlislarni tribunada qo'llab-quvvatlashga chorladi.",
    body: [
      "PFC Navbahor asosiy tarkibi Namangandagi Markaziy Stadionning 112×72 metrlik tabiiy chimida navbatdagi uchrashuv oldidan intensiv mashg'ulot o'tkazdi.",
      "Murabbiylar shtabi standart vaziyatlar, qanotlardan tezkor hujumlar va himoyadagi intizom ustida alohida ishlamoqda.",
      "Muxlislar uchun 3D stadion tizimi orqali o'z joyini oldindan ko'rib tanlash hamda elektron QR chiptalarni navbatsiz rasmiylashtirish imkoniyati yo'lga qo'yilgan.",
    ],
    dateLabel: "Bugun • 14:20",
    readTime: "2 daq",
    accent: "from-emerald-400/20 to-yellow-400/10",
  },
  {
    id: "nav-academy-squad",
    category: "NAVBAHOR",
    badge: "Tarkib va Akademiya",
    title: "Yosh Lochinlar asosiy tarkib mashg'ulotlariga jalb etildi",
    summary:
      "Namangan futbol akademiyasining istiqbolli tarbiyalanuvchilari jamoaning asosiy tarkibi bilan hamkorlikda o'rtoqlik nazorat bahsida maydonga tushdi.",
    body: [
      "Klub rahbariyati mahalliy yoshlarga ishonch bildirish strategiyasini izchil davom ettirmoqda. U-21 jamoasidan uch nafar futbolchi asosiy tarkib yig'iniga qo'shildi.",
      "Jamoada tajribali yetakchilar bilan birga yoshlarning maydondagi harakatlari muxlislarda katta umid uyg'otmoqda.",
    ],
    dateLabel: "Kecha • 18:45",
    readTime: "3 daq",
    accent: "from-yellow-400/20 to-amber-500/10",
  },
  {
    id: "nav-fans-choreo",
    category: "NAVBAHOR",
    badge: "Muxlislar Harakati",
    title: "Shimoliy Fan Tribuna (Lochinlar) yangi matchday bannerini tayyorlamoqda",
    summary:
      "N2 va N3 sektorlarida joylashadigan faol muxlislar guruhi navbatdagi Superliga bahsida maxsus sariq-yashil xoreografiya namoyish etadi.",
    body: [
      "Markaziy Stadionning Shimoliy tribunasi an'anaviy tarzda eng baland ovozli qo'llab-quvvatlash markazi bo'lib kelmoqda.",
      "Tashkilotchilar stadionga o'yin boshlanishidan kamida 45 daqiqa oldin kirishni va chiptadagi sektor hamda qator tartibiga amal qilishni so'ramoqda.",
    ],
    dateLabel: "2 kun oldin",
    readTime: "2 daq",
    accent: "from-emerald-500/20 to-sky-400/10",
  },
  {
    id: "arch-2014-reno",
    category: "ARCHIVE",
    badge: "Eski Xabar • Arxiv",
    title: "Markaziy Stadion 2013–2014 rekonstruksiyasi: yangi 2 yarusli arena tarixi",
    summary:
      "1956-yilda ochilgan afsonaviy stadion zamonaviy plastik o'rindiqlar, G'arbiy VIP tom va OFK talablariga mos ~22,000 sig'imga ega bo'lgan kun.",
    body: [
      "Namangan Markaziy Stadioni 1956-yil 11-avgustda foydalanishga topshirilgan bo'lib, ko'p yillar davomida vodiy futbolining bosh arenasiga aylangan.",
      "2009 hamda 2013–2014-yillardagi yirik rekonstruksiya natijasida stadion ikki yarusli tribunalar, zamonaviy yoritish minoralari, yugurish yo'lagi va G'arbiy tribuna ustidagi tom bilan to'liq yangilandi.",
      "Bugun bu arena nafaqat ichki chempionat, balki xalqaro OFK uchrashuvlarini ham yuqori saviyada qabul qilish imkoniyatiga ega.",
    ],
    dateLabel: "Arxiv • 2014",
    readTime: "4 daq",
    accent: "from-amber-400/20 to-slate-500/10",
  },
  {
    id: "arch-1996-champ",
    category: "ARCHIVE",
    badge: "Eski Xabar • Oltin Tarix",
    title: "1996-yilgi O'zbekiston chempionligi: Navbahorning tarixiy zafar yo'li",
    summary:
      "Namangan klubi Oliy Liga chempionligini qo'lga kiritib, mamlakat futboli tarixiga oltin harflar bilan yozilgan unutilmas mavsum xotiralari.",
    body: [
      "1996-yilgi mavsumda Navbahor o'zining hujumkor o'yini va Markaziy Stadiondagi to'la tribunalar ko'magida O'zbekiston chempioni unvonini qo'lga kiritdi.",
      "Klub shuningdek O'zbekiston Kubogi va Superkubogida ham ko'plab sovrinlarni yutib, mamlakatning eng nomdor jamoalaridan biriga aylandi.",
    ],
    dateLabel: "Arxiv • 1996",
    readTime: "3 daq",
    accent: "from-yellow-500/20 to-emerald-500/10",
  },
  {
    id: "arch-acl-nights",
    category: "ARCHIVE",
    badge: "Eski Xabar • Xalqaro Maydon",
    title: "Osiyo Chempionlar Ligasi kechalari: Namangandagi unutilmas atmosferalar",
    summary:
      "Qit'aning eng kuchli klublariga qarshi kechgan o'yinlarda 22 ming muxlis yaratgan muhit Osiyo futbol ommaviy axborot vositalarida keng yoritilgan edi.",
    body: [
      "Xalqaro musobaqalar Namangan futbol muxlislari uchun alohida bayramga aylangan. Markaziy Stadion chiroqlari ostidagi o'yinlar vodiy futbolining nufuzini oshirdi.",
    ],
    dateLabel: "Arxiv • 2023–2024",
    readTime: "3 daq",
    accent: "from-sky-400/20 to-indigo-500/10",
  },
  {
    id: "world-superliga-race",
    category: "WORLD_FOOTBALL",
    badge: "O'zbekiston Superligasi",
    title: "Superliga peshqadamlari orasida chempionlik poygasi keskinlashmoqda",
    summary:
      "Yangi mavsumda Navbahor, Nasaf, Paxtakor va Neftchi o'rtasidagi raqobat har bir turni final darajasiga olib chiqmoqda.",
    body: [
      "O'zbekiston Superligasida ochkolar zichligi yuqori bo'lib, uy o'yinlaridagi g'alabalar turnir jadvalidagi o'rinlarga hal qiluvchi ta'sir ko'rsatmoqda.",
      "Mutaxassislar Namangandagi uy uchrashuvlarini mavsumning eng qiyin safar o'yinlaridan biri sifatida e'tirof etishmoqda.",
    ],
    dateLabel: "Futbol Yangiligi • Bugun",
    readTime: "3 daq",
    accent: "from-sky-400/20 to-emerald-400/10",
  },
  {
    id: "world-uzb-nt",
    category: "WORLD_FOOTBALL",
    badge: "Terma Jamoa va Jahon",
    title: "O'zbekiston terma jamoasi va yevropa maydonlaridagi legionerlarimiz faoliyati",
    summary:
      "Milliy terma jamoa yig'inlari, xalqaro o'rtoqlik uchrashuvlari hamda xorijda to'p surayotgan o'zbek futbolchilarining so'nggi natijalari.",
    body: [
      "O'zbekiston terma jamoasi xalqaro taqvim doirasidagi muhim uchrashuvlarga tayyorlanar ekan, Superliga klublarining yetakchi futbolchilari ham terma safida munosib o'rin egallamoqda.",
      "Yevropa va Osiyo chempionatlaridagi legionerlarimizning barqaror o'yini O'zbekiston futbolining xalqaro reytingiga ijobiy ta'sir ko'rsatmoqda.",
    ],
    dateLabel: "Jahon Futbol • Kecha",
    readTime: "3 daq",
    accent: "from-indigo-400/20 to-sky-400/10",
  },
  {
    id: "world-var-tech",
    category: "WORLD_FOOTBALL",
    badge: "Futbol Texnologiyalari",
    title: "Zamonaviy stadionlarda 3D raqamli chipta va aqlli kirish tizimlari ommalashmoqda",
    summary:
      "Yevropa va Osiyoning yetakchi klublari muxlislarga joyni 3D formatda ko'rsatish va tezkor QR nazorat orqali stadionga kirishni soddalashtirmoqda.",
    body: [
      "Stadionlar raqamlashtirilishi natijasida muxlislar sotib olishdan avval o'z o'rindig'ining maydonga nisbatan burchagi va masofasini aniq ko'rish imkoniyatiga ega bo'lmoqda.",
    ],
    dateLabel: "Texnologiya • 3 kun oldin",
    readTime: "2 daq",
    accent: "from-purple-400/20 to-sky-400/10",
  },
];

function useCountdown(targetIso: string | undefined) {
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!targetIso) return null;
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, started: diff === 0 };
}

export function NavbahorHubClient({ matches }: { matches: NavbahorMatchItem[] }) {
  const [activeTab, setActiveTab] = useState<NewsCategory>("ALL");
  const [query, setQuery] = useState("");
  const [openArticle, setOpenArticle] = useState<NewsArticle | null>(null);

  const upcomingMatches = useMemo(
    () => matches.filter((m) => m.status === "UPCOMING" || m.status === "LIVE"),
    [matches]
  );
  const pastMatches = useMemo(
    () => matches.filter((m) => m.status === "COMPLETED"),
    [matches]
  );

  const nextMatch =
    upcomingMatches.find((m) => m.isFeatured) || upcomingMatches[0] || matches[0];
  const countdown = useCountdown(nextMatch?.kickoffAt);

  const filteredNews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NEWS_ARTICLES.filter((a) => {
      if (activeTab !== "ALL" && a.category !== activeTab) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.badge.toLowerCase().includes(q)
      );
    });
  }, [activeTab, query]);

  const tabs: Array<{ id: NewsCategory; label: string; icon: typeof Newspaper }> = [
    { id: "ALL", label: "Barchasi", icon: Sparkles },
    { id: "NAVBAHOR", label: "Navbahor Yangiliklari", icon: Flame },
    { id: "ARCHIVE", label: "Eski Xabarlar & Arxiv", icon: Archive },
    { id: "WORLD_FOOTBALL", label: "Futbol Olami", icon: Globe2 },
  ];

  return (
    <main className="relative min-h-screen overflow-x-clip pb-20">
      {/* Ambient glows */}
      <div className="pointer-events-none absolute -top-24 left-1/4 h-[420px] w-[640px] rounded-full bg-yellow-400/12 blur-[140px]" />
      <div className="pointer-events-none absolute top-40 right-0 h-[360px] w-[460px] rounded-full bg-emerald-500/15 blur-[130px]" />

      {/* CLUB HERO & NEXT MATCH COUNTDOWN */}
      <section className="relative border-b border-white/10 pt-10 pb-14 sm:pt-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7"
            >
              <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold tracking-wider text-yellow-300 uppercase">
                <Trophy className="h-3.5 w-3.5" />
                PFC Navbahor Namangan • Rasmiy Klub Markazi
              </div>
              <h1 className="mt-4 text-4xl font-black tracking-tight text-white sm:text-5xl">
                Navbahor{" "}
                <span className="gradient-pan bg-gradient-to-r from-yellow-300 via-emerald-300 to-sky-400 to-yellow-300 bg-clip-text text-transparent">
                  Yangiliklar va O&apos;yinlar
                </span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                &ldquo;Lochinlar&rdquo; haqidagi so&apos;nggi xabarlar, keyingi uy
                o&apos;yini sanasi va vaqti, klub tarixiy arxivi hamda O&apos;zbekiston
                va jahon futboli yangiliklari jamlangan yagona sahifa.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={nextMatch ? `/stadium?matchId=${nextMatch.id}` : "/stadium"}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-5 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
                >
                  <Ticket className="h-4 w-4" />
                  Keyingi O&apos;yinga Chipta Olish
                </Link>
                <Link
                  href="/matches"
                  className="glass-pill inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-bold text-white transition hover:border-emerald-400/50"
                >
                  <Calendar className="h-4 w-4 text-emerald-400" />
                  To&apos;liq Taqvim
                </Link>
              </div>
            </motion.div>

            {/* LIVE NEXT MATCH COUNTDOWN GLASS CARD */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="lg:col-span-5"
            >
              {nextMatch ? (
                <div className="glass-panel rounded-3xl p-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 font-bold text-emerald-300">
                      <Clock className="h-3.5 w-3.5" />
                      Yangi O&apos;yin Qachon?
                    </span>
                    <span className="font-semibold text-slate-400">
                      {nextMatch.competition}
                    </span>
                  </div>

                  <h2 className="mt-4 text-xl font-black text-white">
                    {nextMatch.title}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-yellow-400" />
                      {formatMatchDate(nextMatch.kickoffAt)} •{" "}
                      {formatMatchTime(nextMatch.kickoffAt)}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                      Markaziy Stadion
                    </span>
                  </div>

                  {countdown && (
                    <div className="mt-5 grid grid-cols-4 gap-2 text-center">
                      {[
                        { label: "Kun", val: countdown.days },
                        { label: "Soat", val: countdown.hours },
                        { label: "Daqiqa", val: countdown.minutes },
                        { label: "Soniya", val: countdown.seconds },
                      ].map((unit) => (
                        <div
                          key={unit.label}
                          className="rounded-2xl border border-white/10 bg-slate-950/50 px-2 py-3 backdrop-blur-md"
                        >
                          <div className="font-mono text-2xl font-black text-yellow-300">
                            {String(unit.val).padStart(2, "0")}
                          </div>
                          <div className="mt-0.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            {unit.label}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
                    <span className="text-slate-300">
                      Chiptalar:{" "}
                      <strong className="text-emerald-400">
                        {formatUzs(nextMatch.minPrice)} dan
                      </strong>
                    </span>
                    <Link
                      href={`/stadium?matchId=${nextMatch.id}`}
                      className="inline-flex items-center gap-1 font-bold text-yellow-300 hover:text-yellow-200"
                    >
                      3Dda joy tanlash <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="glass-panel rounded-3xl p-6 text-sm text-slate-300">
                  Hozircha rejalashtirilgan uchrashuvlar topilmadi.
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* UPCOMING & RECENT MATCHES STRIP */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              O&apos;yinlar Jadvali
            </span>
            <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
              Yaqinlashayotgan va O&apos;tgan Uchrashuvlar
            </h2>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {matches.map((m, idx) => (
            <Reveal key={m.id} delay={Math.min(idx, 5) * 0.06} hover>
              <div className="glass-card flex h-full flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        m.status === "UPCOMING"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : m.status === "LIVE"
                            ? "bg-red-500/25 text-red-300"
                            : "bg-slate-600/30 text-slate-300"
                      }`}
                    >
                      {m.status === "UPCOMING"
                        ? "YANGI O'YIN"
                        : m.status === "COMPLETED"
                          ? "YAKUNLANGAN"
                          : m.status}
                    </span>
                    <span className="text-slate-400">{m.competition}</span>
                  </div>

                  <h3 className="mt-3 text-lg font-extrabold text-white">
                    {m.title}
                  </h3>
                  <div className="mt-2 space-y-1 text-xs text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                      {formatMatchDate(m.kickoffAt)} • {formatMatchTime(m.kickoffAt)}
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-sky-400" />
                      Markaziy Stadion, Namangan
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="text-xs font-bold text-emerald-400">
                    {formatUzs(m.minPrice)} dan
                  </span>
                  <Link
                    href={`/stadium?matchId=${m.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500 hover:text-slate-950"
                  >
                    3D Stadion <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        {pastMatches.length === 0 && (
          <p className="mt-4 text-xs text-slate-400">
            Eski o&apos;yinlar va tarixiy uchrashuvlar quyidagi Arxiv bo&apos;limida
            keltirilgan.
          </p>
        )}
      </section>

      {/* NEWS & ARCHIVE FILTERABLE PORTAL */}
      <section className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
        <div className="glass-panel rounded-3xl p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      active
                        ? "text-slate-950"
                        : "border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="navbahor-news-tab"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300"
                      />
                    )}
                    <Icon className="relative h-3.5 w-3.5" />
                    <span className="relative">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Yangilik qidirish..."
                className="w-full rounded-xl border border-white/12 bg-slate-950/50 py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400"
              />
            </div>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredNews.map((article, idx) => (
              <motion.article
                key={article.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(idx, 5) * 0.04 }}
                onClick={() => setOpenArticle(article)}
                className="glass-card group cursor-pointer rounded-2xl p-5 transition-all hover:-translate-y-1 hover:border-emerald-400/50"
              >
                <div
                  className={`mb-4 rounded-xl bg-gradient-to-br ${article.accent} border border-white/10 px-3 py-2 text-[11px] font-bold text-white`}
                >
                  {article.badge}
                </div>

                <h3 className="text-base font-extrabold leading-snug text-white transition group-hover:text-emerald-300">
                  {article.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">
                  {article.summary}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
                  <span>{article.dateLabel}</span>
                  <span className="font-semibold text-emerald-400">
                    O&apos;qish ({article.readTime}) →
                  </span>
                </div>
              </motion.article>
            ))}
          </div>

          {filteredNews.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-400">
              So&apos;rovingiz bo&apos;yicha yangilik topilmadi.
            </div>
          )}
        </div>
      </section>

      {/* ARTICLE READER GLASS MODAL */}
      <AnimatePresence>
        {openArticle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpenArticle(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  {openArticle.badge}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenArticle(null)}
                  className="rounded-xl border border-white/15 bg-white/10 p-2 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h2 className="mt-4 text-2xl font-black text-white">
                {openArticle.title}
              </h2>
              <div className="mt-2 text-xs text-slate-400">
                {openArticle.dateLabel} • O&apos;qish vaqti: {openArticle.readTime}
              </div>

              <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-200">
                {openArticle.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
