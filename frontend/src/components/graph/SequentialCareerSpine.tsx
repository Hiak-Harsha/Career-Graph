"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Project } from "../../types";
import { Play, Pause, SkipBack, SkipForward, RotateCcw, ExternalLink, ShieldCheck, Layers, User } from "lucide-react";

interface SequentialCareerSpineProps {
  projects: Project[];
  onSelectProject?: (project: Project) => void;
}

export function SequentialCareerSpine({ projects, onSelectProject }: SequentialCareerSpineProps) {
  const orderedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      const da = new Date(a.started_at || a.created_at || "2024-01-01").getTime();
      const db = new Date(b.started_at || b.created_at || "2024-01-01").getTime();
      return da - db;
    });
  }, [projects]);

  // step = 0 means ONLY the single "You" root node is shown.
  // step = k (1..N) means projects 0..k-1 are on the horizontal line, and project k-1 has its child nodes expanded.
  const [step, setStep] = useState<number>(() => (orderedProjects.length > 0 ? 1 : 0));
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeNodeRef = useRef<HTMLDivElement | null>(null);

  // Smoothly pan the horizontal spine camera so the active project & its child nodes stay centered
  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeNodeRef.current;
    if (!container) return;
    if (step === 0) {
      if (typeof container.scrollTo === "function") {
        container.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        container.scrollLeft = 0;
      }
      return;
    }
    if (activeEl) {
      const targetLeft = Math.max(
        0,
        activeEl.offsetLeft - container.clientWidth / 2 + activeEl.clientWidth / 2
      );
      if (typeof container.scrollTo === "function") {
        container.scrollTo({ left: targetLeft, behavior: "smooth" });
      } else {
        container.scrollLeft = targetLeft;
      }
    }
  }, [step]);

  useEffect(() => {
    if (!isPlaying || orderedProjects.length === 0) return;
    const delay = speed === 1 ? 2300 : 1150;
    const timer = setInterval(() => {
      setStep((prev) => {
        if (prev >= orderedProjects.length) {
          return 0; // Loop back to single root node so the sequential build is always clear
        }
        return prev + 1;
      });
    }, delay);
    return () => clearInterval(timer);
  }, [isPlaying, speed, orderedProjects.length]);

  if (orderedProjects.length === 0) {
    return (
      <div style={{ padding: 48, textAlign: "center", color: "#64748b", fontSize: 14 }}>
        No projects yet. Connect your GitHub account to watch your sequential career graph build.
      </div>
    );
  }

  const visibleProjects = orderedProjects.slice(0, step);
  const activeIndex = step - 1;
  const activeProject = activeIndex >= 0 ? orderedProjects[activeIndex] : null;

  return (
    <div
      style={{
        background: "linear-gradient(180deg, #FAF8F4 0%, #F4F1EA 100%)",
        border: "1px solid #E2DDD3",
        borderRadius: 14,
        padding: "20px 24px 24px",
        display: "flex",
        flexDirection: "column",
        gap: 20,
        minHeight: 460,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Top Sequential Controls Bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#1E40AF", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {step === 0
              ? "Origin · Single Root Node"
              : `Step ${step} of ${orderedProjects.length} · ${activeProject?.title}`}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStep(0);
            }}
            title="Restart from Single Root Node"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "5px 9px",
              borderRadius: 6,
              border: "1px solid #CBD5E1",
              background: "#FFFFFF",
              color: "#0F172A",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={12} />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStep((prev) => Math.max(0, prev - 1));
            }}
            title="Previous Step"
            style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", cursor: "pointer" }}
          >
            <SkipBack size={13} />
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "5px 12px",
              borderRadius: 6,
              border: "none",
              background: "#0F172A",
              color: "#FFFFFF",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStep((prev) => (prev >= orderedProjects.length ? 0 : prev + 1));
            }}
            title="Next Step"
            style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", cursor: "pointer" }}
          >
            <SkipForward size={13} />
          </button>

          <button
            type="button"
            onClick={() => setSpeed(speed === 1 ? 2 : 1)}
            style={{ padding: "5px 9px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStep(orderedProjects.length);
            }}
            style={{ padding: "5px 10px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
          >
            Show All
          </button>
        </div>
      </div>

      {/* Mini-Map Scrubber Strip for all projects */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          overflowX: "auto",
          padding: "4px 2px",
        }}
        aria-label="Project sequence scrubber"
      >
        {orderedProjects.map((p, i) => {
          const isCurrent = i === activeIndex;
          const isVisited = i < step;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStep(i + 1);
              }}
              title={`P${i + 1}: ${p.title}`}
              style={{
                minWidth: isCurrent ? 34 : 22,
                height: 22,
                borderRadius: 999,
                border: isCurrent ? "1.5px solid #7C3AED" : "1px solid #CBD5E1",
                background: isCurrent ? "#7C3AED" : isVisited ? "#DBEAFE" : "#FFFFFF",
                color: isCurrent ? "#FFFFFF" : isVisited ? "#1E40AF" : "#64748B",
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.25s ease",
                flexShrink: 0,
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {/* Horizontal Spine Canvas */}
      <div
        ref={scrollContainerRef}
        style={{
          overflowX: "auto",
          padding: "28px 40% 20px 20px",
          display: "flex",
          alignItems: "flex-start",
          gap: 0,
          minHeight: 310,
          scrollBehavior: "smooth",
        }}
      >
        {/* Single Root Node: YOU */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            minWidth: 112,
            flexShrink: 0,
            transition: "all 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #0F172A, #1E40AF)",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 0 6px rgba(30, 64, 175, 0.14), 0 8px 20px rgba(15, 23, 42, 0.22)",
              border: "3px solid #FFFFFF",
            }}
          >
            <User size={24} />
          </div>
          <div style={{ marginTop: 10, fontWeight: 800, fontSize: 13, color: "#0F172A" }}>You</div>
          <div style={{ fontSize: 11, color: "#64748B" }}>Builder Core</div>
        </div>

        {/* Sequential Projects Along the Horizontal Line */}
        {visibleProjects.map((proj, idx) => {
          const isActive = idx === activeIndex;
          const skills = proj.skills || [];
          const domains = proj.domains || [];
          const isCross = domains.length >= 2;

          return (
            <div
              key={proj.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                flexShrink: 0,
                animation: "fadeInSlide 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {/* Horizontal Connecting Line */}
              <div
                style={{
                  width: 56,
                  height: 3,
                  marginTop: 31,
                  background: isActive
                    ? "linear-gradient(90deg, #1E40AF, #7C3AED)"
                    : "#CBD5E1",
                  position: "relative",
                  transition: "background 0.4s ease",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    right: -4,
                    top: -3.5,
                    width: 9,
                    height: 9,
                    borderRadius: "50%",
                    background: isActive ? "#7C3AED" : "#94A3B8",
                  }}
                />
              </div>

              {/* Project Column (Node + Expandable Child Nodes + Details) */}
              <div
                ref={isActive ? activeNodeRef : undefined}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  width: isActive ? 310 : 148,
                  transition: "width 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                {/* Project Node Circle */}
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStep(idx + 1);
                  }}
                  title={`Inspect ${proj.title}`}
                  style={{
                    width: isActive ? 68 : 52,
                    height: isActive ? 68 : 52,
                    marginTop: isActive ? -2 : 6,
                    borderRadius: "50%",
                    border: `3px solid ${isActive ? (isCross ? "#7C3AED" : "#D97706") : "#94A3B8"}`,
                    background: isActive ? (isCross ? "#F5F3FF" : "#FFFBEB") : "#FFFFFF",
                    color: isActive ? (isCross ? "#6D28D9" : "#B45309") : "#475569",
                    fontWeight: 800,
                    fontSize: isActive ? 15 : 13,
                    cursor: "pointer",
                    boxShadow: isActive
                      ? "0 0 0 6px rgba(124, 58, 237, 0.12), 0 10px 24px rgba(15, 23, 42, 0.14)"
                      : "0 2px 6px rgba(15, 23, 42, 0.06)",
                    transition: "all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  }}
                >
                  P{idx + 1}
                </button>

                {/* Project Label */}
                <div
                  style={{
                    marginTop: 8,
                    fontSize: isActive ? 14 : 12,
                    fontWeight: isActive ? 800 : 600,
                    color: isActive ? "#0F172A" : "#64748B",
                    textAlign: "center",
                    maxWidth: isActive ? 270 : 136,
                    whiteSpace: isActive ? "normal" : "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    transition: "all 0.3s ease",
                  }}
                >
                  {proj.title}
                </div>

                {/* Expandable Child Nodes & Detail Card (ONLY visible for the active project!) */}
                {isActive && (
                  <div
                    style={{
                      marginTop: 12,
                      width: "100%",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    {/* Vertical Branch Connector */}
                    <div style={{ width: 2, height: 18, background: "linear-gradient(180deg, #7C3AED, #10B981)" }} />

                    {/* Child Domain & Skill Nodes */}
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
                      {domains.slice(0, 3).map((d) => (
                        <span
                          key={d.name}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "4px 9px",
                            borderRadius: 999,
                            background: "#EFF6FF",
                            color: "#1D4ED8",
                            border: "1px solid #BFDBFE",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <Layers size={10} /> {d.name}
                        </span>
                      ))}
                      {skills.slice(0, 5).map((s) => (
                        <span
                          key={s.name}
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: "4px 9px",
                            borderRadius: 999,
                            background: "#ECFDF5",
                            color: "#15803D",
                            border: "1px solid #BBF7D0",
                          }}
                        >
                          {s.name}
                        </span>
                      ))}
                    </div>

                    {/* Active Project Detail Card */}
                    <div
                      style={{
                        width: "100%",
                        background: "#FFFFFF",
                        border: "1px solid #E2E8F0",
                        borderRadius: 10,
                        padding: 12,
                        boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {proj.description && (
                        <p style={{ margin: 0, fontSize: 12, color: "#334155", lineHeight: 1.45 }}>
                          {proj.description.length > 140 ? `${proj.description.slice(0, 138)}…` : proj.description}
                        </p>
                      )}
                      {proj.claims && proj.claims.length > 0 && (
                        <div style={{ fontSize: 11, color: "#15803D", display: "flex", alignItems: "flex-start", gap: 5 }}>
                          <ShieldCheck size={13} style={{ flexShrink: 0, marginTop: 1 }} />
                          <span>{proj.claims[0].claim}</span>
                        </div>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 4, borderTop: "1px solid #F1F5F9" }}>
                        {proj.repository_url ? (
                          <a
                            href={proj.repository_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: 11, fontWeight: 600, color: "#1E40AF", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 3 }}
                          >
                            Repo <ExternalLink size={10} />
                          </a>
                        ) : <span />}
                        {onSelectProject && (
                          <button
                            type="button"
                            onClick={() => onSelectProject(proj)}
                            style={{ fontSize: 11, fontWeight: 700, padding: "4px 9px", borderRadius: 6, border: "none", background: "#0F172A", color: "#FFFFFF", cursor: "pointer" }}
                          >
                            Deep Dive
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
