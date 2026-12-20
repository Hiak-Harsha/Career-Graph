"use client";

import React from "react";
import { motion } from "framer-motion";
import styles from "./SkillProgressView.module.css";
import type { SkillProgress } from "../../types";
import { TrendingUp, TrendingDown, Minus, ShieldCheck } from "lucide-react";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { easeOut, springSnappy } from "../../lib/motion";

const NOISE_SKILLS = new Set([
  "mako",
  "batchfile",
  "vbscript",
  "makefile",
  "cmake",
  "shell",
  "dockerfile",
  "procfile",
  "nix",
]);

interface SkillProgressViewProps {
  skillsProgress: SkillProgress[];
  /** When true, hides config/template noise skills and ranks by real repo evidence. */
  curated?: boolean;
}

function getTrajectoryBadge(trajectory: string) {
  switch (trajectory) {
    case "INCREASING":
      return (
        <span className={`traj-up ${styles.trajBadge}`}>
          <TrendingUp size={12} />
          <span>Growing</span>
        </span>
      );
    case "DECREASING":
      return (
        <span className={`traj-down ${styles.trajBadge}`}>
          <TrendingDown size={12} />
          <span>Declining</span>
        </span>
      );
    default:
      return (
        <span className={`traj-stable ${styles.trajBadge}`}>
          <Minus size={12} />
          <span>Stable</span>
        </span>
      );
  }
}

function getFreshnessIndicator(trajectory: string, evidenceCount: number) {
  if (trajectory === "INCREASING" || evidenceCount >= 5) {
    return (
      <span className="badge badge-success" style={{ fontSize: "0.68rem", gap: "0.25rem" }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#15803D", display: "inline-block" }} />
        Active
      </span>
    );
  }
  if (trajectory === "DECREASING") {
    return (
      <span className="badge badge-warning" style={{ fontSize: "0.68rem", gap: "0.25rem" }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#B45309", display: "inline-block" }} />
        Decaying
      </span>
    );
  }
  return (
    <span className="badge badge-neutral" style={{ fontSize: "0.68rem", gap: "0.25rem" }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#78736A", display: "inline-block" }} />
      Maintained
    </span>
  );
}

function normalizePct(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value <= 1 ? Math.round(value * 100) : Math.min(100, Math.round(value));
}

export function SkillProgressView({
  skillsProgress,
  curated = false,
}: SkillProgressViewProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const filtered = curated
    ? skillsProgress.filter((sp) => !NOISE_SKILLS.has(sp.skill.name.toLowerCase()))
    : skillsProgress;

  // Rank by real repo breadth (evidence_count) first so 1-repo skills never outrank Python/TS
  const maxEvidence = Math.max(1, ...filtered.map((sp) => sp.evidence_count || 0));
  const sorted = [...filtered].sort((a, b) => {
    const evDiff = (b.evidence_count || 0) - (a.evidence_count || 0);
    if (evDiff !== 0) return evDiff;
    return normalizePct(b.depth_score) - normalizePct(a.depth_score);
  });
  const displayList = curated ? sorted.slice(0, 12) : sorted;

  return (
    <div className={styles.root}>
      {!curated && (
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Skill Progression</h1>
          <p className={styles.pageSubtitle}>
            Evidence-backed repository breadth, recency telemetry, and activity indicators
          </p>
        </div>
      )}

      {curated && displayList.length > 0 && (
        <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: "-0.75rem 0 0.75rem" }}>
          Ranked by verified repository count across your GitHub workspace (template/build files like Mako, Makefile, and Batchfile excluded).
        </p>
      )}

      {displayList.length === 0 ? (
        <p className={styles.empty}>No skill progression data detected yet. Sync GitHub to analyze.</p>
      ) : (
        <div className={styles.skillsGrid}>
          {displayList.map((sp, i) => {
            const pct = curated
              ? Math.max(8, Math.round(((sp.evidence_count || 0) / maxEvidence) * 100))
              : normalizePct(sp.depth_score);
            return (
              <motion.div
                key={sp.id ?? sp.skill.id ?? i}
                className={`${styles.skillCard} surface`}
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 14 }}
                whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                transition={{ ...springSnappy, delay: Math.min(i * 0.035, 0.28) }}
              >
                <div className={styles.skillHeader}>
                  <h3 className={styles.skillName}>{sp.skill.name}</h3>
                  <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                    {getFreshnessIndicator(sp.trajectory, sp.evidence_count)}
                    {!curated && (
                      <span className={styles.skillLevelBadge}>
                        {sp.current_level.charAt(0) + sp.current_level.slice(1).toLowerCase()}
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.progressSection}>
                  <div className={styles.progressHeader}>
                    <span className={styles.progressLabel}>
                      {curated ? "Relative Repo Breadth" : "Depth Score"}
                    </span>
                    <span className={styles.progressPct}>
                      {curated
                        ? `${sp.evidence_count} repo${sp.evidence_count !== 1 ? "s" : ""}`
                        : `${pct}%`}
                    </span>
                  </div>
                  <div className={styles.progressTrack}>
                    <motion.div
                      className={styles.progressFill}
                      initial={prefersReducedMotion ? { width: `${pct}%` } : { width: 0 }}
                      whileInView={{ width: `${pct}%` }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.75, ease: easeOut, delay: Math.min(i * 0.03, 0.25) }}
                    />
                  </div>
                </div>

                <div className={styles.metaRow}>
                  <div className={styles.evidenceCount}>
                    <ShieldCheck size={13} color="var(--accent)" />
                    <span>
                      {curated
                        ? `${sp.evidence_count} repo${sp.evidence_count !== 1 ? "s" : ""}`
                        : `${sp.evidence_count} evidence item${sp.evidence_count !== 1 ? "s" : ""}`}
                    </span>
                  </div>
                  {getTrajectoryBadge(sp.trajectory)}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
