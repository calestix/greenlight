"use client";

import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { PRIORITIES, PRIORITY_META, SEVERITIES, STATUS_META, STATUS_ORDER } from "@/lib/types";
import type { Task } from "@/lib/types";
import { formatDate, nowIso, uid } from "@/lib/id";
import { ancestors, subtreeStats, childrenOf } from "@/lib/tree";
import { MiniStats } from "./Stats";

export function TaskDetail({
  taskId,
  onClose,
  onOpenTask,
}: {
  taskId: string | null;
  onClose: () => void;
  onOpenTask: (id: string) => void;
}) {
  const { state, activeProject, dispatch, toast } = useStore();
  const task = activeProject?.tasks.find((t) => t.id === taskId) ?? null;
  const [comment, setComment] = useState("");
  const [author, setAuthor] = useState(state.settings.defaultAuthor);
  const [tagDraft, setTagDraft] = useState("");

  useEffect(() => {
    setComment("");
    setTagDraft("");
  }, [taskId]);

  useEffect(() => setAuthor(state.settings.defaultAuthor), [state.settings.defaultAuthor]);

  const kids = useMemo(
    () => (activeProject && task ? childrenOf(activeProject.tasks, task.id) : []),
    [activeProject, task],
  );
  const trail = useMemo(
    () => (activeProject && task ? ancestors(activeProject.tasks, task.id).reverse() : []),
    [activeProject, task],
  );

  if (!task || !activeProject) return null;
  const projectId = activeProject.id;

  const patch = (p: Partial<Task>) =>
    dispatch({ type: "task/update", projectId, id: task.id, patch: p });

  const addComment = () => {
    const text = comment.trim();
    if (!text) return;
    dispatch({
      type: "comment/add",
      projectId,
      taskId: task.id,
      comment: {
        id: uid("cmt"),
        text,
        author: author.trim(),
        createdAt: nowIso(),
        statusAt: task.status,
      },
    });
    if (author.trim() && author.trim() !== state.settings.defaultAuthor) {
      dispatch({ type: "settings/update", patch: { defaultAuthor: author.trim() } });
    }
    setComment("");
    toast("Comment added", "success");
  };

  const addTag = () => {
    const t = tagDraft.trim().replace(/^#/, "");
    if (!t || task.tags.includes(t)) return setTagDraft("");
    patch({ tags: [...task.tags, t] });
    setTagDraft("");
  };

  const stats = kids.length ? subtreeStats(activeProject.tasks, task.id) : null;

  return (
    <aside className="no-print flex h-full w-full flex-col overflow-hidden border-l border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-900">
      <header className="flex items-start justify-between gap-3 border-b border-ink-200 px-4 py-3 dark:border-ink-800">
        <div className="min-w-0">
          {trail.length > 0 && (
            <nav className="mb-1 flex flex-wrap items-center gap-1 text-[11px] text-ink-400">
              {trail.map((a) => (
                <button
                  key={a.id}
                  onClick={() => onOpenTask(a.id)}
                  className="max-w-[140px] truncate hover:text-ink-700 hover:underline dark:hover:text-ink-200"
                >
                  {a.title}
                </button>
              ))}
              <span>›</span>
            </nav>
          )}
          <h3 className="text-sm font-semibold">Item details</h3>
        </div>
        <button className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Close panel">
          ✕
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div>
          <label className="label" htmlFor="d-title">
            Title
          </label>
          <textarea
            id="d-title"
            value={task.title}
            onChange={(e) => patch({ title: e.target.value })}
            rows={2}
            className="input resize-y"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Status</label>
            <select
              value={task.status}
              onChange={(e) =>
                dispatch({
                  type: "task/status",
                  projectId,
                  id: task.id,
                  status: e.target.value as Task["status"],
                })
              }
              className="input"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Priority</label>
            <select
              value={task.priority}
              onChange={(e) => patch({ priority: e.target.value as Task["priority"] })}
              className="input"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Severity (if failed)</label>
            <select
              value={task.severity ?? ""}
              onChange={(e) => patch({ severity: (e.target.value || undefined) as Task["severity"] })}
              className="input"
            >
              <option value="">—</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Assignee</label>
            <input
              value={task.assignee ?? ""}
              onChange={(e) => patch({ assignee: e.target.value })}
              placeholder="name"
              className="input"
            />
          </div>
          <div>
            <label className="label">Ticket / bug id</label>
            <input
              value={task.ticket ?? ""}
              onChange={(e) => patch({ ticket: e.target.value })}
              placeholder="JIRA-123"
              className="input"
            />
          </div>
          <div>
            <label className="label">Due date</label>
            <input
              type="date"
              value={(task.dueDate ?? "").slice(0, 10)}
              onChange={(e) => patch({ dueDate: e.target.value })}
              className="input"
            />
          </div>
        </div>

        <div>
          <label className="label">Tags</label>
          <div className="flex flex-wrap items-center gap-1.5">
            {task.tags.map((t) => (
              <span key={t} className="chip bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200">
                {t}
                <button
                  onClick={() => patch({ tags: task.tags.filter((x) => x !== t) })}
                  className="ml-0.5 text-ink-400 hover:text-rose-500"
                  aria-label={`Remove tag ${t}`}
                >
                  ✕
                </button>
              </span>
            ))}
            <input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTag();
                }
              }}
              onBlur={addTag}
              placeholder="add tag…"
              className="input w-24 flex-1 py-1 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="label">Test steps / preconditions</label>
          <textarea
            value={task.steps ?? ""}
            onChange={(e) => patch({ steps: e.target.value })}
            rows={3}
            placeholder={"1. Open login page\n2. Enter valid credentials\n3. Submit"}
            className="input resize-y font-mono text-xs"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Expected result</label>
            <textarea
              value={task.expected ?? ""}
              onChange={(e) => patch({ expected: e.target.value })}
              rows={3}
              className="input resize-y text-xs"
            />
          </div>
          <div>
            <label className="label">Actual result</label>
            <textarea
              value={task.actual ?? ""}
              onChange={(e) => patch({ actual: e.target.value })}
              rows={3}
              className="input resize-y text-xs"
            />
          </div>
        </div>

        {stats && (
          <div className="rounded-lg border border-ink-200 p-3 dark:border-ink-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="label mb-0">Sub-items ({kids.length})</span>
              <MiniStats stats={stats} />
            </div>
            <ul className="space-y-1">
              {kids.map((k) => (
                <li key={k.id}>
                  <button
                    onClick={() => onOpenTask(k.id)}
                    className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-ink-100 dark:hover:bg-ink-800"
                  >
                    <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", STATUS_META[k.status].dot)} />
                    <span className="truncate">{k.title}</span>
                    {k.comments.length > 0 && <span className="ml-auto text-ink-400">💬{k.comments.length}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* comments */}
        <div id="detail-comments">
          <label className="label">Comments ({task.comments.length})</label>
          <div className="space-y-2">
            {task.comments.length === 0 && (
              <p className="text-xs text-ink-400">
                No comments yet. Explain why this item is not complete, what broke, or what you
                verified.
              </p>
            )}
            {task.comments.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-ink-200 bg-ink-50 p-2.5 dark:border-ink-800 dark:bg-ink-950/60"
              >
                <div className="mb-1 flex items-center gap-2 text-[11px] text-ink-500 dark:text-ink-400">
                  <b className="text-ink-700 dark:text-ink-200">{c.author || "anon"}</b>
                  <span>{formatDate(c.createdAt)}</span>
                  {c.statusAt && (
                    <span className={clsx("chip", STATUS_META[c.statusAt].chip)}>
                      {STATUS_META[c.statusAt].short}
                    </span>
                  )}
                  <button
                    onClick={() =>
                      dispatch({ type: "comment/delete", projectId, taskId: task.id, id: c.id })
                    }
                    className="ml-auto text-ink-400 hover:text-rose-500"
                    aria-label="Delete comment"
                  >
                    🗑
                  </button>
                </div>
                <textarea
                  value={c.text}
                  onChange={(e) =>
                    dispatch({
                      type: "comment/update",
                      projectId,
                      taskId: task.id,
                      id: c.id,
                      text: e.target.value,
                    })
                  }
                  rows={Math.min(6, Math.max(2, Math.ceil(c.text.length / 48)))}
                  className="w-full resize-y border-0 bg-transparent p-0 text-xs text-ink-800 focus:outline-none dark:text-ink-200"
                />
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-2">
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="your name (saved for next time)"
              className="input py-1 text-xs"
            />
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  addComment();
                }
              }}
              rows={3}
              placeholder="Add a comment… (Ctrl/⌘ + Enter to post)"
              className="input resize-y text-xs"
            />
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-ink-400">
                Tip: comment on an incomplete item to record the blocker.
              </span>
              <button className="btn btn-primary btn-xs" onClick={addComment} disabled={!comment.trim()}>
                Post comment
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-1 border-t border-ink-200 pt-3 text-[11px] text-ink-400 dark:border-ink-800">
          <div>Created: {formatDate(task.createdAt)}</div>
          <div>Updated: {formatDate(task.updatedAt)}</div>
          <div className="font-mono">id: {task.id}</div>
        </div>
      </div>

      <footer className="flex flex-wrap gap-2 border-t border-ink-200 px-4 py-3 dark:border-ink-800">
        <button
          className="btn btn-default btn-xs"
          onClick={() => dispatch({ type: "tasks/add", projectId, parentId: task.id, titles: ["New sub-item"] })}
        >
          ＋ Sub-item
        </button>
        <button
          className="btn btn-default btn-xs"
          onClick={() => dispatch({ type: "task/duplicate", projectId, id: task.id })}
        >
          ⧉ Duplicate
        </button>
        <button
          className="btn btn-default btn-xs"
          onClick={() =>
            dispatch({ type: "task/status", projectId, id: task.id, status: "pass", cascade: true })
          }
          disabled={!kids.length}
          title="Mark this item and every sub-item as Pass"
        >
          ✓ Pass whole branch
        </button>
        <button
          className="btn btn-danger btn-xs ml-auto"
          onClick={() => {
            dispatch({ type: "task/delete", projectId, id: task.id });
            onClose();
          }}
        >
          Delete item
        </button>
      </footer>
    </aside>
  );
}
