"""Hybrid semantic + concept-graph matcher for evidence-backed recruiter matching."""
from __future__ import annotations

import math
import re
from typing import Any, Dict, List, Optional, Set, Tuple

# Curated technical concept equivalence / adjacency clusters.
# Each cluster maps a canonical concept to related technologies and synonyms.
CONCEPT_CLUSTERS: List[Set[str]] = [
    {"llm", "large language models", "langchain", "llamaindex", "rag", "retrieval augmented generation", "multi-agent", "agentic", "prompt engineering", "openai", "anthropic", "genai"},
    {"pytorch", "tensorflow", "jax", "deep learning", "neural networks", "transformers", "huggingface", "fine-tuning"},
    {"scikit-learn", "machine learning", "ml", "xgboost", "lightgbm", "predictive modeling", "statistical modeling", "feature engineering"},
    {"nlp", "natural language processing", "text classification", "embeddings", "semantic search", "vector search", "tokenization"},
    {"computer vision", "opencv", "yolo", "image segmentation", "object detection", "cnn", "vision transformers"},
    {"fastapi", "flask", "django", "rest apis", "api design", "backend development", "microservices", "grpc"},
    {"postgresql", "sql", "sqlalchemy", "mysql", "sqlite", "database design", "data modeling", "alembic"},
    {"docker", "kubernetes", "k8s", "containerization", "ci/cd", "github actions", "devops", "terraform"},
    {"distributed systems", "redis", "kafka", "celery", "message queues", "event-driven", "caching", "high availability"},
    {"react", "next.js", "nextjs", "typescript", "javascript", "frontend engineering", "tailwind", "ui/ux"},
    {"graph theory", "knowledge graph", "neo4j", "network analysis", "d3", "d3.js", "algorithms / dsa"},
]


def _tokenize(text: str) -> Set[str]:
    return {t for t in re.findall(r"[a-z0-9\+\#\.\/]+", text.lower()) if len(t) > 1}


def _cluster_for(term: str) -> Set[str]:
    low = term.lower().strip()
    matched: Set[str] = set()
    for cluster in CONCEPT_CLUSTERS:
        if low in cluster or any(c in low or low in c for c in cluster):
            matched |= cluster
    return matched


def compute_concept_similarity(req: str, candidate_term: str) -> float:
    """Computes hybrid token + concept-cluster similarity in [0.0, 1.0]."""
    r_low = req.lower().strip()
    c_low = candidate_term.lower().strip()
    if r_low == c_low:
        return 1.0
    if r_low in c_low or c_low in r_low:
        return 0.9

    r_cluster = _cluster_for(r_low)
    c_cluster = _cluster_for(c_low)
    if r_cluster and c_cluster and (r_cluster & c_cluster):
        return 0.78

    r_tokens = _tokenize(r_low)
    c_tokens = _tokenize(c_low)
    if not r_tokens or not c_tokens:
        return 0.0
    overlap = len(r_tokens & c_tokens)
    if overlap == 0:
        return 0.0
    return round(overlap / math.sqrt(len(r_tokens) * len(c_tokens)), 3)


def find_semantic_skill_match(
    requirement: str,
    candidate_skills_map: Dict[str, Any],
    threshold: float = 0.65,
) -> Optional[Tuple[Any, float, str]]:
    """
    Finds the best semantically related verified SkillProgress for a requirement.
    Returns (SkillProgress, similarity_score, rationale) or None.
    """
    best_sp = None
    best_score = 0.0
    for skill_key, sp in candidate_skills_map.items():
        if (getattr(sp, "evidence_count", 0) or 0) <= 0 and (getattr(sp, "depth_score", 0.0) or 0.0) <= 0.05:
            continue
        score = compute_concept_similarity(requirement, skill_key)
        if score >= threshold and score > best_score:
            best_score = score
            best_sp = sp

    if best_sp is not None:
        rationale = (
            f"Semantic concept match ({int(best_score * 100)}%) via verified skill "
            f"'{best_sp.skill.name}' ({best_sp.evidence_count} evidence items)."
        )
        return best_sp, best_score, rationale
    return None
