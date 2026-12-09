"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type { AppState, Comment, Project, Settings, Task, TaskStatus } from "./types";
import { STATUS_META } from "./types";
import { nowIso, uid } from "./id";
import { childrenOf, descendants, depthOf, nextOrder } from "./tree";
import { DEFAULT_SETTINGS, emptyState, loadState, newProject, saveState } from "./storage";

/* ------------------------------------------------------------------ */
/* actions                                                             */
/* ------------------------------------------------------------------ */

export type Action =
  | { type: "hydrate"; state: AppState }
  | { type: "project/create"; project: Project }
  | { type: "project/update"; id: string; patch: Partial<Project> }
  | { type: "project/delete"; id: string }
  | { type: "project/duplicate"; id: string }
  | { type: "project/select"; id: string | null }
  | { type: "project/import"; project: Project }
  | { type: "project/reorder"; id: string; dir: -1 | 1 }
  | { type: "tasks/add"; projectId: string; parentId: string | null; titles: string[] }
  | { type: "tasks/append"; projectId: string; tasks: Task[] }
  | { type: "task/update"; projectId: string; id: string; patch: Partial<Task> }
  | { type: "task/status"; projectId: string; id: string; status: TaskStatus; cascade?: boolean }
  | { type: "task/delete"; projectId: string; id: string }
  | { type: "task/move"; projectId: string; id: string; dir: -1 | 1 }
  | { type: "task/indent"; projectId: string; id: string }
  | { type: "task/outdent"; projectId: string; id: string }
  | { type: "task/duplicate"; projectId: string; id: string }
  | { type: "task/toggleCollapse"; projectId: string; id: string }
  | { type: "task/collapseAll"; projectId: string; collapsed: boolean }
  | { type: "comment/add"; projectId: string; taskId: string; comment: Comment }
  | { type: "comment/update"; projectId: string; taskId: string; id: string; text: string }
  | { type: "comment/delete"; projectId: string; taskId: string; id: string }
  | { type: "bulk/status"; projectId: string; ids: string[]; status: TaskStatus }
  | { type: "bulk/delete"; projectId: string; ids: string[] }
  | { type: "bulk/priority"; projectId: string; ids: string[]; priority: Task["priority"] }
  | { type: "bulk/assignee"; projectId: string; ids: string[]; assignee: string }
  | { type: "settings/update"; patch: Partial<Settings> }
  | { type: "state/replace"; state: AppState }
  | { type: "state/reset" };

const UNDOABLE = new Set<Action["type"]>([
  "project/create",
  "project/update",
  "project/delete",
  "project/duplicate",
  "project/import",
  "project/reorder",
  "tasks/add",
  "tasks/append",
  "task/update",
  "task/status",
  "task/delete",
  "task/move",
  "task/indent",
  "task/outdent",
  "task/duplicate",
  "comment/add",
  "comment/update",
  "comment/delete",
  "bulk/status",
  "bulk/delete",
  "bulk/priority",
  "bulk/assignee",
  "state/replace",
  "state/reset",
]);

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function touchProject(p: Project): Project {
  return { ...p, updatedAt: nowIso() };
}

function mapProject(state: AppState, id: string, fn: (p: Project) => Project): AppState {
  return {
    ...state,
    projects: state.projects.map((p) => (p.id === id ? touchProject(fn(p)) : p)),
  };
}

function mapTasks(state: AppState, projectId: string, fn: (tasks: Task[]) => Task[]): AppState {
  return mapProject(state, projectId, (p) => ({ ...p, tasks: fn(p.tasks) }));
}

function patchTask(tasks: Task[], id: string, patch: Partial<Task>): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: nowIso() } : t));
}

function makeTask(parentId: string | null, title: string, order: number): Task {
  const ts = nowIso();
  return {
    id: uid("tsk"),
    parentId,
    title: title.trim(),
    status: "pending",
    priority: "medium",
    assignee: "",
    tags: [],
    steps: "",
    expected: "",
    actual: "",
    ticket: "",
    dueDate: "",
    comments: [],
    collapsed: false,
    createdAt: ts,
    updatedAt: ts,
    order,
  };
}

/** roll a parent up to the weakest meaningful state of its children */
function rollUpParents(tasks: Task[], fromId: string | null, enabled: boolean): Task[] {
  if (!enabled) return tasks;
  let out = tasks;
  let cursor = fromId;
  const byId = new Map(out.map((t) => [t.id, t]));
  while (cursor) {
    const node = byId.get(cursor);
    if (!node) break;
    const parentId = node.parentId;
    if (!parentId) break;
    const kids = out.filter((t) => t.parentId === parentId);
    if (!kids.length) break;
    let next: TaskStatus;
    if (kids.some((k) => k.status === "fail")) next = "fail";
    else if (kids.some((k) => k.status === "blocked")) next = "blocked";
    else if (kids.every((k) => k.status === "skipped")) next = "skipped";
    else if (kids.every((k) => STATUS_META[k.status].done)) next = "pass";
    else if (kids.some((k) => k.status !== "pending")) next = "inprogress";
    else next = "pending";
    const parent = out.find((t) => t.id === parentId);
    if (parent && parent.status !== next) {
      out = patchTask(out, parentId, { status: next });
    }
    cursor = parentId;
  }
  return out;
}

function cloneSubtree(tasks: Task[], id: string, newParentId: string | null): Task[] {
  const created: Task[] = [];
  const walk = (srcId: string, parentId: string | null, order: number) => {
    const src = tasks.find((t) => t.id === srcId);
    if (!src) return;
    const copy: Task = {
      ...src,
      id: uid("tsk"),
      parentId,
      order,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      comments: src.comments.map((c) => ({ ...c, id: uid("cmt") })),
    };
    created.push(copy);
    childrenOf(tasks, srcId).forEach((child, i) => walk(child.id, copy.id, i));
  };
  walk(id, newParentId, nextOrder(tasks, newParentId));
  return created;
}

function resequence(tasks: Task[], parentId: string | null): Task[] {
  const kids = childrenOf(tasks, parentId);
  const orderMap = new Map(kids.map((k, i) => [k.id, i]));
  return tasks.map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t));
}

/* ------------------------------------------------------------------ */
/* reducer                                                             */
/* ------------------------------------------------------------------ */

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "hydrate":
    case "state/replace":
      return action.state;

    case "state/reset":
      return emptyState();

    case "project/create":
      return {
        ...state,
        projects: [...state.projects, action.project],
        activeProjectId: action.project.id,
      };

    case "project/import":
      return {
        ...state,
        projects: [...state.projects, action.project],
        activeProjectId: action.project.id,
      };

    case "project/update":
      return mapProject(state, action.id, (p) => ({ ...p, ...action.patch }));

    case "project/delete": {
      const projects = state.projects.filter((p) => p.id !== action.id);
      return {
        ...state,
        projects,
        activeProjectId:
          state.activeProjectId === action.id ? (projects[0]?.id ?? null) : state.activeProjectId,
      };
    }

    case "project/duplicate": {
      const src = state.projects.find((p) => p.id === action.id);
      if (!src) return state;
      const idMap = new Map<string, string>();
      src.tasks.forEach((t) => idMap.set(t.id, uid("tsk")));
      const copy: Project = {
        ...src,
        id: uid("prj"),
        name: `${src.name} (copy)`,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        tasks: src.tasks.map((t) => ({
          ...t,
          id: idMap.get(t.id)!,
          parentId: t.parentId ? (idMap.get(t.parentId) ?? null) : null,
          comments: t.comments.map((c) => ({ ...c, id: uid("cmt") })),
        })),
      };
      return { ...state, projects: [...state.projects, copy], activeProjectId: copy.id };
    }

    case "project/reorder": {
      const idx = state.projects.findIndex((p) => p.id === action.id);
      const target = idx + action.dir;
      if (idx < 0 || target < 0 || target >= state.projects.length) return state;
      const projects = [...state.projects];
      [projects[idx], projects[target]] = [projects[target], projects[idx]];
      return { ...state, projects };
    }

    case "project/select":
      return { ...state, activeProjectId: action.id };

    case "tasks/add":
      return mapTasks(state, action.projectId, (tasks) => {
        let out = [...tasks];
        let order = nextOrder(tasks, action.parentId);
        for (const title of action.titles) {
          if (!title.trim()) continue;
          out = [...out, makeTask(action.parentId, title, order++)];
        }
        if (action.parentId) {
          out = out.map((t) => (t.id === action.parentId ? { ...t, collapsed: false } : t));
          out = rollUpParents(out, out.find((t) => t.parentId === action.parentId)?.id ?? null, true);
        }
        return out;
      });

    case "tasks/append":
      return mapTasks(state, action.projectId, (tasks) => [...tasks, ...action.tasks]);

    case "task/update":
      return mapTasks(state, action.projectId, (tasks) => patchTask(tasks, action.id, action.patch));

    case "task/status":
      return mapTasks(state, action.projectId, (tasks) => {
        let out = patchTask(tasks, action.id, { status: action.status });
        if (action.cascade) {
          for (const d of descendants(tasks, action.id)) {
            out = patchTask(out, d.id, { status: action.status });
          }
        }
        return rollUpParents(out, action.id, state.settings.autoCompleteParents);
      });

    case "task/delete":
      return mapTasks(state, action.projectId, (tasks) => {
        const victim = tasks.find((t) => t.id === action.id);
        const kill = new Set([action.id, ...descendants(tasks, action.id).map((d) => d.id)]);
        let out = tasks.filter((t) => !kill.has(t.id));
        out = resequence(out, victim?.parentId ?? null);
        return rollUpParents(
          out,
          out.find((t) => t.parentId === (victim?.parentId ?? null))?.id ?? null,
          state.settings.autoCompleteParents,
        );
      });

    case "task/move":
      return mapTasks(state, action.projectId, (tasks) => {
        const task = tasks.find((t) => t.id === action.id);
        if (!task) return tasks;
        const sibs = childrenOf(tasks, task.parentId);
        const idx = sibs.findIndex((s) => s.id === task.id);
        const target = idx + action.dir;
        if (target < 0 || target >= sibs.length) return tasks;
        const reordered = [...sibs];
        [reordered[idx], reordered[target]] = [reordered[target], reordered[idx]];
        const orderMap = new Map(reordered.map((s, i) => [s.id, i]));
        return tasks.map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t));
      });

    case "task/indent":
      return mapTasks(state, action.projectId, (tasks) => {
        const task = tasks.find((t) => t.id === action.id);
        if (!task) return tasks;
        const sibs = childrenOf(tasks, task.parentId);
        const idx = sibs.findIndex((s) => s.id === task.id);
        if (idx <= 0) return tasks;
        const newParent = sibs[idx - 1];
        if (depthOf(tasks, newParent.id) >= 6) return tasks;
        let out = patchTask(tasks, task.id, {
          parentId: newParent.id,
          order: nextOrder(tasks, newParent.id),
        });
        out = out.map((t) => (t.id === newParent.id ? { ...t, collapsed: false } : t));
        out = resequence(out, task.parentId);
        return rollUpParents(out, task.id, state.settings.autoCompleteParents);
      });

    case "task/outdent":
      return mapTasks(state, action.projectId, (tasks) => {
        const task = tasks.find((t) => t.id === action.id);
        if (!task?.parentId) return tasks;
        const parent = tasks.find((t) => t.id === task.parentId);
        if (!parent) return tasks;
        const grandParentId = parent.parentId;
        let out = patchTask(tasks, task.id, {
          parentId: grandParentId,
          order: parent.order + 0.5,
        });
        out = resequence(out, grandParentId);
        out = resequence(out, parent.id);
        return rollUpParents(out, task.id, state.settings.autoCompleteParents);
      });

    case "task/duplicate":
      return mapTasks(state, action.projectId, (tasks) => {
        const src = tasks.find((t) => t.id === action.id);
        if (!src) return tasks;
        return [...tasks, ...cloneSubtree(tasks, action.id, src.parentId)];
      });

    case "task/toggleCollapse":
      return mapTasks(state, action.projectId, (tasks) =>
        tasks.map((t) => (t.id === action.id ? { ...t, collapsed: !t.collapsed } : t)),
      );

    case "task/collapseAll":
      return mapTasks(state, action.projectId, (tasks) =>
        tasks.map((t) => ({ ...t, collapsed: action.collapsed })),
      );

    case "comment/add":
      return mapTasks(state, action.projectId, (tasks) =>
        tasks.map((t) =>
          t.id === action.taskId
            ? { ...t, comments: [...t.comments, action.comment], updatedAt: nowIso() }
            : t,
        ),
      );

    case "comment/update":
      return mapTasks(state, action.projectId, (tasks) =>
        tasks.map((t) =>
          t.id === action.taskId
            ? {
                ...t,
                comments: t.comments.map((c) =>
                  c.id === action.id ? { ...c, text: action.text } : c,
                ),
                updatedAt: nowIso(),
              }
            : t,
        ),
      );

    case "comment/delete":
      return mapTasks(state, action.projectId, (tasks) =>
        tasks.map((t) =>
          t.id === action.taskId
            ? {
                ...t,
                comments: t.comments.filter((c) => c.id !== action.id),
                updatedAt: nowIso(),
              }
            : t,
        ),
      );

    case "bulk/status":
      return mapTasks(state, action.projectId, (tasks) => {
        let out = tasks;
        for (const id of action.ids) out = patchTask(out, id, { status: action.status });
        for (const id of action.ids)
          out = rollUpParents(out, id, state.settings.autoCompleteParents);
        return out;
      });

    case "bulk/priority":
      return mapTasks(state, action.projectId, (tasks) => {
        let out = tasks;
        for (const id of action.ids) out = patchTask(out, id, { priority: action.priority });
        return out;
      });

    case "bulk/assignee":
      return mapTasks(state, action.projectId, (tasks) => {
        let out = tasks;
        for (const id of action.ids) out = patchTask(out, id, { assignee: action.assignee });
        return out;
      });

    case "bulk/delete":
      return mapTasks(state, action.projectId, (tasks) => {
        const kill = new Set<string>();
        for (const id of action.ids) {
          kill.add(id);
          descendants(tasks, id).forEach((d) => kill.add(d.id));
        }
        return tasks.filter((t) => !kill.has(t.id));
      });

    case "settings/update":
      return { ...state, settings: { ...state.settings, ...action.patch } };

    default:
      return state;
  }
}

/* ------------------------------------------------------------------ */
/* history wrapper                                                     */
/* ------------------------------------------------------------------ */

interface History {
  past: AppState[];
  present: AppState;
  future: AppState[];
}

type HistoryAction = Action | { type: "history/undo" } | { type: "history/redo" };

const LIMIT = 60;

function historyReducer(h: History, action: HistoryAction): History {
  if (action.type === "history/undo") {
    if (!h.past.length) return h;
    const prev = h.past[h.past.length - 1];
    return {
      past: h.past.slice(0, -1),
      present: prev,
      future: [h.present, ...h.future].slice(0, LIMIT),
    };
  }
  if (action.type === "history/redo") {
    if (!h.future.length) return h;
    const next = h.future[0];
    return {
      past: [...h.past, h.present].slice(-LIMIT),
      present: next,
      future: h.future.slice(1),
    };
  }
  const next = reducer(h.present, action as Action);
  if (next === h.present) return h;
  if (action.type === "hydrate") return { past: [], present: next, future: [] };
  if (!UNDOABLE.has(action.type as Action["type"])) {
    return { ...h, present: next };
  }
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [] };
}

/* ------------------------------------------------------------------ */
/* context                                                             */
/* ------------------------------------------------------------------ */

interface Ctx {
  state: AppState;
  dispatch: (a: HistoryAction) => void;
  activeProject: Project | null;
  ready: boolean;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  toast: (msg: string, kind?: "info" | "error" | "success") => void;
  toasts: { id: string; msg: string; kind: string }[];
  dismissToast: (id: string) => void;
  savedAt: string | null;
}

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [h, dispatch] = useReducer(historyReducer, {
    past: [],
    present: emptyState(),
    future: [],
  });
  const [ready, setReady] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ id: string; msg: string; kind: string }[]>([]);
  const firstRun = useRef(true);

  // hydrate once on the client
  useEffect(() => {
    const loaded = loadState();
    dispatch({ type: "hydrate", state: loaded });
    setReady(true);
  }, []);

  // persist on every change (debounced)
  useEffect(() => {
    if (!ready) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const id = window.setTimeout(() => {
      saveState(h.present);
      setSavedAt(nowIso());
    }, 250);
    return () => window.clearTimeout(id);
  }, [h.present, ready]);

  // flush before the tab goes away
  useEffect(() => {
    if (!ready) return;
    const flush = () => saveState(h.present);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [h.present, ready]);

  // theme
  useEffect(() => {
    if (typeof document === "undefined") return;
    const theme = h.present.settings.theme;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [h.present.settings.theme]);

  const toast = useCallback((msg: string, kind: "info" | "error" | "success" = "info") => {
    const id = uid("tst");
    setToasts((t) => [...t, { id, msg, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const activeProject = useMemo(
    () => h.present.projects.find((p) => p.id === h.present.activeProjectId) ?? null,
    [h.present],
  );

  const value: Ctx = {
    state: h.present,
    dispatch,
    activeProject,
    ready,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
    undo: () => dispatch({ type: "history/undo" }),
    redo: () => dispatch({ type: "history/redo" }),
    toast,
    toasts,
    dismissToast,
    savedAt,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export { newProject, DEFAULT_SETTINGS };
