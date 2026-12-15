import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";

export async function GET() {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  const db = await getDb();
  const bookings = await db.booking.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      match: { select: { title: true, kickoffAt: true } },
      tickets: {
        include: {
          seat: { select: { label: true } },
        },
      },
    },
  });

  const escapeCsv = (val: string | number | null | undefined) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = [
    "Reference",
    "Created At",
    "Supporter Name",
    "Email",
    "Match",
    "Seats Count",
    "Seat Labels",
    "Provider",
    "Payment Status",
    "Total Amount (UZS)",
    "Provider TX ID",
  ].join(",");

  const lines = bookings.map((b) =>
    [
      escapeCsv(b.referenceCode),
      escapeCsv(b.createdAt.toISOString()),
      escapeCsv(b.user.name),
      escapeCsv(b.user.email),
      escapeCsv(b.match.title),
      escapeCsv(b.tickets.length),
      escapeCsv(b.tickets.map((t) => t.seat.label).join(" | ")),
      escapeCsv(b.paymentProvider),
      escapeCsv(b.paymentStatus),
      escapeCsv(b.totalAmount),
      escapeCsv(b.providerTxId),
    ].join(",")
  );

  const csv = [header, ...lines].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="navbahor-bookings-report-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}
