"use client";

import clsx from "clsx";
import type { Stats } from "@/lib/tree";
import { STATUS_META, type TaskStatus } from "@/lib/types";

export function ProgressRing({
  percent,
  size = 64,
  stroke = 7,
  label,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (percent / 100) * c;
  const color =
    percent === 100 ? "#10b981" : percent >= 60 ? "#0ea5e9" : percent >= 25 ? "#f59e0b" : "#f43f5e";
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-ink-200 dark:stroke-ink-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ transition: "stroke-dasharray .35s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-bold leading-none">{percent}%</span>
        {label && <span className="mt-0.5 text-[9px] uppercase text-ink-400">{label}</span>}
      </div>
    </div>
  );
}

export function ProgressBar({ percent, className }: { percent: number; className?: string }) {
  return (
    <div className={clsx("h-2 w-full overflow-hidden rounded-full bg-ink-200 dark:bg-ink-800", className)}>
      <div
        className={clsx(
          "h-full rounded-full transition-all duration-300",
          percent === 100 ? "bg-emerald-500" : percent >= 60 ? "bg-sky-500" : percent >= 25 ? "bg-amber-500" : "bg-rose-500",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function Tile({
  label,
  value,
  hint,
  tone,
  onClick,
  active,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={clsx(
        "rounded-lg border px-3 py-2 text-left transition",
        active
          ? "border-ink-900 bg-ink-900 text-white dark:border-white dark:bg-white dark:text-ink-900"
          : "border-ink-200 bg-white hover:border-ink-300 dark:border-ink-800 dark:bg-ink-900 dark:hover:border-ink-700",
        !onClick && "cursor-default",
      )}
    >
      <div className="flex items-center gap-1.5">
        {tone && <span className={clsx("h-2 w-2 rounded-full", tone)} />}
        <span className={clsx("text-[10px] font-semibold uppercase tracking-wide", active ? "opacity-80" : "text-ink-500 dark:text-ink-400")}>
          {label}
        </span>
      </div>
      <div className="mt-0.5 text-xl font-bold leading-none">{value}</div>
      {hint && <div className={clsx("mt-0.5 text-[10px]", active ? "opacity-80" : "text-ink-400")}>{hint}</div>}
    </button>
  );
}

export function StatsPanel({
  stats,
  activeStatuses,
  onToggleStatus,
}: {
  stats: Stats;
  activeStatuses?: TaskStatus[];
  onToggleStatus?: (s: TaskStatus) => void;
}) {
  const counts: Record<TaskStatus, number> = {
    pending: stats.pending,
    inprogress: stats.inprogress,
    pass: stats.pass,
    fail: stats.fail,
    blocked: stats.blocked,
    skipped: stats.skipped,
  };
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-4">
        <ProgressRing percent={stats.percent} size={76} label="done" />
        <div className="min-w-[180px] flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold leading-none">{stats.done}</span>
            <span className="text-sm text-ink-500 dark:text-ink-400">
              of {stats.leaf} checkable items done
            </span>
          </div>
          <div className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            <b className="text-ink-900 dark:text-ink-100">{stats.remaining}</b> left ·{" "}
            <b className="text-ink-900 dark:text-ink-100">{stats.total}</b> total rows ·{" "}
            <b className="text-ink-900 dark:text-ink-100">{stats.comments}</b> comments
          </div>
          <ProgressBar percent={stats.percent} className="mt-2" />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {(Object.keys(counts) as TaskStatus[]).map((s) => (
          <Tile
            key={s}
            label={STATUS_META[s].label}
            value={counts[s]}
            tone={STATUS_META[s].dot}
            active={activeStatuses?.includes(s)}
            onClick={onToggleStatus ? () => onToggleStatus(s) : undefined}
            hint={onToggleStatus ? "click to filter" : undefined}
          />
        ))}
      </div>
    </div>
  );
}

export function MiniStats({ stats }: { stats: Stats }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-ink-500 dark:text-ink-400">
      <span className="font-semibold text-ink-700 dark:text-ink-200">
        {stats.done}/{stats.leaf}
      </span>
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-800">
        <span
          className={clsx(
            "block h-full rounded-full",
            stats.percent === 100 ? "bg-emerald-500" : "bg-sky-500",
          )}
          style={{ width: `${stats.percent}%` }}
        />
      </span>
      <span>{stats.percent}%</span>
    </span>
  );
}
