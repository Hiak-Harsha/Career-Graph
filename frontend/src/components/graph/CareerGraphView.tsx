"use client";

import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import * as d3 from "d3";
import styles from "./CareerGraphView.module.css";
import { SequentialCareerSpine } from "./SequentialCareerSpine";
import type { Project, DomainProgress, SkillProgress } from "../../types";
import { Plus, Minus, RotateCcw, Network, Play, Pause, SkipBack, SkipForward, History, X, GitCompare, List, Layers, Search, Sparkles } from "lucide-react";

export interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  type: "domain" | "skill" | "project";
  radius: number;
  color: string;
  data: Project | DomainProgress | SkillProgress;
  evidenceCount?: number;
  level?: string;
  depthScore?: number;
  isCrossDomain?: boolean;
  isRecent?: boolean;
  dateCreated?: Date;
}

export interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  kind: "domain-skill" | "project-skill" | "project-domain";
  isCrossDomain?: boolean;
}

interface CareerGraphViewProps {
  projects: Project[];
  domainProgress: DomainProgress[];
  skillsProgress: SkillProgress[];
  onSelectProject?: (project: Project) => void;
  onSelectDomain?: (domainProgress: DomainProgress) => void;
}

type FilterType = "all" | "domains" | "skills" | "projects";

interface TimelineMilestone {
  step: number;
  label: string;
  dateStr: string;
  nodeIds: Set<string>;
}

export function CareerGraphView({
  projects,
  domainProgress,
  skillsProgress,
  onSelectProject,
  onSelectDomain,
}: CareerGraphViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeInfo, setSelectedNodeInfo] = useState<GraphNode | null>(null);

  // Timeline Replay States
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayStep, setReplayStep] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2>(1);

  // Trajectory Diff & View Mode States
  const [isDiffMode, setIsDiffMode] = useState(false);

  // Sequential Project Spotlight Tour States
  const [isTouring, setIsTouring] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourPlaying, setTourPlaying] = useState(true);
  const [tourSpeed, setTourSpeed] = useState<1 | 2>(1);
  const [viewMode, setViewMode] = useState<"spine" | "canvas" | "list">(() => {
    if (typeof window === "undefined") return "spine";
    return window.innerWidth < 480 ? "list" : "spine";
  });
  const [searchQuery, setSearchQuery] = useState("");


  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    node: GraphNode | null;
  }>({
    visible: false,
    x: 0,
    y: 0,
    node: null,
  });

  // Construct raw graph data with depth weights & cross-domain detection
  const rawGraphData = useMemo(() => {
    const nodes: GraphNode[] = [];
    const links: GraphLink[] = [];
    const nodeSet = new Set<string>();

    // 1. Add Domain nodes (weighted by depth & exposure)
    domainProgress.forEach((dp) => {
      const id = `domain-${dp.domain.id ?? dp.domain.name}`;
      if (!nodeSet.has(id)) {
        nodeSet.add(id);
        const depthVal = dp.depth_score ?? 0.5;
        const exposureVal = dp.exposure_score ?? 0.5;
        // Visual radius scaling
        const radius = Math.round(28 + exposureVal * 8);

        nodes.push({
          id,
          name: dp.domain.name,
          type: "domain",
          radius,
          color: "#2D5A7B",
          data: dp,
          evidenceCount: Math.round((dp.evidence_score ?? 0.5) * 10),
          level: dp.current_level,
          depthScore: depthVal,
          dateCreated: new Date("2023-01-01"),
        });
      }
    });

    // 2. Add Skill nodes (weighted by evidence & depth)
    skillsProgress.forEach((sp) => {
      const id = `skill-${sp.skill.id ?? sp.skill.name}`;
      if (!nodeSet.has(id)) {
        nodeSet.add(id);
        const evCount = sp.evidence_count ?? 1;
        const depthVal = sp.depth_score ?? 0.4;
        // Radius scaled by verified evidence
        const radius = Math.min(Math.max(16 + evCount * 2, 16), 26);

        nodes.push({
          id,
          name: sp.skill.name,
          type: "skill",
          radius,
          color: "#15803D",
          data: sp,
          evidenceCount: evCount,
          level: sp.current_level,
          depthScore: depthVal,
          dateCreated: sp.first_seen ? new Date(sp.first_seen) : new Date("2023-06-01"),
        });
      }
    });

    // 3. Add Project nodes & links
    projects.forEach((proj) => {
      const projId = `project-${proj.id}`;
      const projectDomains = proj.domains ?? [];
      const isCrossDomain = projectDomains.length >= 2;
      const complexity = proj.complexity_score ?? 5;
      const radius = Math.min(Math.max(20 + Math.round(complexity * 0.8), 20), 30);

      const projDate = proj.started_at
        ? new Date(proj.started_at)
        : proj.completed_at
        ? new Date(proj.completed_at)
        : proj.updated_at
        ? new Date(proj.updated_at)
        : proj.created_at
        ? new Date(proj.created_at)
        : new Date("2024-01-01");

      if (!nodeSet.has(projId)) {
        nodeSet.add(projId);
        nodes.push({
          id: projId,
          name: proj.title,
          type: "project",
          radius,
          color: isCrossDomain ? "#7C3AED" : "#D97706",
          data: proj,
          evidenceCount: proj.claims?.length ?? 0,
          level: proj.status,
          depthScore: complexity / 10,
          isCrossDomain,
          dateCreated: projDate,
        });
      }

      // Project -> Skill links
      (proj.skills ?? []).forEach((sk) => {
        const skillId = `skill-${sk.id ?? sk.name}`;
        if (nodeSet.has(skillId)) {
          links.push({
            source: projId,
            target: skillId,
            kind: "project-skill",
          });
        }
      });

      // Project -> Domain links + Domain -> Skill completeness links
      projectDomains.forEach((dm) => {
        const domainId = `domain-${dm.id ?? dm.name}`;
        if (nodeSet.has(domainId)) {
          links.push({
            source: projId,
            target: domainId,
            kind: "project-domain",
            isCrossDomain,
          });
          (proj.skills ?? []).forEach((sk) => {
            const skillId = `skill-${sk.id ?? sk.name}`;
            if (nodeSet.has(skillId) && !links.some((l) => l.source === domainId && l.target === skillId)) {
              links.push({
                source: domainId,
                target: skillId,
                kind: "domain-skill",
              });
            }
          });
        }
      });
    });

    return { nodes, links };
  }, [projects, domainProgress, skillsProgress]);

  // Compute chronological timeline milestones for Replay Mode
  const milestones: TimelineMilestone[] = useMemo(() => {
    if (rawGraphData.nodes.length === 0) return [];

    const domainNodes = rawGraphData.nodes.filter((n) => n.type === "domain");
    const otherNodes = rawGraphData.nodes
      .filter((n) => n.type !== "domain")
      .sort((a, b) => (a.dateCreated?.getTime() ?? 0) - (b.dateCreated?.getTime() ?? 0));

    const steps: TimelineMilestone[] = [];
    const cumulativeNodeIds = new Set<string>(domainNodes.map((d) => d.id));

    // Step 1: Core Domain Foundations
    steps.push({
      step: 1,
      label: `Core Architecture & Domain Foundations (${domainNodes.length} domains)`,
      dateStr: "Foundations",
      nodeIds: new Set(cumulativeNodeIds),
    });

    // Subsequent steps: Each project and its associated skills
    const projectNodes = otherNodes.filter((n) => n.type === "project");
    projectNodes.forEach((proj, idx) => {
      cumulativeNodeIds.add(proj.id);

      // Add linked skills for this project
      const projObj = proj.data as Project;
      (projObj.skills ?? []).forEach((s) => {
        cumulativeNodeIds.add(`skill-${s.id ?? s.name}`);
      });

      const dateStr = proj.dateCreated
        ? proj.dateCreated.toLocaleDateString("en-US", { month: "short", year: "numeric" })
        : `Phase ${idx + 1}`;

      steps.push({
        step: idx + 2,
        label: `Built ${proj.name}${proj.isCrossDomain ? " (Cross-Domain Bridge)" : ""}`,
        dateStr,
        nodeIds: new Set(cumulativeNodeIds),
      });
    });

    return steps;
  }, [rawGraphData]);

  // Replay playback timer
  useEffect(() => {
    if (!isPlaying || !isReplaying) return;

    const intervalTime = playSpeed === 1 ? 1400 : 700;
    const timer = setInterval(() => {
      setReplayStep((prev) => {
        if (prev >= milestones.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isPlaying, isReplaying, playSpeed, milestones.length]);

  // Active dataset considering activeFilter and Replay Step
  const activeDataset = useMemo(() => {
    let baseNodes = rawGraphData.nodes;
    const baseLinks = rawGraphData.links;

    // Apply Replay Filter if active
    if (isReplaying && milestones.length > 0) {
      const currentMilestone = milestones[Math.min(replayStep - 1, milestones.length - 1)];
      if (currentMilestone) {
        baseNodes = baseNodes.filter((n) => currentMilestone.nodeIds.has(n.id));
      }
    }

    // Apply Category Filter
    if (activeFilter !== "all") {
      const targetType =
        activeFilter === "domains"
          ? "domain"
          : activeFilter === "skills"
          ? "skill"
          : "project";
      baseNodes = baseNodes.filter((n) => n.type === targetType);
    }

    const validNodeIds = new Set(baseNodes.map((n) => n.id));
    const validLinks = baseLinks.filter((l) => {
      const s = typeof l.source === "string" ? l.source : (l.source as GraphNode).id;
      const t = typeof l.target === "string" ? l.target : (l.target as GraphNode).id;
      return validNodeIds.has(s) && validNodeIds.has(t);
    });

    return { nodes: baseNodes, links: validLinks };
  }, [rawGraphData, isReplaying, replayStep, milestones, activeFilter]);

  // Clear focus helper
  const handleClearFocus = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedNodeInfo(null);
  }, []);

  // Zoom control handlers
  const handleZoomIn = () => {
    if (svgRef.current && zoomBehaviorRef.current) {
      d3.select(svgRef.current).transition().duration(300).call(zoomBehaviorRef.current.scaleBy, 1.3);
    }
  };

  const handleZoomOut = () => {
    if (svgRef.current && zoomBehaviorRef.current) {
      d3.select(svgRef.current).transition().duration(300).call(zoomBehaviorRef.current.scaleBy, 0.7);
    }
  };

  const handleResetZoom = () => {
    if (svgRef.current && zoomBehaviorRef.current) {
      d3.select(svgRef.current)
        .transition()
        .duration(400)
        .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
    }
  };

  // Render D3 Simulation
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;
    if (activeDataset.nodes.length === 0) return;

    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 640;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous render

    // Add SVG defs for gradients and glow filters
    const defs = svg.append("defs");

    // Glow filter
    const filter = defs
      .append("filter")
      .attr("id", "glow")
      .attr("x", "-40%")
      .attr("y", "-40%")
      .attr("width", "180%")
      .attr("height", "180%");
    filter.append("feGaussianBlur").attr("stdDeviation", "5").attr("result", "blur");
    filter
      .append("feMerge")
      .selectAll("feMergeNode")
      .data(["blur", "SourceGraphic"])
      .enter()
      .append("feMergeNode")
      .attr("in", (d) => d);

    // Cross-domain gradient
    const crossGrad = defs
      .append("linearGradient")
      .attr("id", "crossDomainGrad")
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "100%")
      .attr("y2", "100%");
    crossGrad.append("stop").attr("offset", "0%").attr("stop-color", "#EC4899");
    crossGrad.append("stop").attr("offset", "50%").attr("stop-color", "#8B5CF6");
    crossGrad.append("stop").attr("offset", "100%").attr("stop-color", "#1E40AF");

    // Root group for zoom/pan
    const g = svg.append("g").attr("class", "graph-root");

    // Canvas background click clears selection
    svg.on("click", (event) => {
      if (event.target === svgRef.current || event.target.tagName === "svg") {
        handleClearFocus();
      }
    });

    // Configure zoom behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 3.5])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    // Deep clone nodes and links to prevent mutating state
    const simulationNodes: GraphNode[] = activeDataset.nodes.map((d) => ({ ...d }));
    const simulationLinks: GraphLink[] = activeDataset.links.map((d) => ({ ...d }));

    // Force simulation
    const simulation = d3
      .forceSimulation<GraphNode>(simulationNodes)
      .force(
        "link",
        d3
          .forceLink<GraphNode, GraphLink>(simulationLinks)
          .id((d) => d.id)
          .distance((d) => (d.isCrossDomain ? 160 : d.kind === "project-domain" ? 130 : 85))
          .strength((d) => (d.isCrossDomain ? 0.25 : 0.45))
      )
      .force("charge", d3.forceManyBody().strength(-360))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force(
        "y",
        d3.forceY<GraphNode>((d) =>
          d.type === "domain" ? height * 0.22 : d.type === "project" ? height * 0.52 : height * 0.80
        ).strength(0.28)
      )
      .force("x", d3.forceX<GraphNode>(width / 2).strength(0.06))
      .force(
        "collide",
        d3.forceCollide<GraphNode>().radius((d) => d.radius + 26)
      );

    // Render links with animated flowing dash patterns
    const link = g
      .append("g")
      .attr("class", "links")
      .selectAll("line")
      .data(simulationLinks)
      .enter()
      .append("line")
      .attr("class", (d) => (d.isCrossDomain ? "cross-domain-flow" : "flow-link"))
      .attr("stroke", (d) => {
        if (d.isCrossDomain) return "url(#crossDomainGrad)";
        if (d.kind === "project-domain") return "rgba(59, 130, 246, 0.4)";
        return "rgba(16, 185, 129, 0.35)";
      })
      .attr("stroke-width", (d) => (d.isCrossDomain ? 2.5 : d.kind === "project-domain" ? 1.8 : 1.2));

    // Render node groups
    const nodeGroup = g
      .append("g")
      .attr("class", "nodes")
      .selectAll("g")
      .data(simulationNodes)
      .enter()
      .append("g")
      .attr("class", "node-group")
      .attr("cursor", "pointer")
      .call(
        d3
          .drag<SVGGElement, GraphNode>()
          .on("start", (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on("end", (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    // 1. Orbital Mastery Ring (reflecting visual depth & mastery)
    nodeGroup
      .filter((d) => d.type === "domain" || (d.depthScore ?? 0) >= 0.7)
      .append("circle")
      .attr("class", "orbital-ring")
      .attr("r", (d) => d.radius + 8 + (d.depthScore ?? 0.5) * 8)
      .attr("fill", "none")
      .attr("stroke", (d) => d.color)
      .attr("stroke-opacity", (d) => 0.2 + (d.depthScore ?? 0.5) * 0.3)
      .attr("stroke-width", 1.2)
      .attr("stroke-dasharray", "4, 6");

    // 2. Cross-domain glowing pulse ring
    nodeGroup
      .filter((d) => !!d.isCrossDomain)
      .append("circle")
      .attr("r", (d) => d.radius + 6)
      .attr("fill", "none")
      .attr("stroke", "url(#crossDomainGrad)")
      .attr("stroke-width", 2)
      .attr("stroke-opacity", 0.7)
      .attr("filter", "url(#glow)");

    // 3. Node outer glow ring
    nodeGroup
      .append("circle")
      .attr("class", "glow-ring")
      .attr("r", (d) => d.radius + 3)
      .attr("fill", "none")
      .attr("stroke", (d) => d.color)
      .attr("stroke-opacity", 0.4)
      .attr("stroke-width", 2)
      .attr("filter", "url(#glow)");

    // 4. Node main solid circle with type-tinted editorial fill
    nodeGroup
      .append("circle")
      .attr("class", "main-circle")
      .attr("r", (d) => d.radius)
      .attr("fill", (d) =>
        d.type === "domain"
          ? "#EFF6FF"
          : d.type === "skill"
          ? "#F0FDF4"
          : d.isCrossDomain
          ? "#F5F3FF"
          : "#FFFBEB"
      )
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", (d) => (d.type === "domain" ? 3 : 2.2));

    // 5. Node inner core badge/dot
    nodeGroup
      .append("circle")
      .attr("r", (d) => (d.type === "domain" ? 7 : 4.5))
      .attr("fill", (d) => d.color);

    // 6. Node text labels with high-contrast editorial ink & paper halo
    nodeGroup
      .append("text")
      .text((d) => (d.name.length > 22 ? `${d.name.slice(0, 20)}…` : d.name))
      .attr("y", (d) => d.radius + 16)
      .attr("text-anchor", "middle")
      .attr("fill", "#1C1B19")
      .attr("font-size", (d) => (d.type === "domain" ? "12px" : "11px"))
      .attr("font-weight", (d) => (d.type === "domain" ? "700" : "600"))
      .attr("font-family", "var(--font-body, sans-serif)")
      .attr("pointer-events", "none")
      .attr("paint-order", "stroke")
      .attr("stroke", "#FAF8F4")
      .attr("stroke-width", "4px")
      .attr("stroke-linecap", "round")
      .attr("stroke-linejoin", "round");

    // Dynamic Focus Highlighting Function
    const updateFocusHighlighting = (focusedId: string | null) => {
      if (!focusedId) {
        // Reset full visibility
        nodeGroup.transition().duration(250).attr("opacity", 1);
        link
          .transition()
          .duration(250)
          .attr("opacity", 1)
          .attr("stroke-width", (d) => (d.isCrossDomain ? 2.5 : d.kind === "project-domain" ? 1.8 : 1.2));
        return;
      }

      // Calculate connected neighborhood
      const connectedNodeIds = new Set<string>([focusedId]);
      const connectedLinkSet = new Set<GraphLink>();

      simulationLinks.forEach((l) => {
        const sId = (l.source as GraphNode).id;
        const tId = (l.target as GraphNode).id;
        if (sId === focusedId || tId === focusedId) {
          connectedNodeIds.add(sId);
          connectedNodeIds.add(tId);
          connectedLinkSet.add(l);
        }
      });

      // Dim unrelated nodes to 15% opacity
      nodeGroup
        .transition()
        .duration(250)
        .attr("opacity", (n) => (connectedNodeIds.has(n.id) ? 1 : 0.12));

      // Dim unrelated links and highlight connected
      link
        .transition()
        .duration(250)
        .attr("opacity", (l) => (connectedLinkSet.has(l) ? 1 : 0.04))
        .attr("stroke-width", (l) => (connectedLinkSet.has(l) ? 3.2 : 1));
    };

    // Apply focus on initial render or when selectedNodeId changes
    updateFocusHighlighting(selectedNodeId);

    // Hover & Selection interactions
    nodeGroup
      .on("mouseenter", (event, d) => {
        if (!selectedNodeId) {
          // Hover focus preview
          updateFocusHighlighting(d.id);
        }

        const bounds = containerRef.current?.getBoundingClientRect();
        if (bounds) {
          setTooltip({
            visible: true,
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
            node: d,
          });
        }
      })
      .on("mousemove", (event) => {
        const bounds = containerRef.current?.getBoundingClientRect();
        if (bounds) {
          setTooltip((prev) => ({
            ...prev,
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
          }));
        }
      })
      .on("mouseleave", () => {
        if (!selectedNodeId) {
          updateFocusHighlighting(null);
        }
        setTooltip((prev) => ({ ...prev, visible: false }));
      })
      .on("click", (event, d) => {
        event.stopPropagation();

        if (selectedNodeId === d.id) {
          // Toggle off focus
          handleClearFocus();
          updateFocusHighlighting(null);
        } else {
          // Select and focus
          setSelectedNodeId(d.id);
          setSelectedNodeInfo(d);
          updateFocusHighlighting(d.id);
        }

        if (d.type === "project" && onSelectProject) {
          onSelectProject(d.data as Project);
        } else if (d.type === "domain" && onSelectDomain) {
          onSelectDomain(d.data as DomainProgress);
        }
      });

    // Simulation tick
    simulation.on("tick", () => {
      link
        .attr("x1", (d) => (d.source as GraphNode).x ?? 0)
        .attr("y1", (d) => (d.source as GraphNode).y ?? 0)
        .attr("x2", (d) => (d.target as GraphNode).x ?? 0)
        .attr("y2", (d) => (d.target as GraphNode).y ?? 0);

      nodeGroup.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    return () => {
      simulation.stop();
    };
  }, [activeDataset, selectedNodeId, onSelectProject, onSelectDomain, handleClearFocus]);

  const tourProjects = useMemo(
    () => rawGraphData.nodes.filter((n) => n.type === "project"),
    [rawGraphData.nodes]
  );

  // Sequential Project Tour auto-advance timer
  useEffect(() => {
    if (!isTouring || !tourPlaying || tourProjects.length === 0) return;
    const intervalMs = tourSpeed === 1 ? 2400 : 1200;
    const timer = setInterval(() => {
      setTourIndex((prev) => (prev + 1) % tourProjects.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isTouring, tourPlaying, tourSpeed, tourProjects.length]);

  // Apply Sequential Project Spotlight animation directly on the D3 SVG
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    const nodeGroups = svg.selectAll<SVGGElement, GraphNode>("g.node-group");
    const linkLines = svg.selectAll<SVGLineElement, GraphLink>("line");

    if (!isTouring || tourProjects.length === 0) {
      nodeGroups.transition().duration(350).attr("opacity", 1);
      nodeGroups.selectAll<SVGCircleElement, GraphNode>("circle.main-circle")
        .transition().duration(350)
        .attr("r", (d) => d.radius);
      linkLines.transition().duration(350)
        .attr("opacity", 1)
        .attr("stroke-width", (d) => (d.isCrossDomain ? 2.5 : d.kind === "project-domain" ? 1.8 : 1.2));
      return;
    }

    const activeProjNode = tourProjects[tourIndex % tourProjects.length];
    if (!activeProjNode) return;
    const projObj = activeProjNode.data as Project;
    const visibleIds = new Set<string>([activeProjNode.id]);
    (projObj.skills ?? []).forEach((s) => visibleIds.add(`skill-${s.id ?? s.name}`));
    (projObj.domains ?? []).forEach((d) => visibleIds.add(`domain-${d.id ?? d.name}`));

    // Fade out non-active projects & their exclusive child nodes, pop in active project + children
    nodeGroups
      .transition()
      .duration(480)
      .ease(d3.easeCubicOut)
      .attr("opacity", (d) => (visibleIds.has(d.id) ? 1 : 0.05));

    nodeGroups
      .selectAll<SVGCircleElement, GraphNode>("circle.main-circle")
      .transition()
      .duration(480)
      .ease(d3.easeBackOut.overshoot(1.4))
      .attr("r", (d) => (visibleIds.has(d.id) ? (d.id === activeProjNode.id ? d.radius * 1.18 : d.radius) : d.radius * 0.55));

    linkLines
      .transition()
      .duration(480)
      .attr("opacity", (l) => {
        const sId = typeof l.source === "string" ? l.source : l.source.id;
        const tId = typeof l.target === "string" ? l.target : l.target.id;
        return (sId === activeProjNode.id || tId === activeProjNode.id) && visibleIds.has(sId) && visibleIds.has(tId)
          ? 1
          : 0.03;
      })
      .attr("stroke-width", (l) => {
        const sId = typeof l.source === "string" ? l.source : l.source.id;
        const tId = typeof l.target === "string" ? l.target : l.target.id;
        return sId === activeProjNode.id || tId === activeProjNode.id ? 3.2 : 1;
      });
  }, [isTouring, tourIndex, tourProjects]);

  const isEmpty = rawGraphData.nodes.length === 0;
  const currentMilestone = milestones[Math.min(replayStep - 1, milestones.length - 1)];

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Career Graph</h1>
          <p className={styles.subtitle}>
            Living multi-entity network mapping verified domains, skills, and projects with flow telemetry
          </p>
        </div>

        <div className={styles.topActions}>
          {/* Trajectory Diff Toggle (Direction 4) */}
          <button
            type="button"
            className={`${styles.diffToggleBtn} ${isDiffMode ? styles.diffToggleBtnActive : ""}`}
            onClick={() => setIsDiffMode(!isDiffMode)}
            title="Toggle Trajectory Delta: 6 Months Ago vs. Now"
          >
            <GitCompare size={14} />
            <span>{isDiffMode ? "Exit Trajectory Diff" : "Trajectory Diff (6m)"}</span>
          </button>

          {/* Sequential Project Spotlight Tour Toggle */}
          <button
            type="button"
            className={`${styles.replayToggleBtn} ${isTouring ? styles.replayToggleBtnActive : ""}`}
            onClick={() => {
              const next = !isTouring;
              setIsTouring(next);
              setIsReplaying(false);
              setIsPlaying(false);
              setTourIndex(0);
              setTourPlaying(true);
            }}
            title="Sequential Project Tour: reveal each project and its child skills one-by-one"
          >
            <Sparkles size={14} />
            <span>{isTouring ? "Exit Project Tour" : "Project Tour"}</span>
          </button>

          {/* Growth Replay Toggle */}
          <button
            type="button"
            className={`${styles.replayToggleBtn} ${isReplaying ? styles.replayToggleBtnActive : ""}`}
            onClick={() => {
              const next = !isReplaying;
              setIsReplaying(next);
              if (next) setViewMode("canvas");
              setIsPlaying(false);
              setReplayStep(1);
            }}
            title="Replay chronological career growth journey"
          >
            <History size={15} />
            <span>{isReplaying ? "Exit Journey Replay" : "Replay Journey"}</span>
          </button>

          {/* View Mode Switcher: Sequential Spine vs Full Network */}
          <div className={styles.filterBar} role="group" aria-label="Graph layout mode">
            <button
              type="button"
              className={`${styles.filterBtn} ${viewMode === "spine" ? styles.filterBtnActive : ""}`}
              onClick={() => setViewMode("spine")}
            >
              Sequential Spine
            </button>
            <button
              type="button"
              className={`${styles.filterBtn} ${viewMode === "canvas" ? styles.filterBtnActive : ""}`}
              onClick={() => setViewMode("canvas")}
            >
              Full Network
            </button>
          </div>

          {/* View Mode Toggle (Canvas / Mobile List) */}
          <button
            type="button"
            className={styles.mobileViewToggle}
            onClick={() => setViewMode(viewMode === "list" ? "spine" : "list")}
            title="Toggle Graph vs. Mobile List View"
          >
            {viewMode === "list" ? <Layers size={14} /> : <List size={14} />}
            <span>{viewMode === "list" ? "Graph View" : "List View"}</span>
          </button>

          {/* Filter pills */}
          <div className={styles.filterBar} role="tablist" aria-label="Graph filter">
            {(["all", "domains", "skills", "projects"] as FilterType[]).map((filter) => (
              <button
                key={filter}
                type="button"
                className={`${styles.filterBtn} ${activeFilter === filter ? styles.filterBtnActive : ""}`}
                onClick={() => setActiveFilter(filter)}
                role="tab"
                aria-selected={activeFilter === filter}
              >
                {filter.charAt(0).toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isEmpty ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <Network size={24} />
          </div>
          <h3 className={styles.emptyTitle}>No Career Graph Data</h3>
          <p className={styles.emptyDesc}>
            Connect your GitHub repositories or load demonstration data to generate your interactive career graph.
          </p>
        </div>
      ) : viewMode === "spine" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <SequentialCareerSpine projects={projects} onSelectProject={onSelectProject} />
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", fontSize: 12, color: "#64748B", padding: "0 4px" }}>
            <span><strong>Domains</strong> (Blue)</span>
            <span><strong>Skills</strong> (Emerald)</span>
            <span><strong>Cross-Domain</strong> (Purple)</span>
          </div>
        </div>
      ) : viewMode === "list" ? (
        /* Mobile / Compact List View Fallback */
        <div className={styles.mobileListView}>
          <div className="input-group" style={{ marginBottom: "0.5rem" }}>
            <span className="input-icon">
              <Search size={14} />
            </span>
            <input
              type="text"
              className="input"
              placeholder="Filter graph entities by name or skill..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: "100%" }}
            />
          </div>

          {/* Domains */}
          {(activeFilter === "all" || activeFilter === "domains") && (
            <div className={styles.mobileSection}>
              <div className={styles.mobileSectionTitle}>
                <span>Verified Domains ({domainProgress.length})</span>
                {isDiffMode && <span className={styles.diffBadge}>▲ Delta Highlighted</span>}
              </div>
              <div className={styles.mobileCardGrid}>
                {domainProgress
                  .filter((d) => d.domain.name.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((dp) => (
                    <div
                      key={dp.id || dp.domain.name}
                      className={styles.mobileCard}
                      onClick={() => onSelectDomain?.(dp)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className={styles.mobileCardInfo}>
                        <span className={styles.mobileCardName}>{dp.domain.name}</span>
                        <span className={styles.mobileCardSub}>
                          Level: {dp.current_level} &middot; Score: {Math.round((dp.depth_score ?? 0.5) * 100)}%
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        {isDiffMode && <span className={styles.diffBadge}>▲ Active</span>}
                        <span className="badge badge-neutral">Inspect &rarr;</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Projects */}
          {(activeFilter === "all" || activeFilter === "projects") && (
            <div className={styles.mobileSection}>
              <div className={styles.mobileSectionTitle}>
                <span>Evidence-Backed Projects ({projects.length})</span>
              </div>
              <div className={styles.mobileCardGrid}>
                {projects
                  .filter((p) => p.title.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((proj) => (
                    <div
                      key={proj.id || proj.title}
                      className={styles.mobileCard}
                      onClick={() => onSelectProject?.(proj)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className={styles.mobileCardInfo}>
                        <span className={styles.mobileCardName}>{proj.title}</span>
                        <span className={styles.mobileCardSub}>
                          Status: {proj.status} &middot; {proj.claims?.length ?? 0} claims &middot; {proj.skills?.slice(0, 3).map((s) => s.name).join(", ")}
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        {isDiffMode && <span className={styles.diffBadge}>+RECENT</span>}
                        <span className="badge badge-success">Inspect &rarr;</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Skills */}
          {(activeFilter === "all" || activeFilter === "skills") && (
            <div className={styles.mobileSection}>
              <div className={styles.mobileSectionTitle}>
                <span>Core Competencies & Skills ({skillsProgress.length})</span>
              </div>
              <div className={styles.mobileCardGrid}>
                {skillsProgress
                  .filter((s) => s.skill.name.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((sp) => (
                    <div key={sp.id || sp.skill.name} className={styles.mobileCard}>
                      <div className={styles.mobileCardInfo}>
                        <span className={styles.mobileCardName}>{sp.skill.name}</span>
                        <span className={styles.mobileCardSub}>
                          Level: {sp.current_level} &middot; Verified Projects: {sp.evidence_count}
                        </span>
                      </div>
                      <span className="badge badge-neutral">{sp.current_level}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.graphWrapper} ref={containerRef}>
          <svg ref={svgRef} className={styles.svg} />

          {/* Focus Banner (Direction 1) */}
          {selectedNodeInfo && (
            <div className={styles.focusBanner}>
              <span className={styles.focusDot} />
              <span>
                Focused on <strong className={styles.focusName}>{selectedNodeInfo.name}</strong> ({selectedNodeInfo.type})
              </span>
              <button
                type="button"
                className={styles.focusResetBtn}
                onClick={handleClearFocus}
                title="Clear focus"
              >
                <X size={12} />
                <span>Reset</span>
              </button>
            </div>
          )}

          {/* Sequential Project Spotlight HUD Card */}
          {isTouring && tourProjects.length > 0 && (() => {
            const activeNode = tourProjects[tourIndex % tourProjects.length];
            const activeProj = activeNode?.data as Project;
            if (!activeProj) return null;
            return (
              <div
                style={{
                  position: "absolute",
                  bottom: 18,
                  left: "50%",
                  transform: "translateX(-50%)",
                  zIndex: 30,
                  background: "rgba(255, 255, 255, 0.95)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid #cbd5e1",
                  borderRadius: 12,
                  padding: "12px 18px",
                  boxShadow: "0 12px 32px rgba(15, 23, 42, 0.14)",
                  minWidth: 340,
                  maxWidth: 540,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#7C3AED", textTransform: "uppercase" }}>
                    Sequential Spotlight · { (tourIndex % tourProjects.length) + 1 } / {tourProjects.length}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => setTourIndex((prev) => (prev - 1 + tourProjects.length) % tourProjects.length)}
                      style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 4, padding: "2px 6px", cursor: "pointer" }}
                      title="Previous Project"
                    >
                      <SkipBack size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTourPlaying(!tourPlaying)}
                      style={{ border: "1px solid #e2e8f0", background: "#0f172a", color: "#fff", borderRadius: 4, padding: "2px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11 }}
                    >
                      {tourPlaying ? <Pause size={11} /> : <Play size={11} />}
                      <span>{tourPlaying ? "Pause" : "Play"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTourIndex((prev) => (prev + 1) % tourProjects.length)}
                      style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 4, padding: "2px 6px", cursor: "pointer" }}
                      title="Next Project"
                    >
                      <SkipForward size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTourSpeed(tourSpeed === 1 ? 2 : 1)}
                      style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 4, padding: "2px 6px", cursor: "pointer", fontSize: 11, fontWeight: 600 }}
                    >
                      {tourSpeed}x
                    </button>
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#0f172a" }}>{activeProj.title}</div>
                {activeProj.description && (
                  <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.4 }}>
                    {activeProj.description.length > 130 ? `${activeProj.description.slice(0, 128)}…` : activeProj.description}
                  </div>
                )}
                {(activeProj.skills?.length ?? 0) > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 2 }}>
                    {activeProj.skills?.slice(0, 6).map((s) => (
                      <span key={s.name} style={{ fontSize: 10, fontWeight: 600, padding: "2px 7px", borderRadius: 999, background: "#ECFDF5", color: "#15803D", border: "1px solid #BBF7D0" }}>
                        {s.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Zoom controls */}
          <div className={styles.controls} aria-label="Graph navigation controls">
            <button
              type="button"
              className={styles.controlBtn}
              onClick={handleZoomIn}
              title="Zoom in"
              aria-label="Zoom in"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className={styles.controlBtn}
              onClick={handleZoomOut}
              title="Zoom out"
              aria-label="Zoom out"
            >
              <Minus size={16} />
            </button>
            <button
              type="button"
              className={styles.controlBtn}
              onClick={handleResetZoom}
              title="Reset view"
              aria-label="Reset view"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          {/* Legend */}
          <div className={styles.legend}>
            <div className={styles.legendItem}>
              <span className={`${styles.legendDot} ${styles.legendDomain}`} />
              <span>Domains</span>
            </div>
            <div className={styles.legendItem}>
              <span className={`${styles.legendDot} ${styles.legendSkill}`} />
              <span>Skills</span>
            </div>
            <div className={styles.legendItem}>
              <span className={`${styles.legendDot} ${styles.legendProject}`} />
              <span>Projects</span>
            </div>
            <div className={styles.legendItem}>
              <span className={`${styles.legendDot} ${styles.legendCrossDomain}`} />
              <span>Cross-Domain</span>
            </div>
            {isDiffMode && (
              <div className={styles.legendItem}>
                <span className={styles.diffBadge}>+NEW</span>
                <span>Delta</span>
              </div>
            )}
          </div>

          {/* Growth Journey Replay Player Bar (Direction 3) */}
          {isReplaying && currentMilestone && (
            <div className={styles.replayPlayerBar}>
              <div className={styles.replayHeaderRow}>
                <span className={styles.replayMilestoneText}>
                  <span className={styles.replayMilestoneDate}>{currentMilestone.dateStr}: </span>
                  {currentMilestone.label}
                </span>
                <span className="badge badge-neutral" style={{ fontSize: "0.7rem" }}>
                  Step {replayStep} of {milestones.length}
                </span>
              </div>

              <div className={styles.replayControlsRow}>
                <div className={styles.replayBtnGroup}>
                  <button
                    type="button"
                    className={styles.replayBtn}
                    onClick={() => setReplayStep((s) => Math.max(1, s - 1))}
                    disabled={replayStep <= 1}
                    title="Previous step"
                  >
                    <SkipBack size={14} />
                  </button>

                  <button
                    type="button"
                    className={styles.replayPlayBtn}
                    onClick={() => {
                      if (replayStep >= milestones.length) setReplayStep(1);
                      setIsPlaying(!isPlaying);
                    }}
                    title={isPlaying ? "Pause journey" : "Play journey"}
                  >
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  </button>

                  <button
                    type="button"
                    className={styles.replayBtn}
                    onClick={() => setReplayStep((s) => Math.min(milestones.length, s + 1))}
                    disabled={replayStep >= milestones.length}
                    title="Next step"
                  >
                    <SkipForward size={14} />
                  </button>
                </div>

                {/* Scrubber slider */}
                <input
                  type="range"
                  min={1}
                  max={milestones.length}
                  value={replayStep}
                  onChange={(e) => setReplayStep(Number(e.target.value))}
                  className={styles.replaySlider}
                />

                <button
                  type="button"
                  className={styles.replayCloseBtn}
                  onClick={() => setPlaySpeed(playSpeed === 1 ? 2 : 1)}
                  title="Toggle playback speed"
                >
                  {playSpeed}x
                </button>

                <button
                  type="button"
                  className={styles.replayCloseBtn}
                  onClick={() => setIsReplaying(false)}
                >
                  Exit
                </button>
              </div>
            </div>
          )}

          {/* Interactive hover tooltip */}
          {tooltip.visible && tooltip.node && (
            <div
              className={styles.tooltip}
              style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
            >
              <span className={styles.tooltipTitle}>{tooltip.node.name}</span>
              <div className={styles.tooltipMeta}>
                <span className="badge badge-neutral">
                  {tooltip.node.type.toUpperCase()}
                </span>
                {tooltip.node.level && (
                  <span>· {tooltip.node.level}</span>
                )}
                {tooltip.node.isCrossDomain && (
                  <span className="badge badge-warning">CROSS-DOMAIN</span>
                )}
              </div>
              {tooltip.node.evidenceCount !== undefined && (
                <span className={styles.tooltipMeta}>
                  {tooltip.node.evidenceCount} verified evidence item{tooltip.node.evidenceCount !== 1 ? "s" : ""}
                </span>
              )}
              {tooltip.node.depthScore !== undefined && (
                <span className={styles.tooltipMeta}>
                  Depth Mastery: {Math.round(tooltip.node.depthScore * 100)}%
                </span>
              )}
              {tooltip.node.type !== "skill" && (
                <span className={styles.tooltipHint}>Click to focus & inspect proof →</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

