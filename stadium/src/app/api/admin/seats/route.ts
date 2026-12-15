import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";

export async function GET(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const sectorId = searchParams.get("sectorId");
  if (!sectorId) {
    return NextResponse.json({ error: "sectorId is required." }, { status: 400 });
  }

  const db = await getDb();
  const rows = await db.row.findMany({
    where: { sectorId },
    orderBy: { rowNumber: "asc" },
    include: {
      seats: {
        orderBy: { seatNumber: "asc" },
      },
    },
  });

  return NextResponse.json({ rows });
}

export async function PATCH(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as {
      seatIds?: string[];
      status?: "AVAILABLE" | "UNAVAILABLE";
    };

    if (!body.seatIds?.length || !body.status) {
      return NextResponse.json(
        { error: "seatIds and status are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const updated = await db.seat.updateMany({
      where: { id: { in: body.seatIds } },
      data: { status: body.status },
    });

    return NextResponse.json({ updatedCount: updated.count });
  } catch (err) {
    console.error("PATCH /api/admin/seats error:", err);
    return NextResponse.json({ error: "Failed to update seats." }, { status: 500 });
  }
}
