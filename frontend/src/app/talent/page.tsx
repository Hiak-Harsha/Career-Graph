"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { API_BASE } from "../../config";
import { Network, Search, MapPin, ShieldCheck, ArrowRight, Sparkles, Briefcase } from "lucide-react";

interface TalentCard {
  id: string;
  name: string;
  github_username?: string | null;
  headline?: string | null;
  location?: string | null;
  open_to_opportunities: boolean;
  top_skills: string[];
  top_domains: string[];
  project_count: number;
  verified_claim_count: number;
}

export default function PublicTalentDirectoryPage() {
  const [candidates, setCandidates] = useState<TalentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  async function fetchTalent() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (skillFilter.trim()) params.set("skill", skillFilter.trim());
      if (openOnly) params.set("open_only", "true");
      const res = await fetch(`${API_BASE}/talent?${params.toString()}`);
      if (res.ok) {
        setCandidates(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchTalent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openOnly]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    void fetchTalent();
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc" }}>
      <nav
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 28px",
          borderBottom: "1px solid #1e293b",
          background: "rgba(15, 23, 42, 0.85)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#f8fafc", textDecoration: "none", fontWeight: 700 }}>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "#38bdf8", color: "#0f172a", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Network size={16} />
          </div>
          <span>Career Graph · Talent Directory</span>
        </Link>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Link href="/recruiters" style={{ fontSize: 13, fontWeight: 600, color: "#38bdf8", textDecoration: "none", padding: "6px 12px", borderRadius: 6, border: "1px solid #334155" }}>
            Recruiter & Org Hub
          </Link>
          <Link href="/" style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", textDecoration: "none" }}>
            My Workspace
          </Link>
        </div>
      </nav>

      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 24px" }}>
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#34d399", marginBottom: 8 }}>
            <ShieldCheck size={14} />
            <span>EVIDENCE-VERIFIED ENGINEERS</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>Discover Verified Builders</h1>
          <p style={{ margin: "8px 0 0", color: "#94a3b8", fontSize: 15 }}>
            Every skill and claim in this directory is backed by deterministic repository commits, artifacts, and verified projects.
          </p>
        </div>

        <form onSubmit={handleSearch} style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 28 }}>
          <div style={{ flex: "1 1 260px", position: "relative" }}>
            <Search size={15} style={{ position: "absolute", left: 12, top: 11, color: "#64748b" }} />
            <input
              type="text"
              placeholder="Search by name, headline, domain, or skill..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: 8, border: "1px solid #334155", background: "#0f172a", color: "#f8fafc", fontSize: 14 }}
            />
          </div>
          <input
            type="text"
            placeholder="Filter skill (e.g. FastAPI, PyTorch)"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            style={{ width: 220, padding: "9px 12px", borderRadius: 8, border: "1px solid #334155", background: "#0f172a", color: "#f8fafc", fontSize: 14 }}
          />
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#cbd5e1", cursor: "pointer", padding: "0 8px" }}>
            <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
            <span>Open to opportunities</span>
          </label>
          <button
            type="submit"
            style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: "#38bdf8", color: "#0f172a", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
          >
            Search
          </button>
        </form>

        {loading ? (
          <div style={{ padding: 60, textAlign: "center", color: "#94a3b8" }}>Loading verified talent...</div>
        ) : candidates.length === 0 ? (
          <div style={{ padding: 60, textAlign: "center", borderRadius: 12, border: "1px solid #1e293b", color: "#94a3b8" }}>
            No public candidates matched your filters.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 18 }}>
            {candidates.map((c) => {
              const handle = c.github_username || c.id;
              return (
                <div
                  key={c.id}
                  style={{
                    background: "#0f172a",
                    border: "1px solid #1e293b",
                    borderRadius: 12,
                    padding: 20,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 14,
                  }}
                >
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{c.name}</h2>
                        {c.github_username && (
                          <div style={{ fontSize: 12, color: "#38bdf8", marginTop: 2 }}>@{c.github_username}</div>
                        )}
                      </div>
                      {c.open_to_opportunities && (
                        <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 999, background: "rgba(16, 185, 129, 0.15)", color: "#34d399", display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <Briefcase size={10} /> Open
                        </span>
                      )}
                    </div>

                    {c.headline && (
                      <p style={{ margin: "10px 0 0", fontSize: 13, color: "#cbd5e1", lineHeight: 1.45 }}>{c.headline}</p>
                    )}

                    {c.location && (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "#94a3b8", marginTop: 8 }}>
                        <MapPin size={12} /> {c.location}
                      </div>
                    )}

                    {c.top_skills.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                        {c.top_skills.slice(0, 6).map((sk) => (
                          <span key={sk} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, background: "#1e293b", color: "#e2e8f0" }}>
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid #1e293b", paddingTop: 12 }}>
                    <div style={{ fontSize: 12, color: "#94a3b8", display: "flex", gap: 10 }}>
                      <span>{c.project_count} projects</span>
                      <span>·</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                        <Sparkles size={11} color="#38bdf8" /> {c.verified_claim_count} claims
                      </span>
                    </div>
                    <Link
                      href={`/p/${encodeURIComponent(handle)}`}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 700, color: "#38bdf8", textDecoration: "none" }}
                    >
                      <span>View Graph</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
