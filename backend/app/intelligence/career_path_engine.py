"""Actionable Career Pathing engine computing highest-ROI next skills and project blueprints."""
from __future__ import annotations

from typing import Any, Dict, List
from sqlalchemy.orm import Session

from backend.app.intelligence.recruiter_engine import compute_mathematical_role_fit
from backend.app.models import User

_BLUEPRINT_TEMPLATES: Dict[str, Dict[str, Any]] = {
    "docker": {
        "project_title": "Containerized Multi-Service Deployment Pipeline",
        "deliverables": ["Multi-stage Dockerfile", "docker-compose.yml with healthchecks", "GitHub Actions CI build"],
    },
    "redis": {
        "project_title": "Distributed Rate-Limiter & Cache Layer",
        "deliverables": ["Sliding-window rate limiter", "Cache-aside benchmark tests", "Failover handling"],
    },
    "postgresql": {
        "project_title": "Schema-Versioned Relational Analytics Engine",
        "deliverables": ["Alembic migrations", "Composite index tuning", "Connection pooling"],
    },
    "pytorch": {
        "project_title": "End-to-End Fine-Tuning & Evaluation Harness",
        "deliverables": ["Reproducible training loop", "Validation metrics report", "ONNX/TorchScript export"],
    },
    "fastapi": {
        "project_title": "Typed Async Microservice with OpenAPI & Pytest",
        "deliverables": ["Pydantic v2 schemas", "JWT auth middleware", "Automated integration test suite"],
    },
}


def compute_actionable_career_path(user: User, target_role: str, db: Session) -> Dict[str, Any]:
    """Computes highest-ROI next steps and concrete project blueprints for a target role."""
    role_fit, criteria_matches, proven, partial, missing = compute_mathematical_role_fit(user, target_role, db)

    total_criteria = max(1, len(criteria_matches))
    steps: List[Dict[str, Any]] = []

    for idx, cap in enumerate(missing[:5], start=1):
        cap_low = cap.lower().strip()
        bp = _BLUEPRINT_TEMPLATES.get(
            cap_low,
            {
                "project_title": f"Evidence-Backed {cap} Reference Implementation",
                "deliverables": [
                    f"Core {cap} module with clean interfaces",
                    "Automated unit & integration tests",
                    "Architecture README with benchmarks",
                ],
            },
        )
        steps.append({
            "step_number": idx,
            "capability": cap,
            "gap_type": "MISSING",
            "estimated_fit_lift": round(100.0 / total_criteria, 1),
            "blueprint_title": bp["project_title"],
            "deliverables": bp["deliverables"],
        })

    for idx, cap in enumerate(partial[:3], start=len(steps) + 1):
        steps.append({
            "step_number": idx,
            "capability": cap,
            "gap_type": "PARTIAL",
            "estimated_fit_lift": round(50.0 / total_criteria, 1),
            "blueprint_title": f"Deepen {cap} Production Evidence",
            "deliverables": [
                f"Add benchmark or stress tests for {cap}",
                "Document architectural trade-offs in README",
            ],
        })

    return {
        "target_role": target_role,
        "current_fit_score": round(float(role_fit.fit_score), 1),
        "overall_fit": role_fit.overall_fit,
        "proven_count": len(proven),
        "partial_count": len(partial),
        "missing_count": len(missing),
        "next_steps": steps,
    }
