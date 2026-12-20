"use client";

import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence, useScroll, useSpring, animate } from "framer-motion";
import styles from "./PortfolioView.module.css";
import type { PortfolioData, Project, Claim } from "../../types";
import {
  ShieldCheck,
  GitBranch,
  GitPullRequest,
  Share2,
  Check,
  MapPin,
  Mail,
  Award,
  GraduationCap,
  Briefcase,
  ArrowUpRight,
  Zap,
  Edit3,
  BookOpen,
  Search,
  LayoutGrid,
  List,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Trophy,
  Globe,
  ExternalLink,
} from "lucide-react";
import { GithubIcon } from "../ui/icons/GithubIcon";
import { ProblemSolvingProfile } from "../career/ProblemSolvingProfile";
import { SkillProgressView } from "../skills/SkillProgressView";
import { EvidenceDrawer } from "../evidence/EvidenceDrawer";
import { ProfileEditModal } from "../profile/ProfileEditModal";
import { ProjectCaseStudyModal } from "../projects/ProjectCaseStudyModal";
import { GitHubHeatmap } from "./GitHubHeatmap";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { easeOut, springSnappy } from "../../lib/motion";

const FLAGSHIP_KEYWORDS = [
  "quant-alpha",
  "quant alpha",
  "dynamic-dual-model",
  "dynamic dual",
  "consensus engine",
];

// Projects explicitly marked as in-progress / experiments rather than main showcase
const ARCHIVE_KEYWORDS = ["chainsentinal", "bharatsr"];

function matchesAny(proj: Project, keywords: string[]): boolean {
  const hay = `${proj.title} ${proj.repository_url || ""}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

const VERIFIED_EXTERNAL_PRS = [
  {
    repo: "sympy/sympy",
    number: 31704,
    status: "merged" as const,
    title: "geometry: respect radius sign in RegularPolygon.vertices",
    url: "https://github.com/sympy/sympy/pull/31704",
  },
  {
    repo: "chsrajavarma8/screenlink",
    number: 11,
    status: "merged" as const,
    title: "Fix reverse-proxy/tunnel loopback trust bypass",
    url: "https://github.com/chsrajavarma8/screenlink/pull/11",
  },
  {
    repo: "MDAnalysis/mdanalysis",
    number: 5619,
    status: "open" as const,
    title: "FIX: include filename in FHI-AIMS non-conforming line errors",
    url: "https://github.com/MDAnalysis/mdanalysis/pull/5619",
  },
  {
    repo: "sunpy/sunpy",
    number: 8926,
    status: "open" as const,
    title: "Move solar_angular_radius to coordinates utils and deprecate in maputils",
    url: "https://github.com/sunpy/sunpy/pull/8926",
  },
  {
    repo: "scikit-hep/vector",
    number: 767,
    status: "open" as const,
    title: "fix(typing): preserve concrete backend return types for to_Vector*D and to_*D",
    url: "https://github.com/scikit-hep/vector/pull/767",
  },
  {
    repo: "scikit-hep/vector",
    number: 766,
    status: "open" as const,
    title: "fix(numba): add TypingError fallback guards for unassigned variables",
    url: "https://github.com/scikit-hep/vector/pull/766",
  },
  {
    repo: "sympy/sympy",
    number: 31314,
    status: "open" as const,
    title: "fix(functions): prevent TypeError during atan2 evaluation with NaN or complex infinity",
    url: "https://github.com/sympy/sympy/pull/31314",
  },
  {
    repo: "sympy/sympy",
    number: 31302,
    status: "open" as const,
    title: "fix(stats): fix MarginalDistribution.pdf on JointDistribution and add tests",
    url: "https://github.com/sympy/sympy/pull/31302",
  },
];

const LIVE_DEPLOYMENTS = [
  {
    key: "dynamic-dual-model",
    name: "dynamic-dual-model",
    kind: "PyPI Package",
    url: "https://pypi.org/project/dynamic-dual-model/",
  },
  {
    key: "rail_opt",
    name: "RAIL_OPT",
    kind: "Live Demo · Vercel",
    url: "https://rail-opt-rho.vercel.app",
  },
  {
    key: "kee-crochet-shop",
    name: "kee-crochet-shop",
    kind: "Live Storefront · Vercel",
    url: "https://kee-crochet-shop.vercel.app",
  },
  {
    key: "table-tennis-academy",
    name: "Table-Tennis-Academy",
    kind: "Live App · Vercel",
    url: "https://table-tennis-academy.vercel.app",
  },
  {
    key: "movie-recommendation",
    name: "Movie-Recommendation",
    kind: "Live Demo · Vercel",
    url: "https://movie-recommendation-delta-ten.vercel.app",
  },
  {
    key: "bharatsr",
    name: "BharatSR",
    kind: "Preview · Vercel",
    url: "https://bharat-sr.vercel.app",
  },
  {
    key: "chainsentinal",
    name: "ChainSentinal",
    kind: "Preview · Vercel",
    url: "https://chain-sentinal-nine.vercel.app",
  },
];

function getLiveUrl(proj: Project): string | null {
  const hay = `${proj.title} ${proj.repository_url || ""}`.toLowerCase();
  const match = LIVE_DEPLOYMENTS.find((d) => hay.includes(d.key));
  return match ? match.url : null;
}

function AnimatedCounter({ value, reduced }: { value: number; reduced: boolean }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduced) return;
    const controls = animate(0, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, reduced]);

  return <>{reduced ? value : display}</>;
}

const QUANT_NODES = [
  {
    id: "features",
    label: "Causal Features",
    title: "Leakage-Free Signal Engineering",
    detail: "Constructs multi-horizon market indicators using strictly past observations to prevent look-ahead bias.",
  },
  {
    id: "walkforward",
    label: "Walk-Forward",
    title: "Purged Walk-Forward Validation",
    detail: "Evaluates strategies across rolling out-of-sample windows with embargoing between train and test splits.",
  },
  {
    id: "portfolio",
    label: "Portfolio",
    title: "Risk & Execution Engine",
    detail: "Aggregates signal weights, drawdown controls, and performance attribution into a unified research terminal.",
  },
];

const DUAL_NODES = [
  {
    id: "router",
    label: "Task Router",
    title: "Adaptive Complexity Classifier",
    detail: "Routes incoming tasks between fast deterministic/cheap execution and deep frontier reasoning paths.",
  },
  {
    id: "brain",
    label: "Brain Path",
    title: "Reasoning & Planning Engine",
    detail: "Handles novel, ambiguous, or multi-step tasks and distills successful trajectories into reusable skills.",
  },
  {
    id: "muscle",
    label: "Muscle Path",
    title: "Procedural Memory Execution",
    detail: "Replays proven procedures with lower latency and cost across swappable model providers.",
  },
];

const LEETCODE_USERNAME = "HIAK_HARSHA";
const LEETCODE_URL = `https://leetcode.com/u/${LEETCODE_USERNAME}/`;

interface LeetCodeStats {
  username: string;
  total: number;
  easy: number;
  medium: number;
  hard: number;
  ranking: number | null;
  streak: number;
  activeDays: number;
  live?: boolean;
}

const LEETCODE_FALLBACK: LeetCodeStats = {
  username: LEETCODE_USERNAME,
  total: 133,
  easy: 75,
  medium: 46,
  hard: 12,
  ranking: 1360709,
  streak: 6,
  activeDays: 29,
  live: false,
};

function LeetCodeStatsCard({ reduced }: { reduced: boolean }) {
  const [stats, setStats] = useState<LeetCodeStats>(LEETCODE_FALLBACK);

  useEffect(() => {
    let cancelled = false;
    if (typeof fetch !== "function") return;
    fetch(`/api/leetcode/${LEETCODE_USERNAME}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LeetCodeStats | null) => {
        if (!cancelled && data && typeof data.total === "number") {
          setStats(data);
        }
      })
      .catch(() => {
        // Keep verified snapshot if offline or rate-limited
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const total = Math.max(1, stats.total);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const easyLen = (stats.easy / total) * circumference;
  const medLen = (stats.medium / total) * circumference;
  const hardLen = (stats.hard / total) * circumference;

  const segments = [
    { key: "Easy", count: stats.easy, color: "#15803D", len: easyLen, offset: 0 },
    { key: "Medium", count: stats.medium, color: "#B45309", len: medLen, offset: -easyLen },
    { key: "Hard", count: stats.hard, color: "#C8372D", len: hardLen, offset: -(easyLen + medLen) },
  ];

  return (
    <motion.div
      className={styles.leetcodeCard}
      initial={reduced ? undefined : { opacity: 0, y: 14 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.45, ease: easeOut }}
    >
      <div className={styles.donutWrap} aria-label={`${stats.total} LeetCode problems solved`}>
        <svg width="128" height="128" viewBox="0 0 128 128" style={{ transform: "rotate(-90deg)" }}>
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="#EDEAE3"
            strokeWidth="12"
          />
          {segments.map((seg) => (
            <motion.circle
              key={seg.key}
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="12"
              strokeLinecap="butt"
              strokeDasharray={`${seg.len} ${circumference}`}
              initial={reduced ? { strokeDashoffset: seg.offset } : { strokeDashoffset: circumference }}
              whileInView={{ strokeDashoffset: seg.offset }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.9, ease: easeOut }}
            />
          ))}
        </svg>
        <div className={styles.donutCenter}>
          <span className={styles.donutTotal}>
            <AnimatedCounter value={stats.total} reduced={reduced} />
          </span>
          <span className={styles.donutLabel}>Solved</span>
        </div>
      </div>

      <div className={styles.leetcodeBody}>
        <div className={styles.leetcodeTop}>
          <div className={`${styles.infoCardHeader} ${styles.infoCardHeaderCert}`}>
            <Trophy size={18} aria-hidden="true" />
            <h3 className={styles.infoTitle}>LeetCode — @{stats.username}</h3>
          </div>
          <a
            href={LEETCODE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.liveBtnInline}
          >
            <Globe size={12} /> View Profile <ExternalLink size={10} />
          </a>
        </div>

        <div className={styles.leetcodeBars}>
          {segments.map((seg) => {
            const pct = Math.round((seg.count / total) * 100);
            return (
              <div key={seg.key} className={styles.lcStatBox}>
                <div className={styles.lcStatHeader}>
                  <span style={{ color: seg.color }}>{seg.key}</span>
                  <span>{seg.count}</span>
                </div>
                <div className={styles.lcStatTrack}>
                  <motion.div
                    className={styles.lcStatFill}
                    style={{ background: seg.color }}
                    initial={reduced ? { width: `${pct}%` } : { width: 0 }}
                    whileInView={{ width: `${pct}%` }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.75, ease: easeOut }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.lcMetaRow}>
          <span>
            <strong>{stats.streak}d</strong> streak
          </span>
          <span>
            <strong>{stats.activeDays}</strong> active days
          </span>
          {stats.ranking && (
            <span>
              Rank <strong>#{stats.ranking.toLocaleString()}</strong>
            </span>
          )}
          <span className={styles.liveBadge}>
            <span className={styles.liveDot} aria-hidden="true" />
            {stats.live ? "Live Synced" : "Verified Snapshot"}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

function FlagshipSchematic({ proj }: { proj: Project }) {
  const hay = `${proj.title} ${proj.repository_url || ""}`.toLowerCase();
  const isQuant = hay.includes("quant");
  const isDual = hay.includes("dual");
  const nodes = isQuant ? QUANT_NODES : isDual ? DUAL_NODES : [];
  const [activeNodeId, setActiveNodeId] = useState<string>(nodes[0]?.id || "");
  const activeNode = nodes.find((n) => n.id === activeNodeId) || nodes[0];

  if (isQuant) {
    return (
      <div className={styles.flagshipVisual}>
        <span className={styles.schematicLabel}>Interactive Schematic · Backtest Pipeline</span>
        <svg viewBox="0 0 320 130" className={styles.schematicSvg} aria-hidden="true">
          <defs>
            <linearGradient id="quantFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2F4F4F" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#2F4F4F" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d="M12 104 H308 M12 72 H308 M12 40 H308" stroke="#E4E0D8" strokeWidth="1" strokeDasharray="4 4" />
          <path
            d="M16 96 L62 84 L106 88 L152 62 L196 56 L242 34 L302 22 L302 112 L16 112 Z"
            fill="url(#quantFill)"
          />
          <motion.path
            d="M16 96 L62 84 L106 88 L152 62 L196 56 L242 34 L302 22"
            fill="none"
            stroke="#2F4F4F"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          />
          <circle cx="62" cy="84" r={activeNode?.id === "features" ? 6 : 4} fill="#FFFFFF" stroke="#2F4F4F" strokeWidth="2.2" />
          <circle cx="152" cy="62" r={activeNode?.id === "walkforward" ? 6 : 4} fill="#FFFFFF" stroke="#2F4F4F" strokeWidth="2.2" />
          <circle cx="302" cy="22" r={activeNode?.id === "portfolio" ? 6.5 : 4.5} fill="#15803D" />
          <text x="16" y="124" fontSize="10" fill="#78736A" fontFamily="sans-serif">Causal Features</text>
          <text x="130" y="124" fontSize="10" fill="#78736A" fontFamily="sans-serif">Walk-Forward</text>
          <text x="256" y="124" fontSize="10" fill="#15803D" fontWeight="700" fontFamily="sans-serif">Portfolio</text>
        </svg>
        <div className={styles.archNodeTabs} role="tablist" aria-label="Architecture stages">
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              role="tab"
              aria-selected={activeNode?.id === node.id}
              onClick={() => setActiveNodeId(node.id)}
              className={`${styles.archNodeBtn} ${activeNode?.id === node.id ? styles.archNodeBtnActive : ""}`}
            >
              {node.label}
            </button>
          ))}
        </div>
        {activeNode && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeNode.id}
              className={styles.archDetailPanel}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <span className={styles.archDetailTitle}>{activeNode.title}</span>
              {activeNode.detail}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    );
  }

  if (isDual) {
    return (
      <div className={styles.flagshipVisual}>
        <span className={styles.schematicLabel}>Interactive Schematic · Dual-Mode Runtime</span>
        <svg viewBox="0 0 320 130" className={styles.schematicSvg} aria-hidden="true">
          <rect
            x="12"
            y="42"
            width="76"
            height="46"
            rx="10"
            fill={activeNode?.id === "router" ? "#2F4F4F" : "#FFFFFF"}
            stroke="#2F4F4F"
            strokeWidth="1.6"
          />
          <text x="50" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill={activeNode?.id === "router" ? "#FFFFFF" : "#1C1B19"} fontFamily="sans-serif">Task</text>
          <text x="50" y="76" textAnchor="middle" fontSize="9" fill={activeNode?.id === "router" ? "#E2E8F0" : "#5C5953"} fontFamily="sans-serif">Router</text>

          <path d="M88 55 L136 32" stroke="#2F4F4F" strokeWidth="1.8" />
          <path d="M88 75 L136 96" stroke="#15803D" strokeWidth="1.8" />

          <rect x="136" y="12" width="96" height="42" rx="10" fill={activeNode?.id === "brain" ? "#1C1B19" : "#2F2E2B"} stroke={activeNode?.id === "brain" ? "#2F4F4F" : "none"} strokeWidth="2" />
          <text x="184" y="30" textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF" fontFamily="sans-serif">Brain Path</text>
          <text x="184" y="44" textAnchor="middle" fontSize="9" fill="#D4D4D8" fontFamily="sans-serif">Deep Reasoning</text>

          <rect x="136" y="74" width="96" height="42" rx="10" fill={activeNode?.id === "muscle" ? "#ECFDF5" : "#FFFFFF"} stroke="#15803D" strokeWidth={activeNode?.id === "muscle" ? "2.4" : "1.6"} />
          <text x="184" y="92" textAnchor="middle" fontSize="10" fontWeight="700" fill="#15803D" fontFamily="sans-serif">Muscle Path</text>
          <text x="184" y="106" textAnchor="middle" fontSize="9" fill="#5C5953" fontFamily="sans-serif">Procedural Memory</text>

          <path d="M232 33 L264 56 M232 95 L264 74" stroke="#78736A" strokeWidth="1.6" />
          <rect x="264" y="44" width="44" height="42" rx="10" fill="#2F4F4F" />
          <text x="286" y="69" textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF" fontFamily="sans-serif">Out</text>
        </svg>
        <div className={styles.archNodeTabs} role="tablist" aria-label="Runtime stages">
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              role="tab"
              aria-selected={activeNode?.id === node.id}
              onClick={() => setActiveNodeId(node.id)}
              className={`${styles.archNodeBtn} ${activeNode?.id === node.id ? styles.archNodeBtnActive : ""}`}
            >
              {node.label}
            </button>
          ))}
        </div>
        {activeNode && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeNode.id}
              className={styles.archDetailPanel}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <span className={styles.archDetailTitle}>{activeNode.title}</span>
              {activeNode.detail}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    );
  }

  return (
    <div className={styles.flagshipVisual}>
      <span className={styles.schematicLabel}>Flagship System</span>
      <svg viewBox="0 0 320 120" className={styles.schematicSvg} aria-hidden="true">
        <rect x="24" y="24" width="80" height="72" rx="12" fill="#FFFFFF" stroke="#2F4F4F" strokeWidth="1.5" />
        <rect x="120" y="24" width="80" height="72" rx="12" fill="#2F4F4F" />
        <rect x="216" y="24" width="80" height="72" rx="12" fill="#FFFFFF" stroke="#E4E0D8" strokeWidth="1.5" />
        <path d="M104 60 H120 M200 60 H216" stroke="#2F4F4F" strokeWidth="2" />
      </svg>
      <span className={styles.schematicCaption}>
        Selected engineering work backed by repository source and automated tests.
      </span>
    </div>
  );
}

interface PortfolioViewProps {
  portfolioData: PortfolioData | null;
  loading: boolean;
  onOpenProjectEvidence?: (project: Project) => void;
  onRefresh?: () => void;
  isPublic?: boolean;
}

export function PortfolioView({
  portfolioData,
  loading,
  onOpenProjectEvidence,
  onRefresh,
  isPublic = false,
}: PortfolioViewProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const [copied, setCopied] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [caseStudyProject, setCaseStudyProject] = useState<Project | null>(null);
  const [selectedDomainFilter, setSelectedDomainFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [isRecruiterMode, setIsRecruiterMode] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("mode") === "recruiter";
  });

  const allEvidence = useMemo(() => {
    if (!portfolioData?.projects) return [];
    return portfolioData.projects.flatMap(
      (p) => p.claims?.flatMap((c) => c.evidence || []) || []
    );
  }, [portfolioData]);

  const topSkills = useMemo(() => {
    if (!portfolioData?.skills) return [];
    return portfolioData.skills.slice(0, 4);
  }, [portfolioData]);

  const { flagshipProjects, activeProjects, archiveProjects } = useMemo(() => {
    const all = [...(portfolioData?.projects || [])];
    const flagships: Project[] = [];
    const active: Project[] = [];
    const archived: Project[] = [];

    for (const p of all) {
      if (matchesAny(p, FLAGSHIP_KEYWORDS)) {
        flagships.push(p);
      } else if (matchesAny(p, ARCHIVE_KEYWORDS)) {
        archived.push(p);
      } else {
        active.push(p);
      }
    }

    flagships.sort((a, b) => (b.complexity_score || 0) - (a.complexity_score || 0));
    active.sort((a, b) => (b.complexity_score || 0) - (a.complexity_score || 0));
    return { flagshipProjects: flagships, activeProjects: active, archiveProjects: archived };
  }, [portfolioData?.projects]);

  const availableDomains = useMemo(() => {
    const counts = new Map<string, number>();
    activeProjects.forEach((p) => {
      (p.domains || []).forEach((d) => {
        counts.set(d.name, (counts.get(d.name) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [activeProjects]);

  const filteredActive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProjects.filter((p) => {
      const matchesDomain =
        selectedDomainFilter === "ALL" ||
        (p.domains || []).some((d) => d.name === selectedDomainFilter);
      if (!matchesDomain) return false;
      if (!q) return true;
      const skillsText = (p.skills || []).map((s) => s.name).join(" ");
      const claimsText = (p.claims || []).map((c) => c.claim).join(" ");
      return `${p.title} ${p.description || ""} ${skillsText} ${claimsText}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeProjects, selectedDomainFilter, searchQuery]);

  if (loading && !portfolioData) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.loadingPulse} aria-hidden="true" />
        <p>Loading Living Portfolio from Career Graph...</p>
      </div>
    );
  }

  if (!portfolioData) return null;

  const {
    profile,
    projects,
    skills,
    problem_solving_profile,
    work_experiences = [],
    educations = [],
    certifications = [],
    social_links = [],
  } = portfolioData;

  const totalClaims = projects.reduce((acc, p) => acc + (p.claims?.length || 0), 0);
  const hasFilters = selectedDomainFilter !== "ALL" || searchQuery.trim().length > 0;
  const visibleActive =
    showAllProjects || hasFilters ? filteredActive : filteredActive.slice(0, 6);

  const revealMotion = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: "some" as const },
        transition: { duration: 0.45, ease: easeOut },
      };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      const publicUrl = `${window.location.origin}/p/${profile.github_username || profile.id}`;
      navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handleOpenClaim = (proj: Project, claim?: Claim) => {
    if (claim) {
      setSelectedClaim(claim);
      return;
    }
    if (onOpenProjectEvidence) {
      onOpenProjectEvidence(proj);
      return;
    }
    if (proj.claims && proj.claims.length > 0) {
      setSelectedClaim(proj.claims[0]);
    } else {
      setSelectedClaim({
        id: `proj-${proj.id}`,
        claim: `${proj.title}: Verifiable code and git evidence`,
        confidence: 1.0,
        evidence: [
          {
            id: `ev-${proj.id}`,
            type: "GITHUB_COMMIT",
            source: proj.repository_url || "GitHub",
            source_url: proj.repository_url || undefined,
            captured_at: new Date().toISOString(),
            confidence: 1.0,
          },
        ],
      });
    }
  };

  return (
    <div className={styles.container}>
      {!prefersReducedMotion && (
        <div className={styles.scrollProgressTrack} aria-hidden="true">
          <motion.div
            className={styles.scrollProgressBar}
            style={{ scaleX: smoothProgress }}
          />
        </div>
      )}

      {/* Magazine-Grade Editorial Hero */}
      <motion.header
        className={styles.headerSection}
        initial={prefersReducedMotion ? undefined : { opacity: 0, y: 14 }}
        animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: easeOut }}
      >
        <div className={styles.heroAmbientOrb} aria-hidden="true" />
        <div className={styles.heroAmbientOrbSecondary} aria-hidden="true" />
        <div className={styles.heroGrid}>
          <div className={styles.profileInfo}>
            <div className={styles.eyebrowRow}>
              <span className={styles.eyebrowLabel}>Engineering Portfolio</span>
              <span className={styles.graphVerifiedMark}>
                <span className={styles.liveDot} aria-hidden="true" />
                <ShieldCheck size={12} /> Graph Verified
              </span>
            </div>

            <h1 className={styles.profileName}>
              {profile?.name || "Software Engineer"}
            </h1>

            <p className={styles.profileHeadline}>
              {profile?.headline || "Full Stack & AI Systems Engineer"}
            </p>

            {profile?.bio && <p className={styles.profileBio}>{profile.bio}</p>}

            <div className={styles.metaRow}>
              {profile?.location && (
                <span className={styles.metaItem}>
                  <MapPin size={14} /> {profile.location}
                </span>
              )}
              {profile?.email && (
                <a href={`mailto:${profile.email}`} className={styles.metaItem}>
                  <Mail size={14} /> {profile.email}
                </a>
              )}
              {profile?.github_username && (
                <a
                  href={`https://github.com/${profile.github_username}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.metaItem}
                >
                  <GithubIcon size={14} /> github.com/{profile.github_username}
                </a>
              )}
            </div>

            {social_links.length > 0 && (
              <div className={styles.socialRow}>
                {social_links.map((l) => (
                  <a
                    key={l.id}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.socialBtn}
                  >
                    <span>{l.label || l.platform}</span>
                    <ArrowUpRight size={12} />
                  </a>
                ))}
              </div>
            )}

            <div className={styles.headerActions}>
              <button type="button" className={styles.shareBtn} onClick={handleShare}>
                {copied ? <Check size={14} /> : <Share2 size={14} />}
                <span>
                  {copied
                    ? "Public Link Copied!"
                    : isPublic
                      ? "Share Public Link"
                      : "Share Living Portfolio"}
                </span>
              </button>

              <button
                type="button"
                className={`${styles.recruiterToggleBtn} ${isRecruiterMode ? styles.recruiterToggleBtnActive : ""}`}
                onClick={() => setIsRecruiterMode(!isRecruiterMode)}
              >
                <Zap size={14} />
                <span>{isRecruiterMode ? "Exit Recruiter Mode" : "Recruiter Mode (15s)"}</span>
              </button>

              {!isPublic && (
                <button
                  type="button"
                  className={styles.editBtn}
                  onClick={() => setEditModalOpen(true)}
                >
                  <Edit3 size={14} />
                  <span>Edit Credentials</span>
                </button>
              )}
            </div>
          </div>

          {/* Snapshot Proof Card */}
          <aside className={styles.snapshotCard} aria-label="Portfolio snapshot">
            <div className={styles.snapshotHeader}>
              <span className={styles.snapshotTitle}>Live Snapshot</span>
              <ShieldCheck size={15} color="#15803D" aria-hidden="true" />
            </div>
            <div className={styles.snapshotGrid}>
              <div className={styles.snapshotStat}>
                <span className={styles.snapshotValue}>
                  <AnimatedCounter value={flagshipProjects.length} reduced={prefersReducedMotion} />
                </span>
                <span className={styles.snapshotLabel}>Flagship Builds</span>
              </div>
              <div className={styles.snapshotStat}>
                <span className={`${styles.snapshotValue} ${styles.snapshotValueSuccess}`}>
                  <AnimatedCounter value={VERIFIED_EXTERNAL_PRS.length} reduced={prefersReducedMotion} />
                </span>
                <span className={styles.snapshotLabel}>External OSS PRs</span>
              </div>
              <div className={styles.snapshotStat}>
                <span className={styles.snapshotValue}>
                  <AnimatedCounter value={LIVE_DEPLOYMENTS.length} reduced={prefersReducedMotion} />
                </span>
                <span className={styles.snapshotLabel}>Live Deployments</span>
              </div>
              <div className={styles.snapshotStat}>
                <span className={styles.snapshotValue}>
                  <AnimatedCounter value={skills.length} reduced={prefersReducedMotion} />
                </span>
                <span className={styles.snapshotLabel}>Indexed Skills</span>
              </div>
            </div>
            <p className={styles.snapshotFoot}>
              Curated showcase separating flagship work from experiments and active scientific open-source PRs.
            </p>
          </aside>
        </div>

        {/* Recruiter Mode 15s Digest */}
        <AnimatePresence initial={false}>
          {isRecruiterMode && (
            <motion.div
              key="recruiter-banner"
              className={styles.recruiterBanner}
              initial={prefersReducedMotion ? undefined : { opacity: 0, height: 0, y: -6 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, height: "auto", y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.26, ease: easeOut }}
            >
              <div className={styles.recruiterHeader}>
                <div className={styles.recruiterTitleGroup}>
                  <Zap size={17} />
                  <h3 className={styles.recruiterTitle}>
                    Recruiter Fast Skim · Role Readiness Profile
                  </h3>
                </div>
                <span className={styles.recruiterBadge}>15-Second Executive Digest</span>
              </div>

              <div className={styles.recruiterMetricsGrid}>
                <div className={styles.recruiterMetricCard}>
                  <span className={styles.recruiterMetricLabel}>Primary Focus</span>
                  <span className={styles.recruiterMetricValue}>
                    {profile?.headline?.split("·")[0] || "Full Stack & AI Systems"}
                  </span>
                </div>
                <div className={styles.recruiterMetricCard}>
                  <span className={styles.recruiterMetricLabel}>Open-Source Signal</span>
                  <span className={`${styles.recruiterMetricValue} ${styles.recruiterMetricSuccess}`}>
                    {VERIFIED_EXTERNAL_PRS.filter((p) => p.status === "merged").length} Merged ·{" "}
                    {VERIFIED_EXTERNAL_PRS.filter((p) => p.status === "open").length} Open PRs
                  </span>
                </div>
                <div className={styles.recruiterMetricCard}>
                  <span className={styles.recruiterMetricLabel}>Top Competencies</span>
                  <span className={styles.recruiterMetricValue}>
                    {topSkills.map((s) => s.skill.name).join(", ") || "Python, TypeScript, Systems"}
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Jump Pills */}
        <nav className={styles.jumpBar} aria-label="Portfolio sections">
          <span className={styles.jumpLabel}>Explore</span>
          <a href="#about-me" className={styles.jumpPill}>About Me</a>
          {flagshipProjects.length > 0 && (
            <a href="#flagship-work" className={styles.jumpPill}>Flagship Work</a>
          )}
          <a href="#open-source" className={styles.jumpPill}>Open Source</a>
          <a href="#live-deployments" className={styles.jumpPill}>Live Links ({LIVE_DEPLOYMENTS.length})</a>
          {activeProjects.length > 0 && (
            <a href="#more-projects" className={styles.jumpPill}>Projects ({activeProjects.length})</a>
          )}
          <a href="#achievements" className={styles.jumpPill}>Hackathons &amp; DSA</a>
          {work_experiences.length > 0 && (
            <a href="#experience" className={styles.jumpPill}>Experience</a>
          )}
          {(educations.length > 0 || certifications.length > 0) && (
            <a href="#credentials" className={styles.jumpPill}>Credentials</a>
          )}
          <a href="#skills" className={styles.jumpPill}>Skills</a>
        </nav>
      </motion.header>

      {/* About Me */}
      <motion.section id="about-me" className={styles.section} {...revealMotion}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionKicker}>Background &amp; Focus</span>
            <h2 className={styles.sectionTitle}>About Me</h2>
          </div>
        </div>
        <div className={styles.twoColGrid}>
          <div className={styles.infoCard}>
            <p className={styles.caseStudyDesc}>
              Pre-final-year B.Tech Computer Science &amp; Engineering student at{" "}
              <strong>GITAM Deemed to be University, Visakhapatnam</strong> (Expected 2028, CGPA 8.58/10,
              no backlogs).
            </p>
            <p className={styles.caseStudyDesc}>
              I build systems where engineering rigor matters — leakage-free quantitative backtesting
              (<strong>Quant-Alpha-Engine</strong>), adaptive multi-provider LLM runtimes
              (<strong>dynamic-dual-model</strong>), developer tooling, and upstream bug fixes across
              scientific Python (<strong>SymPy</strong>, <strong>MDAnalysis</strong>, <strong>SunPy</strong>,
              and <strong>Scikit-HEP/vector</strong>).
            </p>
          </div>
          <div className={styles.infoCard}>
            <div className={styles.infoSub}>
              <strong>Focus Areas:</strong> AI Systems, Backend &amp; DevTools, Quantitative Engineering, Full-Stack
            </div>
            <div className={styles.infoSub}>
              <strong>Currently:</strong> Contributing to scientific Python OSS &amp; preparing for GSoC
            </div>
            <div className={styles.infoSub}>
              <strong>Open To:</strong> Software Engineering &amp; AI/ML Internships (Remote / India)
            </div>
          </div>
        </div>
      </motion.section>

      {/* Flagship Spotlight Section */}
      {flagshipProjects.length > 0 && (
        <motion.section id="flagship-work" className={styles.section} {...revealMotion}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.sectionKicker}>Selected Flagship Work</span>
              <h2 className={styles.sectionTitle}>Featured Systems</h2>
              <span className={styles.sectionSub}>
                Hand-selected builds with architecture case studies and live source code
              </span>
            </div>
          </div>

          <div className={styles.flagshipList}>
            {flagshipProjects.map((proj, idx) => {
              const projectClaims = proj.claims || [];
              return (
                <motion.article
                  key={proj.id}
                  className={styles.flagshipCard}
                  whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                  transition={springSnappy}
                >
                  <div className={styles.flagshipContent}>
                    <div className={styles.flagshipMetaRow}>
                      <span className={styles.flagshipIndex}>
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className={styles.flagshipBadge}>
                        <Sparkles size={10} /> Flagship
                      </span>
                    </div>

                    <h3 className={styles.flagshipTitle}>{proj.title}</h3>

                    <p className={styles.flagshipDesc}>
                      {proj.description ||
                        "Architected high-performance technical solution with automated pipelines and validated unit test coverage."}
                    </p>

                    {proj.skills && proj.skills.length > 0 && (
                      <div className={styles.caseStudyTagGroup}>
                        {proj.skills.slice(0, 6).map((s) => (
                          <span key={s.id} className={styles.skillPill}>
                            {s.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {projectClaims.length > 0 && (
                      <div className={styles.claimsContainer}>
                        <span className={styles.claimsTitle}>Verified Technical Claims</span>
                        {projectClaims.map((claim) => (
                          <div key={claim.id} className={styles.claimRow}>
                            <div className={styles.claimText}>
                              <span className={styles.claimBullet}>✓</span>
                              <span>{claim.claim}</span>
                            </div>
                            <button
                              type="button"
                              className={styles.proofTrigger}
                              onClick={() => handleOpenClaim(proj, claim)}
                            >
                              <ShieldCheck size={11} /> Inspect Proof
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className={styles.caseStudyFooter}>
                      <div className={styles.footerLinks}>
                        {getLiveUrl(proj) && (
                          <a
                            href={getLiveUrl(proj) || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.liveBtnInline}
                          >
                            <Globe size={12} /> Live <ExternalLink size={10} />
                          </a>
                        )}
                        {proj.repository_url && (
                          <a
                            href={proj.repository_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.repoLink}
                          >
                            <GitBranch size={13} /> Repository <ArrowUpRight size={11} />
                          </a>
                        )}
                        <button
                          type="button"
                          className={styles.caseStudyBtn}
                          onClick={() => setCaseStudyProject(proj)}
                        >
                          <BookOpen size={12} />
                          <span>Case Study</span>
                        </button>
                      </div>

                      {projectClaims.length === 0 && (
                        <button
                          type="button"
                          className={styles.proofTrigger}
                          onClick={() => handleOpenClaim(proj)}
                        >
                          <ShieldCheck size={11} /> Inspect Evidence
                        </button>
                      )}
                    </div>
                  </div>

                  <FlagshipSchematic proj={proj} />
                </motion.article>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* External Open-Source Contributions */}
      <motion.section id="open-source" className={styles.section} {...revealMotion}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionKicker}>Upstream Contributions</span>
            <h2 className={styles.sectionTitle}>
              <GitPullRequest size={22} aria-hidden="true" />
              Open-Source Pull Requests
            </h2>
            <span className={styles.sectionSub}>
              Merged and active contributions across scientific Python &amp; developer tooling
            </span>
          </div>
        </div>

        <div className={styles.ossGrid}>
          {VERIFIED_EXTERNAL_PRS.map((pr) => (
            <a
              key={`${pr.repo}#${pr.number}`}
              href={pr.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.ossCard}
            >
              <div className={styles.ossTop}>
                <span className={styles.ossRepo}>
                  <GitPullRequest size={14} aria-hidden="true" />
                  {pr.repo} #{pr.number}
                </span>
                <span
                  className={
                    pr.status === "merged" ? styles.ossStatusMerged : styles.ossStatusOpen
                  }
                >
                  {pr.status}
                </span>
              </div>
              <p className={styles.ossTitle}>{pr.title}</p>
              <span className={styles.ossFooter}>
                View pull request <ArrowUpRight size={12} />
              </span>
            </a>
          ))}
        </div>
      </motion.section>

      {/* Live Deployments & Published Packages */}
      <motion.section id="live-deployments" className={styles.section} {...revealMotion}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionKicker}>Shipped &amp; Accessible</span>
            <h2 className={styles.sectionTitle}>
              <Globe size={21} aria-hidden="true" />
              Live Links &amp; Deployments
            </h2>
            <span className={styles.sectionSub}>
              Published PyPI package and live Vercel deployments synced directly from GitHub
            </span>
          </div>
        </div>

        <div className={styles.liveGrid}>
          {LIVE_DEPLOYMENTS.map((site) => (
            <motion.a
              key={site.url}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.liveCard}
              whileHover={prefersReducedMotion ? undefined : { y: -3 }}
              transition={springSnappy}
            >
              <div className={styles.liveCardTop}>
                <span className={styles.liveCardName}>{site.name}</span>
                <span className={styles.liveBadge}>
                  <span className={styles.liveDot} aria-hidden="true" /> Live
                </span>
              </div>
              <span className={styles.liveCardUrl}>
                {site.url.replace(/^https?:\/\//, "")}
              </span>
              <span className={styles.liveCardKind}>
                {site.kind} <ArrowUpRight size={12} />
              </span>
            </motion.a>
          ))}
        </div>
      </motion.section>

      {/* GitHub Activity Heatmap (when evidence exists) */}
      {allEvidence.length > 0 && (
        <motion.section id="activity-heatmap" className={styles.section} {...revealMotion}>
          <GitHubHeatmap evidenceList={allEvidence} />
        </motion.section>
      )}

      {/* Active Workspace Directory */}
      {activeProjects.length > 0 && (
        <motion.section id="more-projects" className={styles.section} {...revealMotion}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.sectionKicker}>Workspace Directory</span>
              <h2 className={styles.sectionTitle}>More Builds &amp; Tooling</h2>
              <span className={styles.sectionSub}>
                Browse, search, and filter the rest of your indexed engineering workspace
              </span>
            </div>
          </div>

          <div className={styles.explorerToolbar}>
            <div className={styles.explorerTopRow}>
              <div className={styles.searchWrapper}>
                <Search size={15} className={styles.searchIcon} aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search builds, languages, or stacks..."
                  className={styles.searchInput}
                  aria-label="Search projects"
                />
              </div>

              <div className={styles.viewToggleGroup} role="group" aria-label="Layout view">
                <button
                  type="button"
                  className={`${styles.viewToggleBtn} ${viewMode === "grid" ? styles.viewToggleBtnActive : ""}`}
                  onClick={() => setViewMode("grid")}
                >
                  {viewMode === "grid" && (
                    <motion.span
                      layoutId="portfolio-view-pill"
                      className={styles.viewTogglePill}
                      transition={springSnappy}
                    />
                  )}
                  <LayoutGrid size={13} />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  className={`${styles.viewToggleBtn} ${viewMode === "list" ? styles.viewToggleBtnActive : ""}`}
                  onClick={() => setViewMode("list")}
                >
                  {viewMode === "list" && (
                    <motion.span
                      layoutId="portfolio-view-pill"
                      className={styles.viewTogglePill}
                      transition={springSnappy}
                    />
                  )}
                  <List size={13} />
                  <span>List</span>
                </button>
              </div>
            </div>

            {availableDomains.length > 0 && (
              <div className={styles.filterRow}>
                <button
                  type="button"
                  onClick={() => setSelectedDomainFilter("ALL")}
                  className={`${styles.filterPill} ${selectedDomainFilter === "ALL" ? styles.filterPillActive : ""}`}
                >
                  All ({activeProjects.length})
                </button>
                {availableDomains.slice(0, 7).map((dom) => (
                  <button
                    key={dom.name}
                    type="button"
                    onClick={() => setSelectedDomainFilter(dom.name)}
                    className={`${styles.filterPill} ${selectedDomainFilter === dom.name ? styles.filterPillActive : ""}`}
                  >
                    {dom.name} ({dom.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleActive.length === 0 ? (
            <div className={styles.emptyFilterState}>
              <p>No projects match your current filter or search query.</p>
              <button
                type="button"
                className={styles.showMoreBtn}
                onClick={() => {
                  setSelectedDomainFilter("ALL");
                  setSearchQuery("");
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === "grid" ? styles.caseStudiesGrid : styles.caseStudiesList
              }
            >
              <AnimatePresence mode="popLayout">
                {visibleActive.map((proj) => {
                  const projectClaims = proj.claims || [];
                  return (
                    <motion.article
                      key={proj.id}
                      layout={!prefersReducedMotion}
                      initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
                      animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                      transition={springSnappy}
                      className={styles.caseStudyItem}
                    >
                      <h3 className={styles.caseStudyTitle}>{proj.title}</h3>
                      {proj.skills && proj.skills.length > 0 && (
                        <div className={styles.caseStudyTagGroup}>
                          {proj.skills.slice(0, 4).map((s) => (
                            <span key={s.id} className={styles.skillPill}>
                              {s.name}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className={styles.caseStudyDesc}>
                        {proj.description || "Engineering project indexed from GitHub."}
                      </p>

                      {projectClaims.length > 0 && (
                        <div className={styles.claimsContainer}>
                          <span className={styles.claimsTitle}>Verified Technical Claims</span>
                          {projectClaims.map((claim) => (
                            <div key={claim.id} className={styles.claimRow}>
                              <div className={styles.claimText}>
                                <span className={styles.claimBullet}>✓</span>
                                <span>{claim.claim}</span>
                              </div>
                              <button
                                type="button"
                                className={styles.proofTrigger}
                                onClick={() => handleOpenClaim(proj, claim)}
                              >
                                <ShieldCheck size={11} /> Inspect Proof
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className={styles.caseStudyFooter}>
                        <div className={styles.footerLinks}>
                          {getLiveUrl(proj) && (
                            <a
                              href={getLiveUrl(proj) || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.liveBtnInline}
                            >
                              <Globe size={12} /> Live <ExternalLink size={10} />
                            </a>
                          )}
                          {proj.repository_url && (
                            <a
                              href={proj.repository_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.repoLink}
                            >
                              <GitBranch size={13} /> Repository <ArrowUpRight size={11} />
                            </a>
                          )}
                          <button
                            type="button"
                            className={styles.caseStudyBtn}
                            onClick={() => setCaseStudyProject(proj)}
                          >
                            <BookOpen size={12} />
                            <span>Case Study</span>
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}

          {!hasFilters && filteredActive.length > 6 && (
            <div className={styles.showMoreWrap}>
              <button
                type="button"
                className={styles.showMoreBtn}
                onClick={() => setShowAllProjects(!showAllProjects)}
              >
                {showAllProjects
                  ? "Show Top 6 Builds"
                  : `Show All ${filteredActive.length} Builds`}
              </button>
            </div>
          )}

          {/* Collapsed In-Progress & Experiments */}
          {archiveProjects.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <button
                type="button"
                className={styles.archiveToggle}
                onClick={() => setShowArchive(!showArchive)}
              >
                <span>
                  In Progress &amp; Experiments ({archiveProjects.length}) — not yet marked flagship
                </span>
                {showArchive ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {showArchive && (
                <div className={styles.caseStudiesGrid}>
                  {archiveProjects.map((proj) => (
                    <article key={proj.id} className={styles.caseStudyItem}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <h3 className={styles.caseStudyTitle}>{proj.title}</h3>
                        <span className={styles.statusBadge}>In Progress</span>
                      </div>
                      <p className={styles.caseStudyDesc}>
                        {proj.description || "Early-stage / work-in-progress repository."}
                      </p>
                      <div className={styles.caseStudyFooter}>
                        <div className={styles.footerLinks}>
                          {getLiveUrl(proj) && (
                            <a
                              href={getLiveUrl(proj) || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.liveBtnInline}
                            >
                              <Globe size={12} /> Live <ExternalLink size={10} />
                            </a>
                          )}
                          {proj.repository_url && (
                            <a
                              href={proj.repository_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.repoLink}
                            >
                              <GitBranch size={13} /> Repository <ArrowUpRight size={11} />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </motion.section>
      )}

      {/* Work Experience */}
      {work_experiences.length > 0 && (
        <motion.section id="experience" className={styles.section} {...revealMotion}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.sectionKicker}>Career History</span>
              <h2 className={styles.sectionTitle}>
                <Briefcase size={20} aria-hidden="true" />
                Professional Experience
              </h2>
            </div>
          </div>

          <div className={styles.timelineList}>
            {work_experiences.map((exp) => (
              <div key={exp.id} className={styles.timelineEntry}>
                <div className={styles.timelineDot} aria-hidden="true" />
                <div className={styles.timelineHeader}>
                  <h3 className={styles.timelineRole}>
                    {exp.role}{" "}
                    <span className={styles.timelineCompany}>@ {exp.company}</span>
                  </h3>
                  <span className={styles.timelinePeriod}>
                    {exp.start_date} – {exp.end_date}
                  </span>
                </div>

                {exp.description && <p className={styles.caseStudyDesc}>{exp.description}</p>}

                {exp.bullets && exp.bullets.length > 0 && (
                  <ul className={styles.timelineBullets}>
                    {exp.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Education & Credentials */}
      {(educations.length > 0 || certifications.length > 0) && (
        <motion.section id="credentials" className={styles.section} {...revealMotion}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.sectionKicker}>Academic &amp; Professional</span>
              <h2 className={styles.sectionTitle}>Education &amp; Credentials</h2>
            </div>
          </div>

          <div className={styles.twoColGrid}>
            {educations.map((edu) => (
              <div key={edu.id} className={styles.infoCard}>
                <div className={styles.infoCardHeader}>
                  <GraduationCap size={17} aria-hidden="true" />
                  <h3 className={styles.infoTitle}>{edu.degree}</h3>
                </div>
                <p className={styles.infoSub}>{edu.institution}</p>
                <span className={styles.infoMeta}>
                  {edu.start_year} – {edu.end_year}
                  {edu.grade_or_gpa && ` · ${edu.grade_or_gpa}`}
                </span>
              </div>
            ))}

            {certifications.map((cert) => (
              <div key={cert.id} className={styles.infoCard}>
                <div className={`${styles.infoCardHeader} ${styles.infoCardHeaderCert}`}>
                  <Award size={17} aria-hidden="true" />
                  <h3 className={styles.infoTitle}>{cert.name}</h3>
                </div>
                <p className={styles.infoSub}>{cert.issuer}</p>
                <span className={styles.infoMeta}>
                  Issued {cert.issue_date}
                  {cert.credential_url && (
                    <a
                      href={cert.credential_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.verifyLink}
                    >
                      Verify <ArrowUpRight size={11} />
                    </a>
                  )}
                </span>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Problem-Solving Profile */}
      <motion.section className={styles.section} {...revealMotion}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionKicker}>Graph Archetype Inference</span>
            <h2 className={styles.sectionTitle}>Problem-Solving Profile</h2>
          </div>
        </div>
        <ProblemSolvingProfile profile={problem_solving_profile} />
      </motion.section>

      {/* Hackathons, LeetCode & Academics */}
      <motion.section id="achievements" className={styles.section} {...revealMotion}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionKicker}>Competitions, DSA &amp; Education</span>
            <h2 className={styles.sectionTitle}>
              <Trophy size={20} aria-hidden="true" />
              Hackathons, LeetCode &amp; Academics
            </h2>
          </div>
        </div>

        <div className={styles.twoColGrid}>
          <LeetCodeStatsCard reduced={prefersReducedMotion} />

          <div className={styles.infoCard}>
            <div className={styles.infoCardHeader}>
              <Award size={17} aria-hidden="true" />
              <h3 className={styles.infoTitle}>Smart India Hackathon (SIH 2026)</h3>
            </div>
            <p className={styles.infoSub}>
              Cleared GITAM internal selection round for NTRO &amp; national problem statements
            </p>
            <span className={styles.infoMeta}>GITAM University · Team engineering</span>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoCardHeader}>
              <Award size={17} aria-hidden="true" />
              <h3 className={styles.infoTitle}>ANITS Hackathon</h3>
            </div>
            <p className={styles.infoSub}>
              Competitive hackathon build &amp; rapid engineering sprint at ANITS
            </p>
            <span className={styles.infoMeta}>Participant / Builder · Visakhapatnam</span>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoCardHeader}>
              <Award size={17} aria-hidden="true" />
              <h3 className={styles.infoTitle}>SIH Problem Statement 25022 (RAIL_OPT)</h3>
            </div>
            <p className={styles.infoSub}>
              Real-time railway traffic optimization &amp; Operations Control Center (OR-Tools, Three.js)
            </p>
            <a
              href="https://rail-opt-rho.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.verifyLink}
            >
              Open live demo <ArrowUpRight size={11} />
            </a>
          </div>

          {educations.length === 0 && (
            <div className={styles.infoCard}>
              <div className={styles.infoCardHeader}>
                <GraduationCap size={17} aria-hidden="true" />
                <h3 className={styles.infoTitle}>B.Tech Computer Science &amp; Engineering</h3>
              </div>
              <p className={styles.infoSub}>
                GITAM Deemed to be University, Visakhapatnam
              </p>
              <span className={styles.infoMeta}>
                Expected 2028 · CGPA 8.58 / 10 (No Backlogs)
              </span>
            </div>
          )}
        </div>
      </motion.section>

      {/* Skill Progression */}
      <motion.section id="skills" className={styles.section} {...revealMotion}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionKicker}>Confirmed Execution Breadth</span>
            <h2 className={styles.sectionTitle}>Technical Competencies</h2>
            {totalClaims > 0 && (
              <span className={styles.sectionSub}>{totalClaims} evidence-backed claims across projects</span>
            )}
          </div>
        </div>
        <SkillProgressView skillsProgress={skills} curated={true} />
      </motion.section>

      {selectedClaim && (
        <EvidenceDrawer claim={selectedClaim} onClose={() => setSelectedClaim(null)} />
      )}

      {caseStudyProject && (
        <ProjectCaseStudyModal
          project={caseStudyProject}
          onClose={() => setCaseStudyProject(null)}
          onInspectClaim={(claim) => {
            setSelectedClaim(claim);
          }}
        />
      )}

      {editModalOpen && (
        <ProfileEditModal
          initialWorkExperiences={work_experiences}
          initialEducations={educations}
          initialCertifications={certifications}
          initialSocialLinks={social_links}
          onClose={() => setEditModalOpen(false)}
          onRefresh={onRefresh}
        />
      )}
    </div>
  );
}
