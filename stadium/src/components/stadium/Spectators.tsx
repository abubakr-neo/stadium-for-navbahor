"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  PANTS_COLORS,
  SHIRT_COLORS,
  SKIN_COLORS,
  createHeadGeometry,
  createSeatedLegsGeometry,
  createTorsoGeometry,
  hash01,
} from "./seat-geometry";

export interface PeopleData {
  /** stride 4: x, y, z, rotY (seat transform) */
  pos: Float32Array;
  /** per-person stable id used to derive clothing / skin / size */
  ids: Int32Array;
  count: number;
}

function swayMaterial(uniform: { value: number }, amp: number, headLook = false) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.02,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniform;
    shader.uniforms.uAmp = { value: amp };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uAmp;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;
  float cheer = 0.5 + 0.5 * sin(uTime * 0.42 + ph * 0.29);
  float breath = sin(uTime * 1.9 + ph) * 0.5 + 0.5;
  transformed.y += breath * uAmp * (0.45 + cheer * 0.85);
  transformed.x += sin(uTime * 0.85 + ph * 1.7) * uAmp * 0.55;
  ${
    headLook
      ? `float lookYaw = sin(uTime * 0.65 + ph * 2.1) * 0.14;
         float c = cos(lookYaw);
         float s = sin(lookYaw);
         float nx = transformed.x * c - transformed.z * s;
         float nz = transformed.x * s + transformed.z * c;
         transformed.x = nx;
         transformed.z = nz;`
      : ""
  }
#endif`
      );
  };
  mat.customProgramCacheKey = () => `sway-${amp}-${headLook ? "head" : "body"}`;
  return mat;
}

interface SpectatorsProps {
  people: PeopleData;
  visible: boolean;
  castShadow?: boolean;
}

export function Spectators({ people, visible, castShadow = false }: SpectatorsProps) {
  const timeUniform = useMemo(() => ({ value: 0 }), []);
  const geoms = useMemo(
    () => ({
      torso: createTorsoGeometry(),
      head: createHeadGeometry(),
      legs: createSeatedLegsGeometry(),
    }),
    []
  );
  const mats = useMemo(
    () => ({
      torso: swayMaterial(timeUniform, 0.015, false),
      head: swayMaterial(timeUniform, 0.024, true),
      legs: swayMaterial(timeUniform, 0.0, false),
    }),
    [timeUniform]
  );

  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const legsRef = useRef<THREE.InstancedMesh>(null);

  useEffect(
    () => () => {
      Object.values(geoms).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [geoms, mats]
  );

  useEffect(() => {
    const meshes = [torsoRef.current, headRef.current, legsRef.current];
    if (meshes.some((m) => !m)) return;
    const [torso, head, legs] = meshes as THREE.InstancedMesh[];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < people.count; i++) {
      const id = people.ids[i];
      const h1 = hash01(id, 1);
      const h2 = hash01(id, 2);
      const h3 = hash01(id, 3);
      const h4 = hash01(id, 4);
      dummy.position.set(people.pos[i * 4], people.pos[i * 4 + 1], people.pos[i * 4 + 2]);
      dummy.rotation.set(0, people.pos[i * 4 + 3] + (h1 - 0.5) * 0.35, 0);
      const s = h2 > 0.9 ? 0.78 : 0.94 + h2 * 0.14; // a few children
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      torso.setMatrixAt(i, dummy.matrix);
      head.setMatrixAt(i, dummy.matrix);
      legs.setMatrixAt(i, dummy.matrix);
      torso.setColorAt(i, SHIRT_COLORS[Math.floor(h3 * SHIRT_COLORS.length)]);
      head.setColorAt(i, SKIN_COLORS[Math.floor(h4 * SKIN_COLORS.length)]);
      legs.setColorAt(i, PANTS_COLORS[Math.floor(hash01(id, 5) * PANTS_COLORS.length)]);
    }
    for (const m of meshes as THREE.InstancedMesh[]) {
      m.count = people.count;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }, [people]);

  useFrame((state) => {
    if (visible) timeUniform.value = state.clock.elapsedTime;
  });

  const cap = Math.max(people.count, 1);
  return (
    <group visible={visible}>
      <instancedMesh
        key={`t-${cap}`}
        ref={torsoRef}
        args={[geoms.torso, mats.torso, cap]}
        castShadow={castShadow}
        frustumCulled={false}
      />
      <instancedMesh
        key={`h-${cap}`}
        ref={headRef}
        args={[geoms.head, mats.head, cap]}
        castShadow={castShadow}
        frustumCulled={false}
      />
      <instancedMesh
        key={`l-${cap}`}
        ref={legsRef}
        args={[geoms.legs, mats.legs, cap]}
        castShadow={castShadow}
        frustumCulled={false}
      />
    </group>
  );
}
