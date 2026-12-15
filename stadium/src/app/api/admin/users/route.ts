import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";

export async function PATCH(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as {
      userId?: string;
      role?: "USER" | "ADMIN";
      isActive?: boolean;
    };

    if (!body.userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    if (body.userId === guard.user.id && (body.role === "USER" || body.isActive === false)) {
      return NextResponse.json(
        { error: "You cannot demote or deactivate your own active admin session." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const user = await db.user.update({
      where: { id: body.userId },
      data: {
        ...(body.role ? { role: body.role } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    return NextResponse.json({ user });
  } catch (err) {
    console.error("PATCH /api/admin/users error:", err);
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }
}
