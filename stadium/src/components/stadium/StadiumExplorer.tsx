"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Compass,
  CreditCard,
  Eye,
  Info,
  Layers,
  MapPin,
  Moon,
  Move,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Sun,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import {
  AERIAL_OVERVIEW_CAMERA,
  STADIUM_SPEC,
  computeSeatPerspective,
} from "@/lib/stadium-geometry";
import { formatMatchDate, formatMatchTime, formatUzs } from "@/lib/format";
import { StadiumArchitecture } from "./StadiumArchitecture";
import { InteractiveStadiumParts } from "./InteractiveStadiumParts";
import { CameraRig } from "./CameraRig";
import { StadiumEnvironment } from "./StadiumEnvironment";
import { useToasts, ToastStack } from "@/components/ui/Toast";
import type {
  CameraLevel,
  RowItem,
  SeatItem,
  SectorItem,
  StadiumMatchInfo,
  StadiumPayload,
  TribuneItem,
} from "./types";

interface PaymentHandoffResponse {
  provider: "CLICK" | "PAYME" | "BANK_TRANSFER";
  isConfigured: boolean;
  mode: "LIVE_GATEWAY" | "SANDBOX_PREPARE_ONLY";
  checkoutUrl: string | null;
  amountUzs: number;
  amountTiyin: number;
  referenceCode: string;
  instructions: string;
  merchantParameters: Record<string, string | number>;
}

interface StadiumExplorerProps {
  initialMatchId?: string;
}

export function StadiumExplorer({ initialMatchId }: StadiumExplorerProps) {
  const [matches, setMatches] = useState<StadiumMatchInfo[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(
    initialMatchId || ""
  );
  const [stadium, setStadium] = useState<StadiumPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Camera & Navigation State (5-step flow)
  const [level, setLevel] = useState<CameraLevel>("OVERVIEW");
  const [selectedTribuneId, setSelectedTribuneId] = useState<string | null>(null);
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [previewSeatId, setPreviewSeatId] = useState<string | null>(null);
  const [transitionKey, setTransitionKey] = useState("init");

  // Seat Selection & Cart
  const [hoveredSeat, setHoveredSeat] = useState<SeatItem | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [autoPreviewOnSeatClick, setAutoPreviewOnSeatClick] = useState(true);

  // Auth & Checkout
  const [user, setUser] = useState<{
    id: string;
    name: string;
    email: string;
    role: string;
  } | null>(null);
  const [paymentProvider, setPaymentProvider] = useState<
    "CLICK" | "PAYME" | "BANK_TRANSFER"
  >("CLICK");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<{
    referenceCode: string;
    totalAmount: number;
    paymentHandoff: PaymentHandoffResponse;
  } | null>(null);
  const [showMobilePanel, setShowMobilePanel] = useState(false);

  // Presentation state
  const [isNight, setIsNight] = useState(false);
  const [fade, setFade] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [lookedAround, setLookedAround] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);
  const [highShadows] = useState(
    () =>
      typeof window !== "undefined" &&
      window.innerWidth >= 1024 &&
      new URLSearchParams(window.location.search).get("q") !== "low"
  );
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();

  const toggleDayNight = () => {
    setFade(true);
    window.setTimeout(() => setIsNight((v) => !v), 280);
    window.setTimeout(() => setFade(false), 520);
  };

  const loadUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadMatches = useCallback(async () => {
    try {
      const res = await fetch("/api/matches");
      if (!res.ok) return;
      const data = await res.json();
      setMatches(data.matches || []);
      if (!selectedMatchId && data.matches?.length > 0) {
        const upcoming = data.matches.find(
          (m: StadiumMatchInfo) => m.status === "UPCOMING"
        );
        setSelectedMatchId(upcoming?.id || data.matches[0].id);
      }
    } catch {
      // ignore
    }
  }, [selectedMatchId]);

  const loadStadium = useCallback(async (matchId: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = matchId
        ? `/api/stadium?matchId=${encodeURIComponent(matchId)}`
        : "/api/stadium";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load 3D stadium data");
      const data: StadiumPayload = await res.json();
      setStadium(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to load stadium."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    loadMatches();
  }, [loadUser, loadMatches]);

  useEffect(() => {
    if (selectedMatchId || initialMatchId === undefined) {
      loadStadium(selectedMatchId);
    }
  }, [selectedMatchId, initialMatchId, loadStadium]);

  // Keep the cart through sign-in redirects & refreshes (per match)
  const cartKey = stadium?.match ? `navbahor:cart:${stadium.match.id}` : null;
  const cartRestored = useMemo(() => ({ key: "" }), []);
  useEffect(() => {
    if (!cartKey || !stadium || cartRestored.key === cartKey) return;
    cartRestored.key = cartKey;
    try {
      const raw = sessionStorage.getItem(cartKey);
      if (!raw) return;
      const ids: string[] = JSON.parse(raw);
      const valid = new Set(
        stadium.seats.filter((x) => x.matchStatus === "AVAILABLE").map((x) => x.id)
      );
      const restored = ids.filter((id) => valid.has(id)).slice(0, 10);
      if (restored.length) {
        setSelectedSeatIds(restored);
        pushToast(`Restored ${restored.length} seat${restored.length === 1 ? "" : "s"} in your cart`, "info");
      }
    } catch {
      // ignore storage errors
    }
  }, [cartKey, stadium, cartRestored, pushToast]);

  useEffect(() => {
    if (!cartKey || cartRestored.key !== cartKey) return;
    try {
      sessionStorage.setItem(cartKey, JSON.stringify(selectedSeatIds));
    } catch {
      // ignore
    }
  }, [cartKey, selectedSeatIds, cartRestored]);

  const tribuneMap = useMemo(
    () => new Map((stadium?.tribunes || []).map((t) => [t.id, t])),
    [stadium]
  );
  const sectorMap = useMemo(
    () => new Map((stadium?.sectors || []).map((s) => [s.id, s])),
    [stadium]
  );
  const rowMap = useMemo(
    () => new Map((stadium?.rows || []).map((r) => [r.id, r])),
    [stadium]
  );
  const seatMap = useMemo(
    () => new Map((stadium?.seats || []).map((s) => [s.id, s])),
    [stadium]
  );

  const selectedTribune: TribuneItem | null = selectedTribuneId
    ? tribuneMap.get(selectedTribuneId) || null
    : null;
  const selectedSector: SectorItem | null = selectedSectorId
    ? sectorMap.get(selectedSectorId) || null
    : null;
  const selectedRow: RowItem | null = selectedRowId
    ? rowMap.get(selectedRowId) || null
    : null;
  const previewSeat: SeatItem | null = previewSeatId
    ? seatMap.get(previewSeatId) || null
    : null;

  const previewPerspective = useMemo(() => {
    if (!previewSeat) return null;
    const sec = sectorMap.get(previewSeat.sectorId);
    const trib = sec ? tribuneMap.get(sec.tribuneId) : null;
    if (!sec || !trib) return null;
    return computeSeatPerspective(
      previewSeat.posX,
      previewSeat.posY,
      previewSeat.posZ,
      trib.code,
      trib.hasRoof,
      previewSeat.rotY
    );
  }, [previewSeat, sectorMap, tribuneMap]);

  // Last good seat pose. If the payload is ever reloaded/changed while the user is
  // seated and the seat can't be resolved for a moment, we keep this pose rather than
  // letting the camera fall through to the aerial overview ("flying away").
  const lastSeatPoseRef = useRef<{
    eye: [number, number, number];
    look: [number, number, number];
  } | null>(null);
  if (previewPerspective) {
    lastSeatPoseRef.current = {
      eye: previewPerspective.eyePosition,
      look: previewPerspective.lookTarget,
    };
  }

  // Compute target camera position & look-at target based on active step
  const { cameraPos, cameraTarget } = useMemo(() => {
    if (level === "SEAT_VIEW") {
      const pose = previewPerspective
        ? {
            eye: previewPerspective.eyePosition,
            look: previewPerspective.lookTarget,
          }
        : lastSeatPoseRef.current;
      if (pose) return { cameraPos: pose.eye, cameraTarget: pose.look };
    }
    if (level === "ROW" && selectedRow) {
      return {
        cameraPos: [
          selectedRow.cameraPosX,
          selectedRow.cameraPosY,
          selectedRow.cameraPosZ,
        ] as [number, number, number],
        cameraTarget: [
          selectedRow.cameraTargetX,
          selectedRow.cameraTargetY,
          selectedRow.cameraTargetZ,
        ] as [number, number, number],
      };
    }
    if (level === "SECTOR" && selectedSector) {
      return {
        cameraPos: [
          selectedSector.cameraPosX,
          selectedSector.cameraPosY,
          selectedSector.cameraPosZ,
        ] as [number, number, number],
        cameraTarget: [
          selectedSector.cameraTargetX,
          selectedSector.cameraTargetY,
          selectedSector.cameraTargetZ,
        ] as [number, number, number],
      };
    }
    if (level === "TRIBUNE" && selectedTribune) {
      return {
        cameraPos: [
          selectedTribune.cameraPosX,
          selectedTribune.cameraPosY,
          selectedTribune.cameraPosZ,
        ] as [number, number, number],
        cameraTarget: [
          selectedTribune.cameraTargetX,
          selectedTribune.cameraTargetY,
          selectedTribune.cameraTargetZ,
        ] as [number, number, number],
      };
    }
    return {
      cameraPos: AERIAL_OVERVIEW_CAMERA.position,
      cameraTarget: AERIAL_OVERVIEW_CAMERA.target,
    };
  }, [
    level,
    previewPerspective,
    selectedRow,
    selectedSector,
    selectedTribune,
  ]);

  const levelRef = useRef(level);
  levelRef.current = level;
  const backRef = useRef<() => void>(() => {});

  const bumpTransition = (tag: string) => {
    setTransitionKey(`${tag}-${Date.now()}`);
  };

  // Step 2: Tribune Focus
  const handleSelectTribune = (tribuneId: string) => {
    setSelectedTribuneId(tribuneId);
    setSelectedSectorId(null);
    setSelectedRowId(null);
    setPreviewSeatId(null);
    setLevel("TRIBUNE");
    bumpTransition(`tribune-${tribuneId}`);
  };

  // Step 3: Sector Focus (shows individual rows)
  const handleSelectSector = (sectorId: string) => {
    const sec = sectorMap.get(sectorId);
    if (sec) setSelectedTribuneId(sec.tribuneId);
    setSelectedSectorId(sectorId);
    setSelectedRowId(null);
    setPreviewSeatId(null);
    setLevel("SECTOR");
    bumpTransition(`sector-${sectorId}`);
  };

  // Step 4: Row Zoom (individual seats close-up)
  const handleSelectRow = (rowId: string) => {
    const row = rowMap.get(rowId);
    if (row) {
      const sec = sectorMap.get(row.sectorId);
      if (sec) {
        setSelectedTribuneId(sec.tribuneId);
        setSelectedSectorId(sec.id);
      }
    }
    setSelectedRowId(rowId);
    setLevel("ROW");
    bumpTransition(`row-${rowId}`);
  };

  const toggleSeat = (seat: SeatItem) => {
    if (selectedSeatIds.includes(seat.id)) {
      setSelectedSeatIds((prev) => prev.filter((id) => id !== seat.id));
      pushToast(`Seat #${seat.seatNumber} removed`, "info");
    } else if (selectedSeatIds.length >= 10) {
      pushToast("You can reserve up to 10 seats at once", "error");
    } else {
      setSelectedSeatIds((prev) => [...prev, seat.id]);
      pushToast(`Seat #${seat.seatNumber} added to your cart`, "success");
    }
  };

  // Step 5: Seat Click -> Select / Toggle + Seat Perspective Preview
  const handleClickSeat = (seat: SeatItem) => {
    const row = rowMap.get(seat.rowId);
    const sec = sectorMap.get(seat.sectorId);
    if (sec) {
      setSelectedTribuneId(sec.tribuneId);
      setSelectedSectorId(sec.id);
    }
    if (row) setSelectedRowId(row.id);

    setPreviewSeatId(seat.id);

    if (seat.matchStatus === "AVAILABLE") {
      toggleSeat(seat);
    } else if (seat.matchStatus === "BOOKED") {
      pushToast(`Seat #${seat.seatNumber} is already taken`, "error");
    }

    if (autoPreviewOnSeatClick) {
      setLevel("SEAT_VIEW");
      bumpTransition(`seat-${seat.id}`);
    }
  };

  // Smooth Back Navigation System
  const handleGoBack = () => {
    if (level === "SEAT_VIEW") {
      setLevel("ROW");
      bumpTransition("back-row");
    } else if (level === "ROW") {
      setSelectedRowId(null);
      setLevel("SECTOR");
      bumpTransition("back-sector");
    } else if (level === "SECTOR") {
      setSelectedSectorId(null);
      setSelectedRowId(null);
      setLevel("TRIBUNE");
      bumpTransition("back-tribune");
    } else if (level === "TRIBUNE") {
      setSelectedTribuneId(null);
      setSelectedSectorId(null);
      setSelectedRowId(null);
      setPreviewSeatId(null);
      setLevel("OVERVIEW");
      bumpTransition("back-overview");
    }
  };

  backRef.current = handleGoBack;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      if (levelRef.current !== "OVERVIEW") backRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleResetOverview = () => {
    setSelectedTribuneId(null);
    setSelectedSectorId(null);
    setSelectedRowId(null);
    setPreviewSeatId(null);
    setLevel("OVERVIEW");
    bumpTransition("reset-overview");
  };

  const selectedSeatsDetailed = useMemo(() => {
    return selectedSeatIds
      .map((id) => {
        const seat = seatMap.get(id);
        if (!seat) return null;
        const sector = sectorMap.get(seat.sectorId);
        const row = rowMap.get(seat.rowId);
        const tribune = sector ? tribuneMap.get(sector.tribuneId) : null;
        if (!sector || !row || !tribune) return null;
        return { seat, sector, row, tribune };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [selectedSeatIds, seatMap, sectorMap, rowMap, tribuneMap]);

  const totalCartUzs = useMemo(
    () =>
      selectedSeatsDetailed.reduce(
        (sum, item) => sum + item.sector.effectivePrice,
        0
      ),
    [selectedSeatsDetailed]
  );

  const rowSeatsList = useMemo(() => {
    if (!selectedRowId || !stadium) return [];
    return stadium.seats
      .filter((s) => s.rowId === selectedRowId)
      .sort((a, b) => a.seatNumber - b.seatNumber);
  }, [selectedRowId, stadium]);

  const handleCheckout = async () => {
    if (!stadium?.match || selectedSeatIds.length === 0) return;
    setBookingBusy(true);
    setBookingError(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: stadium.match.id,
          seatIds: selectedSeatIds,
          paymentProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || "Unable to reserve seats.");
        await loadStadium(stadium.match.id);
        return;
      }

      setCreatedBooking({
        referenceCode: data.booking.referenceCode,
        totalAmount: data.booking.totalAmount,
        paymentHandoff: data.paymentHandoff,
      });
      setSelectedSeatIds([]);
      await loadStadium(stadium.match.id);
    } catch {
      setBookingError("Network error while creating reservation.");
    } finally {
      setBookingBusy(false);
    }
  };

  const stepIndex =
    level === "OVERVIEW"
      ? 1
      : level === "TRIBUNE"
        ? 2
        : level === "SECTOR"
          ? 3
          : level === "ROW"
            ? 4
            : 5;

  return (
    <div className="relative flex h-[calc(100vh-4rem)] w-full flex-col overflow-hidden bg-[#050b18] lg:flex-row">
      {/* LEFT / MAIN 3D VIEWPORT */}
      <div className="relative flex-1 overflow-hidden">
        {loading && !stadium ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-slate-300">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
            <p className="text-sm font-medium">
              Loading 3D Navbahor Central Stadium ({STADIUM_SPEC.prototypeSeatCount}{" "}
              interactive seats)...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-red-400">{errorMsg}</p>
            <button
              type="button"
              onClick={() => loadStadium(selectedMatchId)}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
            >
              Retry
            </button>
          </div>
        ) : (
          <Canvas
            shadows
            dpr={[1, 1.75]}
            camera={{
              position: AERIAL_OVERVIEW_CAMERA.position,
              fov: 45,
              near: 0.4,
              far: 1000,
            }}
            gl={{ antialias: true, powerPreference: "high-performance" }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.shadowMap.type = THREE.PCFSoftShadowMap;
              window.setTimeout(() => setCanvasReady(true), 350);
            }}
          >
            <StadiumEnvironment isNight={isNight} highShadows={highShadows} />

            <Suspense fallback={null}>
              <StadiumArchitecture isNight={isNight} />
              {stadium && (
                <InteractiveStadiumParts
                  level={level}
                  tribunes={stadium.tribunes}
                  sectors={stadium.sectors}
                  rows={stadium.rows}
                  seats={stadium.seats}
                  selectedTribuneId={selectedTribuneId}
                  selectedSectorId={selectedSectorId}
                  selectedRowId={selectedRowId}
                  selectedSeatIds={selectedSeatIds}
                  previewSeatId={previewSeatId}
                  onSelectTribune={handleSelectTribune}
                  onSelectSector={handleSelectSector}
                  onSelectRow={handleSelectRow}
                  onClickSeat={handleClickSeat}
                  onHoverSeat={setHoveredSeat}
                />
              )}
            </Suspense>

            <CameraRig
              cameraPos={cameraPos}
              cameraTarget={cameraTarget}
              level={level}
              transitionKey={transitionKey}
              onLookAround={() => setLookedAround(true)}
            />
          </Canvas>
        )}

        {/* Cinematic loading veil while textures & geometry are generated */}
        <AnimatePresence>
          {!canvasReady && stadium && !errorMsg && (
            <motion.div
              key="veil"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#050b18]"
            >
              <div className="relative h-14 w-14">
                <div className="absolute inset-0 animate-ping rounded-full bg-emerald-400/30" />
                <div className="absolute inset-2 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
              </div>
              <p className="text-sm font-semibold text-slate-200">
                Building Markaziy Stadium…
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Day/night swap veil */}
        <div
          className={`pointer-events-none absolute inset-0 z-10 bg-black transition-opacity duration-300 ${
            fade ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* First-person seat view: vignette + hint + quick seat action */}
        <AnimatePresence>
          {level === "SEAT_VIEW" && previewSeat && (
            <>
              <motion.div
                key="vignette"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8 }}
                className="pointer-events-none absolute inset-0 z-[5]"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.38) 100%)",
                }}
              />
              <motion.div
                key="seatbar"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                transition={{ type: "spring", stiffness: 260, damping: 26, delay: 0.5 }}
                className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2"
              >
                <AnimatePresence>
                  {!lookedAround && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/70 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md"
                    >
                      <Move className="h-3.5 w-3.5 text-emerald-400" />
                      Drag to look around • Scroll to zoom • Esc to leave the seat
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/20 bg-slate-950/80 p-1.5 shadow-2xl backdrop-blur-md">
                  <span className="px-2.5 text-xs font-semibold text-slate-200">
                    {previewSeat.label}
                  </span>
                  {previewSeat.matchStatus === "AVAILABLE" && (
                    <button
                      type="button"
                      onClick={() => toggleSeat(previewSeat)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition active:scale-95 ${
                        selectedSeatIds.includes(previewSeat.id)
                          ? "bg-yellow-400 text-slate-950"
                          : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                      }`}
                    >
                      {selectedSeatIds.includes(previewSeat.id) ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> In cart — remove
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Add this seat
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGoBack}
                    className="rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
                  >
                    Stand up
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <ToastStack toasts={toasts} onDismiss={dismissToast} />

        {/* TOP-LEFT HUD: Match Selector & 5-Step Breadcrumb Back Navigation */}
        <div className="pointer-events-none absolute top-3 right-3 left-3 flex flex-wrap items-start justify-between gap-3">
          <div className="pointer-events-auto flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-slate-950/60 px-3 py-2 shadow-2xl backdrop-blur-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                STEP {stepIndex} / 5
              </span>

              {level !== "OVERVIEW" && (
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              )}

              <button
                type="button"
                onClick={handleResetOverview}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                  level === "OVERVIEW"
                    ? "bg-emerald-500 text-slate-950 font-semibold"
                    : "text-slate-300 hover:bg-white/10"
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                Aerial Overview
              </button>

              {selectedTribune && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  <button
                    type="button"
                    onClick={() => handleSelectTribune(selectedTribune.id)}
                    className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                      level === "TRIBUNE"
                        ? "bg-emerald-500 text-slate-950 font-semibold"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {selectedTribune.name}
                  </button>
                </>
              )}

              {selectedSector && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  <button
                    type="button"
                    onClick={() => handleSelectSector(selectedSector.id)}
                    className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                      level === "SECTOR"
                        ? "bg-emerald-500 text-slate-950 font-semibold"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {selectedSector.code}
                  </button>
                </>
              )}

              {selectedRow && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  <button
                    type="button"
                    onClick={() => handleSelectRow(selectedRow.id)}
                    className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                      level === "ROW"
                        ? "bg-emerald-500 text-slate-950 font-semibold"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {selectedRow.label}
                  </button>
                </>
              )}

              {level === "SEAT_VIEW" && previewSeat && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  <span className="rounded-lg bg-yellow-400 px-2 py-1 text-xs font-bold text-slate-950">
                    Seat {previewSeat.seatNumber} View
                  </span>
                </>
              )}
            </div>

            {/* Step Hint Banner */}
            <div
              className={`w-fit items-center gap-2 rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md ${
                level === "SEAT_VIEW" ? "hidden" : "inline-flex"
              }`}
            >
              <Info className="h-3.5 w-3.5 text-emerald-400" />
              {level === "OVERVIEW" &&
                "Click any stadium tribune (West VIP, East, North, South) to zoom in."}
              {level === "TRIBUNE" &&
                "Click a sector badge to inspect its rows and live seat prices."}
              {level === "SECTOR" &&
                "Click any row label or tier to zoom close to individual seats."}
              {level === "ROW" &&
                "Click any green seat to add to cart and preview the exact pitch perspective."}
              {level === "SEAT_VIEW" &&
                "Drag to look around from this exact seat's eye level. Click Back to return to Row."}
            </div>
          </div>

          {/* Match Switcher */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-950/60 p-2 shadow-xl backdrop-blur-xl">
            <Calendar className="ml-1 h-4 w-4 text-emerald-400" />
            <select
              value={selectedMatchId}
              onChange={(e) => {
                setSelectedMatchId(e.target.value);
                setSelectedSeatIds([]);
                setCreatedBooking(null);
              }}
              className="max-w-[230px] bg-transparent pr-2 text-xs font-semibold text-white outline-none sm:max-w-xs"
            >
              {matches.map((m) => (
                <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                  {m.title} ({formatMatchDate(m.kickoffAt)})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={toggleDayNight}
              title={isNight ? "Switch to daytime" : "Switch to floodlit night match"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
            >
              {isNight ? (
                <Sun className="h-3.5 w-3.5 text-yellow-300" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-sky-300" />
              )}
              <span className="hidden sm:inline">{isNight ? "Day" : "Night"}</span>
            </button>
            <button
              type="button"
              onClick={() => setPanelHidden((v) => !v)}
              title={panelHidden ? "Show booking panel" : "Hide booking panel"}
              className="hidden rounded-xl border border-white/15 bg-white/10 p-1.5 text-white transition hover:bg-white/20 active:scale-95 lg:inline-flex"
            >
              {panelHidden ? (
                <PanelRightOpen className="h-4 w-4" />
              ) : (
                <PanelRightClose className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowMobilePanel((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 lg:hidden"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {selectedSeatIds.length}
            </button>
          </div>
        </div>

        {/* BOTTOM-LEFT HUD: Seat Status Legend + Prototype Transparency Badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-col gap-2">
          {hoveredSeat && (() => {
            const sec = sectorMap.get(hoveredSeat.sectorId);
            const row = rowMap.get(hoveredSeat.rowId);
            const trib = sec ? tribuneMap.get(sec.tribuneId) : null;
            if (!sec || !row || !trib) return null;
            return (
              <div className="rounded-xl border border-emerald-400/40 bg-slate-950/90 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md">
                <div className="font-bold text-white">
                  {trib.name} • {sec.code}
                </div>
                <div className="mt-0.5 text-slate-300">
                  {row.label} • Seat #{hoveredSeat.seatNumber} •{" "}
                  <span className="font-semibold text-emerald-400">
                    {formatUzs(sec.effectivePrice)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      selectedSeatIds.includes(hoveredSeat.id)
                        ? "bg-yellow-400"
                        : hoveredSeat.matchStatus === "AVAILABLE"
                          ? "bg-emerald-400"
                          : hoveredSeat.matchStatus === "BOOKED"
                            ? "bg-red-500"
                            : "bg-slate-400"
                    }`}
                  />
                  <span className="text-slate-300">
                    {selectedSeatIds.includes(hoveredSeat.id)
                      ? "Selected in Cart"
                      : hoveredSeat.matchStatus}
                  </span>
                </div>
              </div>
            );
          })()}

          <div
            className={`pointer-events-auto flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-slate-950/80 px-3.5 py-2 text-[11px] font-medium text-slate-200 backdrop-blur-md ${
              level === "SEAT_VIEW" ? "hidden" : "flex"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              Booked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              Selected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
              Unavailable
            </span>
            <span className="hidden border-l border-white/15 pl-3 text-slate-400 sm:inline">
              {stadium?.seats.length ?? 2864} bookable 3D seats • dim seats are decorative • capacity ~21,913
            </span>
          </div>
        </div>

        {/* BOTTOM-RIGHT HUD IN SEAT_VIEW: Live Seat Perspective Telemetry Overlay */}
        {level === "SEAT_VIEW" && previewSeat && previewPerspective && (
          <div className="pointer-events-auto absolute top-24 right-3 hidden w-72 rounded-2xl border border-yellow-400/40 bg-slate-950/85 p-3.5 shadow-2xl backdrop-blur-md md:block">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-yellow-400 uppercase">
                <Eye className="h-4 w-4" />
                Pitch Perspective From Seat
              </div>

            </div>
            <p className="mt-1 text-sm font-bold text-white">
              {previewSeat.label}
            </p>
            <p className="text-xs text-emerald-300">
              {previewPerspective.sightlineSummary}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Pitch Center</div>
                <div className="text-sm font-bold text-white">
                  {previewPerspective.distanceToPitchCenterMeters}m
                </div>
              </div>
              <div className="rounded-lg bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">
                  {previewPerspective.nearestGoalSide}
                </div>
                <div className="text-sm font-bold text-white">
                  {previewPerspective.distanceToNearestGoalMeters}m
                </div>
              </div>
              <div className="rounded-lg bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">View Angle</div>
                <div className="text-sm font-bold text-white">
                  {previewPerspective.viewingAngleDeg}°
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT SIDEBAR: Seat Inspector, Row Picker, Perspective & Booking Cart */}
      <aside
        className={`${
          showMobilePanel ? "fixed inset-0 z-40 flex" : "hidden lg:flex"
        } w-full flex-col border-l border-white/12 bg-[#060f22]/75 backdrop-blur-2xl transition-[width,opacity] duration-500 ease-out lg:w-[400px] xl:w-[430px] ${
          panelHidden ? "lg:!w-0 lg:overflow-hidden lg:border-l-0 lg:opacity-0" : ""
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              {stadium?.match?.title || "Select Match"}
            </h2>
            {stadium?.match && (
              <p className="text-xs text-slate-400">
                {formatMatchDate(stadium.match.kickoffAt)} •{" "}
                {formatMatchTime(stadium.match.kickoffAt)} • Namangan
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowMobilePanel(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Quick Sector / Row Drill-Down Controls */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-300 uppercase">
                <Layers className="h-3.5 w-3.5 text-emerald-400" />
                Tribune & Sector Navigator
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-400">
                <input
                  type="checkbox"
                  checked={autoPreviewOnSeatClick}
                  onChange={(e) => setAutoPreviewOnSeatClick(e.target.checked)}
                  className="accent-emerald-500"
                />
                Auto Seat View
              </label>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {(stadium?.tribunes || []).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTribune(t.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                    selectedTribuneId === t.id
                      ? "border-emerald-400 bg-emerald-500/15 text-white"
                      : "border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: t.color }}
                    />
                    {t.code}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {t.hasRoof ? "Covered VIP" : "Open-Air Stand"}
                  </div>
                </button>
              ))}
            </div>

            {selectedTribuneId && stadium && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-400">
                  Sectors in {selectedTribune?.code}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {stadium.sectors
                    .filter((s) => s.tribuneId === selectedTribuneId)
                    .map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectSector(s.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                          selectedSectorId === s.id
                            ? "border-emerald-400 bg-emerald-500/20 text-white"
                            : "border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25"
                        }`}
                      >
                        <div className="font-semibold">{s.code}</div>
                        <div className="text-[10px] text-emerald-400">
                          {formatUzs(s.effectivePrice)}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {selectedSectorId && stadium && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-400">
                  Rows in {selectedSector?.code}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {stadium.rows
                    .filter((r) => r.sectorId === selectedSectorId)
                    .map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSelectRow(r.id)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                          selectedRowId === r.id
                            ? "border-yellow-400 bg-yellow-400 text-slate-950"
                            : "border-white/10 bg-white/5 text-slate-300 hover:border-emerald-400"
                        }`}
                      >
                        R{r.rowNumber}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Synchronized Row Seat Grid for effortless clicking */}
            {selectedRowId && rowSeatsList.length > 0 && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                  <span>{selectedRow?.label} Seats</span>
                  <span>Tap to select & preview</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {rowSeatsList.map((s) => {
                    const isSel = selectedSeatIds.includes(s.id);
                    const isPreview = previewSeatId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleClickSeat(s)}
                        className={`rounded-md py-1 text-[11px] font-bold transition ${
                          isSel
                            ? "bg-yellow-400 text-slate-950 ring-2 ring-white"
                            : s.matchStatus === "AVAILABLE"
                              ? "bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500 hover:text-slate-950"
                              : s.matchStatus === "BOOKED"
                                ? "bg-red-500/30 text-red-200"
                                : "bg-slate-700/50 text-slate-400"
                        } ${isPreview ? "ring-2 ring-sky-400" : ""}`}
                      >
                        {s.seatNumber}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Active Seat Perspective Card */}
          {previewSeat && previewPerspective && (() => {
            const sec = sectorMap.get(previewSeat.sectorId);
            const row = rowMap.get(previewSeat.rowId);
            const trib = sec ? tribuneMap.get(sec.tribuneId) : null;
            if (!sec || !row || !trib) return null;
            return (
              <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-sky-300 uppercase">
                    <Compass className="h-3.5 w-3.5" />
                    Seat Details & Sightline
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (level === "SEAT_VIEW") {
                        setLevel("ROW");
                        bumpTransition("exit-seat-view");
                      } else {
                        setLevel("SEAT_VIEW");
                        bumpTransition(`seat-${previewSeat.id}`);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-300"
                  >
                    <Eye className="h-3 w-3" />
                    {level === "SEAT_VIEW" ? "Exit View" : "Preview Pitch"}
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-y-1 text-xs">
                  <span className="text-slate-400">Tribune:</span>
                  <span className="font-semibold text-white">{trib.name}</span>
                  <span className="text-slate-400">Sector:</span>
                  <span className="font-semibold text-white">{sec.name}</span>
                  <span className="text-slate-400">Row / Seat:</span>
                  <span className="font-semibold text-white">
                    Row {row.rowNumber}, Seat #{previewSeat.seatNumber}
                  </span>
                  <span className="text-slate-400">Ticket Price:</span>
                  <span className="font-bold text-emerald-400">
                    {formatUzs(sec.effectivePrice)}
                  </span>
                  <span className="text-slate-400">Availability:</span>
                  <span className="font-semibold text-white">
                    {previewSeat.matchStatus}
                  </span>
                  <span className="text-slate-400">Position (X, Y, Z):</span>
                  <span className="font-mono text-[11px] text-slate-300">
                    ({previewSeat.posX.toFixed(1)}, {previewSeat.posY.toFixed(1)},{" "}
                    {previewSeat.posZ.toFixed(1)})m
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-sky-200">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {previewPerspective.distanceToPitchCenterMeters}m to center •{" "}
                  {previewPerspective.distanceToNearestGoalMeters}m to{" "}
                  {previewPerspective.nearestGoalSide} •{" "}
                  {previewPerspective.viewingAngleDeg}° angle
                </p>
              </div>
            );
          })()}

          {/* Booking Confirmation & Payment Handoff Card */}
          {createdBooking && (
            <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Seats Reserved ({createdBooking.referenceCode})
              </div>
              <p className="mt-1.5 text-xs text-slate-200">
                Total:{" "}
                <strong className="text-white">
                  {formatUzs(createdBooking.totalAmount)}
                </strong>{" "}
                • Status:{" "}
                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-semibold text-amber-300">
                  PENDING_PAYMENT
                </span>
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {createdBooking.paymentHandoff.instructions}
              </p>

              <div className="mt-3 flex flex-col gap-2">
                {createdBooking.paymentHandoff.checkoutUrl && (
                  <a
                    href={createdBooking.paymentHandoff.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Open {createdBooking.paymentHandoff.provider} Checkout
                  </a>
                )}
                <Link
                  href="/my-tickets"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Ticket className="h-4 w-4" />
                  View Reservation in My Tickets
                </Link>
              </div>
            </div>
          )}

          {/* Shopping Cart */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-white uppercase">
                <ShoppingCart className="h-3.5 w-3.5 text-yellow-400" />
                Selected Seats ({selectedSeatsDetailed.length}/10)
              </span>
              {selectedSeatsDetailed.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSeatIds([])}
                  className="text-[11px] text-slate-400 hover:text-red-400"
                >
                  Clear all
                </button>
              )}
            </div>

            {selectedSeatsDetailed.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Select green available seats directly in the 3D stadium or use the
                row grid above.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {selectedSeatsDetailed.map(({ seat, sector, row, tribune }) => (
                  <div
                    key={seat.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {sector.code} • Row {row.rowNumber}, Seat #{seat.seatNumber}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {tribune.name} • {formatUzs(sector.effectivePrice)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Preview seat view"
                        onClick={() => {
                          setPreviewSeatId(seat.id);
                          setLevel("SEAT_VIEW");
                          bumpTransition(`seat-${seat.id}`);
                        }}
                        className="rounded-lg p-1.5 text-sky-400 hover:bg-sky-400/15"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Remove seat"
                        onClick={() =>
                          setSelectedSeatIds((prev) =>
                            prev.filter((id) => id !== seat.id)
                          )
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Checkout Footer */}
        <div className="border-t border-white/10 bg-[#040915]/75 p-4 backdrop-blur-xl">
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase">
              <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
              Payment Gateway (Uzbekistan)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(["CLICK", "PAYME", "BANK_TRANSFER"] as const).map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setPaymentProvider(prov)}
                  className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                    paymentProvider === prov
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25"
                  }`}
                >
                  {prov === "BANK_TRANSFER" ? "Box Office" : prov}
                </button>
              ))}
            </div>
          </div>

          {bookingError && (
            <div className="mb-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {bookingError}
            </div>
          )}

          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="text-slate-400">Total Amount</span>
            <span className="text-lg font-extrabold text-white">
              {formatUzs(totalCartUzs)}
            </span>
          </div>

          {user ? (
            <button
              type="button"
              disabled={selectedSeatIds.length === 0 || bookingBusy}
              onClick={handleCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-400 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShieldCheck className="h-4 w-4" />
              {bookingBusy
                ? "Reserving Seats Transactionally..."
                : `Reserve ${selectedSeatIds.length || ""} Seat${
                    selectedSeatIds.length === 1 ? "" : "s"
                  } & Proceed`}
            </button>
          ) : (
            <Link
              href="/login?next=/stadium"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-yellow-300"
            >
              Sign In to Reserve Selected Seats
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
