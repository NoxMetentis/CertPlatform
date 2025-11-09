// app/api/register/send-code/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const runtime = "nodejs";

/* ------------------------------ helpers ------------------------------ */
function mustEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing env ${key}`);
  return v;
}
function randomCode(len = 6) {
  return Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(len, "0");
}

/* --------------------------------- POST -------------------------------- */
export async function POST(req: NextRequest) {
  try {
    if (!req.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { ok: false, error: "Unsupported content type" },
        { status: 415 }
      );
    }

    const { email } = await req.json();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Invalid email." },
        { status: 400 }
      );
    }

    // Block if already registered
    const existingUser = await prisma.users.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { ok: false, error: "Email already registered." },
        { status: 409 }
      );
    }

    // Cooldown: 5 minutes
    const now = new Date();
    const fiveMinMs = 5 * 60 * 1000;
    const existing = await prisma.email_verifications.findUnique({
      where: { email },
    });
    if (existing && now.getTime() - existing.lastSentAt.getTime() < fiveMinMs) {
      const remaining = Math.ceil(
        (fiveMinMs - (now.getTime() - existing.lastSentAt.getTime())) / 1000
      );
      return NextResponse.json(
        {
          ok: false,
          error: "Please wait before resending.",
          retryAfterSec: remaining,
        },
        { status: 429 }
      );
    }

    const code = randomCode(6);
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

    // Upsert verification token
    await prisma.email_verifications.upsert({
      where: { email },
      create: { email, code, expiresAt, verified: false, lastSentAt: now },
      update: { code, expiresAt, verified: false, lastSentAt: now },
    });

    // Send email
    const host = mustEnv("EMAIL_HOST");
    const port = Number(mustEnv("EMAIL_PORT"));
    const user = mustEnv("EMAIL_USER");
    const pass = mustEnv("EMAIL_PASS");
    const secure = port === 465;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const html = `
<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6;">
  <h2 style="margin:0 0 12px;">Your verification code</h2>
  <p>Use this code to verify your email:</p>
  <div style="font-size:28px;font-weight:700;letter-spacing:2px;">${code}</div>
  <p style="color:#64748b">This code expires in 15 minutes.</p>
</div>`.trim();

    await transporter.sendMail({
      from: `IPv6Forum Verify <${user}>`,
      to: email,
      subject: "Your IPv6Forum verification code",
      text: `Your verification code is: ${code} (valid for 15 minutes)`,
      html,
    });

    return NextResponse.json({ ok: true, cooldownSec: 300 });
  } catch (err) {
    console.error("POST /api/register/send-code error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to send code." },
      { status: 500 }
    );
  }
}
