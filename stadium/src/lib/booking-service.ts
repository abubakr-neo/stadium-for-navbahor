import { getDb } from "@/lib/db";

/**
 * Releases expired PENDING_PAYMENT holds so seats become AVAILABLE again.
 */
export async function expireStaleBookings() {
  const db = await getDb();
  const now = new Date();

  const expired = await db.booking.findMany({
    where: {
      paymentStatus: "PENDING_PAYMENT",
      expiresAt: { lt: now },
    },
    select: { id: true },
  });

  if (expired.length === 0) return 0;

  const ids = expired.map((b) => b.id);
  await db.$transaction([
    db.booking.updateMany({
      where: { id: { in: ids } },
      data: { paymentStatus: "EXPIRED" },
    }),
    db.ticket.updateMany({
      where: { bookingId: { in: ids }, status: "RESERVED" },
      data: { status: "CANCELLED", activeLockKey: null },
    }),
  ]);

  return ids.length;
}

export function computeEffectiveSectorPrice(params: {
  basePrice: number;
  multiplier: number;
  overridePrice?: number | null;
}): number {
  if (typeof params.overridePrice === "number" && params.overridePrice > 0) {
    return params.overridePrice;
  }
  return Math.round((params.basePrice * params.multiplier) / 1000) * 1000;
}
