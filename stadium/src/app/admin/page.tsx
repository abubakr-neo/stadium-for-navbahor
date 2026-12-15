"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Layers,
  Plus,
  RefreshCw,
  Shield,
  Ticket,
  Users,
  XCircle,
} from "lucide-react";
import { formatMatchDate, formatMatchTime, formatUzs } from "@/lib/format";

interface AdminOverviewData {
  stats: {
    totalSeats: number;
    availableMasterSeats: number;
    unavailableMasterSeats: number;
    activeTickets: number;
    paidRevenue: number;
    pendingRevenue: number;
    totalBookings: number;
    pendingVerifications: number;
    totalUsers: number;
  };
  matches: Array<{
    id: string;
    title: string;
    competition: string;
    homeTeam: string;
    awayTeam: string;
    kickoffAt: string;
    status: "UPCOMING" | "LIVE" | "COMPLETED" | "CANCELLED";
    priceMultiplier: number;
    isFeatured: boolean;
    description: string | null;
    _count: { tickets: number; bookings: number };
  }>;
  sectors: Array<{
    id: string;
    code: string;
    name: string;
    tier: string;
    basePrice: number;
    isActive: boolean;
    tribune: { name: string; code: string };
    _count: { rows: number; seats: number };
  }>;
  bookings: Array<{
    id: string;
    referenceCode: string;
    totalAmount: number;
    paymentProvider: string;
    paymentStatus: string;
    providerTxId: string | null;
    createdAt: string;
    user: { name: string; email: string };
    match: { title: string; kickoffAt: string };
    tickets: Array<{ id: string; seat: { label: string } }>;
  }>;
  users: Array<{
    id: string;
    email: string;
    name: string;
    phone: string | null;
    role: "USER" | "ADMIN";
    isActive: boolean;
    createdAt: string;
    _count: { bookings: number };
  }>;
}

interface AdminRowDetail {
  id: string;
  rowNumber: number;
  label: string;
  seats: Array<{
    id: string;
    seatNumber: number;
    label: string;
    status: "AVAILABLE" | "UNAVAILABLE";
  }>;
}

type AdminTab = "matches" | "sectors" | "bookings" | "users";

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>("bookings");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // New Match Form
  const [newTitle, setNewTitle] = useState("");
  const [newAwayTeam, setNewAwayTeam] = useState("");
  const [newCompetition, setNewCompetition] = useState("Uzbekistan Super League");
  const [newKickoff, setNewKickoff] = useState("");
  const [newMultiplier, setNewMultiplier] = useState("1.0");
  const [newDescription, setNewDescription] = useState("");

  // Edit Match Modal/Inline
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editPriceMult, setEditPriceMult] = useState("1.0");
  const [editStatus, setEditStatus] = useState("UPCOMING");

  // Sector Seat Configurator
  const [inspectSectorId, setInspectSectorId] = useState<string | null>(null);
  const [sectorRows, setSectorRows] = useState<AdminRowDetail[]>([]);
  const [newRowSeatCount, setNewRowSeatCount] = useState("16");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.status === 401 || res.status === 403) {
        setError("Admin authorization required. Please sign in as admin@navbahor.uz.");
        return;
      }
      if (!res.ok) throw new Error("Failed to load admin overview.");
      const json: AdminOverviewData = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load admin panel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadSectorRows = async (sectorId: string) => {
    setInspectSectorId(sectorId);
    const res = await fetch(`/api/admin/seats?sectorId=${encodeURIComponent(sectorId)}`);
    if (res.ok) {
      const json = await res.json();
      setSectorRows(json.rows || []);
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        awayTeam: newAwayTeam,
        competition: newCompetition,
        kickoffAt: newKickoff,
        priceMultiplier: Number(newMultiplier),
        description: newDescription,
      }),
    });
    if (res.ok) {
      setNewTitle("");
      setNewAwayTeam("");
      setNewDescription("");
      setStatusBanner("Match created and published to schedule.");
      await loadOverview();
    }
  };

  const handleSaveMatchEdit = async (matchId: string) => {
    const res = await fetch("/api/admin/matches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: matchId,
        priceMultiplier: Number(editPriceMult),
        status: editStatus,
      }),
    });
    if (res.ok) {
      setEditingMatchId(null);
      setStatusBanner("Match pricing and status updated.");
      await loadOverview();
    }
  };

  const handleUpdateSector = async (
    sectorId: string,
    patch: { basePrice?: number; isActive?: boolean }
  ) => {
    const res = await fetch("/api/admin/sectors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sectorId, ...patch }),
    });
    if (res.ok) {
      setStatusBanner("Sector configuration updated.");
      await loadOverview();
    }
  };

  const handleAddRowToSector = async () => {
    if (!inspectSectorId) return;
    const res = await fetch("/api/admin/sectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectorId: inspectSectorId,
        seatCount: Number(newRowSeatCount) || 16,
      }),
    });
    if (res.ok) {
      setStatusBanner("New row and 3D seats added to sector.");
      await loadSectorRows(inspectSectorId);
      await loadOverview();
    }
  };

  const handleToggleSeatMasterStatus = async (
    seatId: string,
    currentStatus: "AVAILABLE" | "UNAVAILABLE"
  ) => {
    const nextStatus = currentStatus === "AVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    const res = await fetch("/api/admin/seats", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seatIds: [seatId], status: nextStatus }),
    });
    if (res.ok && inspectSectorId) {
      await loadSectorRows(inspectSectorId);
      await loadOverview();
    }
  };

  const handleVerifyBooking = async (
    bookingId: string,
    action: "APPROVE" | "REJECT"
  ) => {
    const res = await fetch(`/api/admin/bookings/${bookingId}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        note:
          action === "APPROVE"
            ? "Payment receipt verified by Stadium Admin"
            : "Payment rejected / expired by Stadium Admin",
      }),
    });
    if (res.ok) {
      setStatusBanner(
        action === "APPROVE"
          ? "Payment verified and electronic QR tickets activated."
          : "Booking cancelled and seats released back to 3D inventory."
      );
      await loadOverview();
    }
  };

  const handleUpdateUser = async (
    userId: string,
    patch: { role?: "USER" | "ADMIN"; isActive?: boolean }
  ) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    if (res.ok) {
      setStatusBanner("User permissions updated.");
      await loadOverview();
    } else {
      const err = await res.json();
      setStatusBanner(err.error || "Unable to update user.");
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#050b18] text-slate-300">
        Loading Stadium Operations Dashboard...
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4 bg-[#050b18] px-4 text-center">
        <Shield className="h-12 w-12 text-yellow-400" />
        <h1 className="text-2xl font-black text-white">Admin Access Required</h1>
        <p className="max-w-md text-sm text-slate-400">{error}</p>
        <Link
          href="/login?next=/admin"
          className="rounded-xl bg-yellow-400 px-6 py-3 text-sm font-extrabold text-slate-950"
        >
          Sign In as Admin
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold tracking-widest text-yellow-400 uppercase">
            Markaziy Stadium Control Center
          </span>
          <h1 className="mt-1 text-3xl font-black text-white">
            Admin Operations & Ticketing Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <a
            href="/api/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
          >
            <Download className="h-3.5 w-3.5" />
            Export Bookings CSV Report
          </a>
        </div>
      </div>

      {statusBanner && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="font-bold text-emerald-300"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#0a1428] p-4">
          <div className="text-xs text-slate-400">Verified Paid Revenue</div>
          <div className="mt-1 text-2xl font-black text-emerald-400">
            {formatUzs(data.stats.paidRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Pending: {formatUzs(data.stats.pendingRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0a1428] p-4">
          <div className="text-xs text-slate-400">Active / Reserved Seats</div>
          <div className="mt-1 text-2xl font-black text-white">
            {data.stats.activeTickets}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            of {data.stats.availableMasterSeats.toLocaleString()} operational seats
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0a1428] p-4">
          <div className="text-xs text-slate-400">Pending Payment Verifications</div>
          <div className="mt-1 text-2xl font-black text-yellow-400">
            {data.stats.pendingVerifications}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Total bookings: {data.stats.totalBookings}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0a1428] p-4">
          <div className="text-xs text-slate-400">Registered Accounts</div>
          <div className="mt-1 text-2xl font-black text-sky-400">
            {data.stats.totalUsers}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Unavailable maintenance seats: {data.stats.unavailableMasterSeats}
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "bookings", label: "Bookings & Payment Verification", icon: Ticket },
          { id: "matches", label: "Matches & Pricing", icon: Calendar },
          { id: "sectors", label: "Sectors, Rows & Seats", icon: Layers },
          { id: "users", label: "User Management", icon: Users },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as AdminTab)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === item.id
                ? "bg-emerald-500 text-slate-950"
                : "border border-white/10 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: BOOKINGS & PAYMENT VERIFICATION */}
      {tab === "bookings" && (
        <div className="mt-6 space-y-3">
          {data.bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#0a1428] p-4 md:flex-row md:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-white">
                    {b.referenceCode}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      b.paymentStatus === "PAID"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : b.paymentStatus === "PENDING_PAYMENT"
                          ? "bg-amber-400/20 text-amber-300"
                          : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {b.paymentStatus}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {b.paymentProvider}
                  </span>
                </div>
                <div className="text-sm font-bold text-white">{b.match.title}</div>
                <div className="text-xs text-slate-400">
                  Supporter: {b.user.name} ({b.user.email}) •{" "}
                  {b.tickets.length} seat(s):{" "}
                  {b.tickets.map((t) => t.seat.label).join(", ")}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <div className="text-sm font-black text-white">
                    {formatUzs(b.totalAmount)}
                  </div>
                  {b.providerTxId && (
                    <div className="font-mono text-[10px] text-slate-400">
                      TX: {b.providerTxId}
                    </div>
                  )}
                </div>

                {b.paymentStatus === "PENDING_PAYMENT" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerifyBooking(b.id, "APPROVE")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verify & Issue QR
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyBooking(b.id, "REJECT")}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-400/40 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/15"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: MATCHES & PRICING */}
      {tab === "matches" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateMatch}
            className="space-y-3 rounded-2xl border border-white/10 bg-[#0a1428] p-5 lg:col-span-4"
          >
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-white">
              <Plus className="h-4 w-4 text-emerald-400" />
              Add New Fixture
            </h2>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="PFC Navbahor vs FC AGMK"
              className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none"
            />
            <input
              required
              value={newAwayTeam}
              onChange={(e) => setNewAwayTeam(e.target.value)}
              placeholder="Away Team Name"
              className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none"
            />
            <input
              value={newCompetition}
              onChange={(e) => setNewCompetition(e.target.value)}
              placeholder="Competition"
              className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none"
            />
            <input
              required
              type="datetime-local"
              value={newKickoff}
              onChange={(e) => setNewKickoff(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none"
            />
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Price Multiplier (e.g. 1.2 = +20%)
              </label>
              <input
                type="number"
                step="0.05"
                min="0.5"
                max="3"
                value={newMultiplier}
                onChange={(e) => setNewMultiplier(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Match preview notes..."
              rows={2}
              className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              Publish Match
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {data.matches.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-white/10 bg-[#0a1428] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-emerald-400">
                      {m.competition} • {m.status}
                    </div>
                    <div className="text-base font-extrabold text-white">
                      {m.title}
                    </div>
                    <div className="text-xs text-slate-400">
                      {formatMatchDate(m.kickoffAt)} {formatMatchTime(m.kickoffAt)} •{" "}
                      Multiplier: <strong>{m.priceMultiplier}x</strong> • Sold/Held:{" "}
                      <strong>{m._count.tickets}</strong> seats
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMatchId(m.id);
                      setEditPriceMult(String(m.priceMultiplier));
                      setEditStatus(m.status);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-emerald-400"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                </div>

                {editingMatchId === m.id && (
                  <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-white/10 pt-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Price Multiplier
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        value={editPriceMult}
                        onChange={(e) => setEditPriceMult(e.target.value)}
                        className="w-28 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Status
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="UPCOMING">UPCOMING</option>
                        <option value="LIVE">LIVE</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveMatchEdit(m.id)}
                      className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950"
                    >
                      Save Changes
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SECTORS, ROWS & SEATS */}
      {tab === "sectors" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-6">
            {data.sectors.map((sec) => (
              <div
                key={sec.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0a1428] p-3.5"
              >
                <div>
                  <div className="text-xs font-bold text-white">
                    {sec.code} — {sec.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {sec.tribune.name} • Tier: {sec.tier} • {sec._count.rows}{" "}
                    rows • {sec._count.seats} seats
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="5000"
                    defaultValue={sec.basePrice}
                    onBlur={(e) => {
                      const val = Number(e.target.value);
                      if (val !== sec.basePrice && val >= 5000) {
                        handleUpdateSector(sec.id, { basePrice: val });
                      }
                    }}
                    className="w-24 rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-xs font-bold text-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSector(sec.id, { isActive: !sec.isActive })
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      sec.isActive
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {sec.isActive ? "Active" : "Closed"}
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSectorRows(sec.id)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-sky-400"
                  >
                    Rows & Seats
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0a1428] p-5 lg:col-span-6">
            {!inspectSectorId ? (
              <p className="text-sm text-slate-400">
                Select &ldquo;Rows & Seats&rdquo; on any sector to add rows or
                toggle individual seat maintenance availability.
              </p>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <h3 className="text-sm font-extrabold text-white">
                    Row & Seat Inspector (
                    {data.sectors.find((s) => s.id === inspectSectorId)?.code})
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="4"
                      max="30"
                      value={newRowSeatCount}
                      onChange={(e) => setNewRowSeatCount(e.target.value)}
                      className="w-16 rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddRowToSector}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Row
                    </button>
                  </div>
                </div>

                <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
                  {sectorRows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-xl border border-white/10 bg-slate-950/60 p-3"
                    >
                      <div className="mb-2 text-xs font-bold text-slate-300">
                        {row.label} ({row.seats.length} seats — click seat to toggle Available/Unavailable)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {row.seats.map((seat) => (
                          <button
                            key={seat.id}
                            type="button"
                            onClick={() =>
                              handleToggleSeatMasterStatus(seat.id, seat.status)
                            }
                            className={`h-7 w-7 rounded text-[11px] font-bold transition ${
                              seat.status === "AVAILABLE"
                                ? "bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500 hover:text-slate-950"
                                : "bg-slate-700 text-slate-400 hover:bg-slate-600"
                            }`}
                          >
                            {seat.seatNumber}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: USER MANAGEMENT */}
      {tab === "users" && (
        <div className="mt-6 space-y-3">
          {data.users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0a1428] p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">{u.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      u.role === "ADMIN"
                        ? "bg-yellow-400/20 text-yellow-300"
                        : "bg-sky-400/20 text-sky-300"
                    }`}
                  >
                    {u.role}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {u.email} • {u.phone || "No phone"} • {u._count.bookings} bookings
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateUser(u.id, {
                      role: u.role === "ADMIN" ? "USER" : "ADMIN",
                    })
                  }
                  className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-yellow-400"
                >
                  Set {u.role === "ADMIN" ? "USER" : "ADMIN"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateUser(u.id, { isActive: !u.isActive })
                  }
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    u.isActive
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-red-500/20 text-red-300"
                  }`}
                >
                  {u.isActive ? "Active" : "Suspended"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
