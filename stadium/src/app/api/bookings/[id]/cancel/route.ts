import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await getDb();

  const booking = await db.booking.findUnique({ where: { id } });
  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }
  if (booking.userId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (booking.paymentStatus !== "PENDING_PAYMENT") {
    return NextResponse.json(
      { error: "Only pending bookings can be cancelled here." },
      { status: 400 }
    );
  }

  await db.$transaction([
    db.booking.update({
      where: { id: booking.id },
      data: { paymentStatus: "CANCELLED" },
    }),
    db.ticket.updateMany({
      where: { bookingId: booking.id },
      data: { status: "CANCELLED", activeLockKey: null },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
