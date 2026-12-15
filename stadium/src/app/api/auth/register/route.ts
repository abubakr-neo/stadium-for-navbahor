import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import {
  normalizePhone,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const limited = rateLimit(`register:${clientIp(request)}`, 10, 60 * 60 * 1000);
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many sign-ups from this network. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      name?: string;
      phone?: string;
      password?: string;
    };

    const email = body.email?.trim().toLowerCase() ?? "";
    const name = body.name?.trim().replace(/\s+/g, " ") ?? "";
    const phoneRaw = body.phone ?? "";
    const password = body.password ?? "";

    const fieldErrors: Record<string, string> = {};
    const nameErr = validateName(name);
    const emailErr = validateEmail(email);
    const phoneErr = validatePhone(phoneRaw);
    const passErr = validatePassword(password);
    if (nameErr) fieldErrors.name = nameErr;
    if (emailErr) fieldErrors.email = emailErr;
    if (phoneErr) fieldErrors.phone = phoneErr;
    if (passErr) fieldErrors.password = passErr;
    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json(
        { error: "Please fix the highlighted fields.", fieldErrors },
        { status: 400 }
      );
    }

    const phone = normalizePhone(phoneRaw) || null;
    const db = await getDb();
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          error: "An account with this email already exists. Try signing in instead.",
          fieldErrors: { email: "This email is already registered." },
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.user.create({
      data: { email, name, phone, passwordHash, role: "USER" },
      select: { id: true, email: true, name: true, phone: true, role: true },
    });

    await setSessionCookie(user.id, user.role);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
