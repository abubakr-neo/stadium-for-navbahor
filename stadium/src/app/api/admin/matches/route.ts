import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";

export async function POST(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as {
      title?: string;
      competition?: string;
      homeTeam?: string;
      awayTeam?: string;
      kickoffAt?: string;
      priceMultiplier?: number;
      isFeatured?: boolean;
      description?: string;
    };

    if (!body.title || !body.awayTeam || !body.kickoffAt) {
      return NextResponse.json(
        { error: "Title, away team, and kickoff date/time are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const match = await db.match.create({
      data: {
        title: body.title.trim(),
        competition: body.competition?.trim() || "Uzbekistan Super League",
        homeTeam: body.homeTeam?.trim() || "PFC Navbahor Namangan",
        awayTeam: body.awayTeam.trim(),
        kickoffAt: new Date(body.kickoffAt),
        priceMultiplier: Number(body.priceMultiplier) || 1.0,
        isFeatured: Boolean(body.isFeatured),
        description: body.description?.trim() || null,
        isPrototypeSchedule: true,
      },
    });

    return NextResponse.json({ match }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/matches error:", err);
    return NextResponse.json({ error: "Failed to create match." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as {
      id?: string;
      title?: string;
      competition?: string;
      awayTeam?: string;
      kickoffAt?: string;
      status?: "UPCOMING" | "LIVE" | "COMPLETED" | "CANCELLED";
      priceMultiplier?: number;
      isFeatured?: boolean;
      description?: string;
    };

    if (!body.id) {
      return NextResponse.json({ error: "Match ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const match = await db.match.update({
      where: { id: body.id },
      data: {
        ...(body.title ? { title: body.title.trim() } : {}),
        ...(body.competition ? { competition: body.competition.trim() } : {}),
        ...(body.awayTeam ? { awayTeam: body.awayTeam.trim() } : {}),
        ...(body.kickoffAt ? { kickoffAt: new Date(body.kickoffAt) } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(typeof body.priceMultiplier === "number"
          ? { priceMultiplier: body.priceMultiplier }
          : {}),
        ...(typeof body.isFeatured === "boolean"
          ? { isFeatured: body.isFeatured }
          : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
      },
    });

    return NextResponse.json({ match });
  } catch (err) {
    console.error("PATCH /api/admin/matches error:", err);
    return NextResponse.json({ error: "Failed to update match." }, { status: 500 });
  }
}
