"use client";

import { useMemo, useState } from "react";
import { Modal } from "./Modal";
import { useStore } from "@/lib/store";
import {
  copyToClipboard,
  exportProject,
  printProject,
  toCsv,
  toMarkdown,
  toText,
  type ExportFormat,
} from "@/lib/export";
import type { Project } from "@/lib/types";

const FORMATS: {
  id: ExportFormat;
  label: string;
  ext: string;
  icon: string;
  blurb: string;
}[] = [
  { id: "md", label: "Markdown", ext: ".md", icon: "📝", blurb: "Checkboxes, summary table, comments. Great for GitHub / Notion." },
  { id: "txt", label: "Plain text", ext: ".txt", icon: "📄", blurb: "Indented text report, opens anywhere." },
  { id: "docx", label: "Word", ext: ".docx", icon: "📘", blurb: "Formatted report with tables, details and comments." },
  { id: "xlsx", label: "Excel", ext: ".xlsx", icon: "📊", blurb: "4 sheets: Summary, Checklist (filterable), Still open, Comments." },
  { id: "csv", label: "CSV", ext: ".csv", icon: "🧾", blurb: "One row per item — import into any tool." },
  { id: "html", label: "HTML", ext: ".html", icon: "🌐", blurb: "Self-contained styled report, print-ready." },
  { id: "json", label: "JSON", ext: ".json", icon: "🧬", blurb: "Full backup — re-importable into this app." },
];

export function ExportDialog({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project | null;
}) {
  const { toast } = useStore();
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [preview, setPreview] = useState<"md" | "txt" | "csv">("md");

  const previewText = useMemo(() => {
    if (!project) return "";
    const full = preview === "md" ? toMarkdown(project) : preview === "txt" ? toText(project) : toCsv(project);
    return full.length > 4000 ? `${full.slice(0, 4000)}\n…` : full;
  }, [project, preview]);

  if (!project) return null;

  const run = async (format: ExportFormat) => {
    setBusy(format);
    try {
      await exportProject(project, format);
      toast(`Exported as ${format.toUpperCase()}`, "success");
    } catch (err) {
      toast(`Export failed: ${(err as Error).message}`, "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export checklist"
      subtitle={`${project.name} — ${project.tasks.length} items`}
      width="xl"
      footer={
        <>
          <button
            className="btn btn-default"
            onClick={() => {
              if (!printProject(project)) toast("Allow pop-ups to print", "error");
            }}
          >
            🖨 Print / PDF
          </button>
          <button
            className="btn btn-default"
            onClick={async () => {
              const text =
                preview === "md" ? toMarkdown(project) : preview === "txt" ? toText(project) : toCsv(project);
              const ok = await copyToClipboard(text);
              toast(ok ? "Copied to clipboard" : "Copy failed", ok ? "success" : "error");
            }}
          >
            📋 Copy {preview.toUpperCase()}
          </button>
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              onClick={() => run(f.id)}
              disabled={busy !== null}
              className="flex w-full items-start gap-3 rounded-lg border border-ink-200 p-3 text-left transition hover:border-ink-400 hover:bg-ink-50 disabled:opacity-50 dark:border-ink-700 dark:hover:border-ink-500 dark:hover:bg-ink-800"
            >
              <span className="text-xl leading-none">{f.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {f.label}
                  <code className="text-[10px] text-ink-400">{f.ext}</code>
                  {busy === f.id && <span className="text-[10px] text-ink-400">working…</span>}
                </span>
                <span className="mt-0.5 block text-[11px] text-ink-500 dark:text-ink-400">{f.blurb}</span>
              </span>
              <span className="text-ink-400">⬇</span>
            </button>
          ))}
        </div>

        <div className="flex min-h-[320px] flex-col">
          <div className="mb-2 flex gap-1">
            {(["md", "txt", "csv"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPreview(p)}
                className={
                  p === preview
                    ? "btn btn-primary btn-xs"
                    : "btn btn-default btn-xs"
                }
              >
                {p.toUpperCase()} preview
              </button>
            ))}
          </div>
          <pre className="flex-1 overflow-auto rounded-lg border border-ink-200 bg-ink-50 p-3 font-mono text-[11px] leading-relaxed dark:border-ink-800 dark:bg-ink-950">
            {previewText || "Nothing to preview yet."}
          </pre>
        </div>
      </div>
    </Modal>
  );
}
