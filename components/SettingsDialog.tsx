"use client";

import { useState } from "react";
import { ConfirmDialog, Modal } from "./Modal";
import { useStore } from "@/lib/store";
import { clearAllStorage, storageFootprint } from "@/lib/storage";
import type { Settings } from "@/lib/types";

const SHORTCUTS: [string, string][] = [
  ["N", "New top-level item (focus quick add)"],
  ["Enter", "Save item and add the next sibling"],
  ["Shift + Enter", "Save item and add a sub-item"],
  ["Tab / Shift + Tab", "Indent / outdent while renaming"],
  ["Ctrl / ⌘ + Z", "Undo"],
  ["Ctrl / ⌘ + Shift + Z", "Redo"],
  ["Ctrl / ⌘ + F", "Focus search"],
  ["Ctrl / ⌘ + E", "Export dialog"],
  ["Ctrl / ⌘ + S", "Force save to browser storage"],
  ["Ctrl / ⌘ + K", "New project"],
  ["Esc", "Close panel or dialog"],
];

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const footprint = storageFootprint();

  const set = (patch: Partial<Settings>) => dispatch({ type: "settings/update", patch });

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Settings & help"
        width="lg"
        footer={
          <button className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        }
      >
        <div className="space-y-5">
          <section>
            <span className="label">Appearance</span>
            <div className="flex gap-2">
              {(["light", "dark", "system"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => set({ theme: t })}
                  className={state.settings.theme === t ? "btn btn-primary btn-xs" : "btn btn-default btn-xs"}
                >
                  {t === "light" ? "☀️ Light" : t === "dark" ? "🌙 Dark" : "💻 System"}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <span className="label">Behaviour</span>
            {(
              [
                [
                  "autoCompleteParents",
                  "Roll parent status up from its children",
                  "A parent turns Pass when all children are closed, Fail if any child failed.",
                ],
                ["confirmDelete", "Ask before deleting", "Show a confirmation dialog for destructive actions."],
                ["compactRows", "Compact rows", "Tighter list, more items on screen."],
                ["showIds", "Show internal item ids", "Useful when cross-referencing exports."],
              ] as [keyof Settings, string, string][]
            ).map(([key, label, hint]) => (
              <label key={key} className="flex items-start gap-2.5 rounded-lg border border-ink-200 p-2.5 dark:border-ink-800">
                <input
                  type="checkbox"
                  checked={!!state.settings[key]}
                  onChange={(e) => set({ [key]: e.target.checked } as Partial<Settings>)}
                  className="mt-0.5 h-4 w-4 accent-ink-900 dark:accent-white"
                />
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-[11px] text-ink-500 dark:text-ink-400">{hint}</span>
                </span>
              </label>
            ))}
          </section>

          <section>
            <span className="label">Default comment author</span>
            <input
              value={state.settings.defaultAuthor}
              onChange={(e) => set({ defaultAuthor: e.target.value })}
              placeholder="Your name"
              className="input"
            />
          </section>

          <section>
            <span className="label">Keyboard shortcuts</span>
            <div className="grid gap-1 sm:grid-cols-2">
              {SHORTCUTS.map(([k, d]) => (
                <div key={k} className="flex items-center gap-2 text-[11px]">
                  <span className="kbd shrink-0">{k}</span>
                  <span className="text-ink-500 dark:text-ink-400">{d}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <span className="label">Storage</span>
            <div className="rounded-lg border border-ink-200 p-3 text-xs text-ink-600 dark:border-ink-800 dark:text-ink-300">
              <p>
                Everything lives in this browser: <b>localStorage</b> (primary), <b>sessionStorage</b>{" "}
                (tab crash recovery) and a compressed <b>cookie</b> mirror for small datasets. Close the
                tab, kill the browser, reboot — the data comes back on next open.
              </p>
              <p className="mt-1.5">
                Currently using <b>{footprint.pretty}</b> across {state.projects.length} project(s).
                Nothing is sent to any server.
              </p>
              <p className="mt-1.5 text-ink-500 dark:text-ink-400">
                Private / incognito windows and “clear site data” will still wipe it — keep a JSON
                backup for anything important.
              </p>
            </div>
            <button className="btn btn-danger btn-xs mt-2" onClick={() => setConfirmReset(true)}>
              Erase all local data
            </button>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmReset}
        title="Erase everything?"
        confirmLabel="Erase all"
        message="All projects, items and comments stored in this browser will be deleted. This cannot be undone — export a backup first."
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          clearAllStorage();
          dispatch({ type: "state/reset" });
          toast("All local data erased", "info");
          onClose();
        }}
      />
    </>
  );
}
