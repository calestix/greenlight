"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { readShareCode, unpackProject } from "@/lib/share";
import { emptyFilter, flatten, projectStats } from "@/lib/tree";
import { PRIORITY_META, STATUS_META, type Project } from "@/lib/types";
import { formatDate, formatDay } from "@/lib/id";
import { ProgressBar, ProgressRing } from "@/components/Stats";
import { useStore } from "@/lib/store";
import { exportProject, printProject } from "@/lib/export";
import { Logo, Wordmark } from "@/components/Brand";

export default function SharePage() {
  const { dispatch, toast } = useStore();
  const [project, setProject] = useState<Project | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "bad">("loading");

  useEffect(() => {
    const code = readShareCode();
    if (!code) {
      setStatus("bad");
      return;
    }
    const p = unpackProject(code);
    if (!p) {
      setStatus("bad");
      return;
    }
    setProject(p);
    setStatus("ok");
  }, []);

  const rows = useMemo(
    () => (project ? flatten(project.tasks, emptyFilter(), { respectCollapse: false }) : []),
    [project],
  );
  const stats = useMemo(() => (project ? projectStats(project) : null), [project]);

  if (status === "loading") {
    return <Centered>Opening shared checklist…</Centered>;
  }

  if (status === "bad" || !project || !stats) {
    return (
      <Centered>
        <div className="max-w-md text-center">
          <Logo size={44} className="mx-auto" />
          <h1 className="mt-3 font-display text-xl font-semibold">
            This share link is empty or damaged
          </h1>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
            The whole checklist travels inside the link, so a truncated link cannot be recovered. Ask
            the sender to copy it again, or to send an exported file.
          </p>
          <Link href="/" className="btn btn-primary mt-4">
            Go to my checklists
          </Link>
        </div>
      </Centered>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <header className="no-print mb-5 flex flex-wrap items-center gap-3">
        <Wordmark size="sm" />
        <span className="chip bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
          Read-only shared view
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            className="btn btn-default btn-xs"
            onClick={() => exportProject(project, "md")}
            title="Download Markdown"
          >
            ⬇ .md
          </button>
          <button className="btn btn-default btn-xs" onClick={() => exportProject(project, "xlsx")}>
            ⬇ .xlsx
          </button>
          <button className="btn btn-default btn-xs" onClick={() => exportProject(project, "docx")}>
            ⬇ .docx
          </button>
          <button className="btn btn-default btn-xs" onClick={() => printProject(project)}>
            🖨 Print
          </button>
          <button
            className="btn btn-primary btn-xs"
            onClick={() => {
              dispatch({ type: "project/import", project });
              toast("Imported into your browser", "success");
            }}
          >
            ＋ Save a copy to my browser
          </button>
          <Link href="/" className="btn btn-default btn-xs">
            My checklists
          </Link>
        </div>
      </header>

      <div className="card p-5">
        <h1 className="text-xl font-bold">{project.name}</h1>
        {project.description && (
          <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">{project.description}</p>
        )}
        <p className="mt-1 text-[11px] text-ink-400">
          {[
            project.module,
            project.environment,
            project.buildVersion && `build ${project.buildVersion}`,
            project.tester && `tester ${project.tester}`,
            `created ${formatDate(project.createdAt)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-5">
          <ProgressRing percent={stats.percent} size={84} label="done" />
          <div className="min-w-[200px] flex-1">
            <div className="text-sm">
              <b>{stats.done}</b> of <b>{stats.leaf}</b> checkable items done ·{" "}
              <b>{stats.remaining}</b> left
            </div>
            <ProgressBar percent={stats.percent} className="mt-2" />
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              {(
                [
                  ["pass", stats.pass],
                  ["fail", stats.fail],
                  ["blocked", stats.blocked],
                  ["skipped", stats.skipped],
                  ["inprogress", stats.inprogress],
                  ["pending", stats.pending],
                ] as const
              ).map(([k, v]) => (
                <span key={k} className={clsx("chip", STATUS_META[k].chip)}>
                  {STATUS_META[k].icon} {STATUS_META[k].label}: {v}
                </span>
              ))}
              <span className="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300">
                💬 {stats.comments} comments
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card mt-4 overflow-hidden">
        {rows.map((r) => {
          const done = STATUS_META[r.task.status].done;
          return (
            <div
              key={r.task.id}
              className="border-b border-ink-100 px-3 py-2 last:border-0 dark:border-ink-800"
              style={{ paddingLeft: 12 + r.depth * 20 }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-ink-400">{r.path}</span>
                <span className="text-sm">{done ? "☑" : "☐"}</span>
                <span className={clsx("text-sm", r.hasChildren && "font-semibold", done && "text-ink-400")}>
                  {r.task.title}
                </span>
                <span className={clsx("chip", STATUS_META[r.task.status].chip)}>
                  {STATUS_META[r.task.status].label}
                </span>
                {r.task.priority !== "medium" && (
                  <span className={clsx("chip", PRIORITY_META[r.task.priority].chip)}>
                    {PRIORITY_META[r.task.priority].label}
                  </span>
                )}
                {r.hasChildren && (
                  <span className="text-[11px] text-ink-400">
                    {r.stats.done}/{r.stats.leaf} ({r.stats.percent}%)
                  </span>
                )}
                {r.task.assignee && <span className="chip bg-ink-100 dark:bg-ink-800">@{r.task.assignee}</span>}
                {r.task.ticket && <span className="chip bg-sky-100 dark:bg-sky-500/15">#{r.task.ticket}</span>}
                {r.task.tags.map((t) => (
                  <span key={t} className="chip bg-ink-100 dark:bg-ink-800">
                    {t}
                  </span>
                ))}
                {r.task.dueDate && (
                  <span className="chip bg-ink-100 dark:bg-ink-800">due {formatDay(r.task.dueDate)}</span>
                )}
              </div>
              {(r.task.steps || r.task.expected || r.task.actual) && (
                <div className="mt-1 space-y-0.5 pl-6 text-[11px] text-ink-500 dark:text-ink-400">
                  {r.task.steps && (
                    <div>
                      <b>Steps:</b> {r.task.steps}
                    </div>
                  )}
                  {r.task.expected && (
                    <div>
                      <b>Expected:</b> {r.task.expected}
                    </div>
                  )}
                  {r.task.actual && (
                    <div>
                      <b>Actual:</b> {r.task.actual}
                    </div>
                  )}
                </div>
              )}
              {r.task.comments.length > 0 && (
                <ul className="mt-1 space-y-1 pl-6">
                  {r.task.comments.map((c) => (
                    <li
                      key={c.id}
                      className="rounded border-l-2 border-amber-400 bg-amber-50/60 px-2 py-1 text-[11px] dark:bg-amber-500/10"
                    >
                      <b>{c.author || "anon"}</b>{" "}
                      <span className="text-ink-400">{formatDate(c.createdAt)}</span>
                      <div className="whitespace-pre-wrap">{c.text}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <p className="no-print mt-4 text-center text-[11px] text-ink-400">
        Shared snapshot — your changes here are not sent back to the sender. Save a copy to edit it as
        your own project.
      </p>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center p-6 text-sm">{children}</div>;
}
