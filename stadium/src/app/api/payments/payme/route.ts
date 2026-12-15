import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPaymeAuthorization } from "@/lib/payments";

/**
 * Payme Merchant JSON-RPC 2.0 Webhook Endpoint
 * Spec: https://developer.help.paycom.uz/
 */
export async function POST(request: Request) {
  const authorized = verifyPaymeAuthorization(request.headers.get("authorization"));
  if (!authorized) {
    return NextResponse.json({
      error: {
        code: -32504,
        message: "Insufficient privilege to perform this method",
      },
    });
  }

  try {
    const rpc = (await request.json()) as {
      id?: number | string;
      method?: string;
      params?: {
        id?: string;
        amount?: number;
        account?: { order_id?: string };
      };
    };

    const db = await getDb();
    const orderId = rpc.params?.account?.order_id;

    if (rpc.method === "CheckPerformTransaction") {
      const booking = orderId
        ? await db.booking.findUnique({ where: { referenceCode: orderId } })
        : null;

      if (!booking) {
        return NextResponse.json({
          id: rpc.id,
          error: { code: -31050, message: "Booking not found" },
        });
      }
      if (rpc.params?.amount !== booking.totalAmount * 100) {
        return NextResponse.json({
          id: rpc.id,
          error: { code: -31001, message: "Incorrect amount" },
        });
      }
      if (booking.paymentStatus !== "PENDING_PAYMENT") {
        return NextResponse.json({
          id: rpc.id,
          error: { code: -31051, message: "Order is not awaiting payment" },
        });
      }
      return NextResponse.json({ id: rpc.id, result: { allow: true } });
    }

    if (rpc.method === "CreateTransaction") {
      const booking = orderId
        ? await db.booking.findUnique({ where: { referenceCode: orderId } })
        : null;
      if (!booking) {
        return NextResponse.json({
          id: rpc.id,
          error: { code: -31050, message: "Booking not found" },
        });
      }
      await db.booking.update({
        where: { id: booking.id },
        data: { providerTxId: rpc.params?.id || booking.providerTxId },
      });
      return NextResponse.json({
        id: rpc.id,
        result: {
          create_time: booking.createdAt.getTime(),
          transaction: booking.id,
          state: 1,
        },
      });
    }

    if (rpc.method === "PerformTransaction") {
      const txId = rpc.params?.id;
      const booking = txId
        ? await db.booking.findFirst({ where: { providerTxId: txId } })
        : null;
      if (!booking) {
        return NextResponse.json({
          id: rpc.id,
          error: { code: -31003, message: "Transaction not found" },
        });
      }
      const now = new Date();
      await db.$transaction([
        db.booking.update({
          where: { id: booking.id },
          data: {
            paymentStatus: "PAID",
            verifiedAt: now,
            verificationNote: "Confirmed via Payme Merchant JSON-RPC",
          },
        }),
        db.ticket.updateMany({
          where: { bookingId: booking.id },
          data: { status: "ACTIVE" },
        }),
      ]);
      return NextResponse.json({
        id: rpc.id,
        result: {
          transaction: booking.id,
          perform_time: now.getTime(),
          state: 2,
        },
      });
    }

    return NextResponse.json({
      id: rpc.id,
      error: { code: -32601, message: "Method not found" },
    });
  } catch (err) {
    console.error("Payme webhook error:", err);
    return NextResponse.json({
      error: { code: -32400, message: "System error" },
    });
  }
}
