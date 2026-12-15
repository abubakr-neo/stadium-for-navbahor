import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyClickSignature } from "@/lib/payments";

/**
 * Click Shop API Callback Endpoint (Prepare action=0 / Complete action=1)
 * Spec: https://docs.click.uz/en/click-api-request/
 */
export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const clickTransId = String(formData.get("click_trans_id") || "");
    const serviceId = String(formData.get("service_id") || "");
    const merchantTransId = String(formData.get("merchant_trans_id") || "");
    const merchantPrepareId = String(formData.get("merchant_prepare_id") || "");
    const amount = String(formData.get("amount") || "");
    const action = String(formData.get("action") || "");
    const signTime = String(formData.get("sign_time") || "");
    const signString = String(formData.get("sign_string") || "");
    const errorCode = Number(formData.get("error") || 0);

    const validSig = verifyClickSignature({
      clickTransId,
      serviceId,
      merchantTransId,
      merchantPrepareId,
      amount,
      action,
      signTime,
      signString,
    });

    if (!validSig) {
      return NextResponse.json({ error: -1, error_note: "SIGN CHECK FAILED!" });
    }

    const db = await getDb();
    const booking = await db.booking.findUnique({
      where: { referenceCode: merchantTransId },
    });

    if (!booking) {
      return NextResponse.json({ error: -5, error_note: "Booking does not exist" });
    }

    if (Math.round(Number(amount)) !== booking.totalAmount) {
      return NextResponse.json({ error: -2, error_note: "Incorrect parameter amount" });
    }

    if (booking.paymentStatus === "PAID") {
      return NextResponse.json({ error: -4, error_note: "Already paid" });
    }

    if (booking.paymentStatus === "CANCELLED" || booking.paymentStatus === "EXPIRED") {
      return NextResponse.json({ error: -9, error_note: "Transaction cancelled" });
    }

    if (action === "0") {
      return NextResponse.json({
        click_trans_id: clickTransId,
        merchant_trans_id: merchantTransId,
        merchant_prepare_id: booking.id,
        error: 0,
        error_note: "Success",
      });
    }

    if (action === "1") {
      if (errorCode < 0) {
        await db.$transaction([
          db.booking.update({
            where: { id: booking.id },
            data: { paymentStatus: "CANCELLED", providerTxId: clickTransId },
          }),
          db.ticket.updateMany({
            where: { bookingId: booking.id },
            data: { status: "CANCELLED", activeLockKey: null },
          }),
        ]);
        return NextResponse.json({ error: -9, error_note: "Transaction cancelled" });
      }

      await db.$transaction([
        db.booking.update({
          where: { id: booking.id },
          data: {
            paymentStatus: "PAID",
            providerTxId: clickTransId,
            verifiedAt: new Date(),
            verificationNote: "Confirmed via Click Shop API webhook",
          },
        }),
        db.ticket.updateMany({
          where: { bookingId: booking.id },
          data: { status: "ACTIVE" },
        }),
      ]);

      return NextResponse.json({
        click_trans_id: clickTransId,
        merchant_trans_id: merchantTransId,
        merchant_confirm_id: booking.id,
        error: 0,
        error_note: "Success",
      });
    }

    return NextResponse.json({ error: -3, error_note: "Action not found" });
  } catch (err) {
    console.error("Click webhook error:", err);
    return NextResponse.json({ error: -7, error_note: "Internal error" });
  }
}
