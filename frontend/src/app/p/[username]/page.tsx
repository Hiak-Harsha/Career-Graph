"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { API_BASE } from "../../../config";
import type { PortfolioData, RecruiterMatch, ResumeData, ShareLinkItem, ShareLinkPublicPayload } from "../../../types";
import { PortfolioView } from "../../../components/portfolio/PortfolioView";
import { SequentialCareerSpine } from "../../../components/graph/SequentialCareerSpine";
import { AtsCleanResumeView } from "../../../components/resume/AtsCleanResumeView";
import { Network, Loader2, ArrowLeft, Zap, Globe, ShieldCheck, ExternalLink, Code2, ArrowRight, Download, Target, Send, X, FileText, GitBranch } from "lucide-react";
import Link from "next/link";

export default function PublicPortfolioPage() {
  const params = useParams();
  const username = (params?.username as string) || "demo";
  const [data, setData] = useState<PortfolioData | null>(null);
  const [shareMeta, setShareMeta] = useState<ShareLinkItem | null>(null);
  const [shareMatch, setShareMatch] = useState<RecruiterMatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recruiterSkimMode, setRecruiterSkimMode] = useState(false);
  const [publicTab, setPublicTab] = useState<"portfolio" | "graph" | "resume">("portfolio");
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectName, setConnectName] = useState("");
  const [connectEmail, setConnectEmail] = useState("");
  const [connectOrg, setConnectOrg] = useState("");
  const [connectMsg, setConnectMsg] = useState("");
  const [connectSent, setConnectSent] = useState(false);
  const [connectSending, setConnectSending] = useState(false);

  useEffect(() => {
    async function loadPublic() {
      try {
        setLoading(true);
        setError("");
        const shareSlug =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("share")
            : null;

        if (shareSlug) {
          const shareRes = await fetch(`${API_BASE}/p/share/${encodeURIComponent(shareSlug)}`);
          if (!shareRes.ok) {
            throw new Error("This tailored share link is invalid, inactive, or expired.");
          }
          const payload: ShareLinkPublicPayload = await shareRes.json();
          setData(payload.portfolio);
          setShareMeta(payload.share_link);
          setShareMatch(payload.recruiter_match || null);
          if (payload.portfolio.profile?.name) {
            document.title = `${payload.portfolio.profile.name} — ${payload.share_link.title}`;
          }
          return;
        }

        const res = await fetch(`${API_BASE}/portfolio/public/${encodeURIComponent(username)}`);
        if (!res.ok) {
          throw new Error("Portfolio not found for this username or identifier.");
        }
        const portfolioJson: PortfolioData = await res.json();
        setData(portfolioJson);

        // Update dynamic page title
        if (portfolioJson.profile?.name) {
          document.title = `${portfolioJson.profile.name} — Verified Career Graph & Portfolio`;
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Unable to load public portfolio.");
      } finally {
        setLoading(false);
      }
    }
    void loadPublic();
  }, [username]);

  function handleExportDownload(fmt: "latex" | "docx" | "markdown") {
    const targetId = data?.profile?.github_username || username;
    if (shareMeta?.slug) {
      void fetch(`${API_BASE}/p/share/${encodeURIComponent(shareMeta.slug)}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_type: "DOWNLOAD_RESUME", metadata_json: { format: fmt } }),
      }).catch(() => {});
    }
    window.open(`${API_BASE}/p/${encodeURIComponent(targetId)}/export/${fmt}`, "_blank", "noopener,noreferrer");
  }

  async function handleConnectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!connectName.trim() || !connectEmail.trim() || !connectMsg.trim()) return;
    try {
      setConnectSending(true);
      const targetId = data?.profile?.github_username || username;
      const res = await fetch(`${API_BASE}/p/${encodeURIComponent(targetId)}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_name: connectName.trim(),
          sender_email: connectEmail.trim(),
          sender_org: connectOrg.trim() || null,
          target_role: shareMeta?.target_role || null,
          message: connectMsg.trim(),
          share_slug: shareMeta?.slug || null,
        }),
      });
      if (res.ok) {
        setConnectSent(true);
        setConnectMsg("");
      }
    } finally {
      setConnectSending(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--surface-base, #0b1120)", color: "var(--text-primary, #f8fafc)" }}>
      {/* Top Banner Navigation */}
      <nav
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 28px",
          borderBottom: "1px solid var(--border-subtle, #334155)",
          background: "rgba(15, 23, 42, 0.8)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1.2rem" }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              color: "var(--text-primary, #f8fafc)",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 6,
                background: "var(--accent-primary, #38bdf8)",
                color: "#0f172a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Network size={16} />
            </div>
            <span>Career Graph</span>
          </Link>

          {data && (
            <div style={{ display: "flex", background: "rgba(30, 41, 59, 0.6)", borderRadius: 6, padding: 3, gap: 2, border: "1px solid var(--border-subtle, #334155)" }}>
              <button
                type="button"
                onClick={() => { setRecruiterSkimMode(false); setPublicTab("portfolio"); }}
                style={{
                  background: !recruiterSkimMode && publicTab === "portfolio" ? "var(--accent-primary, #38bdf8)" : "transparent",
                  color: !recruiterSkimMode && publicTab === "portfolio" ? "#0f172a" : "var(--text-muted, #94a3b8)",
                  border: "none",
                  padding: "4px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Globe size={12} />
                <span>Portfolio</span>
              </button>
              <button
                type="button"
                onClick={() => { setRecruiterSkimMode(false); setPublicTab("graph"); }}
                style={{
                  background: !recruiterSkimMode && publicTab === "graph" ? "var(--accent-primary, #38bdf8)" : "transparent",
                  color: !recruiterSkimMode && publicTab === "graph" ? "#0f172a" : "var(--text-muted, #94a3b8)",
                  border: "none",
                  padding: "4px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <GitBranch size={12} />
                <span>Career Graph</span>
              </button>
              <button
                type="button"
                onClick={() => { setRecruiterSkimMode(false); setPublicTab("resume"); }}
                style={{
                  background: !recruiterSkimMode && publicTab === "resume" ? "var(--accent-primary, #38bdf8)" : "transparent",
                  color: !recruiterSkimMode && publicTab === "resume" ? "#0f172a" : "var(--text-muted, #94a3b8)",
                  border: "none",
                  padding: "4px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <FileText size={12} />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={() => setRecruiterSkimMode(true)}
                style={{
                  background: recruiterSkimMode ? "var(--accent-primary, #38bdf8)" : "transparent",
                  color: recruiterSkimMode ? "#0f172a" : "var(--text-muted, #94a3b8)",
                  border: "none",
                  padding: "4px 10px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Zap size={12} />
                <span>15s Skim</span>
              </button>
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {data && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {(["docx", "latex", "markdown"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleExportDownload(fmt)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    color: "var(--text-primary, #f8fafc)",
                    background: "rgba(30, 41, 59, 0.7)",
                    border: "1px solid var(--border-subtle, #334155)",
                    borderRadius: 6,
                    padding: "5px 9px",
                    cursor: "pointer",
                  }}
                >
                  <Download size={11} />
                  <span>{fmt === "latex" ? ".TEX" : fmt === "docx" ? ".DOCX" : ".MD"}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setConnectSent(false);
                  setShowConnectModal(true);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#0f172a",
                  background: "var(--accent-primary, #38bdf8)",
                  border: "none",
                  borderRadius: 6,
                  padding: "6px 11px",
                  cursor: "pointer",
                }}
              >
                <Send size={12} />
                <span>Connect</span>
              </button>
            </div>
          )}

          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              fontWeight: 600,
              color: "var(--text-muted, #94a3b8)",
              textDecoration: "none",
              padding: "6px 12px",
              borderRadius: 6,
              border: "1px solid var(--border-subtle, #334155)",
            }}
          >
            <ArrowLeft size={12} />
            <span>Open Career Graph App</span>
          </Link>
        </div>
      </nav>

      {data && !loading && shareMatch && (
        <div
          style={{
            maxWidth: 1080,
            margin: "18px auto 0",
            padding: "0 24px",
          }}
        >
          <div
            style={{
              background: "linear-gradient(135deg, rgba(14, 165, 233, 0.14), rgba(16, 185, 129, 0.1))",
              border: "1px solid rgba(56, 189, 248, 0.35)",
              borderRadius: 12,
              padding: "16px 20px",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "#38bdf8", textTransform: "uppercase" }}>
                <Target size={14} />
                <span>Tailored Role Match · {shareMeta?.title}</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 600, marginTop: 4 }}>
                {shareMatch.role_name} — {shareMatch.role_fit?.overall_fit} Fit
              </div>
              {(shareMatch.proven_capabilities?.length ?? 0) > 0 && (
                <div style={{ fontSize: 12, color: "var(--text-muted, #cbd5e1)", marginTop: 4 }}>
                  Verified Match: {shareMatch.proven_capabilities?.slice(0, 6).join(", ")}
                </div>
              )}
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#34d399" }}>
                {Math.round(shareMatch.role_fit?.fit_score ?? 0)}%
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted, #94a3b8)" }}>Evidence-Backed Score</div>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "120px 20px",
            color: "var(--text-muted, #94a3b8)",
            gap: 12,
          }}
        >
          <Loader2 size={32} className="animate-spin" color="var(--accent-primary, #38bdf8)" />
          <p>Loading verified public portfolio for @{username}...</p>
        </div>
      )}

      {error && !loading && (
        <div
          style={{
            maxWidth: 600,
            margin: "80px auto",
            padding: "32px",
            textAlign: "center",
            background: "var(--bg-surface, #0f172a)",
            border: "1px solid var(--border-subtle, #334155)",
            borderRadius: 12,
          }}
        >
          <h2 style={{ color: "var(--text-primary, #f8fafc)", fontSize: 20, marginBottom: 8 }}>
            Portfolio Not Found
          </h2>
          <p style={{ color: "var(--text-muted, #94a3b8)", fontSize: 14, marginBottom: 20 }}>
            {error}
          </p>
          <Link
            href="/"
            style={{
              display: "inline-block",
              padding: "8px 16px",
              background: "var(--accent-primary, #38bdf8)",
              color: "#0f172a",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Return to Homepage
          </Link>
        </div>
      )}

      {data && !loading && (
        recruiterSkimMode ? (
          /* 15-Second Recruiter Fast Skim View */
          <div style={{ maxWidth: 840, margin: "2rem auto", padding: "0 1.5rem" }}>
            <div
              style={{
                background: "rgba(15, 23, 42, 0.7)",
                border: "1px solid var(--border-subtle, #334155)",
                borderRadius: 12,
                padding: "2rem",
                display: "flex",
                flexDirection: "column",
                gap: "1.5rem",
                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3)",
              }}
            >
              {/* Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                    <h1 style={{ fontSize: "1.6rem", fontWeight: 700, margin: 0 }}>{data.profile.name}</h1>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(56, 189, 248, 0.15)", color: "#38bdf8", padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600 }}>
                      <ShieldCheck size={12} /> Verified
                    </span>
                  </div>
                  <p style={{ color: "#94a3b8", fontSize: "1rem", marginTop: "0.25rem", marginBottom: 0 }}>
                    {data.profile.headline || "Software & AI Systems Engineer"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setRecruiterSkimMode(false)}
                  style={{
                    background: "transparent",
                    border: "1px solid var(--accent-primary, #38bdf8)",
                    color: "var(--accent-primary, #38bdf8)",
                    padding: "6px 12px",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <span>View Full Details</span>
                  <ArrowRight size={12} />
                </button>
              </div>

              {/* Core Competencies Cloud */}
              <div>
                <h3 style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#94a3b8", marginBottom: "0.6rem" }}>
                  Verified Competencies & Domains
                </h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                  {data.domain_progress.map((dp) => (
                    <span
                      key={dp.id}
                      style={{
                        background: "rgba(30, 41, 59, 0.8)",
                        border: "1px solid rgba(56, 189, 248, 0.3)",
                        color: "#f8fafc",
                        padding: "4px 10px",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 500,
                      }}
                    >
                      {dp.domain.name} · {dp.current_level}
                    </span>
                  ))}
                  {data.skills.slice(0, 6).map((sp) => (
                    <span
                      key={sp.id}
                      style={{
                        background: "rgba(30, 41, 59, 0.5)",
                        border: "1px solid rgba(148, 163, 184, 0.2)",
                        color: "#94a3b8",
                        padding: "4px 8px",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                    >
                      {sp.skill.name} ({sp.evidence_count} verified)
                    </span>
                  ))}
                </div>
              </div>

              {/* Top Verified Projects */}
              <div>
                <h3 style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#94a3b8", marginBottom: "0.6rem" }}>
                  Top Verified Systems ({data.projects.length} Total)
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {data.projects.slice(0, 3).map((p) => (
                    <div
                      key={p.id}
                      style={{
                        background: "rgba(30, 41, 59, 0.5)",
                        border: "1px solid var(--border-subtle, #334155)",
                        borderRadius: 8,
                        padding: "0.9rem 1.1rem",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h4 style={{ fontSize: "0.95rem", fontWeight: 600, margin: 0, color: "#f8fafc" }}>
                          {p.title}
                        </h4>
                        {p.repository_url && (
                          <a
                            href={p.repository_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "#38bdf8", display: "flex", alignItems: "center", gap: 3, fontSize: 12, textDecoration: "none" }}
                          >
                            <Code2 size={12} />
                            <span>Repository</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                      <p style={{ fontSize: "0.85rem", color: "#94a3b8", margin: "0.4rem 0 0" }}>
                        {p.description}
                      </p>
                      {p.claims && p.claims.length > 0 && (
                        <div style={{ marginTop: "0.4rem", fontSize: "0.8rem", color: "#38bdf8", fontStyle: "italic" }}>
                          &ldquo;{p.claims[0].claim}&rdquo;
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : publicTab === "graph" ? (
          <div style={{ maxWidth: 1120, margin: "24px auto", padding: "0 24px" }}>
            <SequentialCareerSpine projects={data.projects || []} />
          </div>
        ) : publicTab === "resume" ? (
          <div style={{ maxWidth: 920, margin: "24px auto", padding: "0 24px" }}>
            <div style={{ background: "#ffffff", borderRadius: 12, padding: 24, color: "#0f172a" }}>
              <AtsCleanResumeView
                resumeData={{
                  ...(data.public_resume as unknown as ResumeData),
                  profile: data.profile,
                }}
              />
            </div>
          </div>
        ) : (
          <PortfolioView portfolioData={data} loading={false} isPublic={true} />
        )
      )}

      {showConnectModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 900,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#0f172a",
              color: "#f8fafc",
              border: "1px solid #334155",
              borderRadius: 12,
              width: "100%",
              maxWidth: 480,
              padding: 24,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                Connect with {data?.profile?.name || username}
              </h3>
              <button
                type="button"
                onClick={() => setShowConnectModal(false)}
                style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>
            {connectSent ? (
              <div style={{ padding: 16, borderRadius: 8, background: "rgba(16, 185, 129, 0.15)", color: "#34d399", fontSize: 14 }}>
                Your connection request has been sent! {data?.profile?.name || "The candidate"} will see it in their Career Graph Inbox.
              </div>
            ) : (
              <form onSubmit={handleConnectSubmit} style={{ display: "grid", gap: 10 }}>
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={connectName}
                  onChange={(e) => setConnectName(e.target.value)}
                  style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #334155", background: "#0b1120", color: "#f8fafc", fontSize: 13 }}
                />
                <input
                  type="email"
                  required
                  placeholder="Your Work Email"
                  value={connectEmail}
                  onChange={(e) => setConnectEmail(e.target.value)}
                  style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #334155", background: "#0b1120", color: "#f8fafc", fontSize: 13 }}
                />
                <input
                  type="text"
                  placeholder="Organization / Company"
                  value={connectOrg}
                  onChange={(e) => setConnectOrg(e.target.value)}
                  style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #334155", background: "#0b1120", color: "#f8fafc", fontSize: 13 }}
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Role details or interview invitation..."
                  value={connectMsg}
                  onChange={(e) => setConnectMsg(e.target.value)}
                  style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #334155", background: "#0b1120", color: "#f8fafc", fontSize: 13 }}
                />
                <button
                  type="submit"
                  disabled={connectSending}
                  style={{ padding: "9px 14px", borderRadius: 6, border: "none", background: "#38bdf8", color: "#0f172a", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                >
                  {connectSending ? "Sending..." : "Send Opportunity Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
