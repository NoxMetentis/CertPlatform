// middleware.ts
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Only guard protected areas
  const isProtected =
    pathname.startsWith("/dashboard") || pathname.startsWith("/account");

  if (!isProtected) return NextResponse.next();

  const isAuthed = req.cookies.get("auth_user")?.value === "1";

  // If NOT authed → go to /login (no callback, no search)
  if (!isAuthed) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // If authed → allow everything (no forced normalization)
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/account/:path*"],
};
