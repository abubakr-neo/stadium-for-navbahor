import Link from "next/link";
import { MapPin, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#040915]/60 py-12 text-slate-400 backdrop-blur-2xl print:hidden">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-yellow-400 to-emerald-500 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/20">
              PN
            </span>
            <span className="font-bold tracking-wide uppercase">
              Navbahor Markaziy Stadioni
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed">
            Namangan shahridagi Markaziy Stadion uchun interaktiv 3D chipta
            platformasi — PFC Navbahor (&ldquo;Lochinlar&rdquo;) uy arenasi.
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            Namangan, O&apos;zbekiston • Sig&apos;imi ~21,913–22,000
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold tracking-wider text-white uppercase">
            Platforma bo&apos;limlari
          </h3>
          <ul className="mt-3 space-y-2 text-xs">
            <li>
              <Link href="/navbahor" className="transition hover:text-emerald-400">
                Navbahor — Yangiliklar va Taqvim
              </Link>
            </li>
            <li>
              <Link href="/stadium" className="transition hover:text-emerald-400">
                Interaktiv 3D Stadion
              </Link>
            </li>
            <li>
              <Link href="/matches" className="transition hover:text-emerald-400">
                Yaqinlashayotgan o&apos;yinlar va narxlar
              </Link>
            </li>
            <li>
              <Link href="/my-tickets" className="transition hover:text-emerald-400">
                Mening elektron QR chiptalarim
              </Link>
            </li>
            <li>
              <Link href="/admin" className="transition hover:text-emerald-400">
                Admin boshqaruv paneli
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold tracking-wider text-white uppercase">
            To&apos;lov va tizim haqida
          </h3>
          <p className="mt-3 text-xs leading-relaxed">
            O&apos;zbekiston to&apos;lov tizimlari{" "}
            <span className="font-semibold text-white">Click</span> va{" "}
            <span className="font-semibold text-white">Payme</span> uchun
            tayyorlangan. Haqiqiy tranzaksiyalar rasmiy merchant kalitlari
            ulanganidan so&apos;ng ishlaydi.
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
            112m × 72m tabiiy chim maydoni va 4 tribuna bo&apos;ylab sozlanuvchi 3D
            o&apos;rindiqlar modeli.
          </p>
        </div>
      </div>
    </footer>
  );
}
