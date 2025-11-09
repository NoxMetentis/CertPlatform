import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";

export const runtime = "nodejs";

// NOTE: hp is REQUIRED here too (matches page schema)
const contactSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  subject: z.string().min(5).max(200),
  message: z.string().min(10).max(500),
  hp: z.string(),
});

function mustEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing env ${key}`);
  return v;
}

export async function POST(req: NextRequest) {
  try {
    const json = await req.json().catch(() => null);
    const parsed = contactSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { name, email, subject, message, hp } = parsed.data;

    // Simple honeypot: any non-empty value skips sending
    if (hp && hp.trim()) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const host = mustEnv("EMAIL_HOST");
    const port = Number(mustEnv("EMAIL_PORT"));
    const user = mustEnv("EMAIL_USER");
    const pass = mustEnv("EMAIL_PASS");

    const secure = port === 465; // 465: SMTPS, 587: STARTTLS

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const fromHeader = `IPv6Forum Contact <${user}>`;
    const toHeader = user; // send to same inbox

    const text = `New contact form submission

Name: ${name}
Email: ${email}
Subject: ${subject}

Message:
${message}
`;

    const html = `
<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6;">
  <h2 style="margin:0 0 12px;">New contact form submission</h2>
  <table style="border-collapse:collapse;width:100%;max-width:640px">
    <tr><td style="padding:6px 0;width:120px;color:#64748b;">Name</td><td style="padding:6px 0;"><strong>${esc(
      name
    )}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#64748b;">Email</td><td style="padding:6px 0;">${esc(
      email
    )}</td></tr>
    <tr><td style="padding:6px 0;color:#64748b;">Subject</td><td style="padding:6px 0;">${esc(
      subject
    )}</td></tr>
  </table>
  <div style="margin-top:16px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
    <div style="color:#64748b;font-size:12px;margin-bottom:4px;">Message</div>
    <div style="white-space:pre-wrap;">${esc(message)}</div>
  </div>
</div>`;

    await transporter.sendMail({
      from: fromHeader,
      to: toHeader,
      replyTo: `${name} <${email}>`,
      subject: `[Contact] ${subject}`,
      text,
      html,
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("POST /api/contact error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to send message." },
      { status: 500 }
    );
  }
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
