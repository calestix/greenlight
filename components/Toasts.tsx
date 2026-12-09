"use client";

import clsx from "clsx";
import { useStore } from "@/lib/store";

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  if (!toasts.length) return null;
  return (
    <div className="no-print pointer-events-none fixed bottom-4 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className={clsx(
            "pointer-events-auto animate-fade-in rounded-lg px-4 py-2.5 text-left text-sm font-medium shadow-pop",
            t.kind === "error" && "bg-rose-600 text-white",
            t.kind === "success" && "bg-emerald-600 text-white",
            t.kind === "info" && "bg-ink-900 text-white dark:bg-white dark:text-ink-900",
          )}
        >
          {t.msg}
        </button>
      ))}
    </div>
  );
}
