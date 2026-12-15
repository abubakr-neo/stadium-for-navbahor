"use client";

import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastKind = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, kind: ToastKind = "info", ms = 2600) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      window.setTimeout(() => dismiss(id), ms);
    },
    [dismiss]
  );

  return { toasts, push, dismiss };
}

const STYLES: Record<ToastKind, { icon: typeof Info; ring: string; text: string }> = {
  success: { icon: CheckCircle2, ring: "border-emerald-400/50", text: "text-emerald-300" },
  error: { icon: AlertCircle, ring: "border-red-400/50", text: "text-red-300" },
  info: { icon: Info, ring: "border-sky-400/50", text: "text-sky-300" },
};

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute top-24 left-1/2 z-30 flex w-[min(92vw,22rem)] -translate-x-1/2 flex-col items-center gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const { icon: Icon, ring, text } = STYLES[t.kind];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className={`pointer-events-auto flex w-full items-center gap-2.5 rounded-xl border ${ring} bg-slate-950/90 px-3.5 py-2.5 text-xs font-medium text-white shadow-2xl backdrop-blur-md`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${text}`} />
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="rounded p-0.5 text-slate-400 hover:text-white"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
