import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function paint(geo: THREE.BufferGeometry, r: number, g: number, b: number) {
  const n = geo.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  tint: [number, number, number],
  rotX = 0
) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotX) g.rotateX(rotX);
  g.translate(x, y, z);
  return paint(g, tint[0], tint[1], tint[2]);
}

function cyl(
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  tint: [number, number, number],
  rotX = 0,
  rotZ = 0,
  scaleX = 1,
  scaleZ = 1
) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (scaleX !== 1 || scaleZ !== 1) g.scale(scaleX, 1, scaleZ);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return paint(g, tint[0], tint[1], tint[2]);
}

function sph(
  r: number,
  wSeg: number,
  hSeg: number,
  x: number,
  y: number,
  z: number,
  tint: [number, number, number],
  sx = 1,
  sy = 1,
  sz = 1
) {
  const g = new THREE.SphereGeometry(r, wSeg, hSeg);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paint(g, tint[0], tint[1], tint[2]);
}

/**
 * Moulded stadium bucket seat, origin on the floor at seat centre, facing +Z.
 */
export function createSeatGeometry(): THREE.BufferGeometry {
  const parts = [
    box(0.45, 0.06, 0.41, 0, 0.44, 0.03, [1, 1, 1]), // seat pan
    box(0.24, 0.4, 0.24, 0, 0.2, -0.04, [0.2, 0.22, 0.26]), // pedestal
    box(0.45, 0.45, 0.055, 0, 0.72, -0.2, [1, 1, 1], -0.14), // backrest
    box(0.46, 0.045, 0.05, 0, 0.49, 0.24, [0.92, 0.92, 0.95]), // contoured lip
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? parts[0];
}

/**
 * Anatomically sculpted seated human torso:
 * tapered waist/chest, rounded shoulders, jersey collar, sleeves, upper arms, forearms, and hands.
 */
export function createTorsoGeometry(): THREE.BufferGeometry {
  const parts = [
    // Tapered chest & waist (elliptical cross-section)
    cyl(0.19, 0.155, 0.48, 12, 0, 0.81, -0.05, [0.98, 0.98, 0.98], -0.08, 0, 1.15, 0.68),
    // Pelvis / lower shirt
    cyl(0.16, 0.175, 0.14, 10, 0, 0.56, -0.03, [0.85, 0.85, 0.88], 0, 0, 1.12, 0.72),
    // Rounded shoulder girdle
    sph(0.14, 10, 8, -0.16, 0.99, -0.07, [0.96, 0.96, 0.96], 0.9, 0.68, 0.85),
    sph(0.14, 10, 8, 0.16, 0.99, -0.07, [0.96, 0.96, 0.96], 0.9, 0.68, 0.85),
    // Collar / scarf accent at neckline
    cyl(0.085, 0.1, 0.06, 10, 0, 1.06, -0.05, [0.82, 0.85, 0.9]),
    // Upper arms (left & right) angling slightly forward
    cyl(0.056, 0.048, 0.27, 8, -0.23, 0.86, -0.02, [0.92, 0.92, 0.92], 0.28, 0.12),
    cyl(0.056, 0.048, 0.27, 8, 0.23, 0.86, -0.02, [0.92, 0.92, 0.92], 0.28, -0.12),
    // Elbows
    sph(0.048, 8, 6, -0.25, 0.74, 0.02, [0.88, 0.88, 0.88]),
    sph(0.048, 8, 6, 0.25, 0.74, 0.02, [0.88, 0.88, 0.88]),
    // Forearms resting forward toward lap/knees (skin/sleeve tint)
    cyl(0.044, 0.036, 0.25, 8, -0.21, 0.66, 0.13, [0.84, 0.78, 0.74], 1.18, -0.22),
    cyl(0.044, 0.036, 0.25, 8, 0.21, 0.66, 0.13, [0.84, 0.78, 0.74], 1.18, 0.22),
    // Hands
    sph(0.038, 8, 6, -0.16, 0.61, 0.25, [0.86, 0.76, 0.68], 0.9, 0.75, 1.15),
    sph(0.038, 8, 6, 0.16, 0.61, 0.25, [0.86, 0.76, 0.68], 0.9, 0.75, 1.15),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? parts[0];
}

/**
 * Realistic sculpted head with neck, jawline proportions, and darker hair crown.
 */
export function createHeadGeometry(): THREE.BufferGeometry {
  const parts = [
    // Neck
    cyl(0.048, 0.056, 0.11, 10, 0, 1.1, -0.04, [0.92, 0.88, 0.86]),
    // Cranium & face
    sph(0.108, 14, 12, 0, 1.22, -0.02, [1, 1, 1], 0.88, 1.08, 0.96),
    // Nose bridge subtle projection (+Z forward)
    sph(0.022, 8, 6, 0, 1.21, 0.082, [0.96, 0.92, 0.9], 0.7, 1.1, 0.9),
    // Hair crown (tinted darker relative to skin instance color)
    sph(0.112, 14, 10, 0, 1.255, -0.035, [0.22, 0.19, 0.18], 0.9, 0.86, 0.98),
    // Back-of-head hair taper
    sph(0.092, 10, 8, 0, 1.19, -0.065, [0.22, 0.19, 0.18], 0.86, 0.85, 0.75),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? parts[0];
}

/**
 * Articulated seated legs: thighs, knees, shins, and dark sneakers/shoes.
 */
export function createSeatedLegsGeometry(): THREE.BufferGeometry {
  const parts = [
    // Left & right thighs
    cyl(0.072, 0.062, 0.42, 10, -0.105, 0.52, 0.16, [1, 1, 1], Math.PI / 2 - 0.05),
    cyl(0.072, 0.062, 0.42, 10, 0.105, 0.52, 0.16, [1, 1, 1], Math.PI / 2 - 0.05),
    // Knees
    sph(0.064, 10, 8, -0.105, 0.51, 0.37, [0.94, 0.94, 0.94]),
    sph(0.064, 10, 8, 0.105, 0.51, 0.37, [0.94, 0.94, 0.94]),
    // Shins / calves
    cyl(0.058, 0.044, 0.42, 10, -0.105, 0.29, 0.39, [0.9, 0.9, 0.92], -0.08),
    cyl(0.058, 0.044, 0.42, 10, 0.105, 0.29, 0.39, [0.9, 0.9, 0.92], -0.08),
    // Shoes / sneakers
    box(0.095, 0.075, 0.21, -0.105, 0.05, 0.44, [0.18, 0.2, 0.24]),
    box(0.095, 0.075, 0.21, 0.105, 0.05, 0.44, [0.18, 0.2, 0.24]),
    // White sneaker sole accent
    box(0.098, 0.022, 0.215, -0.105, 0.015, 0.44, [0.85, 0.87, 0.9]),
    box(0.098, 0.022, 0.215, 0.105, 0.015, 0.44, [0.85, 0.87, 0.9]),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? parts[0];
}

/**
 * Markaziy Stadium (Namangan) realistic plastic seat colors:
 * Signature yellow, royal blue, crimson red, and emerald blocks.
 */
export const TRIBUNE_SEAT_COLORS = ["#eab308", "#2563eb", "#10b981", "#dc2626"].map(
  (c) => new THREE.Color(c)
);

export const MARKAZIY_FILLER_COLORS = [
  "#2563eb", // Royal blue
  "#eab308", // Navbahor yellow
  "#dc2626", // Red accent
  "#1d4ed8", // Deep blue
].map((c) => new THREE.Color(c));

export const SHIRT_COLORS = [
  "#facc15", // Navbahor gold jersey
  "#facc15",
  "#facc15",
  "#facc15",
  "#f8fafc", // White away kit
  "#f8fafc",
  "#1d4ed8", // Blue jacket/shirt
  "#1e3a8a",
  "#16a34a", // Emerald green
  "#1f2937", // Charcoal
  "#38bdf8",
  "#dc2626",
  "#94a3b8",
].map((c) => new THREE.Color(c));

export const SKIN_COLORS = ["#f1c9a5", "#e3b289", "#cf956c", "#9c6644", "#f5d8be"].map(
  (c) => new THREE.Color(c)
);

export const PANTS_COLORS = ["#1e293b", "#334155", "#0f172a", "#1e3a5f", "#3f3f46"].map(
  (c) => new THREE.Color(c)
);

/** Deterministic hash -> [0,1) so crowds are stable between renders. */
export function hash01(a: number, b = 0, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 100000) / 100000;
}
