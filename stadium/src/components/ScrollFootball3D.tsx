"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Generates an authentic paneled match-ball texture (color + bump) on an equirectangular canvas
 * using spherical Voronoi against the 12 vertices of a regular icosahedron (truncated-icosahedron pentagons).
 */
function createSoccerBallTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext("2d")!;

  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts: Array<[number, number, number]> = [
    [-1, phi, 0],
    [1, phi, 0],
    [-1, -phi, 0],
    [1, -phi, 0],
    [0, -1, phi],
    [0, 1, phi],
    [0, -1, -phi],
    [0, 1, -phi],
    [phi, 0, -1],
    [phi, 0, 1],
    [-phi, 0, -1],
    [-phi, 0, 1],
  ];
  const pentCenters = rawVerts.map(([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len] as const;
  });

  // 20 dual (hexagon) centers = face centers of icosahedron (approximated via 3 closest pentagons)
  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);

  // Spherical cell check for classic 12 pentagons + 20 hexagons
  for (let py = 0; py < h; py++) {
    const v = (py + 0.5) / h;
    const theta = v * Math.PI; // 0..PI
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let px = 0; px < w; px++) {
      const u = (px + 0.5) / w;
      const az = u * Math.PI * 2;
      const dx = sinT * Math.cos(az);
      const dy = cosT;
      const dz = sinT * Math.sin(az);

      // Find top-2 closest pentagon centers (dot product -> larger = closer)
      let d1 = -2;
      let d2 = -2;
      let i1 = 0;
      for (let i = 0; i < 12; i++) {
        const c = pentCenters[i];
        const dot = dx * c[0] + dy * c[1] + dz * c[2];
        if (dot > d1) {
          d2 = d1;
          d1 = dot;
          i1 = i;
        } else if (dot > d2) {
          d2 = dot;
        }
      }

      // Pentagon cap threshold (cos(0.375 rad) ~ 0.93)
      const pentEdge = 0.922;
      const pentDist = d1 - pentEdge;
      const seamBetweenHex = d1 - d2;

      const isPent = d1 > pentEdge;
      const isSeam =
        Math.abs(pentDist) < 0.0085 ||
        (!isPent && seamBetweenHex < 0.016);

      // Micro leather grain
      const grain =
        ((Math.sin(px * 1.9 + py * 2.3) * Math.cos(px * 0.7 - py * 1.4)) * 0.5 + 0.5) * 10;

      const idx = (py * w + px) * 4;
      if (isSeam) {
        // Recessed dark/gold stitched seam
        cImg.data[idx] = 18;
        cImg.data[idx + 1] = 28;
        cImg.data[idx + 2] = 40;
        cImg.data[idx + 3] = 255;

        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = 45;
        bImg.data[idx + 3] = 255;

        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = 210;
        rImg.data[idx + 3] = 255;
      } else if (isPent) {
        // Accent pentagons: obsidian navy with subtle emerald/gold Navbahor signature on alternating panels
        const isGold = i1 % 4 === 0;
        const isEmerald = i1 % 4 === 2;
        if (isGold && Math.abs(pentDist) < 0.025) {
          cImg.data[idx] = 248;
          cImg.data[idx + 1] = 200;
          cImg.data[idx + 2] = 35;
        } else if (isEmerald && Math.abs(pentDist) < 0.025) {
          cImg.data[idx] = 16;
          cImg.data[idx + 1] = 185;
          cImg.data[idx + 2] = 129;
        } else {
          cImg.data[idx] = 12 + grain * 0.6;
          cImg.data[idx + 1] = 20 + grain * 0.7;
          cImg.data[idx + 2] = 38 + grain;
        }
        cImg.data[idx + 3] = 255;

        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = 215 + grain * 2;
        bImg.data[idx + 3] = 255;

        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = 85;
        rImg.data[idx + 3] = 255;
      } else {
        // Pearl white leather hexagons
        const shade = 240 - grain * 0.9;
        cImg.data[idx] = shade;
        cImg.data[idx + 1] = shade + 3;
        cImg.data[idx + 2] = Math.min(255, shade + 6);
        cImg.data[idx + 3] = 255;

        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = 232 + grain;
        bImg.data[idx + 3] = 255;

        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = 72;
        rImg.data[idx + 3] = 255;
      }
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  return { map, bumpMap, roughnessMap };
}

function BallScene({
  scrollProgressRef,
  scrollVelocityRef,
  onComplete,
}: {
  scrollProgressRef: React.MutableRefObject<number>;
  scrollVelocityRef: React.MutableRefObject<number>;
  onComplete: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring1MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ring2MatRef = useRef<THREE.MeshBasicMaterial>(null);

  const { viewport } = useThree();
  const textures = useMemo(() => createSoccerBallTextures(), []);

  useEffect(() => {
    return () => {
      textures.map.dispose();
      textures.bumpMap.dispose();
      textures.roughnessMap.dispose();
    };
  }, [textures]);

  const smoothP = useRef(0);
  const spinAccum = useRef(0);
  const vanishedRef = useRef(false);

  useFrame((state, rawDelta) => {
    if (vanishedRef.current) return;

    const dt = Math.min(rawDelta, 0.05);
    const targetP = scrollProgressRef.current;
    // Smooth spring-like damping on scroll progress
    smoothP.current += (targetP - smoothP.current) * (1 - Math.exp(-8 * dt));
    const p = smoothP.current;

    const t = state.clock.elapsedTime;
    const grp = groupRef.current;
    const ball = ballRef.current;
    if (!grp || !ball) return;

    // Responsive horizontal amplitude based on viewport width
    const isNarrow = viewport.width < 6.5;
    const ampX = isNarrow ? viewport.width * 0.24 : Math.min(viewport.width * 0.34, 3.6);

    // Choreography from top (p=0) -> sweeping S-curve -> bottom disappearance (p=1)
    const x =
      p < 0.2
        ? THREE.MathUtils.lerp(ampX * 0.88, ampX * 0.3, p / 0.2)
        : Math.cos(p * Math.PI * 2.15 + 0.35) * ampX * (1 - p * 0.55);

    const yBase =
      THREE.MathUtils.lerp(0.65, -0.35, Math.min(p / 0.85, 1)) +
      Math.sin(t * 1.55) * 0.14 * (1 - p * 0.6);
    const yDrop = p > 0.8 ? -Math.pow((p - 0.8) / 0.2, 1.5) * 4.0 : 0;

    const z = Math.sin(p * Math.PI * 2) * 0.9;

    // Fade & shrink smoothly near the bottom, then permanently finish
    const fadeFactor =
      p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.17);

    const baseScale = isNarrow ? 0.68 : 0.96;
    const pulseScale = 1 + Math.sin(p * Math.PI) * 0.14;
    const finalScale = Math.max(0.001, baseScale * pulseScale * (0.15 + 0.85 * fadeFactor));

    grp.position.set(x, yBase + yDrop, z);
    grp.scale.setScalar(finalScale);
    grp.visible = fadeFactor > 0.01;

    if (fadeFactor <= 0.01 && targetP >= 0.9) {
      vanishedRef.current = true;
      onComplete();
      return;
    }

    // Scroll-driven angular momentum + gentle idle rotation
    scrollVelocityRef.current *= Math.exp(-6 * dt);
    spinAccum.current += dt * 0.55 + scrollVelocityRef.current * 0.04;

    ball.rotation.y = spinAccum.current + p * Math.PI * 5.2;
    ball.rotation.x = Math.sin(p * Math.PI * 3.1) * 0.85 + p * Math.PI * 2.4;
    ball.rotation.z = Math.cos(p * Math.PI * 2.0) * 0.45;

    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z = t * 0.45 + p * 4;
      ring1Ref.current.rotation.x = 1.15 + Math.sin(p * Math.PI) * 0.4;
      ring2Ref.current.rotation.z = -t * 0.35 - p * 3;
      ring2Ref.current.rotation.y = 0.8 + p * 2.2;
    }

    if (matRef.current) {
      matRef.current.opacity = fadeFactor;
    }
    if (ring1MatRef.current) {
      ring1MatRef.current.opacity = 0.28 * fadeFactor;
    }
    if (ring2MatRef.current) {
      ring2MatRef.current.opacity = 0.2 * fadeFactor;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Realistic 3D Match Football */}
      <mesh ref={ballRef} castShadow>
        <sphereGeometry args={[1.05, 64, 64]} />
        <meshStandardMaterial
          ref={matRef}
          map={textures.map}
          bumpMap={textures.bumpMap}
          bumpScale={0.025}
          roughnessMap={textures.roughnessMap}
          roughness={0.42}
          metalness={0.08}
          transparent
        />
      </mesh>

      {/* Luminous Emerald & Gold Stadium Energy Rings */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.42, 0.014, 16, 96]} />
        <meshBasicMaterial
          ref={ring1MatRef}
          color="#34d399"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.64, 0.01, 16, 96]} />
        <meshBasicMaterial
          ref={ring2MatRef}
          color="#facc15"
          transparent
          opacity={0.2}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

const INTRO_BALL_STORAGE_KEY = "navbahor:intro-ball-done";

export function ScrollFootball3D() {
  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [webglOk, setWebglOk] = useState(true);
  const scrollProgressRef = useRef(0);
  const scrollVelocityRef = useRef(0);
  const maxSeenRef = useRef(0);
  const lastYRef = useRef(0);

  useEffect(() => {
    setMounted(true);

    // Show the intro 3D ball only once; once the user reaches the bottom, keep it hidden.
    try {
      const alreadyDone = localStorage.getItem(INTRO_BALL_STORAGE_KEY) === "1";
      if (alreadyDone) {
        setDismissed(true);
        return;
      }
      setDismissed(false);
    } catch {
      setDismissed(false);
    }

    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) setWebglOk(false);
    } catch {
      setWebglOk(false);
    }

    const markDone = () => {
      try {
        localStorage.setItem(INTRO_BALL_STORAGE_KEY, "1");
      } catch {
        // ignore storage errors
      }
      setDismissed(true);
    };

    const updateScroll = () => {
      const y = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const p = Math.min(1, Math.max(0, y / maxScroll));
      const delta = y - lastYRef.current;
      lastYRef.current = y;

      // Monotonic progress once near the bottom so scrolling back up never revives the ball
      maxSeenRef.current = Math.max(maxSeenRef.current, p);
      scrollProgressRef.current = maxSeenRef.current >= 0.9 ? 1 : p;

      scrollVelocityRef.current = Math.min(
        4,
        Math.max(-4, scrollVelocityRef.current + delta * 0.012)
      );
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
      if (maxSeenRef.current >= 0.9) {
        markDone();
      }
    };
  }, []);

  const handleComplete = () => {
    try {
      localStorage.setItem(INTRO_BALL_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  if (!mounted || !webglOk || dismissed) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 7.2], fov: 42, near: 0.1, far: 50 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        style={{ pointerEvents: "none" }}
      >
        <ambientLight intensity={0.75} color="#dbeafe" />
        <directionalLight position={[5, 7, 6]} intensity={2.2} color="#ffffff" />
        <pointLight position={[-5, -2, 4]} intensity={14} color="#10b981" />
        <pointLight position={[4, -4, 3]} intensity={10} color="#facc15" />
        <BallScene
          scrollProgressRef={scrollProgressRef}
          scrollVelocityRef={scrollVelocityRef}
          onComplete={handleComplete}
        />
      </Canvas>
    </div>
  );
}
