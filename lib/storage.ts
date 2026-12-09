"use client";

import LZString from "lz-string";
import type { AppState, Project, Settings } from "./types";
import { nowIso, uid } from "./id";

export const STORAGE_KEY = "tester-checklist:v1";
export const COOKIE_KEY = "tcl_backup";
export const COOKIE_META_KEY = "tcl_meta";
export const STATE_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  defaultAuthor: "",
  autoCompleteParents: true,
  confirmDelete: true,
  compactRows: false,
  showIds: false,
};

export function emptyState(): AppState {
  return {
    version: STATE_VERSION,
    projects: [],
    activeProjectId: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function newProject(name: string, extra: Partial<Project> = {}): Project {
  const ts = nowIso();
  return {
    id: uid("prj"),
    name: name.trim() || "Untitled project",
    description: "",
    module: "",
    environment: "",
    buildVersion: "",
    tester: "",
    tasks: [],
    createdAt: ts,
    updatedAt: ts,
    archived: false,
    ...extra,
  };
}

/* ------------------------------------------------------------------ */
/* cookies                                                             */
/* ------------------------------------------------------------------ */

function setCookie(name: string, value: string, days = 365) {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* persist / load                                                      */
/* ------------------------------------------------------------------ */

/**
 * Data is written to three places so a tab crash, a cleared localStorage or a
 * browser that blocks localStorage still leaves something to recover from:
 *  1. localStorage  (primary, full JSON)
 *  2. sessionStorage (same tab crash recovery)
 *  3. a cookie      (compressed; only when it fits in ~3.5 KB)
 */
export function saveState(state: AppState) {
  if (typeof window === "undefined") return;
  const json = JSON.stringify(state);
  try {
    window.localStorage.setItem(STORAGE_KEY, json);
  } catch {
    /* quota or disabled — cookie fallback below still runs */
  }
  try {
    window.sessionStorage.setItem(STORAGE_KEY, json);
  } catch {
    /* ignore */
  }
  try {
    const packed = LZString.compressToEncodedURIComponent(json);
    if (packed.length < 3500) {
      setCookie(COOKIE_KEY, packed);
    }
    setCookie(
      COOKIE_META_KEY,
      LZString.compressToEncodedURIComponent(
        JSON.stringify({
          at: nowIso(),
          projects: state.projects.length,
          tasks: state.projects.reduce((n, p) => n + p.tasks.length, 0),
          active: state.activeProjectId,
        }),
      ),
    );
  } catch {
    /* ignore */
  }
}

function parse(json: string | null): AppState | null {
  if (!json) return null;
  try {
    const obj = JSON.parse(json);
    if (obj && Array.isArray(obj.projects)) return migrate(obj);
  } catch {
    /* ignore */
  }
  return null;
}

export function loadState(): AppState {
  if (typeof window === "undefined") return emptyState();
  const fromLocal = parse(window.localStorage.getItem(STORAGE_KEY));
  if (fromLocal) return fromLocal;

  const fromSession = parse(window.sessionStorage.getItem(STORAGE_KEY));
  if (fromSession) return fromSession;

  const cookie = getCookie(COOKIE_KEY);
  if (cookie) {
    const fromCookie = parse(LZString.decompressFromEncodedURIComponent(cookie));
    if (fromCookie) return fromCookie;
  }
  return emptyState();
}

function migrate(obj: any): AppState {
  const state: AppState = {
    version: STATE_VERSION,
    projects: (obj.projects ?? []).map((p: any) => ({
      ...newProject(p.name ?? "Untitled"),
      ...p,
      tasks: (p.tasks ?? []).map((t: any, i: number) => ({
        id: t.id ?? uid("tsk"),
        parentId: t.parentId ?? null,
        title: t.title ?? "",
        status: t.status ?? "pending",
        priority: t.priority ?? "medium",
        severity: t.severity,
        assignee: t.assignee ?? "",
        tags: Array.isArray(t.tags) ? t.tags : [],
        steps: t.steps ?? "",
        expected: t.expected ?? "",
        actual: t.actual ?? "",
        ticket: t.ticket ?? "",
        dueDate: t.dueDate ?? "",
        comments: Array.isArray(t.comments) ? t.comments : [],
        collapsed: !!t.collapsed,
        createdAt: t.createdAt ?? nowIso(),
        updatedAt: t.updatedAt ?? nowIso(),
        order: typeof t.order === "number" ? t.order : i,
      })),
    })),
    activeProjectId: obj.activeProjectId ?? null,
    settings: { ...DEFAULT_SETTINGS, ...(obj.settings ?? {}) },
  };
  if (state.activeProjectId && !state.projects.some((p) => p.id === state.activeProjectId)) {
    state.activeProjectId = state.projects[0]?.id ?? null;
  }
  return state;
}

export function storageFootprint(): { bytes: number; pretty: string } {
  if (typeof window === "undefined") return { bytes: 0, pretty: "0 B" };
  const raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
  const bytes = new Blob([raw]).size;
  const pretty =
    bytes > 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
      : bytes > 1024
        ? `${(bytes / 1024).toFixed(1)} KB`
        : `${bytes} B`;
  return { bytes, pretty };
}

export function clearAllStorage() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
  setCookie(COOKIE_KEY, "", -1);
  setCookie(COOKIE_META_KEY, "", -1);
}
