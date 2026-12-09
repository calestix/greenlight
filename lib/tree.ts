import type { Priority, Project, Task, TaskStatus } from "./types";
import { STATUS_META } from "./types";

export interface TreeNode {
  task: Task;
  depth: number;
  children: TreeNode[];
}

export interface FlatRow {
  task: Task;
  depth: number;
  hasChildren: boolean;
  /** 1-based outline number, e.g. "2.3.1" */
  path: string;
  stats: Stats;
}

export interface Stats {
  total: number;
  leaf: number;
  done: number;
  remaining: number;
  pass: number;
  fail: number;
  blocked: number;
  skipped: number;
  pending: number;
  inprogress: number;
  percent: number;
  comments: number;
}

export function emptyStats(): Stats {
  return {
    total: 0,
    leaf: 0,
    done: 0,
    remaining: 0,
    pass: 0,
    fail: 0,
    blocked: 0,
    skipped: 0,
    pending: 0,
    inprogress: 0,
    percent: 0,
    comments: 0,
  };
}

export function childrenOf(tasks: Task[], parentId: string | null): Task[] {
  return tasks
    .filter((t) => t.parentId === parentId)
    .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export function buildTree(tasks: Task[], parentId: string | null = null, depth = 0): TreeNode[] {
  return childrenOf(tasks, parentId).map((task) => ({
    task,
    depth,
    children: buildTree(tasks, task.id, depth + 1),
  }));
}

export function descendants(tasks: Task[], id: string): Task[] {
  const out: Task[] = [];
  const walk = (pid: string) => {
    for (const t of childrenOf(tasks, pid)) {
      out.push(t);
      walk(t.id);
    }
  };
  walk(id);
  return out;
}

export function ancestors(tasks: Task[], id: string): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out: Task[] = [];
  let cur = byId.get(id);
  while (cur?.parentId) {
    const parent = byId.get(cur.parentId);
    if (!parent) break;
    out.push(parent);
    cur = parent;
  }
  return out;
}

export function depthOf(tasks: Task[], id: string): number {
  return ancestors(tasks, id).length;
}

/** Stats for a set of tasks. Progress is measured on leaf tasks only, because a
 *  parent is just a grouping of its children. If a node has no children it is
 *  its own leaf. */
export function statsFor(tasks: Task[], scope: Task[]): Stats {
  const s = emptyStats();
  const hasChild = new Set(tasks.filter((t) => t.parentId).map((t) => t.parentId as string));
  for (const t of scope) {
    s.total += 1;
    s.comments += t.comments.length;
    const isLeaf = !hasChild.has(t.id);
    if (isLeaf) {
      s.leaf += 1;
      if (STATUS_META[t.status].done) s.done += 1;
    }
    switch (t.status) {
      case "pass":
        s.pass += 1;
        break;
      case "fail":
        s.fail += 1;
        break;
      case "blocked":
        s.blocked += 1;
        break;
      case "skipped":
        s.skipped += 1;
        break;
      case "inprogress":
        s.inprogress += 1;
        break;
      default:
        s.pending += 1;
    }
  }
  s.remaining = Math.max(0, s.leaf - s.done);
  s.percent = s.leaf ? Math.round((s.done / s.leaf) * 100) : 0;
  return s;
}

export function projectStats(project: Project): Stats {
  return statsFor(project.tasks, project.tasks);
}

export function subtreeStats(tasks: Task[], id: string): Stats {
  const kids = descendants(tasks, id);
  const self = tasks.find((t) => t.id === id);
  return statsFor(tasks, kids.length ? kids : self ? [self] : []);
}

export interface FilterSpec {
  query: string;
  statuses: TaskStatus[];
  priorities: Priority[];
  assignee: string;
  tag: string;
  onlyComments: boolean;
  onlyOverdue: boolean;
}

export function emptyFilter(): FilterSpec {
  return {
    query: "",
    statuses: [],
    priorities: [],
    assignee: "",
    tag: "",
    onlyComments: false,
    onlyOverdue: false,
  };
}

export function filterIsActive(f: FilterSpec): boolean {
  return (
    !!f.query.trim() ||
    f.statuses.length > 0 ||
    f.priorities.length > 0 ||
    !!f.assignee ||
    !!f.tag ||
    f.onlyComments ||
    f.onlyOverdue
  );
}

function matches(task: Task, f: FilterSpec): boolean {
  const q = f.query.trim().toLowerCase();
  if (q) {
    const haystack = [
      task.title,
      task.steps,
      task.expected,
      task.actual,
      task.ticket,
      task.assignee,
      task.tags.join(" "),
      task.comments.map((c) => c.text).join(" "),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  if (f.statuses.length && !f.statuses.includes(task.status)) return false;
  if (f.priorities.length && !f.priorities.includes(task.priority)) return false;
  if (f.assignee && (task.assignee ?? "") !== f.assignee) return false;
  if (f.tag && !task.tags.includes(f.tag)) return false;
  if (f.onlyComments && task.comments.length === 0) return false;
  if (f.onlyOverdue) {
    if (!task.dueDate) return false;
    const due = new Date(task.dueDate).getTime();
    if (Number.isNaN(due)) return false;
    if (due >= Date.now() || STATUS_META[task.status].done) return false;
  }
  return true;
}

/**
 * Flatten the tree into rows for rendering.
 * - collapsed parents hide their subtree (unless a filter is active)
 * - with a filter active, a task is kept when it matches or has a matching
 *   descendant, so context is never lost
 */
export function flatten(
  tasks: Task[],
  filter: FilterSpec,
  opts: { respectCollapse?: boolean } = {},
): FlatRow[] {
  const active = filterIsActive(filter);
  const respectCollapse = opts.respectCollapse ?? true;
  const keep = new Set<string>();

  if (active) {
    const hits = tasks.filter((t) => matches(t, filter));
    for (const h of hits) {
      keep.add(h.id);
      for (const a of ancestors(tasks, h.id)) keep.add(a.id);
      for (const d of descendants(tasks, h.id)) keep.add(d.id);
    }
  }

  const rows: FlatRow[] = [];
  const walk = (parentId: string | null, depth: number, prefix: string) => {
    const kids = childrenOf(tasks, parentId);
    let n = 0;
    for (const task of kids) {
      if (active && !keep.has(task.id)) continue;
      n += 1;
      const path = prefix ? `${prefix}.${n}` : String(n);
      const hasChildren = tasks.some((t) => t.parentId === task.id);
      rows.push({
        task,
        depth,
        hasChildren,
        path,
        stats: hasChildren ? subtreeStats(tasks, task.id) : statsFor(tasks, [task]),
      });
      const collapsed = respectCollapse && !active && task.collapsed;
      if (hasChildren && !collapsed) walk(task.id, depth + 1, path);
    }
  };
  walk(null, 0, "");
  return rows;
}

export function allAssignees(tasks: Task[]): string[] {
  return Array.from(new Set(tasks.map((t) => t.assignee?.trim()).filter(Boolean) as string[])).sort();
}

export function allTags(tasks: Task[]): string[] {
  return Array.from(new Set(tasks.flatMap((t) => t.tags))).sort();
}

export function nextOrder(tasks: Task[], parentId: string | null): number {
  const kids = childrenOf(tasks, parentId);
  return kids.length ? Math.max(...kids.map((k) => k.order)) + 1 : 0;
}

export function isOverdue(task: Task): boolean {
  if (!task.dueDate || STATUS_META[task.status].done) return false;
  const d = new Date(task.dueDate).getTime();
  return !Number.isNaN(d) && d < Date.now();
}
