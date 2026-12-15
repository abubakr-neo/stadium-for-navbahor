"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { CameraLevel } from "./types";

interface CameraRigProps {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  level: CameraLevel;
  transitionKey: string;
  /** called when the user first looks around / zooms from a seat (hides the hint) */
  onLookAround?: () => void;
}

const ORBIT_FOV = 45;
const SEAT_FOV = 68;
const MIN_SEAT_FOV = 26;
const MAX_SEAT_FOV = 92;

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function CameraRig({
  cameraPos,
  cameraTarget,
  level,
  transitionKey,
  onLookAround,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl } = useThree();
  const persp = camera as THREE.PerspectiveCamera;

  const tween = useRef({
    active: false,
    t: 0,
    dur: 1,
    arc: 0,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    startFov: ORBIT_FOV,
    endFov: ORBIT_FOV,
  });

  // first-person ("sitting in the seat") state; yaw/pitch are the camera's Euler angles
  const fp = useRef({
    ready: false,
    baseYaw: 0,
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    fov: SEAT_FOV,
    targetFov: SEAT_FOV,
    dragging: false,
    lastX: 0,
    lastY: 0,
    pointers: new Map<number, { x: number; y: number }>(),
    pinchDist: 0,
    moved: false,
    eye: new THREE.Vector3(),
  });
  const wasSeatView = useRef(false);
  const levelRef = useRef(level);
  levelRef.current = level;
  const lookCb = useRef(onLookAround);
  lookCb.current = onLookAround;

  // ---- start a new flight whenever the requested view changes
  useEffect(() => {
    const controls = controlsRef.current;
    const tw = tween.current;
    const st = fp.current;
    const isSeat = level === "SEAT_VIEW";

    tw.startPos.copy(camera.position);
    if (wasSeatView.current) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      tw.startTarget.copy(camera.position).addScaledVector(dir, 14);
      controls?.target.copy(tw.startTarget);
    } else if (controls) {
      tw.startTarget.copy(controls.target);
    } else {
      tw.startTarget.set(0, 0, 0);
    }

    tw.endPos.set(cameraPos[0], cameraPos[1], cameraPos[2]);
    tw.endTarget.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    tw.startFov = persp.fov;
    tw.endFov = isSeat ? SEAT_FOV : ORBIT_FOV;
    const dist = tw.startPos.distanceTo(tw.endPos);
    tw.dur = THREE.MathUtils.clamp(0.8 + dist / 85, 0.9, 2.6);
    tw.arc = dist > 30 ? Math.min(dist * 0.11, 24) : 0;
    // Test-only: ?camfast=1 shortens flights so slow software-GL test runs finish (same end pose).
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).has("camfast")
    ) {
      tw.dur = 0.04;
      tw.arc = 0;
    }
    tw.t = 0;
    tw.active = true;

    st.ready = false;
    st.eye.copy(tw.endPos);
    persp.near = isSeat ? 0.1 : 0.4;
    persp.updateProjectionMatrix();
    wasSeatView.current = isSeat;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transitionKey]);

  // ---- pointer / wheel / key handlers for first-person looking
  useEffect(() => {
    const el = gl.domElement;
    const st = fp.current;
    el.style.touchAction = "none";

    const onDown = (e: PointerEvent) => {
      if (levelRef.current !== "SEAT_VIEW" || !st.ready) return;
      st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      st.dragging = true;
      st.moved = false;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      if (st.pointers.size === 2) {
        const [a, b] = [...st.pointers.values()];
        st.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
      el.setPointerCapture?.(e.pointerId);
      el.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (levelRef.current !== "SEAT_VIEW" || !st.ready || !st.dragging) return;
      if (st.pointers.has(e.pointerId)) {
        st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (st.pointers.size === 2) {
        const [a, b] = [...st.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (st.pinchDist > 0 && d > 0) {
          st.targetFov = THREE.MathUtils.clamp(
            st.targetFov * (st.pinchDist / d),
            MIN_SEAT_FOV,
            MAX_SEAT_FOV
          );
        }
        st.pinchDist = d;
        return;
      }
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      const k = 0.0032 * (st.fov / SEAT_FOV);
      // "grab the world": dragging right turns the head left
      st.targetYaw += dx * k;
      st.targetPitch += dy * k;
      if (!st.moved && Math.abs(dx) + Math.abs(dy) > 2) {
        st.moved = true;
        lookCb.current?.();
      }
    };
    const onUp = (e: PointerEvent) => {
      st.pointers.delete(e.pointerId);
      if (st.pointers.size === 0) {
        st.dragging = false;
        el.style.cursor = levelRef.current === "SEAT_VIEW" ? "grab" : "auto";
      }
      el.releasePointerCapture?.(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      if (levelRef.current !== "SEAT_VIEW" || !st.ready) return;
      e.preventDefault();
      st.targetFov = THREE.MathUtils.clamp(
        st.targetFov * (1 + Math.sign(e.deltaY) * 0.08),
        MIN_SEAT_FOV,
        MAX_SEAT_FOV
      );
      lookCb.current?.();
    };
    const onKey = (e: KeyboardEvent) => {
      if (levelRef.current !== "SEAT_VIEW" || !st.ready) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      const step = 0.14;
      if (e.key === "ArrowLeft" || e.key === "a") st.targetYaw += step;
      else if (e.key === "ArrowRight" || e.key === "d") st.targetYaw -= step;
      else if (e.key === "ArrowUp" || e.key === "w") st.targetPitch += step;
      else if (e.key === "ArrowDown" || e.key === "s") st.targetPitch -= step;
      else return;
      e.preventDefault();
      lookCb.current?.();
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      el.style.cursor = "auto";
    };
  }, [gl]);

  // Read-only test probe: enabled with ?camdebug=1, never mutates the camera.
  // NOTE: never pass a positive priority to useFrame here - in R3F that disables auto-render.
  const probe = useRef<boolean | null>(null);
  useFrame(() => {
    if (probe.current === null) {
      probe.current =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("camdebug");
    }
    if (!probe.current) return;
    (window as unknown as Record<string, unknown>).__navProject = (
      x: number,
      y: number,
      z: number
    ) => {
      const v = new THREE.Vector3(x, y, z).project(camera);
      const r = gl.domElement.getBoundingClientRect();
      return {
        x: r.left + ((v.x + 1) / 2) * r.width,
        y: r.top + ((1 - v.y) / 2) * r.height,
        visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1,
      };
    };
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
    (window as unknown as Record<string, unknown>).__navCam = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      yaw: e.y,
      pitch: e.x,
      fov: persp.fov,
      level: levelRef.current,
      tweening: tween.current.active,
      ready: fp.current.ready,
    };
  });

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const tw = tween.current;
    const controls = controlsRef.current;
    const st = fp.current;
    const isSeat = level === "SEAT_VIEW";

    if (tw.active) {
      tw.t = Math.min(1, tw.t + delta / tw.dur);
      const e = easeInOutCubic(tw.t);
      camera.position.lerpVectors(tw.startPos, tw.endPos, e);
      camera.position.y += Math.sin(Math.PI * e) * tw.arc;
      const tgt = new THREE.Vector3().lerpVectors(tw.startTarget, tw.endTarget, e);
      persp.fov = THREE.MathUtils.lerp(tw.startFov, tw.endFov, e);
      persp.updateProjectionMatrix();
      if (isSeat || !controls) {
        camera.lookAt(tgt);
      } else {
        controls.target.copy(tgt);
        controls.update();
      }

      if (tw.t >= 1) {
        tw.active = false;
        if (isSeat) {
          const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
          st.yaw = st.targetYaw = st.baseYaw = euler.y;
          st.pitch = st.targetPitch = euler.x;
          st.fov = st.targetFov = SEAT_FOV;
          st.ready = true;
          gl.domElement.style.cursor = "grab";
        } else {
          gl.domElement.style.cursor = "auto";
        }
      }
      return;
    }

    if (isSeat && st.ready) {
      st.targetYaw = THREE.MathUtils.clamp(
        st.targetYaw,
        st.baseYaw - THREE.MathUtils.degToRad(115),
        st.baseYaw + THREE.MathUtils.degToRad(115)
      );
      st.targetPitch = THREE.MathUtils.clamp(
        st.targetPitch,
        THREE.MathUtils.degToRad(-62),
        THREE.MathUtils.degToRad(48)
      );
      const f = 1 - Math.exp(-11 * delta);
      st.yaw += (st.targetYaw - st.yaw) * f;
      st.pitch += (st.targetPitch - st.pitch) * f;
      st.fov += (st.targetFov - st.fov) * (1 - Math.exp(-9 * delta));

      const t = state.clock.elapsedTime;
      camera.rotation.order = "YXZ";
      // tiny breathing / head sway so the view feels alive
      camera.rotation.set(
        st.pitch + Math.sin(t * 0.9) * 0.0012,
        st.yaw + Math.sin(t * 0.55) * 0.0016,
        Math.sin(t * 0.4) * 0.0008
      );
      camera.position.set(st.eye.x, st.eye.y + Math.sin(t * 1.25) * 0.0035, st.eye.z);
      if (Math.abs(persp.fov - st.fov) > 0.01) {
        persp.fov = st.fov;
        persp.updateProjectionMatrix();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={level !== "SEAT_VIEW"}
      enableDamping
      dampingFactor={0.075}
      onStart={() => {
        tween.current.active = false;
      }}
      minDistance={6}
      maxDistance={260}
      maxPolarAngle={Math.PI * 0.48}
      minPolarAngle={0.08}
      rotateSpeed={0.7}
      panSpeed={0.8}
      zoomSpeed={0.9}
    />
  );
}
