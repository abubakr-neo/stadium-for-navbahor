"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

const StadiumExplorer = dynamic(
  () =>
    import("@/components/stadium/StadiumExplorer").then(
      (mod) => mod.StadiumExplorer
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-4rem)] w-full flex-col items-center justify-center gap-3 bg-[#050b18] text-slate-300">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
        <p className="text-sm font-medium">
          Initializing WebGL 3D Stadium Engine...
        </p>
      </div>
    ),
  }
);

function StadiumPageInner() {
  const searchParams = useSearchParams();
  const matchId = searchParams.get("matchId") || undefined;
  return <StadiumExplorer initialMatchId={matchId} />;
}

export default function StadiumPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center bg-[#050b18] text-slate-300">
          Loading 3D Stadium...
        </div>
      }
    >
      <StadiumPageInner />
    </Suspense>
  );
}
