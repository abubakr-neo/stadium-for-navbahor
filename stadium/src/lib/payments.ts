import crypto from "node:crypto";

export type SupportedProvider = "CLICK" | "PAYME" | "BANK_TRANSFER";

export interface PaymentGatewayPreparation {
  provider: SupportedProvider;
  isConfigured: boolean;
  mode: "LIVE_GATEWAY" | "SANDBOX_PREPARE_ONLY";
  checkoutUrl: string | null;
  amountUzs: number;
  amountTiyin: number;
  referenceCode: string;
  instructions: string;
  merchantParameters: Record<string, string | number>;
}

/**
 * Prepares checkout handoff parameters for Uzbekistan payment providers (Click & Payme).
 * Never fabricates or simulates a successful real payment.
 */
export function preparePaymentHandoff(params: {
  provider: SupportedProvider;
  referenceCode: string;
  amountUzs: number;
  returnUrl: string;
}): PaymentGatewayPreparation {
  const { provider, referenceCode, amountUzs, returnUrl } = params;
  const amountTiyin = Math.round(amountUzs * 100);

  if (provider === "CLICK") {
    const merchantId = process.env.CLICK_MERCHANT_ID || "";
    const serviceId = process.env.CLICK_SERVICE_ID || "";
    const merchantUserId = process.env.CLICK_MERCHANT_USER_ID || "";
    const baseUrl = process.env.CLICK_CHECKOUT_URL || "https://my.click.uz/services/pay";
    const isConfigured = Boolean(merchantId && serviceId && process.env.CLICK_SECRET_KEY);

    const merchantParameters = {
      service_id: serviceId || "UNCONFIGURED_SERVICE_ID",
      merchant_id: merchantId || "UNCONFIGURED_MERCHANT_ID",
      merchant_user_id: merchantUserId || "UNCONFIGURED_USER_ID",
      amount: amountUzs,
      transaction_param: referenceCode,
      return_url: returnUrl,
    };

    const checkoutUrl = isConfigured
      ? `${baseUrl}?service_id=${encodeURIComponent(serviceId)}&merchant_id=${encodeURIComponent(
          merchantId
        )}&amount=${amountUzs}&transaction_param=${encodeURIComponent(
          referenceCode
        )}&return_url=${encodeURIComponent(returnUrl)}`
      : null;

    return {
      provider,
      isConfigured,
      mode: isConfigured ? "LIVE_GATEWAY" : "SANDBOX_PREPARE_ONLY",
      checkoutUrl,
      amountUzs,
      amountTiyin,
      referenceCode,
      instructions: isConfigured
        ? "Proceed to Click checkout to authorize payment. Your seats are held until payment confirmation."
        : "Click merchant credentials (CLICK_MERCHANT_ID, CLICK_SERVICE_ID, CLICK_SECRET_KEY) are not configured in this environment. Booking remains PENDING_PAYMENT until verified via webhook or Admin Payment Verification.",
      merchantParameters,
    };
  }

  if (provider === "PAYME") {
    const merchantId = process.env.PAYME_MERCHANT_ID || "";
    const baseUrl = process.env.PAYME_CHECKOUT_URL || "https://checkout.paycom.uz";
    const isConfigured = Boolean(merchantId && process.env.PAYME_SECRET_KEY);

    const payloadString = `m=${merchantId || "UNCONFIGURED_MERCHANT_ID"};ac.order_id=${referenceCode};a=${amountTiyin};c=${returnUrl}`;
    const encoded = Buffer.from(payloadString, "utf8").toString("base64");

    return {
      provider,
      isConfigured,
      mode: isConfigured ? "LIVE_GATEWAY" : "SANDBOX_PREPARE_ONLY",
      checkoutUrl: isConfigured ? `${baseUrl}/${encoded}` : null,
      amountUzs,
      amountTiyin,
      referenceCode,
      instructions: isConfigured
        ? "Proceed to Payme checkout (amount converted to tiyin). Tickets activate upon Payme JSON-RPC PerformTransaction callback."
        : "Payme merchant credentials (PAYME_MERCHANT_ID, PAYME_SECRET_KEY) are not configured in this environment. Booking remains PENDING_PAYMENT until verified via Payme Merchant API or Admin Payment Verification.",
      merchantParameters: {
        merchant_id: merchantId || "UNCONFIGURED_MERCHANT_ID",
        order_id: referenceCode,
        amount_tiyin: amountTiyin,
        encoded_checkout_payload: encoded,
      },
    };
  }

  return {
    provider: "BANK_TRANSFER",
    isConfigured: true,
    mode: "SANDBOX_PREPARE_ONLY",
    checkoutUrl: null,
    amountUzs,
    amountTiyin,
    referenceCode,
    instructions:
      "Present your booking reference at the Markaziy Stadium Box Office or complete bank transfer for Admin verification.",
    merchantParameters: {
      reference_code: referenceCode,
      amount_uzs: amountUzs,
    },
  };
}

/**
 * Click Shop API MD5 signature verification helper:
 * sign_string = md5(click_trans_id + service_id + SECRET_KEY + merchant_trans_id + [merchant_prepare_id] + amount + action + sign_time)
 */
export function verifyClickSignature(input: {
  clickTransId: string;
  serviceId: string;
  merchantTransId: string;
  merchantPrepareId?: string;
  amount: string;
  action: string;
  signTime: string;
  signString: string;
}): boolean {
  const secretKey = process.env.CLICK_SECRET_KEY;
  if (!secretKey) return false;

  const raw =
    input.action === "1" && input.merchantPrepareId
      ? `${input.clickTransId}${input.serviceId}${secretKey}${input.merchantTransId}${input.merchantPrepareId}${input.amount}${input.action}${input.signTime}`
      : `${input.clickTransId}${input.serviceId}${secretKey}${input.merchantTransId}${input.amount}${input.action}${input.signTime}`;

  const expected = crypto.createHash("md5").update(raw).digest("hex");
  return expected.toLowerCase() === input.signString.toLowerCase();
}

/**
 * Payme Merchant API Basic Auth verification helper.
 */
export function verifyPaymeAuthorization(authHeader: string | null): boolean {
  const secretKey = process.env.PAYME_SECRET_KEY;
  if (!secretKey || !authHeader || !authHeader.startsWith("Basic ")) {
    return false;
  }
  const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
  const [, password] = decoded.split(":");
  if (!password) return false;

  const a = Buffer.from(password);
  const b = Buffer.from(secretKey);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
