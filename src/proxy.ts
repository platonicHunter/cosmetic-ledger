import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Let API routes (including /api/auth/clear-session & /api/announcements) handle their own status codes
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  const isLoginPage = pathname === "/login";

  if (!session && !isLoginPage) {
    // Clear invalid/expired cookies cleanly before landing on /login
    if (token) {
      return NextResponse.redirect(new URL("/api/auth/clear-session", req.url));
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Note: Do NOT redirect /login -> / here; proxy cannot verify DB isActive status.

  if (pathname.startsWith("/admin") && session?.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|favicon-96x96.png|web-app-manifest-192x192.png|web-app-manifest-512x512.png|manifest.webmanifest|icons/).*)",
  ],
};
