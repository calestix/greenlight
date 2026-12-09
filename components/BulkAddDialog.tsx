"use client";

import { useMemo, useState } from "react";
import { Modal } from "./Modal";
import { useStore } from "@/lib/store";
import { TEMPLATES, templateToTasks } from "@/lib/templates";
import { nextOrder } from "@/lib/tree";
import { nowIso, uid } from "@/lib/id";
import type { Task } from "@/lib/types";

const SAMPLE = `Login module
  Valid credentials
  Wrong password shows error
  Forgot password mail
Signup module
  Duplicate email blocked
  Password strength meter`;

/** Parse an indented outline into a task tree. Tabs or 2+ spaces = one level.
 *  Leading "-", "*" or "1." bullets are stripped. */
export function parseOutline(text: string, parentId: string | null, startOrder: number): Task[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const out: Task[] = [];
  const stack: { id: string; indent: number }[] = [];
  const counters = new Map<string, number>();

  const orderFor = (pid: string | null) => {
    const key = pid ?? "__root";
    const base = pid ? 0 : startOrder;
    const n = counters.get(key) ?? 0;
    counters.set(key, n + 1);
    return base + n;
  };

  for (const raw of lines) {
    const match = raw.match(/^([\t ]*)/);
    const ws = match ? match[1] : "";
    const indent = ws.replace(/\t/g, "  ").length / 2;
    const title = raw
      .trim()
      .replace(/^[-*•]\s+/, "")
      .replace(/^\d+[.)]\s+/, "")
      .replace(/^\[[ xX]\]\s*/, "");
    if (!title) continue;

    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const pid = stack.length ? stack[stack.length - 1].id : parentId;
    const ts = nowIso();
    const task: Task = {
      id: uid("tsk"),
      parentId: pid,
      title,
      status: "pending",
      priority: /\b(critical|p0)\b/i.test(title) ? "critical" : /\b(high|p1)\b/i.test(title) ? "high" : "medium",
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
      order: orderFor(pid),
    };
    out.push(task);
    stack.push({ id: task.id, indent });
  }
  return out;
}

export function BulkAddDialog({
  open,
  onClose,
  parentId,
}: {
  open: boolean;
  onClose: () => void;
  parentId: string | null;
}) {
  const { activeProject, dispatch, toast } = useStore();
  const [text, setText] = useState("");
  const [tab, setTab] = useState<"paste" | "template">("paste");
  const [picked, setPicked] = useState<string[]>([]);

  const parsed = useMemo(
    () => (activeProject ? parseOutline(text, parentId, nextOrder(activeProject.tasks, parentId)) : []),
    [text, parentId, activeProject],
  );

  if (!activeProject) return null;
  const projectId = activeProject.id;

  const addParsed = () => {
    if (!parsed.length) return;
    dispatch({ type: "tasks/append", projectId, tasks: parsed });
    toast(`Added ${parsed.length} items`, "success");
    setText("");
    onClose();
  };

  const addTemplates = () => {
    const base = nextOrder(activeProject.tasks, parentId);
    const tasks: Task[] = [];
    picked.forEach((id, i) => {
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) return;
      const made = templateToTasks([{ title: tpl.name, children: tpl.items }]);
      // attach the template root under the requested parent
      made.forEach((t) => {
        if (t.parentId === null) {
          t.parentId = parentId;
          t.order = base + i;
        }
      });
      tasks.push(...made);
    });
    if (!tasks.length) return;
    dispatch({ type: "tasks/append", projectId, tasks });
    toast(`Added ${tasks.length} items from ${picked.length} template(s)`, "success");
    setPicked([]);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={parentId ? "Add sub-items in bulk" : "Add items in bulk"}
      subtitle="Paste an indented list, or pull in a ready-made checklist."
      width="lg"
      footer={
        <>
          <button className="btn btn-default" onClick={onClose}>
            Cancel
          </button>
          {tab === "paste" ? (
            <button className="btn btn-primary" onClick={addParsed} disabled={!parsed.length}>
              Add {parsed.length || ""} item{parsed.length === 1 ? "" : "s"}
            </button>
          ) : (
            <button className="btn btn-primary" onClick={addTemplates} disabled={!picked.length}>
              Add {picked.length} template{picked.length === 1 ? "" : "s"}
            </button>
          )}
        </>
      }
    >
      <div className="mb-3 flex gap-1">
        <button
          className={tab === "paste" ? "btn btn-primary btn-xs" : "btn btn-default btn-xs"}
          onClick={() => setTab("paste")}
        >
          Paste outline
        </button>
        <button
          className={tab === "template" ? "btn btn-primary btn-xs" : "btn btn-default btn-xs"}
          onClick={() => setTab("template")}
        >
          Templates
        </button>
      </div>

      {tab === "paste" ? (
        <div className="space-y-2">
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            placeholder={SAMPLE}
            className="input resize-y font-mono text-xs"
          />
          <div className="flex items-center justify-between text-[11px] text-ink-500 dark:text-ink-400">
            <span>
              Indent with <span className="kbd">Tab</span> or 2 spaces to nest. Bullets, numbers and
              <span className="kbd">[ ]</span> boxes are stripped automatically.
            </span>
            <button className="btn btn-ghost btn-xs" onClick={() => setText(SAMPLE)}>
              use sample
            </button>
          </div>
          {parsed.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-ink-200 p-2 text-xs dark:border-ink-800">
              {parsed.map((t) => {
                const depth = (() => {
                  let d = 0;
                  let cur = t.parentId;
                  const byId = new Map(parsed.map((x) => [x.id, x]));
                  while (cur && byId.has(cur)) {
                    d += 1;
                    cur = byId.get(cur)!.parentId;
                  }
                  return d;
                })();
                return (
                  <div key={t.id} style={{ paddingLeft: depth * 16 }} className="truncate">
                    <span className="text-ink-400">☐</span> {t.title}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {TEMPLATES.map((t) => {
            const on = picked.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t.id) : [...p, t.id]))}
                className={
                  on
                    ? "rounded-lg border border-ink-900 bg-ink-50 p-2.5 text-left dark:border-white dark:bg-ink-800"
                    : "rounded-lg border border-ink-200 p-2.5 text-left hover:border-ink-400 dark:border-ink-700"
                }
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>{t.icon}</span>
                  {t.name}
                  {on && <span className="ml-auto text-xs">✓</span>}
                </div>
                <p className="mt-0.5 text-[11px] text-ink-500 dark:text-ink-400">{t.blurb}</p>
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
