import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Lightweight gate: pages that need an account send visitors without a session cookie straight to
 * the sign-in form (and bring them back afterwards). Real verification of the signed cookie and the
 * role check still happen server-side in the API routes and pages.
 */
export function proxy(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get("navbahor_session")?.value);
  if (!hasSession) {
    const url = request.nextUrl.clone();
    const next = request.nextUrl.pathname + request.nextUrl.search;
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(next)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/my-tickets/:path*", "/admin/:path*"],
};
