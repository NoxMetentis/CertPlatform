// app/api/register/verify-code/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    if (!req.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { ok: false, error: "Unsupported content type" },
        { status: 415 }
      );
    }

    const { email, code } = await req.json();
    if (!email || !/^\S+@\S+\.\S+$/.test(email) || !code) {
      return NextResponse.json(
        { ok: false, error: "Invalid payload." },
        { status: 400 }
      );
    }

    const rec = await prisma.email_verifications.findUnique({
      where: { email },
    });
    if (!rec)
      return NextResponse.json(
        { ok: false, error: "No code found." },
        { status: 404 }
      );

    if (rec.verified)
      return NextResponse.json({ ok: true, alreadyVerified: true });

    const now = new Date();
    if (now > rec.expiresAt) {
      return NextResponse.json(
        { ok: false, error: "Code expired." },
        { status: 410 }
      );
    }

    if (rec.code !== code) {
      return NextResponse.json(
        { ok: false, error: "Invalid code." },
        { status: 400 }
      );
    }

    await prisma.email_verifications.update({
      where: { email },
      data: { verified: true },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/register/verify-code error:", err);
    return NextResponse.json(
      { ok: false, error: "Verification failed." },
      { status: 500 }
    );
  }
}
