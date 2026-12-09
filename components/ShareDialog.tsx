"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal } from "./Modal";
import { useStore } from "@/lib/store";
import type { Project } from "@/lib/types";
import {
  DEFAULT_SHARE_OPTIONS,
  buildShareUrl,
  mailtoLink,
  nativeShare,
  type ShareOptions,
  whatsappLink,
} from "@/lib/share";
import { copyToClipboard, toMarkdown, toText } from "@/lib/export";
import { projectStats } from "@/lib/tree";

export function ShareDialog({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project | null;
}) {
  const { toast } = useStore();
  const [opts, setOpts] = useState<ShareOptions>(DEFAULT_SHARE_OPTIONS);
  const [canNative, setCanNative] = useState(false);

  useEffect(() => {
    setCanNative(typeof navigator !== "undefined" && "share" in navigator);
  }, []);

  const url = useMemo(() => (project && open ? buildShareUrl(project, opts) : ""), [project, opts, open]);
  const stats = useMemo(() => (project ? projectStats(project) : null), [project]);

  if (!project || !stats) return null;

  const summary =
    `${project.name} — QA checklist\n` +
    `Progress: ${stats.done}/${stats.leaf} done (${stats.percent}%), ${stats.remaining} left\n` +
    `Pass ${stats.pass} · Fail ${stats.fail} · Blocked ${stats.blocked} · Skipped ${stats.skipped}`;

  const tooLong = url.length > 8000;

  const copy = async (text: string, what: string) => {
    const ok = await copyToClipboard(text);
    toast(ok ? `${what} copied` : "Copy failed", ok ? "success" : "error");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share checklist"
      subtitle="The whole checklist is packed into the link itself — nothing is uploaded to a server."
      width="lg"
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-ink-200 p-3 dark:border-ink-800">
          <span className="label">Include in the shared copy</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["includeStatus", "Statuses (pass / fail / …)"],
                ["includeComments", "Comments"],
                ["includeDetails", "Steps, expected, actual, ticket"],
                ["includeAssignee", "Assignee names"],
              ] as [keyof ShareOptions, string][]
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={opts[key]}
                  onChange={(e) => setOpts((o) => ({ ...o, [key]: e.target.checked }))}
                  className="h-3.5 w-3.5 accent-ink-900 dark:accent-white"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div>
          <span className="label">Share link</span>
          <textarea
            readOnly
            value={url}
            rows={3}
            onFocus={(e) => e.currentTarget.select()}
            className="input resize-none break-all font-mono text-[10px]"
          />
          <div className="mt-1 flex items-center justify-between text-[10px] text-ink-400">
            <span>{url.length.toLocaleString()} characters</span>
            {tooLong && (
              <span className="text-amber-600 dark:text-amber-400">
                Very long link — some chat apps may cut it. Prefer exporting a file for big checklists.
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn btn-primary btn-xs" onClick={() => copy(url, "Link")}>
              🔗 Copy link
            </button>
            <button
              className="btn btn-default btn-xs"
              onClick={() => window.open(url, "_blank", "noopener")}
            >
              👁 Open preview
            </button>
            {canNative && (
              <button
                className="btn btn-default btn-xs"
                onClick={async () => {
                  const ok = await nativeShare(project.name, summary, url);
                  if (!ok) toast("Share sheet cancelled", "info");
                }}
              >
                📤 Device share
              </button>
            )}
            <a className="btn btn-default btn-xs" href={whatsappLink(`${summary}\n\n${url}`)} target="_blank" rel="noreferrer">
              💬 WhatsApp
            </a>
            <a className="btn btn-default btn-xs" href={mailtoLink(`${project.name} — QA checklist`, `${summary}\n\n${url}`)}>
              ✉️ Email
            </a>
          </div>
        </div>

        <div>
          <span className="label">Or share as text</span>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-default btn-xs" onClick={() => copy(summary, "Summary")}>
              Copy short summary
            </button>
            <button className="btn btn-default btn-xs" onClick={() => copy(toMarkdown(project), "Markdown")}>
              Copy full Markdown
            </button>
            <button className="btn btn-default btn-xs" onClick={() => copy(toText(project), "Text")}>
              Copy full text
            </button>
          </div>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-ink-200 bg-ink-50 p-3 text-[11px] dark:border-ink-800 dark:bg-ink-950">
            {summary}
          </pre>
        </div>

        <p className="text-[11px] text-ink-400">
          The recipient opens a read-only view and can import the checklist into their own browser as
          a new project. Edits they make do not come back to you.
        </p>
      </div>
    </Modal>
  );
}
