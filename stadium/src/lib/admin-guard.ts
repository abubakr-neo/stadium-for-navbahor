import { NextResponse } from "next/server";
import { requireAdmin, type AuthUser } from "@/lib/auth";

export async function withAdmin(): Promise<
  { ok: true; user: AuthUser } | { ok: false; response: NextResponse }
> {
  try {
    const user = await requireAdmin();
    return { ok: true, user };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "FORBIDDEN") {
      return {
        ok: false,
        response: NextResponse.json({ error: "Admin access required." }, { status: 403 }),
      };
    }
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
}
