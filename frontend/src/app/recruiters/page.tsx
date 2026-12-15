"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { API_BASE } from "../../config";
import { Building2, Plus, Sparkles, ArrowRight, Network, MapPin, Briefcase, Loader2 } from "lucide-react";

interface JobItem {
  id: string;
  organization_id: string;
  organization_name?: string | null;
  title: string;
  role_category: string;
  location?: string | null;
  is_remote: boolean;
  description: string;
  required_skills_json: string[];
}

interface OrgItem {
  id: string;
  name: string;
  slug: string;
  industry?: string | null;
  website?: string | null;
  description?: string | null;
  jobs: JobItem[];
}

interface CandidateMatch {
  candidate: {
    id: string;
    name: string;
    github_username?: string | null;
    headline?: string | null;
    top_skills: string[];
  };
  fit_score: number;
  overall_fit: string;
  proven_capabilities: string[];
}

export default function RecruitersHubPage() {
  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create org form
  const [orgName, setOrgName] = useState("");
  const [orgIndustry, setOrgIndustry] = useState("");
  const [orgDesc, setOrgDesc] = useState("");

  // Batch JD Matcher
  const [jdTitle, setJdTitle] = useState("Backend Systems Engineer");
  const [jdText, setJdText] = useState("");
  const [matches, setMatches] = useState<CandidateMatch[]>([]);
  const [matching, setMatching] = useState(false);

  async function loadOrgs() {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/organizations`);
      if (res.ok) setOrgs(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOrgs();
  }, []);

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim()) return;
    const res = await fetch(`${API_BASE}/organizations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: orgName.trim(),
        industry: orgIndustry.trim() || null,
        description: orgDesc.trim() || null,
      }),
    });
    if (res.ok) {
      const created: OrgItem = await res.json();
      setOrgs((prev) => [created, ...prev]);
      setOrgName("");
      setOrgIndustry("");
      setOrgDesc("");
    }
  }

  async function handleBatchMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!jdText.trim()) return;
    try {
      setMatching(true);
      const res = await fetch(`${API_BASE}/organizations/match-candidates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: jdTitle.trim() || "Target Role",
          job_description_text: jdText.trim(),
          min_fit_score: 0,
        }),
      });
      if (res.ok) {
        setMatches(await res.json());
      }
    } finally {
      setMatching(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#FAF8F4", color: "#0F172A" }}>
      <nav
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 28px",
          borderBottom: "1px solid #E2DDD3",
          background: "rgba(250, 248, 244, 0.92)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#0F172A", textDecoration: "none", fontWeight: 800 }}>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "#0F172A", color: "#FAF8F4", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Network size={16} />
          </div>
          <span>Career Graph · Recruiter &amp; Organization Hub</span>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Link href="/talent" style={{ fontSize: 13, fontWeight: 600, color: "#1E40AF", textDecoration: "none", padding: "6px 12px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF" }}>
            Browse Talent Directory
          </Link>
          <Link href="/" style={{ fontSize: 13, fontWeight: 600, color: "#475569", textDecoration: "none" }}>
            Candidate App
          </Link>
        </div>
      </nav>

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "36px 24px", display: "grid", gap: 32 }}>
        {/* Evidence-Verified Batch Matcher */}
        <section style={{ background: "#FFFFFF", border: "1px solid #E2DDD3", borderRadius: 12, padding: 24, boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#1E40AF", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
            <Sparkles size={14} />
            <span>EVIDENCE-BACKED CANDIDATE MATCHING</span>
          </div>
          <h1 style={{ margin: "0 0 8px", fontSize: 24, fontWeight: 800, color: "#0F172A" }}>Match Any Job Description Against Verified Talent</h1>
          <p style={{ margin: "0 0 18px", color: "#475569", fontSize: 14 }}>
            Paste your role requirements below to rank opted-in candidates by proven commit and project evidence.
          </p>

          <form onSubmit={handleBatchMatch} style={{ display: "grid", gap: 12 }}>
            <input
              type="text"
              placeholder="Role Title (e.g. Senior AI Engineer)"
              value={jdTitle}
              onChange={(e) => setJdTitle(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#FAF8F4", color: "#0F172A", fontSize: 14 }}
            />
            <textarea
              rows={4}
              required
              placeholder="Paste full Job Description (skills, systems, domain requirements)..."
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#FAF8F4", color: "#0F172A", fontSize: 14 }}
            />
            <button
              type="submit"
              disabled={matching}
              style={{ width: "fit-content", display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 8, border: "none", background: "#0F172A", color: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
            >
              {matching ? <Loader2 size={15} /> : <Sparkles size={15} />}
              <span>{matching ? "Matching Candidates..." : "Find Verified Matches"}</span>
            </button>
          </form>

          {matches.length > 0 && (
            <div style={{ marginTop: 20, display: "grid", gap: 12 }}>
              {matches.map((m) => (
                <div
                  key={m.candidate.id}
                  style={{
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid #E2DDD3",
                    background: "#FAF8F4",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: "#0F172A" }}>
                      {m.candidate.name}{" "}
                      <span style={{ fontSize: 12, color: "#15803D", marginLeft: 8 }}>
                        {m.fit_score}% ({m.overall_fit})
                      </span>
                    </div>
                    {m.candidate.headline && <div style={{ fontSize: 13, color: "#475569", marginTop: 2 }}>{m.candidate.headline}</div>}
                    {m.proven_capabilities.length > 0 && (
                      <div style={{ fontSize: 12, color: "#334155", marginTop: 6 }}>
                        Proven: {m.proven_capabilities.join(", ")}
                      </div>
                    )}
                  </div>
                  <Link
                    href={`/p/${encodeURIComponent(m.candidate.github_username || m.candidate.id)}`}
                    style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 14px", borderRadius: 8, background: "#1E40AF", color: "#FFFFFF", textDecoration: "none", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}
                  >
                    <span>Inspect &amp; Connect</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Register Organization & Browse Active Orgs */}
        <section style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: 24 }}>
          <div style={{ background: "#FFFFFF", border: "1px solid #E2DDD3", borderRadius: 12, padding: 20, height: "fit-content" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Building2 size={18} color="#1E40AF" />
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0F172A" }}>Register Organization</h2>
            </div>
            <form onSubmit={handleCreateOrg} style={{ display: "grid", gap: 10 }}>
              <input
                type="text"
                required
                placeholder="Organization Name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FAF8F4", color: "#0F172A", fontSize: 13 }}
              />
              <input
                type="text"
                placeholder="Industry (e.g. AI Infrastructure)"
                value={orgIndustry}
                onChange={(e) => setOrgIndustry(e.target.value)}
                style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FAF8F4", color: "#0F172A", fontSize: 13 }}
              />
              <textarea
                rows={3}
                placeholder="Short description of what your team builds..."
                value={orgDesc}
                onChange={(e) => setOrgDesc(e.target.value)}
                style={{ padding: "9px 11px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FAF8F4", color: "#0F172A", fontSize: 13 }}
              />
              <button
                type="submit"
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 14px", borderRadius: 6, border: "none", background: "#0F172A", color: "#FFFFFF", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
              >
                <Plus size={14} />
                <span>Create Organization</span>
              </button>
            </form>
          </div>

          <div style={{ display: "grid", gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0F172A" }}>Active Organizations &amp; Open Roles</h2>
            {loading ? (
              <div style={{ color: "#64748B", fontSize: 14 }}>Loading organizations...</div>
            ) : orgs.length === 0 ? (
              <div style={{ padding: 24, borderRadius: 10, border: "1px solid #E2DDD3", background: "#FFFFFF", color: "#64748B", fontSize: 14 }}>
                No organizations registered yet. Create one on the left!
              </div>
            ) : (
              orgs.map((org) => (
                <div key={org.id} style={{ background: "#FFFFFF", border: "1px solid #E2DDD3", borderRadius: 12, padding: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0F172A" }}>{org.name}</h3>
                    {org.industry && <span style={{ fontSize: 12, color: "#1E40AF", fontWeight: 600 }}>{org.industry}</span>}
                  </div>
                  {org.description && <p style={{ margin: "6px 0 0", fontSize: 13, color: "#475569" }}>{org.description}</p>}
                  {org.jobs.length > 0 && (
                    <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                      {org.jobs.map((job) => (
                        <div key={job.id} style={{ padding: 10, borderRadius: 8, background: "#FAF8F4", border: "1px solid #E2DDD3", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 6, color: "#0F172A" }}>
                              <Briefcase size={12} color="#15803D" /> {job.title}
                            </div>
                            <div style={{ fontSize: 11, color: "#64748B", marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
                              <MapPin size={11} /> {job.location || (job.is_remote ? "Remote" : "Hybrid")}
                            </div>
                          </div>
                          <span style={{ fontSize: 11, color: "#334155", fontWeight: 600 }}>{job.role_category}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
