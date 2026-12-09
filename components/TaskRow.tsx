"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import type { FlatRow } from "@/lib/tree";
import { isOverdue } from "@/lib/tree";
import { PRIORITY_META, STATUS_META, STATUS_ORDER, type TaskStatus } from "@/lib/types";
import { formatDay } from "@/lib/id";
import { MiniStats } from "./Stats";

export function StatusPicker({
  value,
  onChange,
  compact,
}: {
  value: TaskStatus;
  onChange: (s: TaskStatus) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const meta = STATUS_META[value];
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={`Status: ${meta.label} (click to change)`}
        className={clsx("chip border border-transparent transition hover:brightness-95", meta.chip, compact && "px-1.5")}
      >
        <span aria-hidden>{meta.icon}</span>
        {!compact && meta.label}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-40 animate-fade-in rounded-lg border border-ink-200 bg-white p-1 shadow-pop dark:border-ink-700 dark:bg-ink-900">
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                onChange(s);
                setOpen(false);
              }}
              className={clsx(
                "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-ink-100 dark:hover:bg-ink-800",
                s === value && "font-semibold",
              )}
            >
              <span className={clsx("h-2 w-2 rounded-full", STATUS_META[s].dot)} />
              {STATUS_META[s].label}
              {s === value && <span className="ml-auto">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface RowHandlers {
  onStatus: (id: string, s: TaskStatus) => void;
  onToggleDone: (id: string) => void;
  onTitle: (id: string, title: string) => void;
  onCollapse: (id: string) => void;
  onAddChild: (id: string) => void;
  onAddSibling: (id: string) => void;
  onIndent: (id: string) => void;
  onOutdent: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onOpen: (id: string) => void;
  onSelect: (id: string, checked: boolean) => void;
  onComment: (id: string) => void;
}

export function TaskRow({
  row,
  handlers,
  selected,
  selectionMode,
  compact,
  showIds,
  isActive,
}: {
  row: FlatRow;
  handlers: RowHandlers;
  selected: boolean;
  selectionMode: boolean;
  compact: boolean;
  showIds: boolean;
  isActive: boolean;
}) {
  const { task, depth, hasChildren, path, stats } = row;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(task.title), [task.title]);
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next && next !== task.title) handlers.onTitle(task.id, next);
    else setDraft(task.title);
  };

  const done = STATUS_META[task.status].done;
  const overdue = isOverdue(task);

  return (
    <div
      className={clsx(
        "group relative flex items-start gap-2 border-b border-ink-100 px-2 transition dark:border-ink-800/70",
        compact ? "py-1" : "py-1.5",
        isActive
          ? "bg-sky-50 dark:bg-sky-500/10"
          : selected
            ? "bg-ink-100/70 dark:bg-ink-800/50"
            : "hover:bg-ink-50 dark:hover:bg-ink-800/40",
      )}
      style={{ paddingLeft: 8 + depth * 20 }}
    >
      {/* depth guide */}
      {depth > 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 h-full border-l border-dashed border-ink-200 dark:border-ink-700"
          style={{ left: depth * 20 - 2 }}
        />
      )}

      {selectionMode && (
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => handlers.onSelect(task.id, e.target.checked)}
          className="mt-1.5 h-3.5 w-3.5 shrink-0 accent-ink-900 dark:accent-white"
          aria-label="Select item"
        />
      )}

      {/* collapse */}
      <button
        type="button"
        onClick={() => hasChildren && handlers.onCollapse(task.id)}
        className={clsx(
          "mt-0.5 h-5 w-5 shrink-0 rounded text-xs text-ink-400 transition",
          hasChildren ? "hover:bg-ink-200 dark:hover:bg-ink-700" : "opacity-0",
        )}
        aria-label={task.collapsed ? "Expand" : "Collapse"}
        tabIndex={hasChildren ? 0 : -1}
      >
        {hasChildren ? (task.collapsed ? "▸" : "▾") : ""}
      </button>

      {/* done checkbox */}
      <button
        type="button"
        onClick={() => handlers.onToggleDone(task.id)}
        title={done ? "Mark as pending" : "Mark as pass"}
        className={clsx(
          "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border text-[11px] font-bold transition",
          done
            ? task.status === "fail"
              ? "border-rose-500 bg-rose-500 text-white"
              : task.status === "skipped"
                ? "border-violet-500 bg-violet-500 text-white"
                : "border-emerald-500 bg-emerald-500 text-white"
            : "border-ink-300 text-transparent hover:border-emerald-500 hover:text-emerald-500 dark:border-ink-600",
        )}
      >
        {task.status === "fail" ? "✕" : task.status === "skipped" ? "–" : "✓"}
      </button>

      {/* main */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="shrink-0 font-mono text-[11px] text-ink-400">{path}</span>

          {editing ? (
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commit();
                  if (e.shiftKey) handlers.onAddChild(task.id);
                  else handlers.onAddSibling(task.id);
                }
                if (e.key === "Escape") {
                  setDraft(task.title);
                  setEditing(false);
                }
                if (e.key === "Tab") {
                  e.preventDefault();
                  commit();
                  if (e.shiftKey) handlers.onOutdent(task.id);
                  else handlers.onIndent(task.id);
                }
              }}
              className="input flex-1 py-0.5 text-sm"
            />
          ) : (
            <button
              type="button"
              onDoubleClick={() => setEditing(true)}
              onClick={() => handlers.onOpen(task.id)}
              className={clsx(
                "min-w-0 flex-1 truncate text-left text-sm",
                hasChildren && "font-semibold",
                done && task.status !== "fail" && "text-ink-400 line-through decoration-ink-300",
              )}
              title={`${task.title}\n\nClick: open details · Double-click: rename`}
            >
              {task.title || <span className="italic text-ink-400">untitled</span>}
            </button>
          )}

          <StatusPicker
            value={task.status}
            compact={compact}
            onChange={(s) => handlers.onStatus(task.id, s)}
          />

          {task.priority !== "medium" && (
            <span className={clsx("chip", PRIORITY_META[task.priority].chip)}>
              {PRIORITY_META[task.priority].label}
            </span>
          )}

          {hasChildren && <MiniStats stats={stats} />}

          {task.assignee && (
            <span className="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300">
              @{task.assignee}
            </span>
          )}
          {task.ticket && (
            <span className="chip bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
              #{task.ticket}
            </span>
          )}
          {task.tags.map((t) => (
            <span key={t} className="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300">
              {t}
            </span>
          ))}
          {task.dueDate && (
            <span
              className={clsx(
                "chip",
                overdue
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                  : "bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300",
              )}
            >
              {overdue ? "⏰ " : ""}
              {formatDay(task.dueDate)}
            </span>
          )}
          {task.comments.length > 0 && (
            <button
              type="button"
              onClick={() => handlers.onComment(task.id)}
              className="chip bg-amber-100 text-amber-900 hover:brightness-95 dark:bg-amber-500/15 dark:text-amber-300"
              title="View comments"
            >
              💬 {task.comments.length}
            </button>
          )}
          {showIds && <span className="font-mono text-[10px] text-ink-300">{task.id}</span>}
        </div>

        {!compact && (task.expected || task.actual) && (
          <div className="mt-0.5 line-clamp-1 pl-6 text-[11px] text-ink-400">
            {task.expected && <>exp: {task.expected} </>}
            {task.actual && <>· act: {task.actual}</>}
          </div>
        )}
      </div>

      {/* actions */}
      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
        <IconBtn label="Add sub-item" onClick={() => handlers.onAddChild(task.id)}>
          ＋
        </IconBtn>
        <IconBtn label="Comment" onClick={() => handlers.onComment(task.id)}>
          💬
        </IconBtn>
        <IconBtn label="Move up" onClick={() => handlers.onMove(task.id, -1)}>
          ↑
        </IconBtn>
        <IconBtn label="Move down" onClick={() => handlers.onMove(task.id, 1)}>
          ↓
        </IconBtn>
        <IconBtn label="Indent (make child)" onClick={() => handlers.onIndent(task.id)}>
          →
        </IconBtn>
        <IconBtn label="Outdent" onClick={() => handlers.onOutdent(task.id)}>
          ←
        </IconBtn>
        <IconBtn label="Duplicate" onClick={() => handlers.onDuplicate(task.id)}>
          ⧉
        </IconBtn>
        <IconBtn label="Delete" onClick={() => handlers.onDelete(task.id)} danger>
          🗑
        </IconBtn>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={clsx(
        "h-6 w-6 rounded text-xs leading-none transition",
        danger
          ? "text-ink-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20"
          : "text-ink-400 hover:bg-ink-200 hover:text-ink-900 dark:hover:bg-ink-700 dark:hover:text-ink-100",
      )}
    >
      {children}
    </button>
  );
}
