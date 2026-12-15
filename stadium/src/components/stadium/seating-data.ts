import {
  BOWL_ROWS,
  STADIUM_SPEC,
  TRIBUNE_BLUEPRINTS,
  UPPER_BOWL_ROWS,
  UPPER_TIER_BASE_Y,
  UPPER_TIER_INNER_OFFSET,
  UPPER_TIER_ROW_RISE_Y,
  type TribuneCode,
} from "@/lib/stadium-geometry";
import { sampleOval } from "./oval";
import type { RowItem, SeatItem, SectorItem, TribuneItem } from "./types";

export const TRIBUNE_ORDER: TribuneCode[] = ["WEST", "EAST", "NORTH", "SOUTH"];

export interface FillerLayout {
  /** stride 4: x, y, z, rotY */
  pos: Float32Array;
  /** tribune index per filler (0..3) */
  tribune: Uint8Array;
  /** row index for realistic color banding */
  row: Uint8Array;
  count: number;
}

const SEAT_SPACING = 0.52;
const CX = STADIUM_SPEC.trackArcCenterX;

function classify(x: number, z: number): { code: TribuneCode; param: number } {
  if (Math.abs(x) <= CX) {
    return { code: z < 0 ? "WEST" : "EAST", param: x };
  }
  if (x > 0) {
    return { code: "SOUTH", param: Math.atan2(z, x - CX) };
  }
  let a = Math.atan2(z, x + CX);
  if (a < 0) a += Math.PI * 2;
  return { code: "NORTH", param: a };
}

/**
 * Real, bookable seats are sparse (~1.2m apart). To match Markaziy Stadium's real
 * ~22,000-seat two-tier bowl, we populate decorative filler seats between bookable
 * seats, on lower-tier end/corner terraces, and across the full 10-row upper tier.
 */
export function buildFillerLayout(
  seats: SeatItem[],
  sectors: SectorItem[],
  rows: RowItem[],
  tribunes: TribuneItem[]
): FillerLayout {
  const out: number[] = [];
  const tribOut: number[] = [];
  const rowOut: number[] = [];

  const tribuneIdxById = new Map<string, number>();
  for (const t of tribunes) {
    const idx = TRIBUNE_ORDER.indexOf(t.code as TribuneCode);
    tribuneIdxById.set(t.id, idx < 0 ? 0 : idx);
  }
  const sectorTribune = new Map<string, number>();
  for (const s of sectors) sectorTribune.set(s.id, tribuneIdxById.get(s.tribuneId) ?? 0);

  const rowNumberById = new Map<string, number>();
  for (const r of rows) rowNumberById.set(r.id, r.rowNumber - 1);

  // 1) between neighbouring bookable seats in the same row
  const byRow = new Map<string, SeatItem[]>();
  for (const s of seats) {
    const list = byRow.get(s.rowId);
    if (list) list.push(s);
    else byRow.set(s.rowId, [s]);
  }
  for (const list of byRow.values()) {
    list.sort((a, b) => a.seatNumber - b.seatNumber);
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      const b = list[i + 1];
      const dist = Math.hypot(b.posX - a.posX, b.posZ - a.posZ);
      if (dist < 0.95) continue;
      const k = Math.round(dist / SEAT_SPACING) - 1;
      for (let j = 1; j <= k; j++) {
        const t = j / (k + 1);
        const x = a.posX + (b.posX - a.posX) * t;
        const z = a.posZ + (b.posZ - a.posZ) * t;
        const y = a.posY + (b.posY - a.posY) * t;
        out.push(x, y, z, Math.atan2(-x, -z));
        tribOut.push(sectorTribune.get(a.sectorId) ?? 0);
        rowOut.push(rowNumberById.get(a.rowId) ?? 0);
      }
    }
  }

  // 2) aisle positions so stairways stay open on both lower and upper tiers
  const bp = new Map(TRIBUNE_BLUEPRINTS.map((t) => [t.code, t]));
  const aisleParams = new Map<TribuneCode, number[]>();
  for (const t of TRIBUNE_BLUEPRINTS) {
    const straight = t.code === "WEST" || t.code === "EAST";
    const edge = straight ? 1.5 : 0.025;
    const secs = [...t.sectors].sort(
      (m, n) => Math.min(m.startParam, m.endParam) - Math.min(n.startParam, n.endParam)
    );
    const list: number[] = [];
    secs.forEach((s, i) => {
      const lo = Math.min(s.startParam, s.endParam);
      const hi = Math.max(s.startParam, s.endParam);
      if (i === 0) list.push(lo - edge);
      if (i < secs.length - 1) {
        list.push((hi + Math.min(secs[i + 1].startParam, secs[i + 1].endParam)) / 2);
      } else {
        list.push(hi + edge);
      }
    });
    aisleParams.set(t.code, list);
  }

  // 3) Lower tier non-bookable terraces (ends, corners, rows 11-12)
  for (let r = 0; r < BOWL_ROWS; r++) {
    const d = STADIUM_SPEC.bowlInnerOffset + r * STADIUM_SPEC.rowDepth;
    const y = STADIUM_SPEC.baseElevationY + r * STADIUM_SPEC.rowRiseY;
    const samples = sampleOval(d, SEAT_SPACING);
    for (const [x, z] of samples) {
      const { code, param } = classify(x, z);
      const blueprint = bp.get(code);
      if (!blueprint) continue;
      const straight = code === "WEST" || code === "EAST";
      const toParam = (metres: number) => (straight ? metres : metres / d);

      let covered = false;
      for (const s of blueprint.sectors) {
        if (r >= s.numRows) continue;
        const lo = Math.min(s.startParam, s.endParam) - toParam(1.4);
        const hi = Math.max(s.startParam, s.endParam) + toParam(1.4);
        if (param >= lo && param <= hi) {
          covered = true;
          break;
        }
      }
      if (covered) continue;

      const aisles = aisleParams.get(code) ?? [];
      if (aisles.some((a) => Math.abs(param - a) < toParam(1.1))) continue;

      out.push(x, y, z, Math.atan2(-x, -z));
      tribOut.push(TRIBUNE_ORDER.indexOf(code));
      rowOut.push(r);
    }
  }

  // 4) Upper tier (10 rows around the entire second tier of Markaziy Stadium)
  for (let r = 0; r < UPPER_BOWL_ROWS; r++) {
    const d = UPPER_TIER_INNER_OFFSET + r * STADIUM_SPEC.rowDepth;
    const y = UPPER_TIER_BASE_Y + r * UPPER_TIER_ROW_RISE_Y;
    const samples = sampleOval(d, SEAT_SPACING);
    for (const [x, z] of samples) {
      const { code, param } = classify(x, z);
      const straight = code === "WEST" || code === "EAST";
      const toParam = (metres: number) => (straight ? metres : metres / d);
      const aisles = aisleParams.get(code) ?? [];
      if (aisles.some((a) => Math.abs(param - a) < toParam(1.15))) continue;

      out.push(x, y, z, Math.atan2(-x, -z));
      tribOut.push(TRIBUNE_ORDER.indexOf(code));
      rowOut.push(BOWL_ROWS + r);
    }
  }

  return {
    pos: new Float32Array(out),
    tribune: Uint8Array.from(tribOut),
    row: Uint8Array.from(rowOut),
    count: tribOut.length,
  };
}
