import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-guard";
import { getDb } from "@/lib/db";
import { STADIUM_SPEC } from "@/lib/stadium-geometry";

export async function PATCH(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as {
      id?: string;
      name?: string;
      tier?: string;
      basePrice?: number;
      isActive?: boolean;
    };

    if (!body.id) {
      return NextResponse.json({ error: "Sector ID is required." }, { status: 400 });
    }

    const db = await getDb();
    const sector = await db.sector.update({
      where: { id: body.id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.tier ? { tier: body.tier.trim() } : {}),
        ...(typeof body.basePrice === "number" && body.basePrice >= 5000
          ? { basePrice: Math.round(body.basePrice) }
          : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
    });

    return NextResponse.json({ sector });
  } catch (err) {
    console.error("PATCH /api/admin/sectors error:", err);
    return NextResponse.json({ error: "Failed to update sector." }, { status: 500 });
  }
}

/**
 * Adds a new row of seats dynamically to an existing sector, preserving 3D bowl geometry.
 */
export async function POST(request: Request) {
  const guard = await withAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as {
      sectorId?: string;
      seatCount?: number;
    };

    if (!body.sectorId) {
      return NextResponse.json({ error: "Sector ID is required." }, { status: 400 });
    }
    const seatCount = Math.min(30, Math.max(4, Number(body.seatCount) || 16));

    const db = await getDb();
    const sector = await db.sector.findUnique({
      where: { id: body.sectorId },
      include: {
        tribune: true,
        rows: { orderBy: { rowNumber: "desc" }, take: 1 },
      },
    });

    if (!sector) {
      return NextResponse.json({ error: "Sector not found." }, { status: 404 });
    }

    const lastRowNumber = sector.rows[0]?.rowNumber ?? 0;
    const newRowNumber = lastRowNumber + 1;
    const r = newRowNumber - 1;
    const offset = STADIUM_SPEC.bowlInnerOffset + r * STADIUM_SPEC.rowDepth;
    const elevationY = STADIUM_SPEC.baseElevationY + r * STADIUM_SPEC.rowRiseY;

    const midParam = (sector.startAngle + sector.endAngle) / 2;

    const pointAt = (param: number) => {
      const code = sector.tribune.code;
      if (code === "WEST") return { x: param, z: -offset, nx: 0, nz: 1 };
      if (code === "EAST") return { x: param, z: offset, nx: 0, nz: -1 };
      if (code === "NORTH") {
        const cx = -STADIUM_SPEC.trackArcCenterX;
        return {
          x: cx + offset * Math.cos(param),
          z: offset * Math.sin(param),
          nx: -Math.cos(param),
          nz: -Math.sin(param),
        };
      }
      const cx = STADIUM_SPEC.trackArcCenterX;
      return {
        x: cx + offset * Math.cos(param),
        z: offset * Math.sin(param),
        nx: -Math.cos(param),
        nz: -Math.sin(param),
      };
    };

    const midPt = pointAt(midParam);
    const createdRow = await db.row.create({
      data: {
        sectorId: sector.id,
        rowNumber: newRowNumber,
        label: `Row ${newRowNumber}`,
        elevationY: Number(elevationY.toFixed(3)),
        radiusOffset: Number(offset.toFixed(3)),
        cameraPosX: Number((midPt.x + midPt.nx * 13.5).toFixed(2)),
        cameraPosY: Number((elevationY + 5.2).toFixed(2)),
        cameraPosZ: Number((midPt.z + midPt.nz * 13.5).toFixed(2)),
        cameraTargetX: Number(midPt.x.toFixed(2)),
        cameraTargetY: Number((elevationY + 0.4).toFixed(2)),
        cameraTargetZ: Number(midPt.z.toFixed(2)),
      },
    });

    const seatInputs = Array.from({ length: seatCount }, (_, idx) => {
      const t = seatCount === 1 ? 0.5 : idx / (seatCount - 1);
      const param = sector.startAngle + t * (sector.endAngle - sector.startAngle);
      const pt = pointAt(param);
      const seatNumber = idx + 1;
      return {
        sectorId: sector.id,
        rowId: createdRow.id,
        seatNumber,
        label: `${sector.code} R${newRowNumber} S${seatNumber}`,
        posX: Number(pt.x.toFixed(3)),
        posY: Number(elevationY.toFixed(3)),
        posZ: Number(pt.z.toFixed(3)),
        rotY: Number(Math.atan2(-pt.x, -pt.z).toFixed(4)),
        status: "AVAILABLE" as const,
      };
    });

    await db.seat.createMany({ data: seatInputs });

    return NextResponse.json(
      { row: createdRow, addedSeats: seatInputs.length },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/admin/sectors error:", err);
    return NextResponse.json({ error: "Failed to add row." }, { status: 500 });
  }
}
