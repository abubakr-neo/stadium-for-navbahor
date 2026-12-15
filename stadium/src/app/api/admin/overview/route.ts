import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";
import { expireStaleBookings } from "@/lib/booking-service";

export async function GET() {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  await expireStaleBookings();
  const db = await getDb();

  const [matches, sectors, bookings, users, totalSeats, availableMasterSeats, activeTickets] =
    await Promise.all([
      db.match.findMany({
        orderBy: { kickoffAt: "asc" },
        include: {
          sectorPrices: true,
          _count: {
            select: {
              tickets: {
                where: { status: { in: ["RESERVED", "ACTIVE", "USED"] } },
              },
              bookings: true,
            },
          },
        },
      }),
      db.sector.findMany({
        orderBy: { sortOrder: "asc" },
        include: {
          tribune: true,
          _count: {
            select: { rows: true, seats: true },
          },
        },
      }),
      db.booking.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          match: { select: { id: true, title: true, kickoffAt: true } },
          tickets: {
            include: {
              seat: {
                include: {
                  row: true,
                  sector: true,
                },
              },
            },
          },
        },
      }),
      db.user.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          isActive: true,
          createdAt: true,
          _count: { select: { bookings: true } },
        },
      }),
      db.seat.count(),
      db.seat.count({ where: { status: "AVAILABLE" } }),
      db.ticket.count({ where: { status: { in: ["RESERVED", "ACTIVE", "USED"] } } }),
    ]);

  const paidRevenue = bookings
    .filter((b) => b.paymentStatus === "PAID")
    .reduce((acc, b) => acc + b.totalAmount, 0);

  const pendingRevenue = bookings
    .filter((b) => b.paymentStatus === "PENDING_PAYMENT")
    .reduce((acc, b) => acc + b.totalAmount, 0);

  return NextResponse.json({
    stats: {
      totalSeats,
      availableMasterSeats,
      unavailableMasterSeats: totalSeats - availableMasterSeats,
      activeTickets,
      paidRevenue,
      pendingRevenue,
      totalBookings: bookings.length,
      pendingVerifications: bookings.filter(
        (b) => b.paymentStatus === "PENDING_PAYMENT"
      ).length,
      totalUsers: users.length,
    },
    matches,
    sectors,
    bookings,
    users,
  });
}
