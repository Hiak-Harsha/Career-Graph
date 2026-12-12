"""Portfolio/Resume export (JSON Resume v1.0 & Markdown) and Skill-Gap Roadmap services."""
from __future__ import annotations

from typing import Any, Dict, List
from sqlalchemy.orm import Session

from backend.app.intelligence.recruiter_engine import compute_mathematical_role_fit
from backend.app.models import (
    Certification,
    Education,
    Project,
    SkillProgress,
    SocialLink,
    User,
    WorkExperience,
)


def build_json_resume(user: User, db: Session) -> Dict[str, Any]:
    """Generate a JSON Resume v1.0.0 document from verified Career Graph records."""
    links = db.query(SocialLink).filter(SocialLink.user_id == user.id).all()
    work = db.query(WorkExperience).filter(WorkExperience.user_id == user.id).all()
    edu = db.query(Education).filter(Education.user_id == user.id).all()
    certs = db.query(Certification).filter(Certification.user_id == user.id).all()
    skills = db.query(SkillProgress).filter(SkillProgress.user_id == user.id).all()
    projects = db.query(Project).filter(Project.user_id == user.id).all()

    return {
        "$schema": "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
        "basics": {
            "name": user.full_name or user.username,
            "label": user.headline or "Software Engineer",
            "email": user.email or "",
            "summary": user.bio or "",
            "profiles": [
                {"network": lk.platform, "url": lk.url}
                for lk in links
            ],
        },
        "work": [
            {
                "name": w.company,
                "position": w.role,
                "startDate": w.start_date or "",
                "endDate": w.end_date or ("Present" if w.is_current else ""),
                "summary": w.description or "",
            }
            for w in work
        ],
        "education": [
            {
                "institution": e.institution,
                "studyType": e.degree,
                "area": e.field_of_study or "",
                "startDate": e.start_date or "",
                "endDate": e.end_date or "",
            }
            for e in edu
        ],
        "certificates": [
            {
                "name": c.name,
                "issuer": c.issuer or "",
                "date": c.issue_date or "",
                "url": c.credential_url or "",
            }
            for c in certs
        ],
        "skills": [
            {
                "name": sp.skill.name,
                "level": f"L{sp.level}" if getattr(sp, "level", None) else "Verified",
                "keywords": [sp.skill.category] if getattr(sp.skill, "category", None) else [],
            }
            for sp in skills
            if getattr(sp, "skill", None)
        ],
        "projects": [
            {
                "name": p.title,
                "description": p.description or "",
                "url": p.repo_url or "",
                "highlights": [p.architecture_summary] if getattr(p, "architecture_summary", None) else [],
            }
            for p in projects
        ],
    }


def build_portfolio_markdown(user: User, db: Session) -> str:
    """Render an evidence-backed Markdown portfolio & resume."""
    jr = build_json_resume(user, db)
    basics = jr["basics"]
    lines: List[str] = [
        f"# {basics['name']}",
        f"**{basics['label']}**",
        "",
    ]
    if basics["summary"]:
        lines.extend([basics["summary"], ""])

    if jr["skills"]:
        skill_names = ", ".join(s["name"] for s in jr["skills"][:20])
        lines.extend(["## Verified Skills", "", skill_names, ""])

    if jr["projects"]:
        lines.extend(["## Engineering Projects", ""])
        for p in jr["projects"]:
            url_part = f" ([Repository]({p['url']}))" if p["url"] else ""
            lines.append(f"- **{p['name']}**{url_part}: {p['description']}".strip())
        lines.append("")

    if jr["work"]:
        lines.extend(["## Experience", ""])
        for w in jr["work"]:
            lines.append(f"- **{w['position']}** @ {w['name']} ({w['startDate']} – {w['endDate']})")
        lines.append("")

    if jr["education"]:
        lines.extend(["## Education", ""])
        for e in jr["education"]:
            lines.append(f"- **{e['studyType']}** {e['area']} — {e['institution']} ({e['startDate']} – {e['endDate']})")
        lines.append("")

    return "\n".join(lines)


def compute_skill_gap_roadmap(user: User, role_name: str, db: Session) -> Dict[str, Any]:
    """Build a prioritized learning & evidence roadmap for a target role."""
    role_fit, criteria_matches, proven, partial, missing = compute_mathematical_role_fit(user, role_name, db)

    actions: List[Dict[str, Any]] = []
    for idx, cap in enumerate(missing, start=1):
        actions.append({
            "priority": idx,
            "capability": cap,
            "current_status": "MISSING",
            "recommended_action": f"Build a focused project or module demonstrating {cap} with automated tests and link its repository commits.",
            "estimated_score_lift": round(100.0 / max(1, len(criteria_matches)), 1),
        })
    for idx, cap in enumerate(partial, start=len(actions) + 1):
        actions.append({
            "priority": idx,
            "capability": cap,
            "current_status": "PARTIAL",
            "recommended_action": f"Deepen {cap} evidence by adding benchmarks, architectural docs, or production hardening commits.",
            "estimated_score_lift": round(50.0 / max(1, len(criteria_matches)), 1),
        })

    return {
        "role_name": role_name,
        "current_fit_score": role_fit.fit_score,
        "overall_fit": role_fit.overall_fit,
        "proven_count": len(proven),
        "partial_count": len(partial),
        "missing_count": len(missing),
        "roadmap": actions,
    }
