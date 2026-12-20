"""Portfolio/Resume export (JSON Resume v1.0, Markdown, LaTeX, DOCX) and Skill-Gap Roadmap services."""
from __future__ import annotations

import io
from typing import Any, Dict, List, Optional
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from sqlalchemy.orm import Session

from backend.app.intelligence.recruiter_engine import compute_mathematical_role_fit
from backend.app.services.resume_intelligence import (
    NOISE_SKILLS,
    FLAGSHIP_KEYWORDS,
    ARCHIVE_KEYWORDS,
    _normalize_action_bullet,
    _group_skills_by_category,
)
from backend.app.models import (
    Certification,
    Claim,
    Education,
    Project,
    Resume,
    SkillProgress,
    SocialLink,
    User,
    WorkExperience,
)


def _escape_latex(text: str) -> str:
    """Escape special LaTeX characters deterministically."""
    if not text:
        return ""
    replacements = [
        ("\\", r"\textbackslash{}"),
        ("&", r"\&"),
        ("%", r"\%"),
        ("$", r"\$"),
        ("#", r"\#"),
        ("_", r"\_"),
        ("{", r"\{"),
        ("}", r"\}"),
        ("~", r"\textasciitilde{}"),
        ("^", r"\textasciicircum{}"),
    ]
    out = str(text)
    for old, new in replacements:
        out = out.replace(old, new)
    return out


def build_json_resume(user: User, db: Session, public_only: bool = False) -> Dict[str, Any]:
    """Generate a JSON Resume v1.0.0 document from verified Career Graph records."""
    links = db.query(SocialLink).filter(SocialLink.user_id == user.id).all()
    work = db.query(WorkExperience).filter(WorkExperience.user_id == user.id).all()
    edu = db.query(Education).filter(Education.user_id == user.id).all()
    certs = db.query(Certification).filter(Certification.user_id == user.id).all()
    skills = (
        db.query(SkillProgress)
        .filter(SkillProgress.user_id == user.id)
        .order_by(SkillProgress.evidence_count.desc(), SkillProgress.depth_score.desc())
        .all()
    )
    skills = [
        sp for sp in skills
        if getattr(sp, "skill", None) and sp.skill.name.lower().strip() not in NOISE_SKILLS
    ]
    proj_query = db.query(Project).filter(Project.user_id == user.id)
    if public_only:
        proj_query = proj_query.filter(Project.visibility == "PUBLIC")
    raw_projects = proj_query.order_by(Project.complexity_score.desc()).all()

    def _proj_rank(p: Project) -> tuple[int, float]:
        t = (p.title or "").lower()
        tier = 2 if any(k in t for k in FLAGSHIP_KEYWORDS) else (0 if any(k in t for k in ARCHIVE_KEYWORDS) else 1)
        return (tier, float(p.complexity_score or 0.0))

    projects = sorted(raw_projects, key=_proj_rank, reverse=True)

    display_name = getattr(user, "name", None) or getattr(user, "github_username", None) or "Engineer"

    project_entries: List[Dict[str, Any]] = []
    for p in projects:
        confirmed_claims = (
            db.query(Claim)
            .filter(Claim.project_id == p.id, Claim.status == "user_confirmed")
            .all()
        )
        proj_techs = [s.name for s in (p.skills or [])]
        highlights = [_normalize_action_bullet(c.claim) for c in confirmed_claims[:4]]
        if not highlights and p.description:
            highlights = [_normalize_action_bullet(p.description, tech_hint=", ".join(proj_techs[:3]) if proj_techs else None)]
        project_entries.append({
            "name": p.title,
            "description": p.description or "",
            "url": getattr(p, "repository_url", None) or getattr(p, "demo_url", None) or "",
            "technologies": proj_techs,
            "highlights": highlights,
        })

    return {
        "$schema": "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
        "basics": {
            "name": display_name,
            "label": user.headline or "Software Engineer",
            "email": "" if public_only else (user.email or ""),
            "summary": user.bio or "",
            "location": {"city": user.location} if getattr(user, "location", None) else {},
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
                "highlights": list(w.bullets or []),
            }
            for w in work
        ],
        "education": [
            {
                "institution": e.institution,
                "studyType": e.degree,
                "area": e.field_of_study or "",
                "startDate": getattr(e, "start_year", None) or "",
                "endDate": getattr(e, "end_year", None) or "",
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
                "level": f"{round(sp.depth_score * 100)}%" if getattr(sp, "depth_score", None) is not None else "Verified",
                "keywords": [sp.skill.category] if getattr(sp.skill, "category", None) else [],
            }
            for sp in skills
            if getattr(sp, "skill", None)
        ],
        "projects": project_entries,
    }


def build_portfolio_markdown(user: User, db: Session, public_only: bool = False) -> str:
    """Render an evidence-backed Markdown portfolio & resume."""
    jr = build_json_resume(user, db, public_only=public_only)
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


def build_resume_latex(
    user: User,
    db: Session,
    target_role: Optional[str] = None,
    public_only: bool = False,
) -> str:
    """Render a deterministic, ATS-friendly LaTeX (.tex) resume from verified Career Graph data."""
    jr = build_json_resume(user, db, public_only=public_only)
    basics = jr["basics"]
    name = _escape_latex(basics["name"])
    headline = _escape_latex(target_role or basics["label"])

    contact_parts: List[str] = []
    if basics.get("email"):
        contact_parts.append(_escape_latex(basics["email"]))
    if isinstance(basics.get("location"), dict) and basics["location"].get("city"):
        contact_parts.append(_escape_latex(basics["location"]["city"]))
    for prof in basics.get("profiles", [])[:4]:
        if prof.get("url"):
            contact_parts.append(rf"\href{{{prof['url']}}}{{{_escape_latex(prof.get('network', 'Link'))}}}")
    contact_line = r" $|$ ".join(contact_parts)

    tex: List[str] = [
        r"\documentclass[letterpaper,10.5pt]{article}",
        r"\usepackage[margin=0.6in]{geometry}",
        r"\usepackage[hidelinks]{hyperref}",
        r"\usepackage{enumitem}",
        r"\usepackage{titlesec}",
        r"\pagestyle{empty}",
        r"\titleformat{\section}{\large\bfseries\scshape}{}{0em}{}[\titlerule]",
        r"\titlespacing*{\section}{0pt}{8pt}{4pt}",
        r"\setlist[itemize]{leftmargin=1.5em, itemsep=2pt, topsep=2pt}",
        r"\begin{document}",
        r"\begin{center}",
        rf"  {{\Huge \textbf{{{name}}}}} \\ [2pt]",
        rf"  {{\small \textit{{{headline}}}}} \\ [2pt]",
    ]
    if contact_line:
        tex.append(rf"  {{\small {contact_line}}}")
    tex.append(r"\end{center}")

    if basics.get("summary"):
        tex.extend([
            r"\section*{Summary}",
            _escape_latex(basics["summary"]),
        ])

    if jr["skills"]:
        skill_groups = _group_skills_by_category([s["name"] for s in jr["skills"][:24]])
        tex.append(r"\section*{Technical Skills}")
        if skill_groups:
            for cat, items in skill_groups.items():
                tex.append(rf"\noindent\textbf{{{_escape_latex(cat)}:}} {', '.join(_escape_latex(i) for i in items[:10])} \\")
        else:
            tex.append(", ".join(_escape_latex(s["name"]) for s in jr["skills"][:24]))

    if jr["work"]:
        tex.append(r"\section*{Experience}")
        for w in jr["work"]:
            dates = f"{_escape_latex(w['startDate'])} -- {_escape_latex(w['endDate'])}".strip(" -")
            tex.append(rf"\noindent\textbf{{{_escape_latex(w['position'])}}} \hfill \textit{{{dates}}} \\")
            tex.append(rf"\textit{{{_escape_latex(w['name'])}}}")
            bullets = w.get("highlights") or ([w["summary"]] if w.get("summary") else [])
            if bullets:
                tex.append(r"\begin{itemize}")
                for b in bullets[:4]:
                    tex.append(rf"  \item {_escape_latex(b)}")
                tex.append(r"\end{itemize}")

    if jr["projects"]:
        tex.append(r"\section*{Projects}")
        for p in jr["projects"][:6]:
            title_tex = rf"\textbf{{{_escape_latex(p['name'])}}}"
            if p.get("url"):
                title_tex += rf" \hfill \href{{{p['url']}}}{{\small Repository}}"
            tex.append(rf"\noindent {title_tex} \\")
            if p.get("description"):
                tex.append(_escape_latex(p["description"]))
            if p.get("highlights"):
                tex.append(r"\begin{itemize}")
                for h in p["highlights"][:3]:
                    tex.append(rf"  \item {_escape_latex(h)}")
                tex.append(r"\end{itemize}")

    if jr["education"]:
        tex.append(r"\section*{Education}")
        for e in jr["education"]:
            dates = f"{_escape_latex(e['startDate'])} -- {_escape_latex(e['endDate'])}".strip(" -")
            area = f" in {_escape_latex(e['area'])}" if e.get("area") else ""
            tex.append(
                rf"\noindent\textbf{{{_escape_latex(e['institution'])}}} \hfill \textit{{{dates}}} \\ "
                rf"{_escape_latex(e['studyType'])}{area} \\"
            )

    if jr["certificates"]:
        tex.append(r"\section*{Certifications}")
        tex.append(r"\begin{itemize}")
        for c in jr["certificates"][:6]:
            issuer = f" --- {_escape_latex(c['issuer'])}" if c.get("issuer") else ""
            tex.append(rf"  \item \textbf{{{_escape_latex(c['name'])}}}{issuer}")
        tex.append(r"\end{itemize}")

    tex.append(r"\end{document}")
    return "\n".join(tex)


def build_resume_docx(
    user: User,
    db: Session,
    target_role: Optional[str] = None,
    public_only: bool = False,
) -> bytes:
    """Render a deterministic, clean ATS-friendly DOCX resume from verified Career Graph data."""
    jr = build_json_resume(user, db, public_only=public_only)
    basics = jr["basics"]

    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.55)
        section.bottom_margin = Inches(0.55)
        section.left_margin = Inches(0.65)
        section.right_margin = Inches(0.65)

    # Header
    title_p = doc.add_paragraph()
    title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title_p.add_run(basics["name"])
    title_run.bold = True
    title_run.font.size = Pt(18)
    title_run.font.color.rgb = RGBColor(15, 23, 42)

    sub_p = doc.add_paragraph()
    sub_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub_run = sub_p.add_run(target_role or basics["label"])
    sub_run.italic = True
    sub_run.font.size = Pt(10.5)

    contact_parts = []
    if basics.get("email"):
        contact_parts.append(basics["email"])
    if isinstance(basics.get("location"), dict) and basics["location"].get("city"):
        contact_parts.append(basics["location"]["city"])
    for prof in basics.get("profiles", [])[:4]:
        if prof.get("url"):
            contact_parts.append(f"{prof.get('network', 'Link')}: {prof['url']}")
    if contact_parts:
        c_p = doc.add_paragraph()
        c_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        c_run = c_p.add_run(" | ".join(contact_parts))
        c_run.font.size = Pt(9)

    def _add_section_heading(label: str) -> None:
        h = doc.add_heading(label.upper(), level=2)
        for r in h.runs:
            r.font.size = Pt(11)
            r.font.color.rgb = RGBColor(15, 23, 42)

    if basics.get("summary"):
        _add_section_heading("Summary")
        p = doc.add_paragraph(basics["summary"])
        p.paragraph_format.space_after = Pt(4)

    if jr["skills"]:
        _add_section_heading("Technical Skills")
        skill_groups = _group_skills_by_category([s["name"] for s in jr["skills"][:24]])
        if skill_groups:
            for cat, items in skill_groups.items():
                sp_line = doc.add_paragraph()
                sp_line.paragraph_format.space_after = Pt(2)
                r_cat = sp_line.add_run(f"{cat}: ")
                r_cat.bold = True
                sp_line.add_run(", ".join(items[:10]))
        else:
            doc.add_paragraph(", ".join(s["name"] for s in jr["skills"][:24]))

    if jr["work"]:
        _add_section_heading("Experience")
        for w in jr["work"]:
            p = doc.add_paragraph()
            r1 = p.add_run(f"{w['position']} — {w['name']}")
            r1.bold = True
            dates = f" ({w['startDate']} – {w['endDate']})".strip()
            if dates != "()":
                p.add_run(dates).italic = True
            bullets = w.get("highlights") or ([w["summary"]] if w.get("summary") else [])
            for b in bullets[:4]:
                doc.add_paragraph(b, style="List Bullet")

    if jr["projects"]:
        _add_section_heading("Verified Engineering Projects")
        for proj in jr["projects"][:6]:
            p = doc.add_paragraph()
            r1 = p.add_run(proj["name"])
            r1.bold = True
            if proj.get("url"):
                p.add_run(f" — {proj['url']}").font.size = Pt(9)
            if proj.get("description"):
                doc.add_paragraph(proj["description"])
            for h in proj.get("highlights", [])[:3]:
                doc.add_paragraph(h, style="List Bullet")

    if jr["education"]:
        _add_section_heading("Education")
        for e in jr["education"]:
            area = f" in {e['area']}" if e.get("area") else ""
            doc.add_paragraph(f"{e['studyType']}{area} — {e['institution']} ({e['startDate']} – {e['endDate']})")

    if jr["certificates"]:
        _add_section_heading("Certifications")
        for c in jr["certificates"][:6]:
            issuer = f" ({c['issuer']})" if c.get("issuer") else ""
            doc.add_paragraph(f"{c['name']}{issuer}", style="List Bullet")

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.getvalue()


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
