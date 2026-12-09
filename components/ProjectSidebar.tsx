"use client";

import clsx from "clsx";
import { useMemo, useRef, useState } from "react";
import { useStore, newProject } from "@/lib/store";
import { projectStats } from "@/lib/tree";
import { formatDate } from "@/lib/id";
import { TEMPLATES, templateToTasks } from "@/lib/templates";
import { storageFootprint } from "@/lib/storage";
import { saveBlob } from "@/lib/export";
import { Wordmark } from "./Brand";
import { ConfirmDialog, Modal } from "./Modal";
import { ProgressBar } from "./Stats";
import type { Project } from "@/lib/types";

export function NewProjectDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { dispatch, toast } = useStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [module, setModule] = useState("");
  const [environment, setEnvironment] = useState("");
  const [buildVersion, setBuildVersion] = useState("");
  const [tester, setTester] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const reset = () => {
    setName("");
    setDescription("");
    setModule("");
    setEnvironment("");
    setBuildVersion("");
    setTester("");
    setPicked([]);
  };

  const create = () => {
    if (!name.trim()) return;
    const project = newProject(name, { description, module, environment, buildVersion, tester });
    const tasks = picked.flatMap((id) => {
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) return [];
      const root = templateToTasks([{ title: tpl.name, children: tpl.items }]);
      return root;
    });
    project.tasks = tasks.map((t, i) => ({ ...t, order: t.parentId ? t.order : i }));
    dispatch({ type: "project/create", project });
    toast(`Project “${project.name}” created`, "success");
    reset();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Create a new project"
      subtitle="Step 1 — name the project. Step 2 — optionally start from ready-made checklists."
      width="lg"
      footer={
        <>
          <button
            className="btn btn-default"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            Cancel
          </button>
          <button className="btn btn-primary" onClick={create} disabled={!name.trim()}>
            Create project
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="np-name">
            Project name *
          </label>
          <input
            id="np-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && create()}
            placeholder="e.g. Payments release 4.2 — QA"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="np-desc">
            Description
          </label>
          <textarea
            id="np-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Scope, goal, what is being tested…"
            className="input resize-y"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Module / feature</label>
            <input value={module} onChange={(e) => setModule(e.target.value)} className="input" placeholder="Checkout" />
          </div>
          <div>
            <label className="label">Environment</label>
            <input
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
              className="input"
              placeholder="Staging / Chrome 131 / Android 14"
            />
          </div>
          <div>
            <label className="label">Build / version</label>
            <input
              value={buildVersion}
              onChange={(e) => setBuildVersion(e.target.value)}
              className="input"
              placeholder="v4.2.0-rc3"
            />
          </div>
          <div>
            <label className="label">Tester</label>
            <input value={tester} onChange={(e) => setTester(e.target.value)} className="input" placeholder="Your name" />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">Start from templates (optional)</span>
            {picked.length > 0 && (
              <button className="btn btn-ghost btn-xs" onClick={() => setPicked([])}>
                clear {picked.length}
              </button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {TEMPLATES.map((t) => {
              const on = picked.includes(t.id);
              const count = templateToTasks(t.items).length;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t.id) : [...p, t.id]))}
                  className={clsx(
                    "rounded-lg border p-2.5 text-left transition",
                    on
                      ? "border-ink-900 bg-ink-50 dark:border-white dark:bg-ink-800"
                      : "border-ink-200 hover:border-ink-400 dark:border-ink-700 dark:hover:border-ink-500",
                  )}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <span>{t.icon}</span>
                    {t.name}
                    {on && <span className="ml-auto text-xs">✓</span>}
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-500 dark:text-ink-400">{t.blurb}</p>
                  <p className="mt-1 text-[10px] text-ink-400">{count} items</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function ProjectSidebar({
  open,
  onClose,
  onNewProject,
}: {
  open: boolean;
  onClose: () => void;
  onNewProject: () => void;
}) {
  const { state, dispatch, toast } = useStore();
  const [query, setQuery] = useState("");
  const [toDelete, setToDelete] = useState<Project | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.projects.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q) ||
        (p.module ?? "").toLowerCase().includes(q),
    );
  }, [state.projects, query]);

  const importJson = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const incoming: Project[] = data.project
        ? [data.project]
        : Array.isArray(data.projects)
          ? data.projects
          : Array.isArray(data)
            ? data
            : [];
      if (!incoming.length) throw new Error("no projects found");
      for (const p of incoming) {
        const proj = newProject(p.name ?? "Imported", { ...p });
        dispatch({ type: "project/import", project: { ...proj, id: proj.id } });
      }
      toast(`Imported ${incoming.length} project(s)`, "success");
    } catch (err) {
      toast(`Import failed: ${(err as Error).message}`, "error");
    }
  };

  const footprint = storageFootprint();

  return (
    <>
      <div
        className={clsx(
          "no-print fixed inset-0 z-30 bg-ink-900/40 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />
      <aside
        className={clsx(
          "no-print fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-ink-200 bg-white transition-transform dark:border-ink-800 dark:bg-ink-900 lg:static lg:z-auto lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-2 border-b border-ink-200 px-4 py-3 dark:border-ink-800">
          <Wordmark size="md" withTagline className="min-w-0 flex-1" />
          <button className="btn btn-ghost btn-xs lg:hidden" onClick={onClose} aria-label="Close sidebar">
            ✕
          </button>
        </div>

        <div className="space-y-2 border-b border-ink-200 px-3 py-3 dark:border-ink-800">
          <button className="btn btn-primary w-full" onClick={onNewProject}>
            ＋ New project
          </button>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects…"
            className="input py-1 text-xs"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {filtered.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-ink-400">
              {state.projects.length ? "No project matches." : "No projects yet. Create one to begin."}
            </p>
          )}
          <ul className="space-y-1">
            {filtered.map((p, idx) => {
              const s = projectStats(p);
              const active = p.id === state.activeProjectId;
              return (
                <li key={p.id}>
                  <div
                    className={clsx(
                      "group rounded-lg border px-2.5 py-2 transition",
                      active
                        ? "border-ink-900 bg-ink-50 dark:border-white/70 dark:bg-ink-800"
                        : "border-transparent hover:border-ink-200 hover:bg-ink-50 dark:hover:border-ink-700 dark:hover:bg-ink-800/60",
                    )}
                  >
                    {renaming === p.id ? (
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => {
                          if (renameDraft.trim())
                            dispatch({ type: "project/update", id: p.id, patch: { name: renameDraft.trim() } });
                          setRenaming(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                          if (e.key === "Escape") setRenaming(null);
                        }}
                        className="input py-0.5 text-xs"
                      />
                    ) : (
                      <button
                        onClick={() => {
                          dispatch({ type: "project/select", id: p.id });
                          onClose();
                        }}
                        onDoubleClick={() => {
                          setRenaming(p.id);
                          setRenameDraft(p.name);
                        }}
                        className="block w-full truncate text-left text-sm font-semibold"
                        title={p.name}
                      >
                        {p.name}
                      </button>
                    )}
                    <div className="mt-1 flex items-center gap-2">
                      <ProgressBar percent={s.percent} className="h-1.5" />
                      <span className="shrink-0 text-[10px] font-semibold text-ink-500 dark:text-ink-400">
                        {s.done}/{s.leaf}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-ink-400">
                      <span>{formatDate(p.updatedAt)}</span>
                      <span className="flex gap-1.5">
                        {s.fail > 0 && <span className="text-rose-500">✕{s.fail}</span>}
                        {s.blocked > 0 && <span className="text-amber-500">⊘{s.blocked}</span>}
                        {s.comments > 0 && <span>💬{s.comments}</span>}
                      </span>
                    </div>
                    <div className="mt-1 flex gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <button
                        className="btn btn-ghost btn-xs"
                        title="Rename"
                        onClick={() => {
                          setRenaming(p.id);
                          setRenameDraft(p.name);
                        }}
                      >
                        ✎
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        title="Duplicate"
                        onClick={() => dispatch({ type: "project/duplicate", id: p.id })}
                      >
                        ⧉
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        title="Move up"
                        disabled={idx === 0}
                        onClick={() => dispatch({ type: "project/reorder", id: p.id, dir: -1 })}
                      >
                        ↑
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        title="Move down"
                        disabled={idx === filtered.length - 1}
                        onClick={() => dispatch({ type: "project/reorder", id: p.id, dir: 1 })}
                      >
                        ↓
                      </button>
                      <button
                        className="btn btn-ghost btn-xs ml-auto hover:text-rose-500"
                        title="Delete project"
                        onClick={() => (state.settings.confirmDelete ? setToDelete(p) : dispatch({ type: "project/delete", id: p.id }))}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-2 border-t border-ink-200 px-3 py-3 dark:border-ink-800">
          <div className="flex gap-2">
            <button className="btn btn-default btn-xs flex-1" onClick={() => fileRef.current?.click()}>
              ⬆ Import JSON
            </button>
            <button
              className="btn btn-default btn-xs flex-1"
              onClick={() => {
                const blob = new Blob(
                  [JSON.stringify({ kind: "greenlight/backup", ...state }, null, 2)],
                  { type: "application/json" },
                );
                saveBlob(blob, `greenlight-backup-${new Date().toISOString().slice(0, 10)}.json`);
                toast("Backup downloaded", "success");
              }}
            >
              ⬇ Backup all
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importJson(f);
              e.target.value = "";
            }}
          />
          <p className="text-center text-[10px] text-ink-400">
            {state.projects.length} project(s) · {footprint.pretty} used
          </p>
        </div>
      </aside>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete project?"
        message={
          <>
            <b>{toDelete?.name}</b> and its {toDelete?.tasks.length ?? 0} items will be removed from
            this browser. You can undo this right after with <span className="kbd">Ctrl+Z</span>.
          </>
        }
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            dispatch({ type: "project/delete", id: toDelete.id });
            toast("Project deleted — Ctrl+Z to undo", "info");
          }
        }}
      />
    </>
  );
}
