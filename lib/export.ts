"use client";

import type { Project, Task } from "./types";
import { STATUS_META } from "./types";
import { formatDate, formatDay } from "./id";
import { childrenOf, flatten, emptyFilter, projectStats, subtreeStats } from "./tree";

export type ExportFormat = "md" | "txt" | "csv" | "xlsx" | "docx" | "json" | "html";

function ts(): string {
  return new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
}

export function safeName(name: string): string {
  return (
    name
      .trim()
      .replace(/[^\w\s.-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 60) || "checklist"
  );
}

/** Trigger a browser download without any third-party helper. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // revoke late: Firefox cancels the download if the URL dies too early
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function download(blob: Blob, filename: string) {
  saveBlob(blob, filename);
}

/* ------------------------------------------------------------------ */
/* rows                                                               */
/* ------------------------------------------------------------------ */

export interface ExportRow {
  path: string;
  depth: number;
  title: string;
  status: string;
  priority: string;
  severity: string;
  assignee: string;
  tags: string;
  ticket: string;
  dueDate: string;
  steps: string;
  expected: string;
  actual: string;
  comments: string;
  progress: string;
  updatedAt: string;
  isParent: boolean;
  task: Task;
}

export function exportRows(project: Project): ExportRow[] {
  return flatten(project.tasks, emptyFilter(), { respectCollapse: false }).map((r) => {
    const kids = childrenOf(project.tasks, r.task.id);
    const st = kids.length ? subtreeStats(project.tasks, r.task.id) : null;
    return {
      path: r.path,
      depth: r.depth,
      title: r.task.title,
      status: STATUS_META[r.task.status].label,
      priority: r.task.priority,
      severity: r.task.severity ?? "",
      assignee: r.task.assignee ?? "",
      tags: r.task.tags.join(", "),
      ticket: r.task.ticket ?? "",
      dueDate: r.task.dueDate ? formatDay(r.task.dueDate) : "",
      steps: r.task.steps ?? "",
      expected: r.task.expected ?? "",
      actual: r.task.actual ?? "",
      comments: r.task.comments
        .map((c) => `[${formatDate(c.createdAt)}${c.author ? ` · ${c.author}` : ""}] ${c.text}`)
        .join("\n"),
      progress: st ? `${st.done}/${st.leaf} (${st.percent}%)` : "",
      updatedAt: formatDate(r.task.updatedAt),
      isParent: kids.length > 0,
      task: r.task,
    };
  });
}

function header(project: Project): string[] {
  const s = projectStats(project);
  const lines = [
    `Project: ${project.name}`,
    project.description ? `Description: ${project.description}` : "",
    project.module ? `Module: ${project.module}` : "",
    project.environment ? `Environment: ${project.environment}` : "",
    project.buildVersion ? `Build / version: ${project.buildVersion}` : "",
    project.tester ? `Tester: ${project.tester}` : "",
    `Created: ${formatDate(project.createdAt)}`,
    `Exported: ${formatDate(new Date().toISOString())}`,
    "",
    `Total items: ${s.total}   |   Checkable (leaf) items: ${s.leaf}`,
    `Completed: ${s.done}   |   Remaining: ${s.remaining}   |   Progress: ${s.percent}%`,
    `Pass: ${s.pass}   Fail: ${s.fail}   Blocked: ${s.blocked}   Skipped: ${s.skipped}   In progress: ${s.inprogress}   Pending: ${s.pending}`,
    `Comments: ${s.comments}`,
  ];
  return lines.filter((l) => l !== "");
}

/* ------------------------------------------------------------------ */
/* markdown                                                           */
/* ------------------------------------------------------------------ */

export function toMarkdown(project: Project): string {
  const s = projectStats(project);
  const rows = exportRows(project);
  const out: string[] = [];

  out.push(`# ${project.name}`, "");
  const meta: string[] = [];
  if (project.description) meta.push(project.description, "");
  const facts: string[] = [];
  if (project.module) facts.push(`**Module:** ${project.module}`);
  if (project.environment) facts.push(`**Environment:** ${project.environment}`);
  if (project.buildVersion) facts.push(`**Build:** ${project.buildVersion}`);
  if (project.tester) facts.push(`**Tester:** ${project.tester}`);
  facts.push(`**Exported:** ${formatDate(new Date().toISOString())}`);
  meta.push(facts.join("  \n"), "");
  out.push(...meta);

  const bar = "█".repeat(Math.round(s.percent / 5)) + "░".repeat(20 - Math.round(s.percent / 5));
  out.push("## Summary", "");
  out.push(`\`${bar}\` **${s.percent}%** complete`, "");
  out.push("| Metric | Count |", "| --- | --- |");
  out.push(`| Total items | ${s.total} |`);
  out.push(`| Checkable items | ${s.leaf} |`);
  out.push(`| Completed | ${s.done} |`);
  out.push(`| Remaining | ${s.remaining} |`);
  out.push(`| ✅ Pass | ${s.pass} |`);
  out.push(`| ❌ Fail | ${s.fail} |`);
  out.push(`| ⛔ Blocked | ${s.blocked} |`);
  out.push(`| ⏭️ Skipped | ${s.skipped} |`);
  out.push(`| ◐ In progress | ${s.inprogress} |`);
  out.push(`| ○ Pending | ${s.pending} |`);
  out.push(`| 💬 Comments | ${s.comments} |`);
  out.push("");

  out.push("## Checklist", "");
  for (const r of rows) {
    const indent = "  ".repeat(r.depth);
    const box = STATUS_META[r.task.status].done ? "x" : " ";
    const badges: string[] = [`\`${STATUS_META[r.task.status].short}\``];
    if (r.task.priority !== "medium") badges.push(`\`P:${r.task.priority}\``);
    if (r.task.severity) badges.push(`\`S:${r.task.severity}\``);
    if (r.task.assignee) badges.push(`\`@${r.task.assignee}\``);
    if (r.task.ticket) badges.push(`\`#${r.task.ticket}\``);
    if (r.task.dueDate) badges.push(`\`due ${formatDay(r.task.dueDate)}\``);
    for (const tag of r.task.tags) badges.push(`\`${tag}\``);
    const progress = r.progress ? ` — _${r.progress}_` : "";
    out.push(`${indent}- [${box}] **${r.path}** ${r.title} ${badges.join(" ")}${progress}`);

    const detailIndent = `${indent}  `;
    if (r.steps) out.push(`${detailIndent}- _Steps:_ ${r.steps.replace(/\n/g, " ")}`);
    if (r.expected) out.push(`${detailIndent}- _Expected:_ ${r.expected.replace(/\n/g, " ")}`);
    if (r.actual) out.push(`${detailIndent}- _Actual:_ ${r.actual.replace(/\n/g, " ")}`);
    for (const c of r.task.comments) {
      out.push(
        `${detailIndent}- 💬 ${c.author ? `**${c.author}** ` : ""}(${formatDate(c.createdAt)}): ${c.text.replace(/\n/g, " ")}`,
      );
    }
  }

  const open = rows.filter((r) => !r.isParent && !STATUS_META[r.task.status].done);
  if (open.length) {
    out.push("", "## Still open", "");
    for (const r of open) out.push(`- **${r.path}** ${r.title} — ${r.status}`);
  }

  const failed = rows.filter((r) => r.task.status === "fail" || r.task.status === "blocked");
  if (failed.length) {
    out.push("", "## Fail / blocked detail", "");
    for (const r of failed) {
      out.push(`### ${r.path} ${r.title} (${r.status})`);
      if (r.expected) out.push(`- **Expected:** ${r.expected}`);
      if (r.actual) out.push(`- **Actual:** ${r.actual}`);
      if (r.ticket) out.push(`- **Ticket:** ${r.ticket}`);
      if (r.task.comments.length) {
        out.push(`- **Comments:**`);
        for (const c of r.task.comments)
          out.push(`  - ${c.author ? `${c.author}: ` : ""}${c.text} _(${formatDate(c.createdAt)})_`);
      }
      out.push("");
    }
  }

  out.push("", `_Generated by Greenlight on ${formatDate(new Date().toISOString())}_`);
  return out.join("\n");
}

/* ------------------------------------------------------------------ */
/* plain text                                                          */
/* ------------------------------------------------------------------ */

export function toText(project: Project): string {
  const rows = exportRows(project);
  const out: string[] = [];
  const line = "=".repeat(72);
  out.push(line, project.name.toUpperCase(), line);
  out.push(...header(project));
  out.push("", "-".repeat(72), "CHECKLIST", "-".repeat(72), "");
  for (const r of rows) {
    const indent = "    ".repeat(r.depth);
    const box = STATUS_META[r.task.status].done ? "[x]" : "[ ]";
    const extras: string[] = [STATUS_META[r.task.status].short];
    if (r.task.priority !== "medium") extras.push(r.task.priority.toUpperCase());
    if (r.task.assignee) extras.push(`@${r.task.assignee}`);
    if (r.task.ticket) extras.push(`#${r.task.ticket}`);
    if (r.progress) extras.push(r.progress);
    out.push(`${indent}${box} ${r.path} ${r.title}  (${extras.join(" | ")})`);
    if (r.steps) out.push(`${indent}      Steps   : ${r.steps.replace(/\n/g, " ")}`);
    if (r.expected) out.push(`${indent}      Expected: ${r.expected.replace(/\n/g, " ")}`);
    if (r.actual) out.push(`${indent}      Actual  : ${r.actual.replace(/\n/g, " ")}`);
    for (const c of r.task.comments) {
      out.push(
        `${indent}      Comment : ${c.text.replace(/\n/g, " ")} (${c.author || "anon"}, ${formatDate(c.createdAt)})`,
      );
    }
  }
  const open = rows.filter((r) => !r.isParent && !STATUS_META[r.task.status].done);
  out.push("", "-".repeat(72), `STILL OPEN (${open.length})`, "-".repeat(72));
  for (const r of open) out.push(`- ${r.path} ${r.title} [${r.status}]`);
  out.push("", `Generated by Greenlight - ${formatDate(new Date().toISOString())}`);
  return out.join("\n");
}

/* ------------------------------------------------------------------ */
/* csv                                                                 */
/* ------------------------------------------------------------------ */

const CSV_COLUMNS: { key: keyof ExportRow; label: string }[] = [
  { key: "path", label: "No." },
  { key: "depth", label: "Level" },
  { key: "title", label: "Item" },
  { key: "status", label: "Status" },
  { key: "priority", label: "Priority" },
  { key: "severity", label: "Severity" },
  { key: "assignee", label: "Assignee" },
  { key: "tags", label: "Tags" },
  { key: "ticket", label: "Ticket" },
  { key: "dueDate", label: "Due" },
  { key: "steps", label: "Steps" },
  { key: "expected", label: "Expected" },
  { key: "actual", label: "Actual" },
  { key: "comments", label: "Comments" },
  { key: "progress", label: "Child progress" },
  { key: "updatedAt", label: "Updated" },
];

export function toCsv(project: Project): string {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = exportRows(project);
  const lines = [CSV_COLUMNS.map((c) => c.label).join(",")];
  for (const r of rows) {
    lines.push(CSV_COLUMNS.map((c) => esc(r[c.key] as string)).join(","));
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* xlsx                                                                */
/* ------------------------------------------------------------------ */

export async function exportXlsx(project: Project) {
  const XLSX = await import("xlsx");
  const rows = exportRows(project);
  const s = projectStats(project);

  const checklist = rows.map((r) => ({
    "No.": r.path,
    Level: r.depth + 1,
    Item: `${"    ".repeat(r.depth)}${r.title}`,
    Type: r.isParent ? "Parent" : "Child",
    Status: r.status,
    Done: r.isParent ? "" : STATUS_META[r.task.status].done ? "Yes" : "No",
    Priority: r.priority,
    Severity: r.severity,
    Assignee: r.assignee,
    Tags: r.tags,
    Ticket: r.ticket,
    Due: r.dueDate,
    "Child progress": r.progress,
    Steps: r.steps,
    Expected: r.expected,
    Actual: r.actual,
    Comments: r.comments,
    Updated: r.updatedAt,
  }));

  const summary = [
    { Metric: "Project", Value: project.name },
    { Metric: "Description", Value: project.description ?? "" },
    { Metric: "Module", Value: project.module ?? "" },
    { Metric: "Environment", Value: project.environment ?? "" },
    { Metric: "Build / version", Value: project.buildVersion ?? "" },
    { Metric: "Tester", Value: project.tester ?? "" },
    { Metric: "Created", Value: formatDate(project.createdAt) },
    { Metric: "Exported", Value: formatDate(new Date().toISOString()) },
    { Metric: "", Value: "" },
    { Metric: "Total items", Value: s.total },
    { Metric: "Checkable (leaf) items", Value: s.leaf },
    { Metric: "Completed", Value: s.done },
    { Metric: "Remaining", Value: s.remaining },
    { Metric: "Progress %", Value: s.percent },
    { Metric: "Pass", Value: s.pass },
    { Metric: "Fail", Value: s.fail },
    { Metric: "Blocked", Value: s.blocked },
    { Metric: "Skipped", Value: s.skipped },
    { Metric: "In progress", Value: s.inprogress },
    { Metric: "Pending", Value: s.pending },
    { Metric: "Comments", Value: s.comments },
  ];

  const comments = rows.flatMap((r) =>
    r.task.comments.map((c) => ({
      "No.": r.path,
      Item: r.title,
      Status: r.status,
      Author: c.author,
      When: formatDate(c.createdAt),
      Comment: c.text,
    })),
  );

  const open = rows
    .filter((r) => !r.isParent && !STATUS_META[r.task.status].done)
    .map((r) => ({
      "No.": r.path,
      Item: r.title,
      Status: r.status,
      Priority: r.priority,
      Assignee: r.assignee,
      Due: r.dueDate,
      Comments: r.comments,
    }));

  const wb = XLSX.utils.book_new();

  const wsSummary = XLSX.utils.json_to_sheet(summary);
  wsSummary["!cols"] = [{ wch: 26 }, { wch: 46 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");

  const wsChecklist = XLSX.utils.json_to_sheet(checklist);
  wsChecklist["!cols"] = [
    { wch: 8 },
    { wch: 6 },
    { wch: 54 },
    { wch: 8 },
    { wch: 12 },
    { wch: 6 },
    { wch: 10 },
    { wch: 11 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 15 },
    { wch: 30 },
    { wch: 30 },
    { wch: 30 },
    { wch: 40 },
    { wch: 18 },
  ];
  wsChecklist["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { c: 0, r: 0 },
      e: { c: 17, r: Math.max(1, checklist.length) },
    }),
  };
  wsChecklist["!freeze"] = { xSplit: "0", ySplit: "1" };
  XLSX.utils.book_append_sheet(wb, wsChecklist, "Checklist");

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(open.length ? open : [{ Info: "Nothing left open 🎉" }]),
    "Still open",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(comments.length ? comments : [{ Info: "No comments yet" }]),
    "Comments",
  );

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  await download(
    new Blob([out], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${safeName(project.name)}-${ts()}.xlsx`,
  );
}

/* ------------------------------------------------------------------ */
/* docx                                                               */
/* ------------------------------------------------------------------ */

export async function exportDocx(project: Project) {
  const {
    AlignmentType,
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
    BorderStyle,
  } = await import("docx");

  const rows = exportRows(project);
  const s = projectStats(project);

  const cell = (text: string, opts: { bold?: boolean; width?: number } = {}) =>
    new TableCell({
      width: opts.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
      children: [
        new Paragraph({
          children: [new TextRun({ text, bold: opts.bold, size: 20 })],
        }),
      ],
    });

  const metaRows: [string, string][] = [
    ["Project", project.name],
    ["Description", project.description ?? "—"],
    ["Module", project.module ?? "—"],
    ["Environment", project.environment ?? "—"],
    ["Build / version", project.buildVersion ?? "—"],
    ["Tester", project.tester ?? "—"],
    ["Created", formatDate(project.createdAt)],
    ["Exported", formatDate(new Date().toISOString())],
  ];

  const statRows: [string, string][] = [
    ["Total items", String(s.total)],
    ["Checkable (leaf) items", String(s.leaf)],
    ["Completed", String(s.done)],
    ["Remaining", String(s.remaining)],
    ["Progress", `${s.percent}%`],
    ["Pass / Fail / Blocked / Skipped", `${s.pass} / ${s.fail} / ${s.blocked} / ${s.skipped}`],
    ["In progress / Pending", `${s.inprogress} / ${s.pending}`],
    ["Comments", String(s.comments)],
  ];

  const infoTable = (data: [string, string][]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: data.map(
        ([k, v]) =>
          new TableRow({
            children: [cell(k, { bold: true, width: 32 }), cell(v, { width: 68 })],
          }),
      ),
    });

  const children: any[] = [
    new Paragraph({ text: project.name, heading: HeadingLevel.TITLE }),
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({
          text: "Tester checklist report",
          italics: true,
          color: "666666",
          size: 22,
        }),
      ],
    }),
    new Paragraph({ text: "" }),
    new Paragraph({ text: "Project details", heading: HeadingLevel.HEADING_1 }),
    infoTable(metaRows),
    new Paragraph({ text: "" }),
    new Paragraph({ text: "Progress summary", heading: HeadingLevel.HEADING_1 }),
    infoTable(statRows),
    new Paragraph({ text: "" }),
    new Paragraph({ text: "Checklist", heading: HeadingLevel.HEADING_1 }),
  ];

  const checklistTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          cell("No.", { bold: true, width: 8 }),
          cell("Item", { bold: true, width: 44 }),
          cell("Status", { bold: true, width: 12 }),
          cell("Priority", { bold: true, width: 10 }),
          cell("Assignee", { bold: true, width: 12 }),
          cell("Progress", { bold: true, width: 14 }),
        ],
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            children: [
              cell(r.path),
              cell(`${"   ".repeat(r.depth)}${STATUS_META[r.task.status].done ? "☑" : "☐"} ${r.title}`),
              cell(r.status),
              cell(r.priority),
              cell(r.assignee || "—"),
              cell(r.progress || (r.isParent ? "—" : STATUS_META[r.task.status].done ? "done" : "open")),
            ],
          }),
      ),
    ],
  });
  children.push(checklistTable);

  const detailed = rows.filter(
    (r) => r.task.comments.length || r.steps || r.expected || r.actual || r.task.ticket,
  );
  if (detailed.length) {
    children.push(
      new Paragraph({ text: "" }),
      new Paragraph({ text: "Details & comments", heading: HeadingLevel.HEADING_1 }),
    );
    for (const r of detailed) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          text: `${r.path}  ${r.title}  [${r.status}]`,
        }),
      );
      if (r.steps)
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "Steps: ", bold: true }), new TextRun(r.steps)],
          }),
        );
      if (r.expected)
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "Expected: ", bold: true }), new TextRun(r.expected)],
          }),
        );
      if (r.actual)
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "Actual: ", bold: true }), new TextRun(r.actual)],
          }),
        );
      if (r.task.ticket)
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "Ticket: ", bold: true }), new TextRun(r.task.ticket)],
          }),
        );
      for (const c of r.task.comments) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({ text: `${c.author || "anon"} · ${formatDate(c.createdAt)}: `, bold: true }),
              new TextRun(c.text),
            ],
          }),
        );
      }
    }
  }

  const open = rows.filter((r) => !r.isParent && !STATUS_META[r.task.status].done);
  children.push(
    new Paragraph({ text: "" }),
    new Paragraph({ text: `Still open (${open.length})`, heading: HeadingLevel.HEADING_1 }),
  );
  if (open.length) {
    for (const r of open) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          children: [
            new TextRun({ text: `${r.path} ` , bold: true}),
            new TextRun(`${r.title} — ${r.status}`),
          ],
        }),
      );
    }
  } else {
    children.push(new Paragraph({ text: "Everything is closed. 🎉" }));
  }

  const doc = new Document({
    creator: project.tester || "Greenlight",
    title: project.name,
    description: project.description ?? "",
    styles: {
      default: {
        document: { run: { font: "Calibri", size: 22 } },
      },
    },
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  await download(blob, `${safeName(project.name)}-${ts()}.docx`);
  void BorderStyle;
}

/* ------------------------------------------------------------------ */
/* html (printable)                                                    */
/* ------------------------------------------------------------------ */

export function toHtml(project: Project): string {
  const rows = exportRows(project);
  const s = projectStats(project);
  const esc = (v: string) =>
    v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(project.name)} — Greenlight checklist</title>
<style>
 *{box-sizing:border-box}
 body{font:14px/1.6 "Segoe UI",-apple-system,Roboto,sans-serif;color:#272420;margin:0;padding:36px;max-width:1100px;background:#faf8f5}
 h1{margin:0 0 4px;font-size:27px;font-family:Georgia,"Times New Roman",serif;letter-spacing:-.01em}
 .brand{display:flex;align-items:center;gap:7px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#416f42;margin-bottom:14px}
 .brand i{width:10px;height:10px;border-radius:50% 0 50% 50%;background:#416f42;display:inline-block}
 .sub{color:#857a68;margin-bottom:20px}
 .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:18px 0 26px}
 .card{border:1px solid #e6dfd4;border-radius:12px;padding:10px 12px;background:#fff}
 .card b{display:block;font-size:22px}
 .card span{color:#857a68;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
 .bar{height:10px;border-radius:999px;background:#e6dfd4;overflow:hidden;margin:6px 0 20px}
 .bar i{display:block;height:100%;background:#558a53}
 table{width:100%;border-collapse:collapse;font-size:13px;background:#fff;border-radius:12px;overflow:hidden}
 th,td{border:1px solid #e6dfd4;padding:7px 9px;text-align:left;vertical-align:top}
 th{background:#f3efe8;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6a6153}
 .chip{display:inline-block;padding:1px 7px;border-radius:999px;font-size:11px;background:#f3efe8;color:#6a6153}
 .cmt{color:#6a6153;font-size:12px;margin-top:3px;padding-left:10px;border-left:2px solid #dda53a}
 @media print{body{padding:0;background:#fff} .noprint{display:none}}
</style></head><body>
<div class="brand"><i></i> Greenlight</div>
<h1>${esc(project.name)}</h1>
<div class="sub">${esc(project.description ?? "")}${project.environment ? ` · ${esc(project.environment)}` : ""}${project.buildVersion ? ` · build ${esc(project.buildVersion)}` : ""}${project.tester ? ` · tester ${esc(project.tester)}` : ""}</div>
<div class="bar"><i style="width:${s.percent}%"></i></div>
<div class="grid">
 <div class="card"><span>Progress</span><b>${s.percent}%</b></div>
 <div class="card"><span>Total</span><b>${s.total}</b></div>
 <div class="card"><span>Checkable</span><b>${s.leaf}</b></div>
 <div class="card"><span>Done</span><b>${s.done}</b></div>
 <div class="card"><span>Remaining</span><b>${s.remaining}</b></div>
 <div class="card"><span>Pass</span><b>${s.pass}</b></div>
 <div class="card"><span>Fail</span><b>${s.fail}</b></div>
 <div class="card"><span>Blocked</span><b>${s.blocked}</b></div>
 <div class="card"><span>Comments</span><b>${s.comments}</b></div>
</div>
<table><thead><tr><th style="width:60px">No.</th><th>Item</th><th style="width:90px">Status</th><th style="width:80px">Priority</th><th style="width:100px">Assignee</th><th style="width:110px">Progress</th></tr></thead><tbody>
${rows
  .map(
    (r) => `<tr>
 <td>${r.path}</td>
 <td style="padding-left:${8 + r.depth * 18}px">${STATUS_META[r.task.status].done ? "☑" : "☐"} <strong>${esc(r.title)}</strong>
 ${r.task.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(" ")}
 ${r.steps ? `<div class="cmt"><b>Steps:</b> ${esc(r.steps)}</div>` : ""}
 ${r.expected ? `<div class="cmt"><b>Expected:</b> ${esc(r.expected)}</div>` : ""}
 ${r.actual ? `<div class="cmt"><b>Actual:</b> ${esc(r.actual)}</div>` : ""}
 ${r.task.comments.map((c) => `<div class="cmt">💬 ${esc(c.author || "anon")}: ${esc(c.text)}</div>`).join("")}
 </td>
 <td>${r.status}</td><td>${r.priority}</td><td>${esc(r.assignee || "—")}</td><td>${r.progress || "—"}</td>
</tr>`,
  )
  .join("\n")}
</tbody></table>
<p class="sub" style="margin-top:24px">Generated by Greenlight · ${formatDate(new Date().toISOString())}</p>
</body></html>`;
}

/* ------------------------------------------------------------------ */
/* dispatcher                                                          */
/* ------------------------------------------------------------------ */

export async function exportProject(project: Project, format: ExportFormat) {
  const base = `${safeName(project.name)}-${ts()}`;
  switch (format) {
    case "md":
      await download(new Blob([toMarkdown(project)], { type: "text/markdown;charset=utf-8" }), `${base}.md`);
      break;
    case "txt":
      await download(new Blob([toText(project)], { type: "text/plain;charset=utf-8" }), `${base}.txt`);
      break;
    case "csv":
      await download(
        new Blob(["﻿" + toCsv(project)], { type: "text/csv;charset=utf-8" }),
        `${base}.csv`,
      );
      break;
    case "json":
      await download(
        new Blob([JSON.stringify({ kind: "greenlight/project", version: 1, project }, null, 2)], {
          type: "application/json;charset=utf-8",
        }),
        `${base}.json`,
      );
      break;
    case "html":
      await download(new Blob([toHtml(project)], { type: "text/html;charset=utf-8" }), `${base}.html`);
      break;
    case "xlsx":
      await exportXlsx(project);
      break;
    case "docx":
      await exportDocx(project);
      break;
  }
}

export function printProject(project: Project) {
  const w = window.open("", "_blank", "width=1024,height=768");
  if (!w) return false;
  w.document.write(toHtml(project));
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350);
  return true;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
