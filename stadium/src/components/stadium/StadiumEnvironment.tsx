"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sky, Stars } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createWindowsTexture, mulberry32 } from "./proc-textures";

const CX = 44;

/** distance from (x, z) to the stadium spine segment; matches the oval offset `d` */
function ovalDistance(x: number, z: number) {
  const cx = Math.max(-CX, Math.min(CX, x));
  return Math.hypot(x - cx, z);
}

function Trees() {
  const { geometry, matrices, colors } = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6);
    trunk.translate(0, 1.2, 0);
    const c1 = new THREE.ConeGeometry(2.2, 4.4, 8);
    c1.translate(0, 4.2, 0);
    const c2 = new THREE.ConeGeometry(1.7, 3.6, 8);
    c2.translate(0, 6.2, 0);
    const paint = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => {
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr[i * 3] = r;
        arr[i * 3 + 1] = gg;
        arr[i * 3 + 2] = b;
      }
      g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    };
    paint(trunk, 0.32, 0.22, 0.14);
    paint(c1, 0.2, 0.42, 0.2);
    paint(c2, 0.24, 0.5, 0.24);
    const geometry = mergeGeometries([trunk, c1, c2], false)!;

    const rnd = mulberry32(99);
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    let guard = 0;
    while (mats.length < 260 && guard++ < 4000) {
      const x = (rnd() - 0.5) * 520;
      const z = (rnd() - 0.5) * 520;
      const d = ovalDistance(x, z);
      if (d < 136 || d > 250) continue;
      // a few clearings
      dummy.position.set(x, 0, z);
      const s = 0.8 + rnd() * 1.1;
      dummy.scale.set(s, s * (0.9 + rnd() * 0.5), s);
      dummy.rotation.set(0, rnd() * Math.PI, 0);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
      cols.push(new THREE.Color().setHSL(0.27 + rnd() * 0.06, 0.4 + rnd() * 0.2, 0.55 + rnd() * 0.35));
    }
    return { geometry, matrices: mats, colors: cols };
  }, []);

  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    matrices.forEach((mat, i) => {
      m.setMatrixAt(i, mat);
      m.setColorAt(i, colors[i]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [matrices, colors]);

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow>
      <meshStandardMaterial vertexColors roughness={0.9} />
    </instancedMesh>
  );
}

function Skyline({ isNight }: { isNight: boolean }) {
  const tex = useMemo(() => createWindowsTexture(7, "#b9b2a4"), []);
  const data = useMemo(() => {
    const rnd = mulberry32(314);
    const items: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    const dummy = new THREE.Object3D();
    let guard = 0;
    while (items.length < 110 && guard++ < 4000) {
      const x = (rnd() - 0.5) * 900;
      const z = (rnd() - 0.5) * 900;
      const d = ovalDistance(x, z);
      if (d < 200 || d > 420) continue;
      const w = 14 + rnd() * 22;
      const h = 10 + rnd() * rnd() * 60;
      dummy.position.set(x, h / 2, z);
      dummy.scale.set(w, h, 14 + rnd() * 20);
      dummy.rotation.set(0, rnd() * Math.PI, 0);
      dummy.updateMatrix();
      items.push({
        m: dummy.matrix.clone(),
        c: new THREE.Color().setHSL(0.08 + rnd() * 0.08, 0.1 + rnd() * 0.15, 0.6 + rnd() * 0.3),
      });
    }
    return items;
  }, []);

  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    data.forEach((it, i) => {
      m.setMatrixAt(i, it.m);
      m.setColorAt(i, it.c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [data]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, data.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        map={tex}
        roughness={0.9}
        emissiveMap={tex}
        emissive={isNight ? "#ffd27a" : "#000000"}
        emissiveIntensity={isNight ? 0.9 : 0}
      />
    </instancedMesh>
  );
}

/** Low hazy ridge of mountains on the horizon (Namangan sits in the Fergana valley). */
function Mountains({ isNight }: { isNight: boolean }) {
  const items = useMemo(() => {
    const rnd = mulberry32(5);
    return Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2 + rnd() * 0.2;
      const r = 640 + rnd() * 80;
      return {
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        s: 120 + rnd() * 110,
        h: 50 + rnd() * 90,
      };
    });
  }, []);
  return (
    <group>
      {items.map((m, i) => (
        <mesh key={i} position={[m.x, m.h / 2 - 2, m.z]} scale={[m.s, m.h, m.s]}>
          <coneGeometry args={[1, 1, 7]} />
          <meshStandardMaterial color={isNight ? "#1a2238" : "#7d93ad"} roughness={1} fog />
        </mesh>
      ))}
    </group>
  );
}

function Clouds() {
  const group = useRef<THREE.Group>(null);
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const rnd = mulberry32(8);
    for (let i = 0; i < 26; i++) {
      const x = 60 + rnd() * 136;
      const y = 100 + rnd() * 60;
      const r = 26 + rnd() * 40;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const items = useMemo(() => {
    const rnd = mulberry32(21);
    return Array.from({ length: 16 }, () => ({
      a: rnd() * Math.PI * 2,
      r: 120 + rnd() * 420,
      y: 150 + rnd() * 120,
      s: 150 + rnd() * 200,
    }));
  }, []);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.004;
  });
  return (
    <group ref={group}>
      {items.map((c, i) => (
        <sprite
          key={i}
          position={[Math.cos(c.a) * c.r, c.y, Math.sin(c.a) * c.r]}
          scale={[c.s, c.s * 0.5, 1]}
        >
          <spriteMaterial map={texture} transparent depthWrite={false} opacity={0.85} fog={false} />
        </sprite>
      ))}
    </group>
  );
}

interface EnvProps {
  isNight: boolean;
  highShadows: boolean;
}

export function StadiumEnvironment({ isNight, highShadows }: EnvProps) {
  const shadowSize = highShadows ? 4096 : 2048;
  const towerTargets = useMemo(() => {
    const spots: Array<[number, number, number]> = [
      [-104, 43, -80],
      [104, 43, -80],
      [-104, 43, 80],
      [104, 43, 80],
    ];
    return spots;
  }, []);

  return (
    <>
      {isNight ? (
        <>
          <color attach="background" args={["#050914"]} />
          <fog attach="fog" args={["#070d1d", 260, 880]} />
          <Stars radius={600} depth={60} count={2500} factor={6} saturation={0} fade speed={0.4} />
          <ambientLight intensity={0.16} color="#8fa6d8" />
          <hemisphereLight args={["#6f86bd", "#10151f", 0.35]} />
          <directionalLight
            position={[-80, 120, 60]}
            intensity={0.35}
            color="#a9bdf0"
            castShadow
            shadow-mapSize-width={shadowSize}
            shadow-mapSize-height={shadowSize}
            shadow-camera-near={10}
            shadow-camera-far={420}
            shadow-camera-left={-130}
            shadow-camera-right={130}
            shadow-camera-top={130}
            shadow-camera-bottom={-130}
            shadow-bias={-0.0004}
            shadow-normalBias={0.35}
          />
          {towerTargets.map((p, i) => (
            <spotLight
              key={i}
              position={p}
              intensity={16000}
              angle={0.55}
              penumbra={0.85}
              decay={2}
              distance={0}
              color="#fff1d6"
            />
          ))}
        </>
      ) : (
        <>
          <fog attach="fog" args={["#c4d9ee", 240, 900]} />
          <Sky
            distance={3000}
            sunPosition={[110, 55, 70]}
            turbidity={4.5}
            rayleigh={1.4}
            mieCoefficient={0.004}
            mieDirectionalG={0.82}
          />
          <Clouds />
          <ambientLight intensity={0.34} color="#dbe9ff" />
          <hemisphereLight args={["#bcd9ff", "#6e7f55", 0.75]} />
          <directionalLight
            position={[110, 120, 70]}
            intensity={2.9}
            color="#fff2dc"
            castShadow
            shadow-mapSize-width={shadowSize}
            shadow-mapSize-height={shadowSize}
            shadow-camera-near={10}
            shadow-camera-far={460}
            shadow-camera-left={-130}
            shadow-camera-right={130}
            shadow-camera-top={130}
            shadow-camera-bottom={-130}
            shadow-bias={-0.0004}
            shadow-normalBias={0.35}
          />
        </>
      )}

      <Mountains isNight={isNight} />
      <Trees />
      <Skyline isNight={isNight} />
    </>
  );
}
