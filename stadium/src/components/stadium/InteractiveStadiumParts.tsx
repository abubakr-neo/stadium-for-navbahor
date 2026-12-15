"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { Spectators, type PeopleData } from "./Spectators";
import { TRIBUNE_ORDER, buildFillerLayout } from "./seating-data";
import {
  MARKAZIY_FILLER_COLORS,
  TRIBUNE_SEAT_COLORS,
  createSeatGeometry,
} from "./seat-geometry";
import type {
  CameraLevel,
  RowItem,
  SeatItem,
  SectorItem,
  TribuneItem,
} from "./types";

interface InteractiveStadiumPartsProps {
  level: CameraLevel;
  tribunes: TribuneItem[];
  sectors: SectorItem[];
  rows: RowItem[];
  seats: SeatItem[];
  selectedTribuneId: string | null;
  selectedSectorId: string | null;
  selectedRowId: string | null;
  selectedSeatIds: string[];
  previewSeatId: string | null;
  onSelectTribune: (tribuneId: string) => void;
  onSelectSector: (sectorId: string) => void;
  onSelectRow: (rowId: string) => void;
  onClickSeat: (seat: SeatItem) => void;
  onHoverSeat: (seat: SeatItem | null) => void;
}

const COLOR_AVAILABLE = new THREE.Color("#22c55e");
const COLOR_BOOKED = new THREE.Color("#ef4444");
const COLOR_SELECTED = new THREE.Color("#facc15");
const COLOR_UNAVAILABLE = new THREE.Color("#64748b");
const COLOR_HOVER = new THREE.Color("#86efac");

const COLOR_FILLER = new THREE.Color("#29426e");
const COLOR_FILLER_UPPER = new THREE.Color("#1f355c");

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

export function InteractiveStadiumParts({
  level,
  tribunes,
  sectors,
  rows,
  seats,
  selectedTribuneId,
  selectedSectorId,
  selectedRowId,
  selectedSeatIds,
  previewSeatId,
  onSelectTribune,
  onSelectSector,
  onSelectRow,
  onClickSeat,
  onHoverSeat,
}: InteractiveStadiumPartsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredTribune, setHoveredTribune] = useState<string | null>(null);
  const [hoveredSector, setHoveredSector] = useState<string | null>(null);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  const seatGeometry = useMemo(() => createSeatGeometry(), []);
  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);
  const realistic = level === "SEAT_VIEW";
  const showCrowd = level !== "OVERVIEW";
  const fillerRef = useRef<THREE.InstancedMesh | null>(null);

  const sectorMap = useMemo(
    () => new Map(sectors.map((s) => [s.id, s])),
    [sectors]
  );

  // tribune index (0..3) for every bookable seat, used for realistic seat colours
  const seatTribuneIdx = useMemo(() => {
    const tribIdx = new Map<string, number>();
    for (const t of tribunes) {
      const i = TRIBUNE_ORDER.indexOf(t.code as (typeof TRIBUNE_ORDER)[number]);
      tribIdx.set(t.id, i < 0 ? 0 : i);
    }
    const sectorIdx = new Map<string, number>();
    for (const sec of sectors) sectorIdx.set(sec.id, tribIdx.get(sec.tribuneId) ?? 0);
    return seats.map((seat) => sectorIdx.get(seat.sectorId) ?? 0);
  }, [seats, sectors, tribunes]);

  // decorative seats that fill the rest of the bowl
  const fillerLayout = useMemo(
    () => buildFillerLayout(seats, sectors, rows, tribunes),
    [seats, sectors, rows, tribunes]
  );

  // people sitting in seats with a CONFIRMED booking for the selected match (from the DB)
  const bookedPeople = useMemo<PeopleData>(() => {
    const idxs: number[] = [];
    seats.forEach((seat, i) => {
      if (seat.hasSpectator) idxs.push(i);
    });
    const pos = new Float32Array(idxs.length * 4);
    const ids = new Int32Array(idxs.length);
    idxs.forEach((si, k) => {
      const seat = seats[si];
      pos[k * 4] = seat.posX;
      pos[k * 4 + 1] = seat.posY;
      pos[k * 4 + 2] = seat.posZ;
      pos[k * 4 + 3] = seat.rotY;
      ids[k] = hashString(seat.id);
    });
    return { pos, ids, count: idxs.length };
  }, [seats]);

  // position decorative filler seats
  useEffect(() => {
    const mesh = fillerRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < fillerLayout.count; i++) {
      dummy.position.set(
        fillerLayout.pos[i * 4],
        fillerLayout.pos[i * 4 + 1],
        fillerLayout.pos[i * 4 + 2]
      );
      dummy.rotation.set(0, fillerLayout.pos[i * 4 + 3], 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = fillerLayout.count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [fillerLayout]);

  useEffect(() => {
    const mesh = fillerRef.current;
    if (!mesh) return;
    for (let i = 0; i < fillerLayout.count; i++) {
      const trib = fillerLayout.tribune[i];
      const row = fillerLayout.row[i];
      if (realistic) {
        // Real Markaziy Stadium multicolored seat blocks (yellow, royal blue, red, emerald)
        const blockColor =
          row >= 12
            ? MARKAZIY_FILLER_COLORS[(trib + Math.floor(row / 3)) % MARKAZIY_FILLER_COLORS.length]
            : TRIBUNE_SEAT_COLORS[trib];
        mesh.setColorAt(i, blockColor);
      } else {
        mesh.setColorAt(i, row >= 12 ? COLOR_FILLER_UPPER : COLOR_FILLER);
      }
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [fillerLayout, realistic]);

  // Position all 2,864+ seat instances once when seat list updates
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    seats.forEach((seat, idx) => {
      dummy.position.set(seat.posX, seat.posY, seat.posZ);
      dummy.rotation.set(0, seat.rotY, 0);
      const isSelected =
        !realistic && (selectedSet.has(seat.id) || previewSeatId === seat.id);
      const s = isSelected ? 1.15 : 1.0;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [seats, selectedSet, previewSeatId, realistic]);

  // Update colors reactively whenever selection, hover, or booking status changes
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    seats.forEach((seat, idx) => {
      let color = COLOR_AVAILABLE;
      if (realistic) {
        color = TRIBUNE_SEAT_COLORS[seatTribuneIdx[idx] ?? 0];
      } else if (selectedSet.has(seat.id) || previewSeatId === seat.id) {
        color = COLOR_SELECTED;
      } else if (seat.matchStatus === "BOOKED") {
        color = COLOR_BOOKED;
      } else if (seat.matchStatus === "UNAVAILABLE") {
        color = COLOR_UNAVAILABLE;
      } else if (hoveredIdx === idx) {
        color = COLOR_HOVER;
      }
      mesh.setColorAt(idx, color);
    });

    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [seats, selectedSet, previewSeatId, hoveredIdx, realistic, seatTribuneIdx]);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (realistic) return;
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const seat = seats[e.instanceId];
    if (!seat) return;
    setHoveredIdx(e.instanceId);
    onHoverSeat(seat);
    document.body.style.cursor = "pointer";
  };

  const handlePointerOut = () => {
    setHoveredIdx(null);
    onHoverSeat(null);
    document.body.style.cursor = "auto";
  };

  const handleSeatClick = (e: ThreeEvent<MouseEvent>) => {
    if (realistic) return; // in first-person seat view, dragging must not pick other seats
    e.stopPropagation();
    if (e.delta > 6) return; // it was a drag, not a click
    if (e.instanceId === undefined) return;
    const seat = seats[e.instanceId];
    if (!seat) return;

    const sector = sectorMap.get(seat.sectorId);
    if (!sector) return;

    // Step-by-step progressive camera workflow!
    if (level === "OVERVIEW") {
      onSelectTribune(sector.tribuneId);
      return;
    }
    if (level === "TRIBUNE") {
      onSelectSector(sector.id);
      return;
    }
    if (level === "SECTOR") {
      onSelectRow(seat.rowId);
      return;
    }
    // In ROW or SEAT_VIEW: direct seat interaction!
    onClickSeat(seat);
  };

  const visibleSectorsInTribune = useMemo(() => {
    if (!selectedTribuneId) return [];
    return sectors.filter((s) => s.tribuneId === selectedTribuneId);
  }, [sectors, selectedTribuneId]);

  const visibleRowsInSector = useMemo(() => {
    if (!selectedSectorId) return [];
    return rows.filter((r) => r.sectorId === selectedSectorId);
  }, [rows, selectedSectorId]);

  const previewSeat = useMemo(
    () => (previewSeatId ? seats.find((s) => s.id === previewSeatId) ?? null : null),
    [previewSeatId, seats]
  );

  return (
    <group>
      {/* All Stadium Seats in a single GPU-instanced draw call */}
      <instancedMesh
        ref={meshRef}
        args={[seatGeometry, undefined, Math.max(seats.length, 1)]}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleSeatClick}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.05} />
      </instancedMesh>

      {/* Decorative seats that fill out the rest of the bowl */}
      <instancedMesh
        key={`filler-${fillerLayout.count}`}
        ref={fillerRef}
        args={[seatGeometry, undefined, Math.max(fillerLayout.count, 1)]}
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial vertexColors roughness={0.6} metalness={0.05} />
      </instancedMesh>

      {/* Spectators exist only for confirmed bookings of the selected match */}
      <Spectators people={bookedPeople} visible={showCrowd} />

      {/* Active / Preview Seat Beacon Ring */}
      {previewSeat && !realistic && (
        <mesh
          position={[previewSeat.posX, previewSeat.posY + 0.08, previewSeat.posZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.38, 0.55, 24]} />
          <meshBasicMaterial color="#facc15" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Selected Row Highlight Indicator */}
      {level === "ROW" &&
        selectedRowId &&
        (() => {
          const row = rows.find((r) => r.id === selectedRowId);
          if (!row) return null;
          const rowSeats = seats.filter((s) => s.rowId === row.id);
          if (rowSeats.length === 0) return null;
          return (
            <group>
              {rowSeats.map((s) => (
                <mesh
                  key={s.id}
                  position={[s.posX, s.posY + 0.03, s.posZ]}
                  rotation={[-Math.PI / 2, 0, 0]}
                >
                  <ringGeometry args={[0.28, 0.34, 16]} />
                  <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} />
                </mesh>
              ))}
            </group>
          );
        })()}

      {/* STEP 1: Clickable Tribune Zones & Floating Labels in Aerial Overview */}
      {tribunes.map((tribune) => {
        const isOverview = level === "OVERVIEW";
        const isHovered = isOverview && hoveredTribune === tribune.id;
        let zonePos: [number, number, number] = [0, 8, -56];
        let badgePos: [number, number, number] = [0, 13.5, -56];
        let zoneSize: [number, number, number] = [88, 9, 14];
        if (tribune.code === "EAST") {
          zonePos = [0, 8, 57];
          badgePos = [0, 13.5, 57];
          zoneSize = [88, 9, 15];
        } else if (tribune.code === "NORTH") {
          zonePos = [-100, 8, 0];
          badgePos = [-82, 14.5, 0];
          zoneSize = [16, 9, 88];
        } else if (tribune.code === "SOUTH") {
          zonePos = [100, 8, 0];
          badgePos = [82, 14.5, 0];
          zoneSize = [16, 9, 88];
        }

        return (
          <group key={tribune.id}>
            {isOverview && (
              <mesh
                position={zonePos}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredTribune(tribune.id);
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => {
                  setHoveredTribune(null);
                  document.body.style.cursor = "auto";
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTribune(tribune.id);
                }}
              >
                <boxGeometry args={zoneSize} />
                <meshBasicMaterial
                  color={tribune.color}
                  transparent
                  opacity={isHovered ? 0.22 : 0.04}
                  depthWrite={false}
                />
              </mesh>
            )}

            <Html position={badgePos} center distanceFactor={135}>
              <div className={isOverview ? "block" : "pointer-events-none hidden"}>
                <button
                  type="button"
                  onClick={() => onSelectTribune(tribune.id)}
                  onMouseEnter={() => setHoveredTribune(tribune.id)}
                  onMouseLeave={() => setHoveredTribune(null)}
                  className={`group flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold tracking-wide whitespace-nowrap shadow-xl backdrop-blur-md transition-all ${
                    isHovered
                      ? "scale-110 border-emerald-400 bg-slate-950/95 text-white"
                      : "border-white/25 bg-slate-950/80 text-slate-100 hover:border-emerald-400"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: tribune.color }}
                  />
                  <span>{tribune.name}</span>
                  {tribune.hasRoof && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                      VIP ROOF
                    </span>
                  )}
                </button>
              </div>
            </Html>
          </group>
        );
      })}

      {/* STEP 2: Clickable Sector Badges & Highlight Zones inside Tribune View */}
      {sectors.map((sector) => {
        const isVisible =
          level === "TRIBUNE" && sector.tribuneId === selectedTribuneId;
        const isHovered = isVisible && hoveredSector === sector.id;
        const badgePos: [number, number, number] = [
          sector.cameraTargetX,
          sector.cameraTargetY + 4.5,
          sector.cameraTargetZ,
        ];
        const sectorSeats = seats.filter((s) => s.sectorId === sector.id);
        const availableInSector = sectorSeats.filter(
          (s) => s.matchStatus === "AVAILABLE"
        ).length;

        return (
          <group key={sector.id}>
            {isVisible && (
              <mesh
                position={[
                  sector.cameraTargetX,
                  sector.cameraTargetY,
                  sector.cameraTargetZ,
                ]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredSector(sector.id);
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => {
                  setHoveredSector(null);
                  document.body.style.cursor = "auto";
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSector(sector.id);
                }}
              >
                <sphereGeometry args={[7.5, 16, 16]} />
                <meshBasicMaterial
                  color="#10b981"
                  transparent
                  opacity={isHovered ? 0.25 : 0.06}
                  depthWrite={false}
                />
              </mesh>
            )}

            <Html position={badgePos} center distanceFactor={65}>
              <div className={isVisible ? "block" : "pointer-events-none hidden"}>
                <button
                  type="button"
                  onClick={() => onSelectSector(sector.id)}
                  onMouseEnter={() => setHoveredSector(sector.id)}
                  onMouseLeave={() => setHoveredSector(null)}
                  className={`flex flex-col items-center rounded-xl border px-3.5 py-2 text-center whitespace-nowrap shadow-2xl backdrop-blur-md transition-all ${
                    isHovered
                      ? "scale-105 border-emerald-400 bg-slate-900/95"
                      : "border-white/20 bg-slate-950/85 hover:border-emerald-400"
                  }`}
                >
                  <span className="text-xs font-bold text-white">{sector.code}</span>
                  <span className="text-[10px] font-medium whitespace-nowrap text-emerald-400">
                    {(sector.effectivePrice / 1000).toFixed(0)}k UZS •{" "}
                    {availableInSector} free
                  </span>
                </button>
              </div>
            </Html>
          </group>
        );
      })}

      {/* STEP 3: Clickable Row Selector Pills inside Sector View (stable pooled Html nodes) */}
      {Array.from({ length: 16 }, (_, slotIdx) => {
        const row =
          level === "SECTOR" ? visibleRowsInSector[slotIdx] ?? null : null;
        const isVisible = Boolean(row);
        const isHovered = Boolean(row && hoveredRow === row.id);
        const rowSeats = row ? seats.filter((s) => s.rowId === row.id) : [];
        const avail = rowSeats.filter((s) => s.matchStatus === "AVAILABLE").length;
        const firstSeat = rowSeats[0];
        const pillPos: [number, number, number] = row
          ? firstSeat
            ? [firstSeat.posX, row.elevationY + 0.9, firstSeat.posZ]
            : [row.cameraTargetX, row.elevationY + 0.9, row.cameraTargetZ]
          : [0, -50, 0];

        return (
          <Html key={`row-slot-${slotIdx}`} position={pillPos} center distanceFactor={32}>
            <div className={isVisible ? "block" : "pointer-events-none hidden"}>
              {row && (
                <button
                  type="button"
                  onClick={() => onSelectRow(row.id)}
                  onMouseEnter={() => setHoveredRow(row.id)}
                  onMouseLeave={() => setHoveredRow(null)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-md transition-all ${
                    isHovered
                      ? "scale-110 border-yellow-400 bg-yellow-400 text-slate-950"
                      : "border-emerald-400/50 bg-slate-950/90 text-emerald-300 hover:border-yellow-400"
                  }`}
                >
                  {row.label} ({avail})
                </button>
              )}
            </div>
          </Html>
        );
      })}

      {/* Subtle Stadium Pitch Marker */}
      <Html position={[0, 1.5, 0]} center>
        <div
          className={
            level === "OVERVIEW"
              ? "pointer-events-none rounded-full border border-white/15 bg-slate-950/65 px-2.5 py-0.5 text-[10px] font-medium tracking-widest text-slate-200 uppercase whitespace-nowrap"
              : "pointer-events-none hidden"
          }
        >
          Markaziy Pitch • 105m × 68m
        </div>
      </Html>
    </group>
  );
}
