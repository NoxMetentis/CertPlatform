import { NextResponse } from "next/server";

export const runtime = "nodejs";

function killCookie(name: string) {
  // secure only in prod to avoid local dev issues
  const secure = process.env.NODE_ENV === "production" ? "Secure; " : "";
  return `${name}=; Path=/; Max-Age=0; ${secure}HttpOnly; SameSite=Lax`;
}

export async function POST() {
  const res = NextResponse.json({ ok: true });

  // Kill every auth-related cookie your app may set
  const cookies = [
    "auth_user", // your simple auth flag
    "auth_name",
    "auth_role",
    "auth_token", // in case you add a token later
  ];

  res.headers.append("Set-Cookie", cookies.map(killCookie).join(", "));

  return res;
}
