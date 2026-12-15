import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: "APPROVE" | "REJECT";
      providerTxId?: string;
      note?: string;
    };

    const action = body.action === "REJECT" ? "REJECT" : "APPROVE";
    const db = await getDb();
    const booking = await db.booking.findUnique({ where: { id } });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (action === "APPROVE") {
      if (booking.paymentStatus === "CANCELLED") {
        return NextResponse.json(
          { error: "Cancelled bookings cannot be approved." },
          { status: 400 }
        );
      }

      await db.$transaction([
        db.booking.update({
          where: { id: booking.id },
          data: {
            paymentStatus: "PAID",
            providerTxId: body.providerTxId?.trim() || booking.providerTxId || `ADM-${Date.now()}`,
            verifiedByAdminId: guard.user.id,
            verifiedAt: new Date(),
            verificationNote: body.note?.trim() || "Verified by Stadium Admin",
          },
        }),
        db.ticket.updateMany({
          where: { bookingId: booking.id },
          data: { status: "ACTIVE" },
        }),
      ]);

      return NextResponse.json({ status: "PAID" });
    }

    // REJECT -> cancel booking and release seats
    await db.$transaction([
      db.booking.update({
        where: { id: booking.id },
        data: {
          paymentStatus: "CANCELLED",
          verifiedByAdminId: guard.user.id,
          verifiedAt: new Date(),
          verificationNote: body.note?.trim() || "Rejected by Stadium Admin",
        },
      }),
      db.ticket.updateMany({
        where: { bookingId: booking.id },
        data: { status: "CANCELLED", activeLockKey: null },
      }),
    ]);

    return NextResponse.json({ status: "CANCELLED" });
  } catch (err) {
    console.error("POST /api/admin/bookings/[id]/verify error:", err);
    return NextResponse.json(
      { error: "Failed to verify booking." },
      { status: 500 }
    );
  }
}
