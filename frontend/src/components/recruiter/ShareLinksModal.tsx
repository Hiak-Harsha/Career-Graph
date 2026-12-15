"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "../../config";
import type { ShareLinkItem } from "../../types";
import { X, Link2, Copy, Check, Eye, Trash2, Plus, Power, Loader2 } from "lucide-react";

interface ShareLinksModalProps {
  open: boolean;
  onClose: () => void;
  username?: string;
  defaultRole?: string;
}

export function ShareLinksModal({ open, onClose, username = "demo", defaultRole = "" }: ShareLinksModalProps) {
  const [links, setLinks] = useState<ShareLinkItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [targetRole, setTargetRole] = useState(defaultRole);
  const [recipientOrg, setRecipientOrg] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setTargetRole(defaultRole);
      void loadLinks();
    }
  }, [open, defaultRole]);

  async function loadLinks() {
    try {
      setLoading(true);
      setError("");
      const res = await apiFetch("/api/share-links");
      if (res.ok) {
        setLinks(await res.json());
      }
    } catch {
      setError("Failed to load share links.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      setCreating(true);
      setError("");
      const res = await apiFetch("/api/share-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          target_role: targetRole.trim() || null,
          recipient_org: recipientOrg.trim() || null,
          recipient_name: recipientName.trim() || null,
          job_description: jobDescription.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Could not create share link");
      }
      const created: ShareLinkItem = await res.json();
      setLinks((prev) => [created, ...prev]);
      setTitle("");
      setRecipientOrg("");
      setRecipientName("");
      setJobDescription("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error creating share link");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(item: ShareLinkItem) {
    const res = await apiFetch(`/api/share-links/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !item.is_active }),
    });
    if (res.ok) {
      const updated: ShareLinkItem = await res.json();
      setLinks((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    }
  }

  async function handleDelete(id: string) {
    const res = await apiFetch(`/api/share-links/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLinks((prev) => prev.filter((l) => l.id !== id));
    }
  }

  function copyLink(slug: string) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/p/${encodeURIComponent(username)}?share=${encodeURIComponent(slug)}`;
    void navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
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
          maxWidth: 720,
          maxHeight: "88vh",
          overflow: "auto",
          padding: 24,
          boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Link2 size={18} />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Tailored Recruiter Share Links</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Links Modal"
            style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit" }}
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--text-muted, #475569)" }}>
          Generate trackable, role-tailored links for recruiters and hiring managers. Opening a link automatically computes your live JD match and logs views.
        </p>

        {error && (
          <div style={{ padding: "8px 12px", borderRadius: 6, background: "#fef2f2", color: "#b91c1c", fontSize: 13, marginBottom: 12 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} style={{ display: "grid", gap: 10, padding: 14, borderRadius: 8, border: "1px solid var(--border-subtle, #e2e8f0)", marginBottom: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input
              type="text"
              required
              placeholder="Link Title (e.g. Stripe Backend Role)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
            />
            <input
              type="text"
              placeholder="Target Role (e.g. AI / ML Engineer)"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
            />
            <input
              type="text"
              placeholder="Organization (optional)"
              value={recipientOrg}
              onChange={(e) => setRecipientOrg(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
            />
            <input
              type="text"
              placeholder="Recruiter Name (optional)"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
            />
          </div>
          <textarea
            rows={3}
            placeholder="Paste Job Description (optional — pre-computes live JD match for the recruiter)"
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13, resize: "vertical" }}
          />
          <button
            type="submit"
            disabled={creating}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              padding: "8px 14px",
              borderRadius: 6,
              border: "none",
              background: "var(--accent-primary, #0f172a)",
              color: "#ffffff",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {creating ? <Loader2 size={14} /> : <Plus size={14} />}
            <span>{creating ? "Creating..." : "Create Trackable Link"}</span>
          </button>
        </form>

        {loading ? (
          <div style={{ padding: 24, textAlign: "center", fontSize: 13 }}>Loading share links...</div>
        ) : links.length === 0 ? (
          <div style={{ padding: 20, textAlign: "center", fontSize: 13, color: "var(--text-muted, #64748b)" }}>
            No share links created yet.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {links.map((lk) => (
              <div
                key={lk.id}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border-subtle, #e2e8f0)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  opacity: lk.is_active ? 1 : 0.6,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {lk.title}{" "}
                    {lk.recipient_org && (
                      <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted, #64748b)" }}>
                        · {lk.recipient_org}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted, #64748b)", marginTop: 2, display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <span>Slug: <code>{lk.slug}</code></span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Eye size={12} /> {lk.view_count} views
                    </span>
                    {lk.target_role && <span>Role: {lk.target_role}</span>}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => copyLink(lk.slug)}
                    title="Copy Shareable URL"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "6px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--border-subtle, #cbd5e1)",
                      background: "transparent",
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    {copiedSlug === lk.slug ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedSlug === lk.slug ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(lk)}
                    title={lk.is_active ? "Disable Link" : "Enable Link"}
                    style={{ padding: 6, borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", background: "transparent", cursor: "pointer" }}
                  >
                    <Power size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(lk.id)}
                    title="Delete Link"
                    style={{ padding: 6, borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", background: "transparent", color: "#dc2626", cursor: "pointer" }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
