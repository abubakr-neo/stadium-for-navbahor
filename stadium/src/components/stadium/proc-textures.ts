import * as THREE from "three";

/** Small deterministic PRNG so textures look the same on every load. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function finish(
  canvas: HTMLCanvasElement,
  opts: { repeat?: boolean; srgb?: boolean; anisotropy?: number } = {}
) {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = opts.anisotropy ?? 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Football pitch (112m x 72m outer area; 105m x 68m marked pitch)      */
/* ------------------------------------------------------------------ */
export function createPitchTexture(): THREE.CanvasTexture {
  const width = 3072;
  const height = 2012;
  const { canvas, ctx } = makeCanvas(width, height);
  const rnd = mulberry32(11);

  // base apron
  ctx.fillStyle = "#2f7a35";
  ctx.fillRect(0, 0, width, height);

  // alternating mown stripes with soft shading, like a real groundsman pattern
  const stripes = 22;
  const sw = width / stripes;
  for (let i = 0; i < stripes; i++) {
    const g = ctx.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    if (i % 2 === 0) {
      g.addColorStop(0, "#3a8a3c");
      g.addColorStop(0.5, "#429542");
      g.addColorStop(1, "#3a8a3c");
    } else {
      g.addColorStop(0, "#2c7432");
      g.addColorStop(0.5, "#307a35");
      g.addColorStop(1, "#2c7432");
    }
    ctx.fillStyle = g;
    ctx.fillRect(i * sw, 0, sw + 1, height);
  }

  // mottled patches (large soft tonal variation)
  for (let i = 0; i < 260; i++) {
    const x = rnd() * width;
    const y = rnd() * height;
    const r = 40 + rnd() * 180;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const light = rnd() > 0.5;
    g.addColorStop(0, light ? "rgba(120,190,90,0.07)" : "rgba(10,50,20,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // grass blades: tens of thousands of tiny strokes
  for (let i = 0; i < 90000; i++) {
    const x = rnd() * width;
    const y = rnd() * height;
    const l = 3 + rnd() * 7;
    const tone = rnd();
    ctx.strokeStyle =
      tone > 0.66
        ? "rgba(150,215,110,0.18)"
        : tone > 0.33
          ? "rgba(20,70,28,0.20)"
          : "rgba(70,140,60,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 3, y - l);
    ctx.stroke();
  }

  const scaleX = width / 112;
  const scaleZ = height / 72;
  const mx = (m: number) => ((m + 56) / 112) * width;
  const mz = (m: number) => ((m + 36) / 72) * height;

  // worn goalmouths and centre circle
  for (const gx of [-52.5, 52.5]) {
    const g = ctx.createRadialGradient(mx(gx * 0.94), mz(0), 0, mx(gx * 0.94), mz(0), 9 * scaleX);
    g.addColorStop(0, "rgba(120,100,50,0.30)");
    g.addColorStop(1, "rgba(120,100,50,0)");
    ctx.fillStyle = g;
    ctx.fillRect(mx(gx * 0.94) - 10 * scaleX, mz(0) - 10 * scaleX, 20 * scaleX, 20 * scaleX);
  }

  // line markings (soft white, 12cm real width => ~4px)
  ctx.strokeStyle = "rgba(244,248,244,0.93)";
  ctx.fillStyle = "rgba(244,248,244,0.93)";
  ctx.lineWidth = 5;
  ctx.lineCap = "butt";

  const left = mx(-52.5);
  const right = mx(52.5);
  const top = mz(-34);
  const bottom = mz(34);
  ctx.strokeRect(left, top, right - left, bottom - top);

  ctx.beginPath();
  ctx.moveTo(mx(0), top);
  ctx.lineTo(mx(0), bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(mx(0), mz(0), 9.15 * scaleX, 9.15 * scaleZ, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(mx(0), mz(0), 0.28 * scaleX, 0.28 * scaleZ, 0, 0, Math.PI * 2);
  ctx.fill();

  const penHalfZ = 20.16;
  const goalHalfZ = 9.16;
  for (const side of [-1, 1] as const) {
    const gl = side === -1 ? mx(-52.5) : mx(52.5);
    const dir = side === -1 ? 1 : -1;
    // penalty area & goal area
    ctx.strokeRect(
      side === -1 ? gl : gl - 16.5 * scaleX,
      mz(-penHalfZ),
      16.5 * scaleX,
      penHalfZ * 2 * scaleZ
    );
    ctx.strokeRect(
      side === -1 ? gl : gl - 5.5 * scaleX,
      mz(-goalHalfZ),
      5.5 * scaleX,
      goalHalfZ * 2 * scaleZ
    );
    // penalty spot
    ctx.beginPath();
    ctx.ellipse(gl + dir * 11 * scaleX, mz(0), 0.28 * scaleX, 0.28 * scaleZ, 0, 0, Math.PI * 2);
    ctx.fill();
    // penalty arc
    ctx.beginPath();
    ctx.ellipse(
      gl + dir * 11 * scaleX,
      mz(0),
      9.15 * scaleX,
      9.15 * scaleZ,
      0,
      side === -1 ? -0.93 : Math.PI - 0.93,
      side === -1 ? 0.93 : Math.PI + 0.93
    );
    ctx.stroke();
  }

  // corner arcs
  const corners: Array<[number, number, number, number]> = [
    [left, top, 0, Math.PI / 2],
    [right, top, Math.PI / 2, Math.PI],
    [right, bottom, Math.PI, Math.PI * 1.5],
    [left, bottom, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 1 * scaleX, 1 * scaleZ, 0, a0, a1);
    ctx.stroke();
  }

  return finish(canvas, { anisotropy: 16 });
}

/** Tileable grass for the infield / surrounding lawns (1 tile ~ 8m). */
export function createLawnTexture(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(23);
  ctx.fillStyle = "#3d7d34";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 30 + rnd() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? "rgba(140,190,90,0.12)" : "rgba(20,60,20,0.12)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 9000; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? "rgba(160,210,110,0.22)" : "rgba(25,75,30,0.25)";
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4);
    ctx.stroke();
  }
  return finish(canvas, { repeat: true });
}

/* ------------------------------------------------------------------ */
/* Concrete terraces & walls                                           */
/* ------------------------------------------------------------------ */
export function createConcreteTexture(base = "#a9adb3"): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(5);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  // fine grain
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 22;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  // stains
  for (let i = 0; i < 40; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 20 + rnd() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(40,40,50,0.09)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // expansion joints
  ctx.strokeStyle = "rgba(40,45,55,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(size, 1);
  ctx.moveTo(1, 0);
  ctx.lineTo(1, size);
  ctx.stroke();
  return finish(canvas, { repeat: true });
}

export function createPavingTexture(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(31);
  ctx.fillStyle = "#6f7378";
  ctx.fillRect(0, 0, size, size);
  const n = 8;
  const s = size / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const t = 105 + rnd() * 30;
      ctx.fillStyle = `rgb(${t},${t + 2},${t + 6})`;
      ctx.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
    }
  }
  return finish(canvas, { repeat: true });
}

export function createAsphaltTexture(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(41);
  ctx.fillStyle = "#3a3d42";
  ctx.fillRect(0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 34;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas, { repeat: true });
}

/** Running track: u runs along the track (40m tile), v runs across 8 lanes (0..1). */
export function createTrackTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const rnd = mulberry32(77);
  ctx.fillStyle = "#a9422e";
  ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 26;
    img.data[i] += n;
    img.data[i + 1] += n * 0.6;
    img.data[i + 2] += n * 0.5;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = "rgba(255,255,255,0.88)";
  ctx.lineWidth = 5;
  for (let i = 0; i <= 8; i++) {
    const y = (i / 8) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // lane numbers
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "bold 70px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(w * 0.5, ((i + 0.5) / 8) * h);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(String(i + 1), 0, 0);
    ctx.restore();
  }
  return finish(canvas, { repeat: true, anisotropy: 16 });
}

/* ------------------------------------------------------------------ */
/* Goal nets, stairs, roofing, facade, windows                         */
/* ------------------------------------------------------------------ */
export function createNetTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.stroke();
  const tex = finish(canvas, { repeat: true, srgb: true });
  return tex;
}

export function createStairTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = "#6c7077";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = "#8c9097";
    ctx.fillRect(0, i * 16, w, 10);
    ctx.fillStyle = "#4c5057";
    ctx.fillRect(0, i * 16 + 10, w, 6);
  }
  // safety yellow edges
  ctx.fillStyle = "#e5b800";
  ctx.fillRect(0, 0, 3, h);
  ctx.fillRect(w - 3, 0, 3, h);
  return finish(canvas, { repeat: true });
}

export function createRoofTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = "#e7ebef";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? "rgba(120,130,145,0.20)" : "rgba(255,255,255,0.35)";
    ctx.fillRect(i * (w / 16), 0, w / 16, h);
    ctx.fillStyle = "rgba(90,100,115,0.45)";
    ctx.fillRect(i * (w / 16), 0, 1.5, h);
  }
  return finish(canvas, { repeat: true });
}

export function createFacadeTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = "#d9d4c7";
  ctx.fillRect(0, 0, w, h);
  // vertical pilasters and arched openings (Soviet-era stadium look, modernised)
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    ctx.fillStyle = "#c2bcae";
    ctx.fillRect(x, 0, 14, h);
    ctx.fillStyle = "#2a3a52";
    ctx.beginPath();
    ctx.moveTo(x + 30, h - 20);
    ctx.lineTo(x + 30, 110);
    ctx.quadraticCurveTo(x + 64, 50, x + 98, 110);
    ctx.lineTo(x + 98, h - 20);
    ctx.closePath();
    ctx.fill();
    // glass reflection
    const g = ctx.createLinearGradient(x + 30, 60, x + 98, h);
    g.addColorStop(0, "rgba(160,200,235,0.55)");
    g.addColorStop(1, "rgba(60,90,130,0.1)");
    ctx.fillStyle = g;
    ctx.fill();
  }
  // roof band
  ctx.fillStyle = "#1f6f4a";
  ctx.fillRect(0, 0, w, 22);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 22, w, 5);
  return finish(canvas, { repeat: true });
}

export function createWindowsTexture(seed: number, wall: string): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(seed);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, size, size);
  const cols = 8;
  const rows = 12;
  const cw = size / cols;
  const rh = size / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const lit = rnd() > 0.7;
      ctx.fillStyle = lit ? "#ffe9a8" : "#3a4658";
      ctx.fillRect(x * cw + 4, y * rh + 3, cw - 8, rh - 6);
    }
  }
  return finish(canvas, { repeat: true });
}

/* ------------------------------------------------------------------ */
/* LED perimeter boards & scoreboard                                   */
/* ------------------------------------------------------------------ */
const BOARD_PANELS: Array<{ text: string; bg: string; fg: string }> = [
  { text: "PFC NAVBAHOR", bg: "#facc15", fg: "#0b2a6b" },
  { text: "NAMANGAN", bg: "#0b2a6b", fg: "#ffffff" },
  { text: "SUPER LEAGUE", bg: "#0f766e", fg: "#ffffff" },
  { text: "UZBEKISTAN", bg: "#1d4ed8", fg: "#ffffff" },
  { text: "LOCHINLAR", bg: "#111827", fg: "#facc15" },
  { text: "MARKAZIY", bg: "#16a34a", fg: "#ffffff" },
];

export function createLedBoardTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const pw = w / BOARD_PANELS.length;
  BOARD_PANELS.forEach((p, i) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, p.bg);
    g.addColorStop(1, "#000000");
    ctx.fillStyle = g;
    ctx.fillRect(i * pw, 0, pw, h);
    ctx.fillStyle = p.fg;
    ctx.font = "800 54px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.text, i * pw + pw / 2, h / 2 + 2);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(i * pw, 0, 3, h);
  });
  // LED pixel grid
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  const tex = finish(canvas, { repeat: true, anisotropy: 16 });
  return tex;
}

export function createScoreboard() {
  const w = 1024;
  const h = 384;
  const { canvas, ctx } = makeCanvas(w, h);
  const texture = finish(canvas, {});
  const draw = (minutes: number, seconds: number) => {
    ctx.fillStyle = "#04101f";
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "#facc15");
    g.addColorStop(0.5, "#10b981");
    g.addColorStop(1, "#38bdf8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 10, w, 10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#facc15";
    ctx.font = "800 54px system-ui, sans-serif";
    ctx.fillText("NAVBAHOR", 230, 80);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("GUEST", 794, 80);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 150px system-ui, sans-serif";
    ctx.fillText("0", 230, 220);
    ctx.fillText("0", 794, 220);
    ctx.font = "900 120px system-ui, sans-serif";
    ctx.fillText(":", 512, 212);
    ctx.fillStyle = "#34d399";
    ctx.font = "800 64px 'Courier New', monospace";
    ctx.fillText(
      `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
      512,
      320
    );
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    texture.needsUpdate = true;
  };
  draw(0, 0);
  return { texture, draw };
}
