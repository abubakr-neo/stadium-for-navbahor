"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Printer,
  QrCode,
  Ticket as TicketIcon,
  XCircle,
} from "lucide-react";
import { formatMatchDate, formatMatchTime, formatUzs } from "@/lib/format";

interface TicketItem {
  id: string;
  price: number;
  qrToken: string;
  status: "RESERVED" | "ACTIVE" | "USED" | "CANCELLED";
  seat: {
    id: string;
    label: string;
    seatNumber: number;
    row: { rowNumber: number };
    sector: {
      code: string;
      name: string;
      tribune: { name: string };
    };
  };
}

interface BookingItem {
  id: string;
  referenceCode: string;
  totalAmount: number;
  paymentProvider: "CLICK" | "PAYME" | "BANK_TRANSFER";
  paymentStatus: "PENDING_PAYMENT" | "PAID" | "CANCELLED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
  verificationNote: string | null;
  match: {
    id: string;
    title: string;
    competition: string;
    kickoffAt: string;
  };
  tickets: TicketItem[];
  paymentHandoff: {
    checkoutUrl: string | null;
    instructions: string;
    isConfigured: boolean;
    provider: string;
  } | null;
}

function TicketQrImage({ value }: { value: string }) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    QRCode.toDataURL(value, {
      width: 180,
      margin: 1,
      color: { dark: "#050b18", light: "#ffffff" },
    })
      .then(setSrc)
      .catch(() => setSrc(""));
  }, [value]);

  if (!src) {
    return (
      <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-white text-slate-400">
        <QrCode className="h-8 w-8" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`QR Ticket ${value}`}
      className="h-32 w-32 rounded-xl border-4 border-white bg-white shadow-md"
    />
  );
}

export default function MyTicketsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bookings");
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const data = await res.json();
      setBookings(data.bookings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
    });
    if (res.ok) {
      await loadBookings();
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#050b18] text-slate-300">
        Loading your electronic tickets...
      </main>
    );
  }

  if (unauth) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4 bg-[#050b18] px-4 text-center">
        <TicketIcon className="h-12 w-12 text-emerald-400" />
        <h1 className="text-2xl font-black text-white">
          Sign In to View Your Tickets
        </h1>
        <p className="max-w-md text-sm text-slate-400">
          Access your reservations, Click/Payme payment status, and QR-code
          electronic passes for Navbahor Central Stadium.
        </p>
        <Link
          href="/login?next=/my-tickets"
          className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-slate-950"
        >
          Sign In
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
            Supporter Wallet
          </span>
          <h1 className="mt-1 text-3xl font-black text-white">
            My Bookings & QR Electronic Tickets
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <Printer className="h-4 w-4" />
            Print Tickets
          </button>
          <Link
            href="/stadium"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            Book More Seats
          </Link>
        </div>
      </div>

      {bookings.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-white/10 bg-[#0a1428] p-10 text-center">
          <TicketIcon className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-3 text-lg font-bold text-white">No Tickets Yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Explore the 3D Navbahor stadium to choose your seats and reserve
            matchday tickets.
          </p>
          <Link
            href="/stadium"
            className="mt-5 inline-flex rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950"
          >
            Open 3D Stadium
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {bookings.map((booking) => (
            <section
              key={booking.id}
              className="glass-panel rounded-3xl p-6 shadow-xl"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-300">
                      {booking.referenceCode}
                    </span>
                    {booking.paymentStatus === "PAID" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        PAID • ACTIVE PASS
                      </span>
                    )}
                    {booking.paymentStatus === "PENDING_PAYMENT" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                        <Clock className="h-3 w-3" />
                        PENDING PAYMENT ({booking.paymentProvider})
                      </span>
                    )}
                    {(booking.paymentStatus === "CANCELLED" ||
                      booking.paymentStatus === "EXPIRED") && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2.5 py-0.5 text-[11px] font-bold text-red-300">
                        <XCircle className="h-3 w-3" />
                        {booking.paymentStatus}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-xl font-extrabold text-white">
                    {booking.match.title}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                    {formatMatchDate(booking.match.kickoffAt)} at{" "}
                    {formatMatchTime(booking.match.kickoffAt)} •{" "}
                    {booking.match.competition}
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-400">Total Booking</div>
                  <div className="text-xl font-black text-white">
                    {formatUzs(booking.totalAmount)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    via {booking.paymentProvider}
                  </div>
                </div>
              </div>

              {/* Pending Payment Gateway Notice */}
              {booking.paymentStatus === "PENDING_PAYMENT" &&
                booking.paymentHandoff && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs">
                    <div className="max-w-2xl space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-amber-300">
                        <CreditCard className="h-4 w-4" />
                        Awaiting {booking.paymentProvider} Confirmation
                      </div>
                      <p className="text-amber-100/90">
                        {booking.paymentHandoff.instructions}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {booking.paymentHandoff.checkoutUrl && (
                        <a
                          href={booking.paymentHandoff.checkoutUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl bg-emerald-500 px-3.5 py-2 font-bold text-slate-950"
                        >
                          Pay via {booking.paymentProvider}
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancel(booking.id)}
                        className="rounded-xl border border-red-400/40 px-3 py-2 font-semibold text-red-300 hover:bg-red-500/15"
                      >
                        Cancel Hold
                      </button>
                    </div>
                  </div>
                )}

              {/* Electronic QR Tickets Grid */}
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {booking.tickets.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#060e1f] p-4"
                  >
                    <div className="space-y-1">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          t.status === "ACTIVE"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : t.status === "RESERVED"
                              ? "bg-amber-400/20 text-amber-300"
                              : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {t.status === "ACTIVE"
                          ? "VALID E-TICKET"
                          : t.status === "RESERVED"
                            ? "HOLD — UNPAID"
                            : t.status}
                      </span>
                      <div className="text-sm font-extrabold text-white">
                        {t.seat.sector.tribune.name}
                      </div>
                      <div className="text-xs font-semibold text-emerald-400">
                        {t.seat.sector.name}
                      </div>
                      <div className="text-xs text-slate-300">
                        Row <strong>{t.seat.row.rowNumber}</strong> • Seat{" "}
                        <strong>#{t.seat.seatNumber}</strong>
                      </div>
                      <div className="text-xs font-bold text-white">
                        {formatUzs(t.price)}
                      </div>
                      <div className="pt-1 font-mono text-[10px] text-slate-500">
                        {t.qrToken}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <TicketQrImage
                        value={JSON.stringify({
                          ref: booking.referenceCode,
                          qr: t.qrToken,
                          seat: t.seat.label,
                          status: t.status,
                        })}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
