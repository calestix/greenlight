"use client";

import clsx from "clsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import {
  allAssignees,
  allTags,
  emptyFilter,
  filterIsActive,
  flatten,
  projectStats,
  type FilterSpec,
} from "@/lib/tree";
import {
  PRIORITIES,
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
  type Project,
  type TaskStatus,
} from "@/lib/types";
import { formatDate } from "@/lib/id";
import { StatsPanel } from "@/components/Stats";
import { TaskRow, type RowHandlers } from "@/components/TaskRow";
import { TaskDetail } from "@/components/TaskDetail";
import { NewProjectDialog, ProjectSidebar } from "@/components/ProjectSidebar";
import { ExportDialog } from "@/components/ExportDialog";
import { ShareDialog } from "@/components/ShareDialog";
import { SettingsDialog } from "@/components/SettingsDialog";
import { BulkAddDialog } from "@/components/BulkAddDialog";
import { ConfirmDialog, Modal } from "@/components/Modal";
import { saveState } from "@/lib/storage";
import { BRAND, Logo, Wordmark } from "@/components/Brand";

export default function Home() {
  const { state, activeProject, dispatch, ready, canUndo, canRedo, undo, redo, toast, savedAt } =
    useStore();

  const [sidebar, setSidebar] = useState(false);
  const [filter, setFilter] = useState<FilterSpec>(emptyFilter());
  const [showFilters, setShowFilters] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [quickAdd, setQuickAdd] = useState("");
  const [dialog, setDialog] = useState<
    null | "new-project" | "export" | "share" | "settings" | "bulk" | "project-meta"
  >(null);
  const [bulkParent, setBulkParent] = useState<string | null>(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<string | null>(null);

  const quickRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const projectId = activeProject?.id ?? null;
  const tasks = activeProject?.tasks ?? [];

  const rows = useMemo(
    () => (activeProject ? flatten(activeProject.tasks, filter) : []),
    [activeProject, filter],
  );
  const stats = useMemo(() => (activeProject ? projectStats(activeProject) : null), [activeProject]);
  const assignees = useMemo(() => allAssignees(tasks), [tasks]);
  const tags = useMemo(() => allTags(tasks), [tasks]);

  /* ---------------- actions ---------------- */

  const addTop = useCallback(
    (title: string) => {
      if (!projectId || !title.trim()) return;
      const titles = title
        .split("|")
        .map((t) => t.trim())
        .filter(Boolean);
      dispatch({ type: "tasks/add", projectId, parentId: null, titles });
    },
    [dispatch, projectId],
  );

  const handlers: RowHandlers = useMemo(
    () => ({
      onStatus: (id, s) => projectId && dispatch({ type: "task/status", projectId, id, status: s }),
      onToggleDone: (id) => {
        if (!projectId) return;
        const t = tasks.find((x) => x.id === id);
        if (!t) return;
        const next: TaskStatus = STATUS_META[t.status].done ? "pending" : "pass";
        dispatch({ type: "task/status", projectId, id, status: next });
      },
      onTitle: (id, title) => projectId && dispatch({ type: "task/update", projectId, id, patch: { title } }),
      onCollapse: (id) => projectId && dispatch({ type: "task/toggleCollapse", projectId, id }),
      onAddChild: (id) => {
        if (!projectId) return;
        dispatch({ type: "tasks/add", projectId, parentId: id, titles: ["New sub-item"] });
      },
      onAddSibling: (id) => {
        if (!projectId) return;
        const t = tasks.find((x) => x.id === id);
        dispatch({ type: "tasks/add", projectId, parentId: t?.parentId ?? null, titles: ["New item"] });
      },
      onIndent: (id) => projectId && dispatch({ type: "task/indent", projectId, id }),
      onOutdent: (id) => projectId && dispatch({ type: "task/outdent", projectId, id }),
      onMove: (id, dir) => projectId && dispatch({ type: "task/move", projectId, id, dir }),
      onDuplicate: (id) => projectId && dispatch({ type: "task/duplicate", projectId, id }),
      onDelete: (id) => {
        if (!projectId) return;
        if (state.settings.confirmDelete) setConfirmDeleteTask(id);
        else dispatch({ type: "task/delete", projectId, id });
      },
      onOpen: (id) => setOpenTaskId(id),
      onSelect: (id, checked) =>
        setSelection((sel) => (checked ? [...new Set([...sel, id])] : sel.filter((s) => s !== id))),
      onComment: (id) => {
        setOpenTaskId(id);
        requestAnimationFrame(() =>
          document.getElementById("detail-comments")?.scrollIntoView({ behavior: "smooth", block: "center" }),
        );
      },
    }),
    [dispatch, projectId, tasks, state.settings.confirmDelete],
  );

  /* ---------------- shortcuts ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowFilters(true);
        requestAnimationFrame(() => searchRef.current?.focus());
        return;
      }
      if (mod && e.key.toLowerCase() === "e") {
        e.preventDefault();
        if (activeProject) setDialog("export");
        return;
      }
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDialog("new-project");
        return;
      }
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveState(state);
        toast("Saved to this browser", "success");
        return;
      }
      if (!typing && e.key.toLowerCase() === "n" && !mod) {
        e.preventDefault();
        quickRef.current?.focus();
      }
      if (!typing && e.key === "Escape") setOpenTaskId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, activeProject, state, toast]);

  /* ---------------- render ---------------- */

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-ink-400">
        Loading your checklists…
      </div>
    );
  }

  const filterOn = filterIsActive(filter);

  return (
    <div className="flex h-screen overflow-hidden">
      <ProjectSidebar
        open={sidebar}
        onClose={() => setSidebar(false)}
        onNewProject={() => {
          setSidebar(false);
          setDialog("new-project");
        }}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* top bar */}
        <header className="no-print flex items-center gap-2 border-b border-ink-200 bg-white px-3 py-2 dark:border-ink-800 dark:bg-ink-900">
          <button className="btn btn-ghost btn-xs lg:hidden" onClick={() => setSidebar(true)} aria-label="Projects">
            ☰
          </button>
          <div className="min-w-0 flex-1">
            {activeProject ? (
              <>
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-bold">{activeProject.name}</h2>
                  <button
                    className="btn btn-ghost btn-xs"
                    onClick={() => setDialog("project-meta")}
                    title="Edit project details"
                  >
                    ✎
                  </button>
                </div>
                <p className="truncate text-[11px] text-ink-400">
                  {[
                    activeProject.module,
                    activeProject.environment,
                    activeProject.buildVersion && `build ${activeProject.buildVersion}`,
                    activeProject.tester && `tester ${activeProject.tester}`,
                    savedAt ? `saved ${formatDate(savedAt)}` : "autosave on",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </>
            ) : (
              <Wordmark size="sm" />
            )}
          </div>

          <div className="flex items-center gap-1">
            <button className="btn btn-ghost btn-xs" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)">
              ↺
            </button>
            <button className="btn btn-ghost btn-xs" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
              ↻
            </button>
            <button
              className="btn btn-default btn-xs"
              onClick={() => setDialog("share")}
              disabled={!activeProject}
              title="Share"
            >
              🔗 Share
            </button>
            <button
              className="btn btn-primary btn-xs"
              onClick={() => setDialog("export")}
              disabled={!activeProject}
              title="Export (Ctrl+E)"
            >
              ⬇ Export
            </button>
            <button
              className="btn btn-ghost btn-xs"
              onClick={() =>
                dispatch({
                  type: "settings/update",
                  patch: { theme: state.settings.theme === "dark" ? "light" : "dark" },
                })
              }
              title="Toggle theme"
            >
              {state.settings.theme === "dark" ? "☀️" : "🌙"}
            </button>
            <button className="btn btn-ghost btn-xs" onClick={() => setDialog("settings")} title="Settings">
              ⚙
            </button>
          </div>
        </header>

        {!activeProject ? (
          <EmptyProjects onNew={() => setDialog("new-project")} count={state.projects.length} onOpenSidebar={() => setSidebar(true)} />
        ) : (
          <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              {/* stats + toolbar */}
              <div className="space-y-3 border-b border-ink-200 bg-ink-50 px-3 py-3 dark:border-ink-800 dark:bg-ink-950/40">
                {stats && (
                  <StatsPanel
                    stats={stats}
                    activeStatuses={filter.statuses}
                    onToggleStatus={(s) =>
                      setFilter((f) => ({
                        ...f,
                        statuses: f.statuses.includes(s)
                          ? f.statuses.filter((x) => x !== s)
                          : [...f.statuses, s],
                      }))
                    }
                  />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex min-w-[240px] flex-1 items-center gap-1.5">
                    <input
                      ref={quickRef}
                      value={quickAdd}
                      onChange={(e) => setQuickAdd(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && quickAdd.trim()) {
                          addTop(quickAdd);
                          setQuickAdd("");
                        }
                      }}
                      placeholder="Add a checklist item and press Enter (use | to add several)…"
                      className="input"
                    />
                    <button
                      className="btn btn-accent"
                      onClick={() => {
                        addTop(quickAdd);
                        setQuickAdd("");
                      }}
                      disabled={!quickAdd.trim()}
                    >
                      Add
                    </button>
                  </div>

                  <button
                    className="btn btn-default btn-xs"
                    onClick={() => {
                      setBulkParent(null);
                      setDialog("bulk");
                    }}
                  >
                    ⊕ Bulk add
                  </button>
                  <button
                    className={showFilters || filterOn ? "btn btn-primary btn-xs" : "btn btn-default btn-xs"}
                    onClick={() => setShowFilters((v) => !v)}
                  >
                    ⚲ Filters{filterOn ? " ●" : ""}
                  </button>
                  <button
                    className="btn btn-default btn-xs"
                    onClick={() => projectId && dispatch({ type: "task/collapseAll", projectId, collapsed: true })}
                  >
                    ⊟ Collapse
                  </button>
                  <button
                    className="btn btn-default btn-xs"
                    onClick={() => projectId && dispatch({ type: "task/collapseAll", projectId, collapsed: false })}
                  >
                    ⊞ Expand
                  </button>
                  <button
                    className={selectionMode ? "btn btn-primary btn-xs" : "btn btn-default btn-xs"}
                    onClick={() => {
                      setSelectionMode((v) => !v);
                      setSelection([]);
                    }}
                  >
                    ☑ Select
                  </button>
                </div>

                {showFilters && (
                  <div className="grid gap-2 rounded-lg border border-ink-200 bg-white p-3 dark:border-ink-800 dark:bg-ink-900 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label className="label">Search</label>
                      <input
                        ref={searchRef}
                        value={filter.query}
                        onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
                        placeholder="title, steps, comments, ticket…"
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Assignee</label>
                      <select
                        value={filter.assignee}
                        onChange={(e) => setFilter((f) => ({ ...f, assignee: e.target.value }))}
                        className="input"
                      >
                        <option value="">Anyone</option>
                        {assignees.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Tag</label>
                      <select
                        value={filter.tag}
                        onChange={(e) => setFilter((f) => ({ ...f, tag: e.target.value }))}
                        className="input"
                      >
                        <option value="">Any tag</option>
                        {tags.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label">Status</label>
                      <div className="flex flex-wrap gap-1">
                        {STATUS_ORDER.map((s) => (
                          <button
                            key={s}
                            onClick={() =>
                              setFilter((f) => ({
                                ...f,
                                statuses: f.statuses.includes(s)
                                  ? f.statuses.filter((x) => x !== s)
                                  : [...f.statuses, s],
                              }))
                            }
                            className={clsx(
                              "chip border",
                              filter.statuses.includes(s)
                                ? "border-ink-900 dark:border-white"
                                : "border-transparent",
                              STATUS_META[s].chip,
                            )}
                          >
                            {STATUS_META[s].icon} {STATUS_META[s].label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label">Priority</label>
                      <div className="flex flex-wrap gap-1">
                        {PRIORITIES.map((p) => (
                          <button
                            key={p}
                            onClick={() =>
                              setFilter((f) => ({
                                ...f,
                                priorities: f.priorities.includes(p)
                                  ? f.priorities.filter((x) => x !== p)
                                  : [...f.priorities, p],
                              }))
                            }
                            className={clsx(
                              "chip border",
                              filter.priorities.includes(p)
                                ? "border-ink-900 dark:border-white"
                                : "border-transparent",
                              PRIORITY_META[p].chip,
                            )}
                          >
                            {PRIORITY_META[p].label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
                      <label className="flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={filter.onlyComments}
                          onChange={(e) => setFilter((f) => ({ ...f, onlyComments: e.target.checked }))}
                          className="h-3.5 w-3.5 accent-ink-900 dark:accent-white"
                        />
                        has comments
                      </label>
                      <label className="flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={filter.onlyOverdue}
                          onChange={(e) => setFilter((f) => ({ ...f, onlyOverdue: e.target.checked }))}
                          className="h-3.5 w-3.5 accent-ink-900 dark:accent-white"
                        />
                        overdue only
                      </label>
                      <button className="btn btn-ghost btn-xs ml-auto" onClick={() => setFilter(emptyFilter())}>
                        Reset filters
                      </button>
                    </div>
                  </div>
                )}

                {selectionMode && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-900 bg-white p-2 dark:border-white dark:bg-ink-900">
                    <span className="text-xs font-semibold">{selection.length} selected</span>
                    <button
                      className="btn btn-ghost btn-xs"
                      onClick={() => setSelection(rows.map((r) => r.task.id))}
                    >
                      select all visible
                    </button>
                    <button className="btn btn-ghost btn-xs" onClick={() => setSelection([])}>
                      clear
                    </button>
                    <span className="mx-1 h-4 w-px bg-ink-200 dark:bg-ink-700" />
                    {STATUS_ORDER.map((s) => (
                      <button
                        key={s}
                        className={clsx("chip", STATUS_META[s].chip)}
                        disabled={!selection.length}
                        onClick={() => {
                          if (!projectId) return;
                          dispatch({ type: "bulk/status", projectId, ids: selection, status: s });
                          toast(`${selection.length} items → ${STATUS_META[s].label}`, "success");
                        }}
                      >
                        {STATUS_META[s].icon} {STATUS_META[s].short}
                      </button>
                    ))}
                    <select
                      className="input w-auto py-1 text-xs"
                      defaultValue=""
                      disabled={!selection.length}
                      onChange={(e) => {
                        if (!projectId || !e.target.value) return;
                        dispatch({
                          type: "bulk/priority",
                          projectId,
                          ids: selection,
                          priority: e.target.value as never,
                        });
                        e.target.value = "";
                      }}
                    >
                      <option value="">set priority…</option>
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {PRIORITY_META[p].label}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="assign to…"
                      className="input w-32 py-1 text-xs"
                      disabled={!selection.length}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter" || !projectId) return;
                        const v = (e.target as HTMLInputElement).value.trim();
                        dispatch({ type: "bulk/assignee", projectId, ids: selection, assignee: v });
                        (e.target as HTMLInputElement).value = "";
                        toast(`Assigned ${selection.length} items`, "success");
                      }}
                    />
                    <button
                      className="btn btn-danger btn-xs ml-auto"
                      disabled={!selection.length}
                      onClick={() => {
                        if (!projectId) return;
                        dispatch({ type: "bulk/delete", projectId, ids: selection });
                        toast(`${selection.length} items deleted — Ctrl+Z to undo`, "info");
                        setSelection([]);
                      }}
                    >
                      Delete selected
                    </button>
                  </div>
                )}
              </div>

              {/* list */}
              <div className="min-h-0 flex-1 overflow-y-auto">
                {rows.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <p className="text-sm text-ink-500 dark:text-ink-400">
                      {tasks.length === 0
                        ? "This project has no items yet."
                        : "No item matches the current filters."}
                    </p>
                    <div className="mt-3 flex justify-center gap-2">
                      {tasks.length === 0 ? (
                        <>
                          <button className="btn btn-primary btn-xs" onClick={() => quickRef.current?.focus()}>
                            Add first item
                          </button>
                          <button
                            className="btn btn-default btn-xs"
                            onClick={() => {
                              setBulkParent(null);
                              setDialog("bulk");
                            }}
                          >
                            Use a template
                          </button>
                        </>
                      ) : (
                        <button className="btn btn-default btn-xs" onClick={() => setFilter(emptyFilter())}>
                          Reset filters
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {filterOn && (
                      <div className="border-b border-ink-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900 dark:border-ink-800 dark:bg-amber-500/10 dark:text-amber-300">
                        Filter active — showing {rows.length} of {tasks.length} rows. Collapsing is
                        ignored while filtering.
                      </div>
                    )}
                    {rows.map((row) => (
                      <TaskRow
                        key={row.task.id}
                        row={row}
                        handlers={handlers}
                        selected={selection.includes(row.task.id)}
                        selectionMode={selectionMode}
                        compact={state.settings.compactRows}
                        showIds={state.settings.showIds}
                        isActive={openTaskId === row.task.id}
                      />
                    ))}
                    <div className="px-3 py-4">
                      <button
                        className="btn btn-default btn-xs"
                        onClick={() => quickRef.current?.focus()}
                      >
                        ＋ Add item
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {openTaskId && (
              <div className="hidden w-[380px] shrink-0 md:block">
                <TaskDetail
                  taskId={openTaskId}
                  onClose={() => setOpenTaskId(null)}
                  onOpenTask={(id) => setOpenTaskId(id)}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* mobile detail as a sheet */}
      {openTaskId && (
        <div className="fixed inset-0 z-40 bg-ink-900/40 md:hidden" onClick={() => setOpenTaskId(null)}>
          <div className="absolute inset-x-0 bottom-0 top-10" onClick={(e) => e.stopPropagation()}>
            <TaskDetail
              taskId={openTaskId}
              onClose={() => setOpenTaskId(null)}
              onOpenTask={(id) => setOpenTaskId(id)}
            />
          </div>
        </div>
      )}

      <NewProjectDialog open={dialog === "new-project"} onClose={() => setDialog(null)} />
      <ExportDialog open={dialog === "export"} onClose={() => setDialog(null)} project={activeProject} />
      <ShareDialog open={dialog === "share"} onClose={() => setDialog(null)} project={activeProject} />
      <SettingsDialog open={dialog === "settings"} onClose={() => setDialog(null)} />
      <BulkAddDialog open={dialog === "bulk"} onClose={() => setDialog(null)} parentId={bulkParent} />
      <ProjectMetaDialog open={dialog === "project-meta"} onClose={() => setDialog(null)} />

      <ConfirmDialog
        open={!!confirmDeleteTask}
        title="Delete this item?"
        message="The item and all of its sub-items will be removed. Ctrl+Z undoes it."
        onClose={() => setConfirmDeleteTask(null)}
        onConfirm={() => {
          if (projectId && confirmDeleteTask) {
            dispatch({ type: "task/delete", projectId, id: confirmDeleteTask });
            if (openTaskId === confirmDeleteTask) setOpenTaskId(null);
          }
        }}
      />
    </div>
  );
}

function ProjectMetaDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeProject, dispatch } = useStore();
  if (!activeProject) return null;
  const patch = (p: Partial<Project>) =>
    dispatch({ type: "project/update", id: activeProject.id, patch: p });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Project details"
      width="md"
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input value={activeProject.name} onChange={(e) => patch({ name: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea
            value={activeProject.description ?? ""}
            onChange={(e) => patch({ description: e.target.value })}
            rows={3}
            className="input resize-y"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Module / feature</label>
            <input value={activeProject.module ?? ""} onChange={(e) => patch({ module: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Environment</label>
            <input
              value={activeProject.environment ?? ""}
              onChange={(e) => patch({ environment: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Build / version</label>
            <input
              value={activeProject.buildVersion ?? ""}
              onChange={(e) => patch({ buildVersion: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Tester</label>
            <input value={activeProject.tester ?? ""} onChange={(e) => patch({ tester: e.target.value })} className="input" />
          </div>
        </div>
        <p className="text-[11px] text-ink-400">
          Created {formatDate(activeProject.createdAt)} · updated {formatDate(activeProject.updatedAt)} ·{" "}
          {activeProject.tasks.length} items
        </p>
      </div>
    </Modal>
  );
}

function EmptyProjects({
  onNew,
  count,
  onOpenSidebar,
}: {
  onNew: () => void;
  count: number;
  onOpenSidebar: () => void;
}) {
  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto p-6">
      <div className="max-w-xl text-center">
        <Logo size={56} className="mx-auto" />
        <h2 className="mt-4 font-display text-2xl font-semibold">
          {count ? "Pick a project to continue" : "Create your first project"}
        </h2>
        <p className="mt-1 text-xs uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
          {BRAND.tagline}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-ink-400">
          Name the project first, then build the checklist: parent sections with nested child items,
          statuses, comments, progress counts — all stored in this browser, so closing the tab loses
          nothing.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button className="btn btn-primary" onClick={onNew}>
            ＋ New project
          </button>
          {count > 0 && (
            <button className="btn btn-default lg:hidden" onClick={onOpenSidebar}>
              Open project list
            </button>
          )}
        </div>
        <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">
          {[
            ["🌳 Parent → child items", "Unlimited nesting; parents roll up their children's progress."],
            ["💬 Comments", "Record why an item is not complete, with author and timestamp."],
            ["📊 Live counts", "Done, remaining, pass, fail, blocked, skipped — per project and per branch."],
            ["⬇ Export", "Markdown, TXT, Word, Excel, CSV, HTML, JSON — plus print to PDF."],
            ["🔗 Share", "The entire checklist packs into a link. No server involved."],
            ["💾 Never lose data", "localStorage + sessionStorage + cookie mirror, saved as you type."],
          ].map(([t, d]) => (
            <div key={t} className="card p-3">
              <div className="text-sm font-semibold">{t}</div>
              <p className="mt-0.5 text-[11px] text-ink-500 dark:text-ink-400">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
