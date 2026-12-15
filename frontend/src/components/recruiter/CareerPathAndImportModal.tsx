"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "../../config";
import { X, Compass, FileUp, BookOpen, Cpu, Loader2, CheckCircle2 } from "lucide-react";

interface PathStep {
  step_number: number;
  capability: string;
  gap_type: string;
  estimated_fit_lift: number;
  blueprint_title: string;
  deliverables: string[];
}

interface CareerPathPayload {
  target_role: string;
  current_fit_score: number;
  overall_fit: string;
  next_steps: PathStep[];
}

interface CareerPathAndImportModalProps {
  open: boolean;
  onClose: () => void;
  selectedRole: string;
}

export function CareerPathAndImportModal({ open, onClose, selectedRole }: CareerPathAndImportModalProps) {
  const [tab, setTab] = useState<"path" | "import">("path");
  const [pathData, setPathData] = useState<CareerPathPayload | null>(null);
  const [loadingPath, setLoadingPath] = useState(false);

  // Import states
  const [arxivRef, setArxivRef] = useState("");
  const [hfRef, setHfRef] = useState("");
  const [hfType, setHfType] = useState<"model" | "dataset">("model");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && tab === "path") {
      void loadPath();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, selectedRole]);

  async function loadPath() {
    try {
      setLoadingPath(true);
      const res = await apiFetch(`/api/career/path?role=${encodeURIComponent(selectedRole)}`);
      if (res.ok) setPathData(await res.json());
    } finally {
      setLoadingPath(false);
    }
  }

  async function handleArxivImport(e: React.FormEvent) {
    e.preventDefault();
    if (!arxivRef.trim()) return;
    try {
      setImporting(true);
      setError("");
      setImportResult("");
      const res = await apiFetch("/api/evidence/import/arxiv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ arxiv_id: arxivRef.trim() }),
      });
      if (!res.ok) throw new Error("Failed to import arXiv paper.");
      const data = await res.json();
      setImportResult(`Imported arXiv paper "${data.title}" (${(data.detected_skills || []).join(", ")})`);
      setArxivRef("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  async function handleHfImport(e: React.FormEvent) {
    e.preventDefault();
    if (!hfRef.trim()) return;
    try {
      setImporting(true);
      setError("");
      setImportResult("");
      const res = await apiFetch("/api/evidence/import/huggingface", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo_id: hfRef.trim(), artifact_type: hfType }),
      });
      if (!res.ok) throw new Error("Failed to import HuggingFace artifact.");
      const data = await res.json();
      setImportResult(`Imported HuggingFace ${data.artifact_type} "${data.artifact_id}"`);
      setHfRef("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImporting(true);
      setError("");
      setImportResult("");
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch("/api/evidence/import/pdf", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Failed to parse PDF evidence.");
      const data = await res.json();
      setImportResult(`Parsed PDF "${data.filename}" (${data.page_count} pages, skills: ${(data.detected_skills || []).join(", ")})`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "PDF upload failed");
    } finally {
      setImporting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 900,
        background: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          background: "var(--surface-elevated, #ffffff)",
          color: "var(--text-primary, #0f172a)",
          border: "1px solid var(--border-subtle, #cbd5e1)",
          borderRadius: 12,
          width: "100%",
          maxWidth: 740,
          maxHeight: "88vh",
          overflow: "auto",
          padding: 24,
          boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Compass size={18} />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Career Pathing &amp; Multi-Source Evidence</h2>
          </div>
          <button type="button" onClick={onClose} style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit" }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setTab("path")}
            style={{
              padding: "7px 14px",
              borderRadius: 6,
              border: "1px solid var(--border-subtle, #cbd5e1)",
              background: tab === "path" ? "var(--accent-primary, #0f172a)" : "transparent",
              color: tab === "path" ? "#ffffff" : "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Compass size={13} />
            <span>Next Best Steps ({selectedRole})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("import")}
            style={{
              padding: "7px 14px",
              borderRadius: 6,
              border: "1px solid var(--border-subtle, #cbd5e1)",
              background: tab === "import" ? "var(--accent-primary, #0f172a)" : "transparent",
              color: tab === "import" ? "#ffffff" : "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <FileUp size={13} />
            <span>Import arXiv / HuggingFace / PDF</span>
          </button>
        </div>

        {importResult && (
          <div style={{ padding: "8px 12px", borderRadius: 6, background: "#ecfdf5", color: "#065f46", fontSize: 13, marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
            <CheckCircle2 size={14} /> {importResult}
          </div>
        )}
        {error && (
          <div style={{ padding: "8px 12px", borderRadius: 6, background: "#fef2f2", color: "#b91c1c", fontSize: 13, marginBottom: 12 }}>
            {error}
          </div>
        )}

        {tab === "path" ? (
          loadingPath ? (
            <div style={{ padding: 28, textAlign: "center", fontSize: 13 }}>Computing highest-ROI career steps...</div>
          ) : !pathData || pathData.next_steps.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: "var(--text-muted, #64748b)" }}>
              Your verified graph already covers the core requirements for {selectedRole}!
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ fontSize: 13, color: "var(--text-muted, #475569)" }}>
                Current Fit: <strong>{pathData.current_fit_score}%</strong> ({pathData.overall_fit})
              </div>
              {pathData.next_steps.map((step) => (
                <div key={step.step_number} style={{ padding: 14, borderRadius: 8, border: "1px solid var(--border-subtle, #e2e8f0)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      #{step.step_number} {step.blueprint_title}
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: "#059669" }}>
                      +{step.estimated_fit_lift}% est. lift
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted, #64748b)", marginTop: 2 }}>
                    Target Capability: <strong>{step.capability}</strong> ({step.gap_type})
                  </div>
                  <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12 }}>
                    {step.deliverables.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            <form onSubmit={handleArxivImport} style={{ padding: 12, borderRadius: 8, border: "1px solid var(--border-subtle, #e2e8f0)", display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                <BookOpen size={14} /> Import arXiv Paper
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  placeholder="arXiv ID or URL (e.g. 2401.12345)"
                  value={arxivRef}
                  onChange={(e) => setArxivRef(e.target.value)}
                  style={{ flex: 1, padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
                />
                <button type="submit" disabled={importing} style={{ padding: "8px 14px", borderRadius: 6, border: "none", background: "var(--accent-primary, #0f172a)", color: "#fff", fontSize: 13, cursor: "pointer" }}>
                  {importing ? <Loader2 size={14} /> : "Import"}
                </button>
              </div>
            </form>

            <form onSubmit={handleHfImport} style={{ padding: 12, borderRadius: 8, border: "1px solid var(--border-subtle, #e2e8f0)", display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                <Cpu size={14} /> Import HuggingFace Model / Dataset
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <select value={hfType} onChange={(e) => setHfType(e.target.value as "model" | "dataset")} style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}>
                  <option value="model">Model</option>
                  <option value="dataset">Dataset</option>
                </select>
                <input
                  type="text"
                  placeholder="username/repo-name or URL"
                  value={hfRef}
                  onChange={(e) => setHfRef(e.target.value)}
                  style={{ flex: 1, padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
                />
                <button type="submit" disabled={importing} style={{ padding: "8px 14px", borderRadius: 6, border: "none", background: "var(--accent-primary, #0f172a)", color: "#fff", fontSize: 13, cursor: "pointer" }}>
                  {importing ? <Loader2 size={14} /> : "Import"}
                </button>
              </div>
            </form>

            <div style={{ padding: 12, borderRadius: 8, border: "1px solid var(--border-subtle, #e2e8f0)", display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                <FileUp size={14} /> Upload PDF Resume or Paper
              </div>
              <input type="file" accept=".pdf" onChange={handlePdfUpload} disabled={importing} style={{ fontSize: 13 }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
