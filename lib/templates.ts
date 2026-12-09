import type { Priority, Task } from "./types";
import { nowIso, uid } from "./id";

export interface TemplateItem {
  title: string;
  priority?: Priority;
  children?: TemplateItem[];
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  blurb: string;
  icon: string;
  items: TemplateItem[];
}

export const TEMPLATES: ChecklistTemplate[] = [
  {
    id: "web-functional",
    name: "Web app — functional",
    blurb: "Auth, CRUD, forms, navigation, notifications.",
    icon: "🧪",
    items: [
      {
        title: "Authentication",
        priority: "critical",
        children: [
          { title: "Sign up with valid data", priority: "critical" },
          { title: "Sign up with existing email shows error", priority: "high" },
          { title: "Login with valid credentials", priority: "critical" },
          { title: "Login with wrong password shows error", priority: "high" },
          { title: "Forgot password email received", priority: "high" },
          { title: "Reset password link expires / single use", priority: "medium" },
          { title: "Logout clears session everywhere", priority: "high" },
          { title: "Session persists after refresh", priority: "medium" },
        ],
      },
      {
        title: "Forms & validation",
        priority: "high",
        children: [
          { title: "Required field errors appear inline", priority: "high" },
          { title: "Email / phone / date format validation", priority: "high" },
          { title: "Max length and special characters handled", priority: "medium" },
          { title: "Double submit does not create duplicates", priority: "high" },
          { title: "Unsaved-changes warning on navigate away", priority: "low" },
        ],
      },
      {
        title: "CRUD flows",
        priority: "critical",
        children: [
          { title: "Create record and verify in list", priority: "critical" },
          { title: "Edit record persists after reload", priority: "critical" },
          { title: "Delete asks for confirmation", priority: "high" },
          { title: "Pagination / sorting / filtering work together", priority: "medium" },
          { title: "Empty state shown when no records", priority: "low" },
        ],
      },
      {
        title: "Navigation & routing",
        children: [
          { title: "Deep links open the right screen", priority: "high" },
          { title: "Browser back / forward behave correctly", priority: "medium" },
          { title: "404 page for unknown route", priority: "low" },
          { title: "Protected route redirects to login", priority: "high" },
        ],
      },
    ],
  },
  {
    id: "ui-ux",
    name: "UI / UX & responsive",
    blurb: "Layout, breakpoints, states, typography, dark mode.",
    icon: "🎨",
    items: [
      {
        title: "Responsive breakpoints",
        children: [
          { title: "Mobile 360px — no horizontal scroll", priority: "high" },
          { title: "Tablet 768px layout", priority: "medium" },
          { title: "Desktop 1280px / 1920px layout", priority: "medium" },
          { title: "Landscape orientation on phone", priority: "low" },
        ],
      },
      {
        title: "Component states",
        children: [
          { title: "Hover / focus / active / disabled states", priority: "medium" },
          { title: "Loading skeletons and spinners", priority: "medium" },
          { title: "Empty, error and success states", priority: "high" },
          { title: "Long text truncation / wrapping", priority: "low" },
        ],
      },
      {
        title: "Consistency",
        children: [
          { title: "Fonts, sizes and spacing match design", priority: "medium" },
          { title: "Colors match tokens in light and dark mode", priority: "medium" },
          { title: "Icons and button labels consistent", priority: "low" },
          { title: "Copy free of typos", priority: "low" },
        ],
      },
    ],
  },
  {
    id: "api",
    name: "API testing",
    blurb: "Status codes, payloads, auth, errors, contracts.",
    icon: "🔌",
    items: [
      {
        title: "Happy paths",
        priority: "critical",
        children: [
          { title: "GET returns 200 with expected schema", priority: "critical" },
          { title: "POST returns 201 and Location / id", priority: "critical" },
          { title: "PUT / PATCH updates only sent fields", priority: "high" },
          { title: "DELETE returns 204 and is idempotent", priority: "medium" },
        ],
      },
      {
        title: "Auth & permissions",
        priority: "critical",
        children: [
          { title: "401 without token", priority: "critical" },
          { title: "403 for wrong role", priority: "critical" },
          { title: "Expired token refresh flow", priority: "high" },
        ],
      },
      {
        title: "Negative & edge cases",
        children: [
          { title: "400 on malformed body", priority: "high" },
          { title: "404 for unknown id", priority: "medium" },
          { title: "409 on duplicate create", priority: "medium" },
          { title: "422 validation message is readable", priority: "medium" },
          { title: "Rate limit 429 with Retry-After", priority: "low" },
          { title: "Large payload / pagination limits", priority: "medium" },
        ],
      },
    ],
  },
  {
    id: "security",
    name: "Security basics",
    blurb: "Input handling, access control, data exposure, headers.",
    icon: "🛡️",
    items: [
      {
        title: "Access control",
        priority: "critical",
        children: [
          { title: "Cannot access another user's record by id", priority: "critical" },
          { title: "Admin-only pages blocked for normal users", priority: "critical" },
          { title: "Direct API call respects UI permissions", priority: "critical" },
        ],
      },
      {
        title: "Input handling",
        children: [
          { title: "Script tags in inputs are escaped (XSS)", priority: "critical" },
          { title: "SQL-ish payloads rejected safely", priority: "high" },
          { title: "File upload type and size restricted", priority: "high" },
        ],
      },
      {
        title: "Data exposure",
        children: [
          { title: "No secrets / tokens in client source or logs", priority: "critical" },
          { title: "Error pages do not leak stack traces", priority: "high" },
          { title: "Passwords never returned by API", priority: "critical" },
          { title: "HTTPS enforced, secure cookie flags set", priority: "high" },
        ],
      },
    ],
  },
  {
    id: "performance",
    name: "Performance",
    blurb: "Load time, heavy data, memory, network conditions.",
    icon: "⚡",
    items: [
      {
        title: "Page performance",
        children: [
          { title: "First load under target budget", priority: "high" },
          { title: "No layout shift after load", priority: "medium" },
          { title: "Images optimized / lazy loaded", priority: "medium" },
        ],
      },
      {
        title: "Data volume",
        children: [
          { title: "List with 1000+ rows stays usable", priority: "high" },
          { title: "Search response under 1s", priority: "medium" },
          { title: "No memory leak after long session", priority: "medium" },
        ],
      },
      {
        title: "Network conditions",
        children: [
          { title: "Slow 3G throttling behaves gracefully", priority: "medium" },
          { title: "Offline shows a clear message", priority: "medium" },
          { title: "Request retry after reconnect", priority: "low" },
        ],
      },
    ],
  },
  {
    id: "mobile",
    name: "Mobile app",
    blurb: "Install, permissions, gestures, background, push.",
    icon: "📱",
    items: [
      {
        title: "Install & update",
        children: [
          { title: "Fresh install launches without crash", priority: "critical" },
          { title: "Update over previous version keeps data", priority: "high" },
          { title: "App icon, name and splash correct", priority: "low" },
        ],
      },
      {
        title: "Permissions",
        children: [
          { title: "Deny camera / location handled gracefully", priority: "high" },
          { title: "Permission rationale shown before prompt", priority: "medium" },
        ],
      },
      {
        title: "Device behaviour",
        children: [
          { title: "Background / foreground restores state", priority: "high" },
          { title: "Incoming call or notification interruption", priority: "medium" },
          { title: "Rotation, keyboard overlap, safe areas", priority: "medium" },
          { title: "Push notification opens right screen", priority: "high" },
          { title: "Battery / data usage reasonable", priority: "low" },
        ],
      },
    ],
  },
  {
    id: "accessibility",
    name: "Accessibility (a11y)",
    blurb: "Keyboard, screen reader, contrast, semantics.",
    icon: "♿",
    items: [
      {
        title: "Keyboard",
        children: [
          { title: "All actions reachable by Tab", priority: "high" },
          { title: "Visible focus ring everywhere", priority: "high" },
          { title: "Escape closes dialogs, focus returns", priority: "medium" },
          { title: "No keyboard trap in modals", priority: "high" },
        ],
      },
      {
        title: "Screen reader",
        children: [
          { title: "Images have meaningful alt text", priority: "medium" },
          { title: "Form fields have labels", priority: "high" },
          { title: "Live regions announce async updates", priority: "medium" },
        ],
      },
      {
        title: "Visual",
        children: [
          { title: "Text contrast ≥ 4.5:1", priority: "high" },
          { title: "Usable at 200% zoom", priority: "medium" },
          { title: "Information not conveyed by colour alone", priority: "medium" },
        ],
      },
    ],
  },
  {
    id: "regression",
    name: "Release / regression sign-off",
    blurb: "Smoke, critical paths, integrations, rollback.",
    icon: "🚀",
    items: [
      {
        title: "Smoke suite",
        priority: "critical",
        children: [
          { title: "App loads on all supported browsers", priority: "critical" },
          { title: "Login and core journey pass", priority: "critical" },
          { title: "Payment / checkout end to end", priority: "critical" },
          { title: "Emails and notifications delivered", priority: "high" },
        ],
      },
      {
        title: "Integrations",
        children: [
          { title: "Third-party services respond", priority: "high" },
          { title: "Analytics events firing", priority: "low" },
          { title: "Feature flags in correct state", priority: "medium" },
        ],
      },
      {
        title: "Release hygiene",
        children: [
          { title: "Previous bug fixes verified", priority: "high" },
          { title: "Known issues documented", priority: "medium" },
          { title: "Rollback plan tested", priority: "high" },
        ],
      },
    ],
  },
];

export function templateToTasks(items: TemplateItem[]): Task[] {
  const out: Task[] = [];
  const walk = (list: TemplateItem[], parentId: string | null) => {
    list.forEach((item, i) => {
      const ts = nowIso();
      const task: Task = {
        id: uid("tsk"),
        parentId,
        title: item.title,
        status: "pending",
        priority: item.priority ?? "medium",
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
        order: i,
      };
      out.push(task);
      if (item.children?.length) walk(item.children, task.id);
    });
  };
  walk(items, null);
  return out;
}
