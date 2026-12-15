import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { validateEmail } from "@/lib/validation";
import { clearRateLimit, clientIp, rateLimit } from "@/lib/rate-limit";

// Used so unknown accounts take as long to reject as real ones (no account enumeration by timing)
const DUMMY_HASH = bcrypt.hashSync("navbahor-dummy-password", 10);

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
    };
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    const emailError = validateEmail(email);
    if (emailError || !password) {
      return NextResponse.json(
        {
          error: "Please enter your email and password.",
          fieldErrors: {
            ...(emailError ? { email: emailError } : {}),
            ...(!password ? { password: "Password is required." } : {}),
          },
        },
        { status: 400 }
      );
    }

    const limitKey = `login:${clientIp(request)}:${email}`;
    const limited = rateLimit(limitKey, 8, 10 * 60 * 1000);
    if (!limited.ok) {
      return NextResponse.json(
        {
          error: `Too many attempts. Try again in ${Math.ceil(limited.retryAfterSec / 60)} min.`,
        },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } }
      );
    }

    const db = await getDb();
    const user = await db.user.findUnique({ where: { email } });
    // Always run a bcrypt compare so response time doesn't reveal whether the account exists
    const hash = user?.passwordHash ?? DUMMY_HASH;
    const valid = await bcrypt.compare(password, hash);
    if (!user || !user.isActive || !valid) {
      return NextResponse.json(
        { error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    clearRateLimit(limitKey);
    await setSessionCookie(user.id, user.role);
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Sign in failed. Please try again." }, { status: 500 });
  }
}
