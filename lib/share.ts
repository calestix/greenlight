"use client";

import LZString from "lz-string";
import type { Project, Task } from "./types";
import { uid, nowIso } from "./id";

export interface ShareOptions {
  includeComments: boolean;
  includeDetails: boolean;
  includeStatus: boolean;
  includeAssignee: boolean;
}

export const DEFAULT_SHARE_OPTIONS: ShareOptions = {
  includeComments: true,
  includeDetails: true,
  includeStatus: true,
  includeAssignee: true,
};

/** keys are shortened so the URL stays small */
interface PackedTask {
  i: string;
  p: string | null;
  t: string;
  s?: string;
  r?: string;
  a?: string;
  g?: string[];
  k?: string;
  e?: string;
  c?: string;
  x?: string;
  d?: string;
  o: number;
  m?: [string, string, string][];
}

interface PackedProject {
  v: 1;
  n: string;
  d?: string;
  mo?: string;
  en?: string;
  bv?: string;
  ts?: string;
  ca?: string;
  t: PackedTask[];
}

export function packProject(project: Project, opts: ShareOptions): string {
  const packed: PackedProject = {
    v: 1,
    n: project.name,
    d: project.description || undefined,
    mo: project.module || undefined,
    en: project.environment || undefined,
    bv: project.buildVersion || undefined,
    ts: project.tester || undefined,
    ca: project.createdAt,
    t: project.tasks.map((t) => ({
      i: t.id,
      p: t.parentId,
      t: t.title,
      s: opts.includeStatus ? t.status : undefined,
      r: t.priority !== "medium" ? t.priority : undefined,
      a: opts.includeAssignee ? t.assignee || undefined : undefined,
      g: t.tags.length ? t.tags : undefined,
      k: opts.includeDetails ? t.steps || undefined : undefined,
      e: opts.includeDetails ? t.expected || undefined : undefined,
      c: opts.includeDetails ? t.actual || undefined : undefined,
      x: opts.includeDetails ? t.ticket || undefined : undefined,
      d: t.dueDate || undefined,
      o: t.order,
      m: opts.includeComments && t.comments.length
        ? t.comments.map((c) => [c.author ?? "", c.text, c.createdAt] as [string, string, string])
        : undefined,
    })),
  };
  return LZString.compressToEncodedURIComponent(JSON.stringify(packed));
}

export function unpackProject(code: string): Project | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(code);
    if (!json) return null;
    const p = JSON.parse(json) as PackedProject;
    if (!p || !Array.isArray(p.t)) return null;
    const tasks: Task[] = p.t.map((t, i) => ({
      id: t.i || uid("tsk"),
      parentId: t.p ?? null,
      title: t.t ?? "",
      status: (t.s as Task["status"]) ?? "pending",
      priority: (t.r as Task["priority"]) ?? "medium",
      assignee: t.a ?? "",
      tags: t.g ?? [],
      steps: t.k ?? "",
      expected: t.e ?? "",
      actual: t.c ?? "",
      ticket: t.x ?? "",
      dueDate: t.d ?? "",
      comments: (t.m ?? []).map(([author, text, createdAt]) => ({
        id: uid("cmt"),
        author,
        text,
        createdAt,
      })),
      collapsed: false,
      createdAt: p.ca ?? nowIso(),
      updatedAt: p.ca ?? nowIso(),
      order: typeof t.o === "number" ? t.o : i,
    }));
    return {
      id: uid("prj"),
      name: p.n || "Shared checklist",
      description: p.d ?? "",
      module: p.mo ?? "",
      environment: p.en ?? "",
      buildVersion: p.bv ?? "",
      tester: p.ts ?? "",
      tasks,
      createdAt: p.ca ?? nowIso(),
      updatedAt: nowIso(),
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(project: Project, opts: ShareOptions): string {
  const code = packProject(project, opts);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/share#d=${code}`;
}

export function readShareCode(): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const fromHash = params.get("d");
  if (fromHash) return fromHash;
  const search = new URLSearchParams(window.location.search);
  return search.get("d");
}

export async function nativeShare(title: string, text: string, url?: string): Promise<boolean> {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (!nav.share) return false;
  try {
    await nav.share({ title, text, url });
    return true;
  } catch {
    return false;
  }
}

export function mailtoLink(subject: string, body: string): string {
  const MAX = 1800;
  const trimmed = body.length > MAX ? `${body.slice(0, MAX)}\n\n…(truncated)` : body;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(trimmed)}`;
}

export function whatsappLink(text: string): string {
  const MAX = 1800;
  const trimmed = text.length > MAX ? `${text.slice(0, MAX)}\n…(truncated)` : text;
  return `https://wa.me/?text=${encodeURIComponent(trimmed)}`;
}
