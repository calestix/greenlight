export type TaskStatus = "pending" | "inprogress" | "pass" | "fail" | "blocked" | "skipped";

export type Priority = "low" | "medium" | "high" | "critical";

export type Severity = "minor" | "major" | "critical" | "showstopper";

export interface Comment {
  id: string;
  text: string;
  author: string;
  createdAt: string;
  /** optional status snapshot at time of comment */
  statusAt?: TaskStatus;
}

export interface Task {
  id: string;
  parentId: string | null;
  title: string;
  status: TaskStatus;
  priority: Priority;
  severity?: Severity;
  assignee?: string;
  tags: string[];
  /** test steps / preconditions */
  steps?: string;
  expected?: string;
  actual?: string;
  /** bug / ticket reference */
  ticket?: string;
  dueDate?: string;
  comments: Comment[];
  collapsed?: boolean;
  createdAt: string;
  updatedAt: string;
  order: number;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  module?: string;
  environment?: string;
  buildVersion?: string;
  tester?: string;
  tasks: Task[];
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface AppState {
  version: number;
  projects: Project[];
  activeProjectId: string | null;
  settings: Settings;
}

export interface Settings {
  theme: "light" | "dark" | "system";
  defaultAuthor: string;
  autoCompleteParents: boolean;
  confirmDelete: boolean;
  compactRows: boolean;
  showIds: boolean;
}

export const STATUS_META: Record<
  TaskStatus,
  { label: string; short: string; icon: string; done: boolean; chip: string; dot: string }
> = {
  pending: {
    label: "Pending",
    short: "PEN",
    icon: "○",
    done: false,
    chip: "bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200",
    dot: "bg-ink-400",
  },
  inprogress: {
    label: "In Progress",
    short: "WIP",
    icon: "◐",
    done: false,
    chip: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
    dot: "bg-sky-500",
  },
  pass: {
    label: "Pass",
    short: "PASS",
    icon: "✓",
    done: true,
    chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  fail: {
    label: "Fail",
    short: "FAIL",
    icon: "✕",
    done: true,
    chip: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
    dot: "bg-rose-500",
  },
  blocked: {
    label: "Blocked",
    short: "BLK",
    icon: "⊘",
    done: false,
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  skipped: {
    label: "Skipped",
    short: "SKIP",
    icon: "–",
    done: true,
    chip: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
    dot: "bg-violet-500",
  },
};

export const STATUS_ORDER: TaskStatus[] = [
  "pending",
  "inprogress",
  "pass",
  "fail",
  "blocked",
  "skipped",
];

export const PRIORITY_META: Record<Priority, { label: string; chip: string; weight: number }> = {
  critical: {
    label: "Critical",
    chip: "bg-rose-600 text-white",
    weight: 4,
  },
  high: { label: "High", chip: "bg-orange-500 text-white", weight: 3 },
  medium: {
    label: "Medium",
    chip: "bg-ink-200 text-ink-800 dark:bg-ink-700 dark:text-ink-100",
    weight: 2,
  },
  low: {
    label: "Low",
    chip: "bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300",
    weight: 1,
  },
};

export const PRIORITIES: Priority[] = ["low", "medium", "high", "critical"];
export const SEVERITIES: Severity[] = ["minor", "major", "critical", "showstopper"];
