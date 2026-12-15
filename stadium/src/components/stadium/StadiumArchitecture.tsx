"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  STADIUM_SPEC,
  BOWL_ROWS,
  TRIBUNE_BLUEPRINTS,
  UPPER_BOWL_ROWS,
  UPPER_TIER_BASE_Y,
  UPPER_TIER_INNER_OFFSET,
  UPPER_TIER_ROW_RISE_Y,
  computePointAndInwardNormal,
} from "@/lib/stadium-geometry";
import { filledOval, sweepProfile, type ProfilePoint } from "./oval";
import {
  createAsphaltTexture,
  createConcreteTexture,
  createFacadeTexture,
  createLawnTexture,
  createLedBoardTexture,
  createNetTexture,
  createPavingTexture,
  createPitchTexture,
  createRoofTexture,
  createScoreboard,
  createStairTexture,
  createTrackTexture,
} from "./proc-textures";

const ROW_FRONT = STADIUM_SPEC.bowlInnerOffset - STADIUM_SPEC.rowDepth / 2; // 49.975
const UPPER_ROW_FRONT = UPPER_TIER_INNER_OFFSET - STADIUM_SPEC.rowDepth / 2; // 65.275
const UPPER_BACK_WALL_Y = 17.6;

function buildBowlProfile(): ProfilePoint[] {
  const pts: ProfilePoint[] = [{ d: ROW_FRONT, y: 0 }];
  // Lower tier (12 rows)
  for (let r = 0; r < BOWL_ROWS; r++) {
    const dIn = ROW_FRONT + r * STADIUM_SPEC.rowDepth;
    const y = STADIUM_SPEC.baseElevationY + r * STADIUM_SPEC.rowRiseY;
    pts.push({ d: dIn, y });
    pts.push({ d: dIn + STADIUM_SPEC.rowDepth, y });
  }
  // Mid concourse walkway & divider wall between lower and upper tiers
  const lowerEnd = ROW_FRONT + BOWL_ROWS * STADIUM_SPEC.rowDepth;
  pts.push({ d: lowerEnd, y: 9.4 });
  pts.push({ d: UPPER_ROW_FRONT, y: 9.4 });

  // Upper tier (10 rows, matching Markaziy Stadium's 2-tier 2014 reconstruction)
  for (let r = 0; r < UPPER_BOWL_ROWS; r++) {
    const dIn = UPPER_ROW_FRONT + r * STADIUM_SPEC.rowDepth;
    const y = UPPER_TIER_BASE_Y + r * UPPER_TIER_ROW_RISE_Y;
    pts.push({ d: dIn, y });
    pts.push({ d: dIn + STADIUM_SPEC.rowDepth, y });
  }
  const upperEnd = UPPER_ROW_FRONT + UPPER_BOWL_ROWS * STADIUM_SPEC.rowDepth;
  pts.push({ d: upperEnd, y: UPPER_BACK_WALL_Y });
  pts.push({ d: 77.6, y: UPPER_BACK_WALL_Y });
  pts.push({ d: 77.6, y: 18.8 });
  return pts;
}

/** Sloped aisle stair strips between sectors (lower + upper tiers), built as one merged geometry. */
function buildAisleGeometry(): THREE.BufferGeometry {
  const quads: THREE.BufferGeometry[] = [];
  const halfW = 0.75;
  const lastRow = BOWL_ROWS - 1;
  const d0 = ROW_FRONT;
  const d1 = ROW_FRONT + BOWL_ROWS * STADIUM_SPEC.rowDepth;
  const y0 = STADIUM_SPEC.baseElevationY;
  const y1 = STADIUM_SPEC.baseElevationY + lastRow * STADIUM_SPEC.rowRiseY;

  const uLastRow = UPPER_BOWL_ROWS - 1;
  const ud0 = UPPER_ROW_FRONT;
  const ud1 = UPPER_ROW_FRONT + UPPER_BOWL_ROWS * STADIUM_SPEC.rowDepth;
  const uy0 = UPPER_TIER_BASE_Y;
  const uy1 = UPPER_TIER_BASE_Y + uLastRow * UPPER_TIER_ROW_RISE_Y;

  const addStrip = (
    code: "WEST" | "EAST" | "NORTH" | "SOUTH",
    param: number,
    sd0: number,
    sd1: number,
    sy0: number,
    sy1: number
  ) => {
    const a = computePointAndInwardNormal(code, param, sd0);
    const b = computePointAndInwardNormal(code, param, sd1);
    const tx = -a.nz;
    const tz = a.nx;
    const q = new THREE.BufferGeometry();
    const p = [
      a.x - tx * halfW, sy0 + 0.02, a.z - tz * halfW,
      a.x + tx * halfW, sy0 + 0.02, a.z + tz * halfW,
      b.x + tx * halfW, sy1 + 0.02, b.z + tz * halfW,
      b.x - tx * halfW, sy1 + 0.02, b.z - tz * halfW,
    ];
    q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    q.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 6, 0, 6], 2));
    q.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)
    );
    const pa = new THREE.Vector3(p[0], p[1], p[2]);
    const pb = new THREE.Vector3(p[3], p[4], p[5]);
    const pc = new THREE.Vector3(p[6], p[7], p[8]);
    const up = pb.clone().sub(pa).cross(pc.clone().sub(pa)).y >= 0;
    q.setIndex(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    quads.push(q);
  };

  for (const tribune of TRIBUNE_BLUEPRINTS) {
    const straight = tribune.code === "WEST" || tribune.code === "EAST";
    const edge = straight ? 1.5 : 0.025;
    const secs = [...tribune.sectors].sort((m, n) => Math.min(m.startParam, m.endParam) - Math.min(n.startParam, n.endParam));
    for (let i = 0; i < secs.length; i++) {
      const lo = Math.min(secs[i].startParam, secs[i].endParam);
      const hi = Math.max(secs[i].startParam, secs[i].endParam);
      if (i === 0) {
        addStrip(tribune.code, lo - edge, d0, d1, y0, y1);
        addStrip(tribune.code, lo - edge, ud0, ud1, uy0, uy1);
      }
      if (i < secs.length - 1) {
        const nextLo = Math.min(secs[i + 1].startParam, secs[i + 1].endParam);
        const mid = (hi + nextLo) / 2;
        addStrip(tribune.code, mid, d0, d1, y0, y1);
        addStrip(tribune.code, mid, ud0, ud1, uy0, uy1);
      } else {
        addStrip(tribune.code, hi + edge, d0, d1, y0, y1);
        addStrip(tribune.code, hi + edge, ud0, ud1, uy0, uy1);
      }
    }
  }
  return mergeGeometries(quads, false) ?? quads[0];
}

function useStadiumTextures() {
  return useMemo(() => {
    const roof = createRoofTexture();
    roof.repeat.set(30, 4);
    const fascia = createLedBoardTexture();
    fascia.repeat.set(5, 1);
    return {
      concrete: createConcreteTexture(),
      track: createTrackTexture(),
      lawn: createLawnTexture(),
      paving: createPavingTexture(),
      asphalt: createAsphaltTexture(),
      facade: createFacadeTexture(),
      stairs: createStairTexture(),
      roof,
      led: createLedBoardTexture(),
      fascia,
      pitch: createPitchTexture(),
      scoreboard: createScoreboard(),
    };
  }, []);
}

function useNetTexture(repX: number, repY: number) {
  return useMemo(() => {
    const t = createNetTexture();
    t.repeat.set(repX, repY);
    return t;
  }, [repX, repY]);
}

function GoalStructure({ x }: { x: number }) {
  const goalHalfW = 3.66;
  const goalH = 2.44;
  const depthTop = 1.0;
  const depthBottom = 2.2;
  const away = x > 0 ? 1 : -1;
  const slopeLen = Math.hypot(goalH, depthBottom - depthTop);
  const tilt = away * Math.atan2(depthBottom - depthTop, goalH);

  const backNet = useNetTexture(goalHalfW * 2 * 4, slopeLen * 4);
  const sideNet = useNetTexture(1, 1); // side nets use metre-based UVs from the shape
  const topNet = useNetTexture(depthTop * 4, goalHalfW * 2 * 4);

  const sideGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(depthBottom, 0);
    shape.lineTo(depthTop, goalH);
    shape.lineTo(0, goalH);
    shape.closePath();
    const g = new THREE.ShapeGeometry(shape);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) * 4, pos.getY(i) * 4);
    return g;
  }, []);

  useEffect(() => () => sideGeo.dispose(), [sideGeo]);

  const post = <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.3} />;
  const netProps = {
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  } as const;

  return (
    <group position={[x, 0, 0]}>
      {[-goalHalfW, goalHalfW].map((z) => (
        <mesh key={z} position={[0, goalH / 2, z]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, goalH, 14]} />
          {post}
        </mesh>
      ))}
      <mesh position={[0, goalH, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, goalHalfW * 2 + 0.12, 14]} />
        {post}
      </mesh>
      {/* back net (slanted) */}
      <group position={[away * ((depthTop + depthBottom) / 2), goalH / 2, 0]} rotation={[0, 0, tilt]}>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[goalHalfW * 2, slopeLen]} />
          <meshBasicMaterial map={backNet} {...netProps} />
        </mesh>
      </group>
      {/* side nets */}
      {[-goalHalfW, goalHalfW].map((z) => (
        <mesh key={`side-${z}`} geometry={sideGeo} position={[0, 0, z]} scale={[away, 1, 1]}>
          <meshBasicMaterial map={sideNet} {...netProps} />
        </mesh>
      ))}
      {/* top net */}
      <mesh position={[away * (depthTop / 2), goalH, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[depthTop, goalHalfW * 2]} />
        <meshBasicMaterial map={topNet} {...netProps} />
      </mesh>
    </group>
  );
}

function DugoutBench({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[12.4, 0.12, 2.8]} />
        <meshStandardMaterial color="#475569" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.2, -1.25]}>
        <boxGeometry args={[12, 2.2, 0.08]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.3} roughness={0.1} />
      </mesh>
      <mesh position={[0, 2.35, -0.2]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[12.4, 0.08, 2.4]} />
        <meshStandardMaterial color="#e2e8f0" transparent opacity={0.55} roughness={0.2} />
      </mesh>
      {[-6, 6].map((px) => (
        <mesh key={px} position={[px, 1.2, -0.2]} castShadow>
          <boxGeometry args={[0.1, 2.4, 0.1]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {Array.from({ length: 11 }, (_, i) => -5 + i).map((sx) => (
        <group key={sx} position={[sx, 0, -0.35]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.5, 0.08, 0.5]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.75, -0.22]} castShadow>
            <boxGeometry args={[0.5, 0.6, 0.08]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.08, 0.4, 0.08]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FloodlightTower({ x, z, isNight }: { x: number; z: number; isNight: boolean }) {
  const angleY = Math.atan2(-x, -z);
  const lampCols = 8;
  const lampRows = 4;
  return (
    <group position={[x, 0, z]} rotation={[0, angleY, 0]}>
      <mesh position={[0, 21, 0]} castShadow>
        <cylinderGeometry args={[0.55, 1.1, 42, 10]} />
        <meshStandardMaterial color="#8d97a6" metalness={0.45} roughness={0.5} />
      </mesh>
      {[6, 14, 22, 30, 38].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.95 - y * 0.0095, 0.06, 6, 14]} />
          <meshStandardMaterial color="#6b7380" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 41.2, 0.6]}>
        <boxGeometry args={[12.5, 0.25, 1.6]} />
        <meshStandardMaterial color="#4b5563" metalness={0.5} roughness={0.5} />
      </mesh>
      <group position={[0, 43, 1.4]} rotation={[0.52, 0, 0]}>
        <mesh>
          <boxGeometry args={[12, 5.6, 0.6]} />
          <meshStandardMaterial color="#374151" metalness={0.5} roughness={0.5} />
        </mesh>
        {Array.from({ length: lampCols * lampRows }, (_, i) => {
          const c = i % lampCols;
          const r = Math.floor(i / lampCols);
          return (
            <mesh key={i} position={[-5.25 + c * 1.5, -2.1 + r * 1.4, 0.34]}>
              <circleGeometry args={[0.55, 12]} />
              <meshStandardMaterial
                color="#fffbe6"
                emissive="#fff3c4"
                emissiveIntensity={isNight ? 3.2 : 0.35}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function Scoreboard({
  texture,
  draw,
}: {
  texture: THREE.Texture;
  draw: (m: number, s: number) => void;
}) {
  const t0 = useRef<number | null>(null);
  const last = useRef(-1);
  useFrame((state) => {
    if (t0.current === null) t0.current = state.clock.elapsedTime;
    const el = Math.floor(state.clock.elapsedTime - t0.current + 37 * 60 + 12);
    if (el !== last.current) {
      last.current = el;
      draw(Math.floor(el / 60), el % 60);
    }
  });
  return (
    <group position={[124.5, 22.5, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0, -0.35]} castShadow>
        <boxGeometry args={[18, 7.2, 0.65]} />
        <meshStandardMaterial color="#111827" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh>
        <planeGeometry args={[17.1, 6.4]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {[-7.8, 7.8].map((px) => (
        <mesh key={px} position={[px, -4.9, -0.35]} castShadow>
          <boxGeometry args={[0.7, 3.6, 0.7]} />
          <meshStandardMaterial color="#374151" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function StadiumArchitecture({ isNight = false }: { isNight?: boolean }) {
  const tex = useStadiumTextures();

  const geos = useMemo(() => {
    const bowl = sweepProfile(buildBowlProfile(), { uTile: 5, vTile: 5 });
    const aisles = buildAisleGeometry();
    const track = sweepProfile(
      [
        { d: STADIUM_SPEC.trackInnerRadius, y: 0.016 },
        { d: STADIUM_SPEC.trackOuterRadius, y: 0.016 },
      ],
      { uTile: 40, normalizeV: true }
    );
    const infield = filledOval(STADIUM_SPEC.trackInnerRadius, 0.012, 8);
    const boards = sweepProfile(
      [
        { d: 48.6, y: 0 },
        { d: 48.6, y: 1.0 },
      ],
      { uTile: 16, normalizeV: true }
    );
    const boardsCap = sweepProfile(
      [
        { d: 48.6, y: 1.0 },
        { d: 48.95, y: 1.0 },
      ],
      { uTile: 4, vTile: 4 }
    );
    const walkway = sweepProfile(
      [
        { d: 47, y: 0.01 },
        { d: ROW_FRONT, y: 0.01 },
      ],
      { uTile: 5, vTile: 5 }
    );
    const facadeFace = sweepProfile(
      [
        { d: 80.5, y: 18.8 },
        { d: 80.5, y: 0 },
      ],
      { uTile: 12, vTile: 6.2 }
    );
    const facadeTop = sweepProfile(
      [
        { d: 77.6, y: 18.8 },
        { d: 80.5, y: 18.8 },
      ],
      { uTile: 5, vTile: 5 }
    );
    const plaza = sweepProfile(
      [
        { d: 80.5, y: -0.02 },
        { d: 116, y: -0.02 },
      ],
      { uTile: 8, vTile: 8 }
    );
    const road = sweepProfile(
      [
        { d: 116, y: -0.03 },
        { d: 132, y: -0.03 },
      ],
      { uTile: 10, vTile: 10 }
    );
    const roadLine = sweepProfile(
      [
        { d: 123.9, y: -0.02 },
        { d: 124.1, y: -0.02 },
      ],
      { uTile: 10, vTile: 10 }
    );
    return { bowl, aisles, track, infield, boards, boardsCap, walkway, facadeFace, facadeTop, plaza, road, roadLine };
  }, []);

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos]
  );

  return (
    <group>
      {/* Surrounding lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <circleGeometry args={[900, 48]} />
        <meshStandardMaterial color="#5b8a4a" roughness={1} />
      </mesh>

      {/* Plaza & ring road */}
      <mesh geometry={geos.plaza} receiveShadow>
        <meshStandardMaterial map={tex.paving} roughness={0.95} />
      </mesh>
      <mesh geometry={geos.road} receiveShadow>
        <meshStandardMaterial map={tex.asphalt} roughness={0.95} />
      </mesh>
      <mesh geometry={geos.roadLine}>
        <meshBasicMaterial color="#e5e7eb" />
      </mesh>

      {/* Running track, infield, pitch */}
      <mesh geometry={geos.track} receiveShadow>
        <meshStandardMaterial map={tex.track} roughness={0.85} />
      </mesh>
      <mesh geometry={geos.infield} receiveShadow>
        <meshStandardMaterial map={tex.lawn} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry
          args={[STADIUM_SPEC.fieldAreaLengthMeters, STADIUM_SPEC.fieldAreaWidthMeters]}
        />
        <meshStandardMaterial map={tex.pitch} roughness={0.95} />
      </mesh>

      {/* Walkway between track and stands */}
      <mesh geometry={geos.walkway} receiveShadow>
        <meshStandardMaterial map={tex.paving} roughness={0.9} />
      </mesh>

      {/* Perimeter LED advertising boards */}
      <mesh geometry={geos.boards}>
        <meshBasicMaterial map={tex.led} toneMapped={false} />
      </mesh>
      <mesh geometry={geos.boardsCap}>
        <meshStandardMaterial color="#1f2937" roughness={0.6} />
      </mesh>

      {/* Terraced concrete bowl (all four sides) */}
      <mesh geometry={geos.bowl} castShadow receiveShadow>
        <meshStandardMaterial map={tex.concrete} roughness={0.92} color="#d4d8de" />
      </mesh>
      <mesh geometry={geos.aisles} receiveShadow>
        <meshStandardMaterial map={tex.stairs} roughness={0.9} />
      </mesh>

      {/* Outer facade */}
      <mesh geometry={geos.facadeFace} castShadow receiveShadow>
        <meshStandardMaterial map={tex.facade} roughness={0.8} />
      </mesh>
      <mesh geometry={geos.facadeTop} receiveShadow>
        <meshStandardMaterial map={tex.concrete} roughness={0.9} />
      </mesh>

      {/* Goals */}
      <GoalStructure x={-52.5} />
      <GoalStructure x={52.5} />

      {/* Corner flags */}
      {[
        [-52.5, -34],
        [-52.5, 34],
        [52.5, -34],
        [52.5, 34],
      ].map(([cx, cz], i) => (
        <group key={i} position={[cx, 0, cz]}>
          <mesh position={[0, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 1.5, 8]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0.16, 1.36, 0]}>
            <boxGeometry args={[0.32, 0.22, 0.01]} />
            <meshStandardMaterial color="#facc15" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* Technical areas */}
      <DugoutBench x={-16} z={-36.6} color="#facc15" />
      <DugoutBench x={16} z={-36.6} color="#38bdf8" />

      {/* West main stand arched VIP canopy roof */}
      <group>
        <group position={[0, 24.4, -65]} rotation={[0.13, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[96, 0.48, 30]} />
            <meshStandardMaterial map={tex.roof} roughness={0.5} metalness={0.25} color="#f3f5f8" />
          </mesh>
          {/* Decorative curved arch beam along the front of the West roof */}
          <mesh position={[0, 0.4, 14.8]} rotation={[0, 0, 0]}>
            <boxGeometry args={[96, 0.7, 0.7]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.45} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[95, 29]} />
            <meshStandardMaterial
              color="#cdd3dc"
              emissive="#fff7d6"
              emissiveIntensity={isNight ? 0.95 : 0.14}
              roughness={0.8}
            />
          </mesh>
          <mesh position={[0, -0.35, 15.15]}>
            <boxGeometry args={[96, 1.15, 0.35]} />
            <meshBasicMaterial map={tex.fascia} toneMapped={false} />
          </mesh>
          {Array.from({ length: 13 }, (_, i) => -48 + i * 8).map((rx) => (
            <mesh key={rx} position={[rx, -0.95, 0]} castShadow>
              <boxGeometry args={[0.45, 1.4, 30]} />
              <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.45} />
            </mesh>
          ))}
        </group>
        {[-46, -34.5, -23, -11.5, 0, 11.5, 23, 34.5, 46].map((rx) => (
          <group key={rx}>
            <mesh position={[rx, 13.5, -79.2]} castShadow>
              <boxGeometry args={[0.95, 27, 1.4]} />
              <meshStandardMaterial color="#6b7686" metalness={0.5} roughness={0.5} />
            </mesh>
            <mesh position={[rx, 21.4, -71.5]} rotation={[0.52, 0, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.18, 17, 8]} />
              <meshStandardMaterial color="#8b95a5" metalness={0.5} roughness={0.5} />
            </mesh>
          </group>
        ))}
        {/* VIP & Media Glass Skyboxes at back of upper West stand */}
        <mesh position={[0, 18.8, -76.2]}>
          <boxGeometry args={[52, 3.0, 2.8]} />
          <meshStandardMaterial color="#7dd3fc" transparent opacity={0.42} metalness={0.35} roughness={0.08} />
        </mesh>
        <mesh position={[0, 17.4, -76.2]}>
          <boxGeometry args={[52.4, 0.3, 3.0]} />
          <meshStandardMaterial color="#334155" roughness={0.7} />
        </mesh>
      </group>

      {/* Scoreboard above the south upper wall */}
      <Scoreboard texture={tex.scoreboard.texture} draw={tex.scoreboard.draw} />

      {/* Four corner floodlight towers outside the 2-tier plaza */}
      <FloodlightTower x={-104} z={-80} isNight={isNight} />
      <FloodlightTower x={104} z={-80} isNight={isNight} />
      <FloodlightTower x={-104} z={80} isNight={isNight} />
      <FloodlightTower x={104} z={80} isNight={isNight} />
    </group>
  );
}
