import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAYPAL_BASE =
  process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

const DBG = process.env.VOUCHER_DEBUG === "1";

async function paypalToken() {
  const id = process.env.PAYPAL_CLIENT_ID!;
  const secret = process.env.PAYPAL_CLIENT_SECRET!;
  const auth = Buffer.from(`${id}:${secret}`).toString("base64");

  console.log(
    "[paypal:create-order] requesting token… PAYPAL_MODE=",
    process.env.PAYPAL_MODE
  );

  const resp = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });
  const body = await resp.text();
  if (!resp.ok) {
    console.error(
      "[paypal:create-order] token error status",
      resp.status,
      body
    );
    throw new Error("Failed to obtain PayPal token");
  }
  const json = JSON.parse(body);
  console.log("[paypal:create-order] token OK");
  return json.access_token as string;
}

type Purpose = "ATP_RIGHTS" | "USER_APPLICATION";

function safeJson<T = any>(txt: string): T | null {
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const userId = Number(body?.userId || 0);
    const instituteId = Number(body?.instituteId || 0);
    const certificateId = Number(body?.certificateId ?? 0); // may be 0 for ATP_RIGHTS
    const amount = Number(body?.amount || 0);
    const currency = String(body?.currency || "USD").toUpperCase();
    const voucherCode = (body?.voucherCode || null) as string | null;
    const returnUrl = String(body?.returnUrl || "");
    const cancelUrl = String(body?.cancelUrl || "");
    const purpose: Purpose = (body?.purpose || "USER_APPLICATION") as Purpose;

    if (DBG) {
      console.log("[paypal:create-order] BODY", {
        userId,
        instituteId,
        certificateId,
        amount,
        currency,
        voucherCode,
        purpose,
        returnUrl,
        cancelUrl,
      });
    }

    // ---- Validation ---------------------------------------------------------
    if (!userId || !instituteId) {
      console.warn("[paypal:create-order] missing userId/instituteId");
      return NextResponse.json(
        { ok: false, error: "Missing userId or instituteId" },
        { status: 400 }
      );
    }

    if (!returnUrl || !cancelUrl) {
      console.warn("[paypal:create-order] missing return/cancel URLs");
      return NextResponse.json(
        { ok: false, error: "Missing returnUrl or cancelUrl" },
        { status: 400 }
      );
    }

    if (!amount || amount <= 0) {
      // Free flows should NOT hit PayPal. Handle free path in your caller.
      console.warn("[paypal:create-order] amount must be > 0");
      return NextResponse.json(
        { ok: false, error: "Amount must be greater than 0" },
        { status: 400 }
      );
    }

    if (purpose === "USER_APPLICATION" && !certificateId) {
      console.warn(
        "[paypal:create-order] certificateId required for USER_APPLICATION"
      );
      return NextResponse.json(
        { ok: false, error: "Missing certificateId" },
        { status: 400 }
      );
    }
    // For ATP_RIGHTS, certificateId may be 0

    // ---- PayPal token -------------------------------------------------------
    const at = await paypalToken();

    // Build purchase unit metadata
    const reference = {
      userId,
      instituteId,
      certificateId,
      voucherCode,
      purpose,
    };

    const referenceId =
      purpose === "ATP_RIGHTS"
        ? `atp-rights-${instituteId}`
        : `cert-${certificateId}`;

    const description =
      purpose === "ATP_RIGHTS"
        ? "ATP/ATeP Issuance Rights (1-year activation)"
        : "Certificate Application Fee";

    console.log("[paypal:create-order] creating PayPal order…");
    const orderRes = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${at}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            reference_id: referenceId,
            custom_id: JSON.stringify(reference),
            description,
            amount: { currency_code: currency, value: amount.toFixed(2) },
          },
        ],
        application_context: {
          brand_name: "IPv6 Forum Certificates",
          return_url: returnUrl,
          cancel_url: cancelUrl,
          user_action: "PAY_NOW",
        },
      }),
    });

    const orderTxt = await orderRes.text();
    const orderJson = safeJson(orderTxt);

    console.log("[paypal:create-order] PayPal create status", orderRes.status);
    if (!orderRes.ok) {
      console.error("[paypal:create-order] create error body", orderTxt);
      return NextResponse.json(
        { ok: false, error: "PayPal create order failed" },
        { status: 502 }
      );
    }

    const orderId = orderJson?.id as string | undefined;
    const approvalUrl = (orderJson?.links || []).find(
      (l: any) => l.rel === "approve"
    )?.href as string | undefined;

    console.log(
      "[paypal:create-order] orderId",
      orderId,
      "approvalUrl?",
      !!approvalUrl
    );

    if (!orderId || !approvalUrl) {
      console.error("[paypal:create-order] missing orderId/approvalUrl");
      return NextResponse.json(
        { ok: false, error: "No approval link" },
        { status: 502 }
      );
    }

    if (DBG) {
      console.log("[paypal:create-order] DB INSERT (Payment)", {
        orderId,
        userId,
        instituteId,
        certificateId,
        amount,
        currency,
        voucherCode,
        purpose,
      });
    }

    await prisma.payment.create({
      data: {
        provider: "paypal",
        orderId,
        status: "created",
        currency,
        amount,
        userId,
        certificateId, // may be 0 for ATP_RIGHTS
        instituteId,
        voucherCode,
        rawCreate: orderJson,
        purpose, // persist purpose for capture logic
      },
    });

    if (DBG) console.log("[paypal:create-order] DB row created OK");

    return NextResponse.json({ ok: true, orderId, approvalUrl });
  } catch (err: any) {
    console.error("[paypal:create-order] ERROR", err?.message, err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Create order failed" },
      { status: 500 }
    );
  }
}
