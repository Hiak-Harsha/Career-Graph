"use client";

import React, { useEffect, useState } from "react";
import { apiFetch, API_BASE } from "../../config";
import { X, Send, Inbox, Check, Archive, Loader2, Sparkles } from "lucide-react";

interface InquiryItem {
  id: string;
  direction: string;
  sender_name: string;
  sender_email: string;
  sender_org?: string | null;
  target_role?: string | null;
  message: string;
  match_score_snapshot?: number | null;
  share_slug?: string | null;
  status: string;
  created_at: string;
}

interface JobOption {
  id: string;
  organization_id: string;
  organization_name?: string | null;
  title: string;
  role_category: string;
}

interface OutreachHubModalProps {
  open: boolean;
  onClose: () => void;
  defaultRole?: string;
}

export function OutreachHubModal({ open, onClose, defaultRole = "Software Engineer" }: OutreachHubModalProps) {
  const [tab, setTab] = useState<"ping" | "inbox">("ping");
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [jobs, setJobs] = useState<JobOption[]>([]);
  const [loading, setLoading] = useState(false);

  // Ping form
  const [selectedJobId, setSelectedJobId] = useState("");
  const [recipientOrg, setRecipientOrg] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [targetRole, setTargetRole] = useState(defaultRole);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setTargetRole(defaultRole);
      void loadData();
    }
  }, [open, defaultRole]);

  async function loadData() {
    try {
      setLoading(true);
      const [inqRes, jobsRes] = await Promise.all([
        apiFetch("/api/inquiries"),
        fetch(`${API_BASE}/jobs`),
      ]);
      if (inqRes.ok) setInquiries(await inqRes.json());
      if (jobsRes.ok) setJobs(await jobsRes.json());
    } finally {
      setLoading(false);
    }
  }

  async function handlePing(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    try {
      setSending(true);
      setError("");
      setStatusMsg("");
      const res = await apiFetch("/api/outreach/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_posting_id: selectedJobId || null,
          recipient_org: recipientOrg.trim() || null,
          recipient_email: recipientEmail.trim() || null,
          target_role: targetRole.trim() || null,
          message: message.trim(),
          attach_share_link: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to send ping.");
      }
      const created: InquiryItem = await res.json();
      setInquiries((prev) => [created, ...prev]);
      setMessage("");
      setRecipientOrg("");
      setRecipientEmail("");
      setSelectedJobId("");
      setStatusMsg(
        `Ping sent with tailored ShareLink${created.match_score_snapshot != null ? ` (${created.match_score_snapshot}% verified match)` : ""}!`
      );
      setTab("inbox");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error sending ping");
    } finally {
      setSending(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    const res = await apiFetch(`/api/inquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const updated: InquiryItem = await res.json();
      setInquiries((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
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
            <Send size={18} />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Recruiter Outreach & Connections</h2>
          </div>
          <button type="button" onClick={onClose} style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit" }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setTab("ping")}
            style={{
              padding: "7px 14px",
              borderRadius: 6,
              border: "1px solid var(--border-subtle, #cbd5e1)",
              background: tab === "ping" ? "var(--accent-primary, #0f172a)" : "transparent",
              color: tab === "ping" ? "#ffffff" : "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Send size={13} />
            <span>Ping a Recruiter / Org</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("inbox")}
            style={{
              padding: "7px 14px",
              borderRadius: 6,
              border: "1px solid var(--border-subtle, #cbd5e1)",
              background: tab === "inbox" ? "var(--accent-primary, #0f172a)" : "transparent",
              color: tab === "inbox" ? "#ffffff" : "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Inbox size={13} />
            <span>Connections & Pings ({inquiries.length})</span>
          </button>
        </div>

        {statusMsg && (
          <div style={{ padding: "8px 12px", borderRadius: 6, background: "#ecfdf5", color: "#065f46", fontSize: 13, marginBottom: 12 }}>
            {statusMsg}
          </div>
        )}
        {error && (
          <div style={{ padding: "8px 12px", borderRadius: 6, background: "#fef2f2", color: "#b91c1c", fontSize: 13, marginBottom: 12 }}>
            {error}
          </div>
        )}

        {tab === "ping" ? (
          <form onSubmit={handlePing} style={{ display: "grid", gap: 12 }}>
            {jobs.length > 0 && (
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Target Open Role (optional)
                </label>
                <select
                  value={selectedJobId}
                  onChange={(e) => {
                    setSelectedJobId(e.target.value);
                    const found = jobs.find((j) => j.id === e.target.value);
                    if (found) {
                      setTargetRole(found.title);
                      if (found.organization_name) setRecipientOrg(found.organization_name);
                    }
                  }}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
                >
                  <option value="">-- Custom Recruiter / Organization --</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.organization_name ? `${j.organization_name} — ` : ""}{j.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <input
                type="text"
                placeholder="Organization / Company"
                value={recipientOrg}
                onChange={(e) => setRecipientOrg(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
              />
              <input
                type="email"
                placeholder="Recruiter Email (optional)"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
              />
            </div>

            <input
              type="text"
              placeholder="Target Role"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
            />

            <textarea
              rows={4}
              required
              placeholder="Short pitch — Career Graph will automatically attach a tailored ShareLink & your verified role match score..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border-subtle, #cbd5e1)", fontSize: 13 }}
            />

            <button
              type="submit"
              disabled={sending}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                padding: "9px 16px",
                borderRadius: 6,
                border: "none",
                background: "var(--accent-primary, #0f172a)",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {sending ? <Loader2 size={14} /> : <Sparkles size={14} />}
              <span>{sending ? "Sending Ping..." : "Send Verified Ping + ShareLink"}</span>
            </button>
          </form>
        ) : loading ? (
          <div style={{ padding: 24, textAlign: "center", fontSize: 13 }}>Loading connections...</div>
        ) : inquiries.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: "var(--text-muted, #64748b)" }}>
            No recruiter connections or outreach pings yet.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {inquiries.map((inq) => (
              <div key={inq.id} style={{ padding: 12, borderRadius: 8, border: "1px solid var(--border-subtle, #e2e8f0)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {inq.direction === "CANDIDATE_PING" ? `Outgoing Ping → ${inq.sender_org || inq.sender_email}` : `${inq.sender_name} (${inq.sender_org || inq.sender_email})`}
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "#e2e8f0", color: "#0f172a" }}>
                    {inq.status}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted, #64748b)", marginTop: 2 }}>
                  {inq.target_role && <span>Role: {inq.target_role} · </span>}
                  {inq.match_score_snapshot != null && <span>Match: {inq.match_score_snapshot}% · </span>}
                  {inq.share_slug && <span>Share: <code>{inq.share_slug}</code></span>}
                </div>
                <p style={{ margin: "8px 0", fontSize: 13 }}>{inq.message}</p>
                {inq.direction === "RECRUITER_TO_CANDIDATE" && inq.status === "PENDING" && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => updateStatus(inq.id, "ACCEPTED")}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 6, border: "none", background: "#059669", color: "#fff", fontSize: 12, cursor: "pointer" }}
                    >
                      <Check size={12} /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(inq.id, "ARCHIVED")}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 6, border: "1px solid #cbd5e1", background: "transparent", fontSize: 12, cursor: "pointer" }}
                    >
                      <Archive size={12} /> Archive
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
