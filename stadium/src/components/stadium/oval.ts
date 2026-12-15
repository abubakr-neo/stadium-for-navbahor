import * as THREE from "three";
import { STADIUM_SPEC } from "@/lib/stadium-geometry";

/**
 * The stadium is a "racetrack" oval: two straight sides (West / East) joined by two
 * semicircular ends (North / South). Every ring in the bowl is the same spine segment
 * (-CX..CX on the x axis) offset outward by a distance `d`, so a point at offset d is:
 *   spinePoint + outwardNormal * d
 */
const CX = STADIUM_SPEC.trackArcCenterX;
const STRAIGHT_LEN = CX * 2;

export interface OvalLoop {
  x: number[]; // spine x
  z: number[]; // spine z
  nx: number[]; // outward normal x
  nz: number[]; // outward normal z
  u: number[]; // cumulative arc length (metres) of the loop at offset d
  length: number;
  count: number;
}

export function ovalLoop(d: number, arcSegments = 72): OvalLoop {
  const x: number[] = [];
  const z: number[] = [];
  const nx: number[] = [];
  const nz: number[] = [];
  const push = (px: number, pz: number, ax: number, az: number) => {
    x.push(px);
    z.push(pz);
    nx.push(ax);
    nz.push(az);
  };

  // 1) West straight (z = -d) travelling +x
  push(-CX, 0, 0, -1);
  push(CX, 0, 0, -1);
  // 2) South arc (centre +CX): angles -90deg -> +90deg
  for (let i = 1; i <= arcSegments; i++) {
    const a = -Math.PI / 2 + (i / arcSegments) * Math.PI;
    push(CX, 0, Math.cos(a), Math.sin(a));
  }
  // 3) East straight (z = +d) travelling -x
  push(-CX, 0, 0, 1);
  // 4) North arc (centre -CX): angles 90deg -> 270deg
  for (let i = 1; i <= arcSegments; i++) {
    const a = Math.PI / 2 + (i / arcSegments) * Math.PI;
    push(-CX, 0, Math.cos(a), Math.sin(a));
  }

  const u: number[] = [0];
  let acc = 0;
  for (let i = 1; i < x.length; i++) {
    const px = x[i] + nx[i] * d;
    const pz = z[i] + nz[i] * d;
    const qx = x[i - 1] + nx[i - 1] * d;
    const qz = z[i - 1] + nz[i - 1] * d;
    acc += Math.hypot(px - qx, pz - qz);
    u.push(acc);
  }
  return { x, z, nx, nz, u, length: acc, count: x.length };
}

export function ovalPoint(loop: OvalLoop, i: number, d: number): [number, number] {
  return [loop.x[i] + loop.nx[i] * d, loop.z[i] + loop.nz[i] * d];
}

export interface ProfilePoint {
  d: number; // offset from the oval spine (metres, outward positive)
  y: number;
}

export interface SweepOptions {
  /** metres of arc length per texture repeat along the loop */
  uTile?: number;
  /** metres of profile length per texture repeat across the profile */
  vTile?: number;
  /** if true, v goes 0..1 across the entire profile (for track lanes) */
  normalizeV?: boolean;
}

/**
 * Sweep a 2D cross-section (distance-from-spine, height) all the way round the oval.
 * Profile points must be ordered from the pitch outwards / upwards, like a staircase:
 * the generated surface normal is rotated -90deg from the profile direction so that
 * treads face up, risers face the pitch and a back wall faces the pitch.
 */
export function sweepProfile(
  profile: ProfilePoint[],
  { uTile = 4, vTile = 4, normalizeV = false }: SweepOptions = {}
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Arc length of the loop differs per offset, so lay out on the *mid* offset
  const midD = profile.reduce((a, p) => a + p.d, 0) / profile.length;
  const loop = ovalLoop(midD);

  let profileLenTotal = 0;
  for (let k = 0; k < profile.length - 1; k++) {
    profileLenTotal += Math.hypot(
      profile[k + 1].d - profile[k].d,
      profile[k + 1].y - profile[k].y
    );
  }

  let profileAcc = 0;
  let vertexBase = 0;

  for (let k = 0; k < profile.length - 1; k++) {
    const a = profile[k];
    const b = profile[k + 1];
    const dd = b.d - a.d;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dd, dy);
    if (segLen < 1e-6) continue;

    // normal in (d, y) space
    const pn = { d: -dy / segLen, y: dd / segLen };

    const v0 = normalizeV ? profileAcc / profileLenTotal : profileAcc / vTile;
    const v1 = normalizeV
      ? (profileAcc + segLen) / profileLenTotal
      : (profileAcc + segLen) / vTile;

    const firstIndexOfStrip = indices.length;

    for (let i = 0; i < loop.count; i++) {
      const u = loop.u[i] / uTile;
      const nxh = loop.nx[i];
      const nzh = loop.nz[i];
      for (const [pt, v] of [
        [a, v0],
        [b, v1],
      ] as const) {
        positions.push(loop.x[i] + nxh * pt.d, pt.y, loop.z[i] + nzh * pt.d);
        normals.push(nxh * pn.d, pn.y, nzh * pn.d);
        uvs.push(u, v);
      }
    }

    for (let i = 0; i < loop.count - 1; i++) {
      const i0 = vertexBase + i * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }

    // Make sure the winding agrees with the analytic normal (flip the strip otherwise)
    if (loop.count > 2) {
      const ia = indices[firstIndexOfStrip];
      const ib = indices[firstIndexOfStrip + 1];
      const ic = indices[firstIndexOfStrip + 2];
      const pa = new THREE.Vector3(positions[ia * 3], positions[ia * 3 + 1], positions[ia * 3 + 2]);
      const pb = new THREE.Vector3(positions[ib * 3], positions[ib * 3 + 1], positions[ib * 3 + 2]);
      const pc = new THREE.Vector3(positions[ic * 3], positions[ic * 3 + 1], positions[ic * 3 + 2]);
      const face = pb.clone().sub(pa).cross(pc.clone().sub(pa));
      const an = new THREE.Vector3(normals[ia * 3], normals[ia * 3 + 1], normals[ia * 3 + 2]);
      if (face.dot(an) < 0) {
        for (let t = firstIndexOfStrip; t < indices.length; t += 3) {
          const tmp = indices[t + 1];
          indices[t + 1] = indices[t + 2];
          indices[t + 2] = tmp;
        }
      }
    }

    vertexBase += loop.count * 2;
    profileAcc += segLen;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

/** Flat filled racetrack (used for the infield grass inside the running track). */
export function filledOval(d: number, y: number, uvMetres = 8): THREE.BufferGeometry {
  const loop = ovalLoop(d);
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  // fan from the origin (convex shape)
  positions.push(0, y, 0);
  uvs.push(0, 0);
  normals.push(0, 1, 0);
  for (let i = 0; i < loop.count; i++) {
    const [px, pz] = ovalPoint(loop, i, d);
    positions.push(px, y, pz);
    uvs.push(px / uvMetres, pz / uvMetres);
    normals.push(0, 1, 0);
  }
  for (let i = 1; i < loop.count; i++) {
    // top-facing winding (CCW seen from +y)
    indices.push(0, i + 1, i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // fix winding if needed
  const p0 = new THREE.Vector3(positions[0], positions[1], positions[2]);
  const p1 = new THREE.Vector3(positions[(indices[1]) * 3], positions[indices[1] * 3 + 1], positions[indices[1] * 3 + 2]);
  const p2 = new THREE.Vector3(positions[(indices[2]) * 3], positions[indices[2] * 3 + 1], positions[indices[2] * 3 + 2]);
  const face = p1.clone().sub(p0).cross(p2.clone().sub(p0));
  if (face.y < 0) {
    for (let t = 0; t < indices.length; t += 3) {
      const tmp = indices[t + 1];
      indices[t + 1] = indices[t + 2];
      indices[t + 2] = tmp;
    }
    geo.setIndex(indices);
  }
  geo.computeBoundingSphere();
  return geo;
}

/** Sample points evenly along an oval ring at offset d: [x, z, nx, nz]. */
export function sampleOval(d: number, spacing: number): Array<[number, number, number, number]> {
  const loop = ovalLoop(d, 96);
  const out: Array<[number, number, number, number]> = [];
  let next = 0;
  for (let i = 1; i < loop.count; i++) {
    const segStart = loop.u[i - 1];
    const segEnd = loop.u[i];
    while (next <= segEnd) {
      const t = segEnd - segStart < 1e-9 ? 0 : (next - segStart) / (segEnd - segStart);
      const [ax, az] = ovalPoint(loop, i - 1, d);
      const [bx, bz] = ovalPoint(loop, i, d);
      // interpolate position; normals are constant along straights and rotate on arcs
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      let nxv = loop.nx[i - 1] + (loop.nx[i] - loop.nx[i - 1]) * t;
      let nzv = loop.nz[i - 1] + (loop.nz[i] - loop.nz[i - 1]) * t;
      const nl = Math.hypot(nxv, nzv) || 1;
      nxv /= nl;
      nzv /= nl;
      out.push([px, pz, nxv, nzv]);
      next += spacing;
    }
  }
  return out;
}
