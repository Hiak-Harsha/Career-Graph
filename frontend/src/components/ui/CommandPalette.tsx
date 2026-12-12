"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "../../config";

interface CommandPaletteProps {
  setActiveView: (view: string) => void;
}

interface CommandItem {
  label: string;
  hint: string;
  action: () => void | Promise<void>;
}

async function triggerDownload(endpoint: string, filename: string, isJson: boolean) {
  const res = await apiFetch(endpoint);
  if (!res.ok) return;
  const content = isJson ? JSON.stringify(await res.json(), null, 2) : await res.text();
  const blob = new Blob([content], { type: isJson ? "application/json" : "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CommandPalette({ setActiveView }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const commands: CommandItem[] = [
    { label: "Dashboard Overview", hint: "View", action: () => setActiveView("dashboard") },
    { label: "Interactive Career Graph", hint: "View", action: () => setActiveView("graph") },
    { label: "Domains & Capabilities", hint: "View", action: () => setActiveView("domains") },
    { label: "Skills Progression", hint: "View", action: () => setActiveView("skills") },
    { label: "Projects & Evidence", hint: "View", action: () => setActiveView("projects") },
    { label: "Recruiter & JD Intelligence", hint: "View", action: () => setActiveView("recruiter") },
    { label: "Resume Studio", hint: "View", action: () => setActiveView("resume") },
    { label: "Public Portfolio", hint: "View", action: () => setActiveView("portfolio") },
    { label: "Review Queue", hint: "View", action: () => setActiveView("review") },
    {
      label: "Export JSON Resume (v1.0)",
      hint: "Export",
      action: () => triggerDownload("/api/portfolio/export/json-resume", "career-graph-resume.json", true),
    },
    {
      label: "Export Markdown Portfolio",
      hint: "Export",
      action: () => triggerDownload("/api/portfolio/export/markdown", "career-graph-portfolio.md", false),
    },
  ];

  const q = query.trim().toLowerCase();
  const filtered = commands.filter(
    (c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Command Palette (Ctrl+K)"
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          zIndex: 40,
          padding: "10px 16px",
          borderRadius: 12,
          border: "1px solid var(--border)",
          background: "var(--bg-surface)",
          color: "var(--text-primary)",
          fontSize: "0.85rem",
          fontWeight: 600,
          cursor: "pointer",
          boxShadow: "0 4px 16px rgba(28, 27, 25, 0.08)",
        }}
      >
        ⌘K Commands
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={() => setOpen(false)}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(28, 27, 25, 0.32)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "12vh",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(560px, 92vw)",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 16,
          boxShadow: "0 16px 40px rgba(28, 27, 25, 0.14)",
        }}
      >
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Jump to view or export JSON Resume / Markdown..."
          style={{
            width: "100%",
            padding: "10px 14px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "var(--bg-surface-elevated)",
            color: "var(--text-primary)",
            fontSize: "0.92rem",
            marginBottom: 12,
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 320, overflowY: "auto" }}>
          {filtered.map((cmd) => (
            <button
              key={cmd.label}
              type="button"
              onClick={() => {
                setOpen(false);
                setQuery("");
                cmd.action();
              }}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "10px 14px",
                borderRadius: 8,
                border: "1px solid transparent",
                background: "var(--bg-surface-elevated)",
                color: "var(--text-primary)",
                cursor: "pointer",
                textAlign: "left",
                fontSize: "0.9rem",
              }}
            >
              <span>{cmd.label}</span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{cmd.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
