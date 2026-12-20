"""Repeatable quality & ATS evaluation suite across 6 roles using an isolated in-memory DB."""
from __future__ import annotations

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.database import Base
from backend.app.models import (
    Claim,
    Domain,
    DomainProgress,
    Education,
    Project,
    Skill,
    SkillProgress,
    SocialLink,
    User,
    WorkExperience,
    project_domains,
    project_skills,
)
from backend.app.services.export_service import (
    build_json_resume,
    build_portfolio_markdown,
    build_resume_latex,
)
from backend.app.services.resume_intelligence import (
    NOISE_SKILLS,
    _group_skills_by_category,
    _normalize_action_bullet,
    generate_resume_strategy_for_role,
)

TEST_ROLES = [
    "Software Engineer",
    "AI/ML Engineer",
    "Backend Systems Engineer",
    "Quantitative Developer",
    "Full-Stack Engineer",
    "Open-Source Developer",
]


@pytest.fixture()
def eval_env():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    db = Session()

    user = User(
        name="Test Engineer",
        email="test@example.com",
        github_username="test-dev",
        headline="AI Systems & Full-Stack Engineer",
        location="Visakhapatnam, India",
        bio="Builds quantitative engines, LLM runtimes, and open-source tools.",
    )
    db.add(user)
    db.flush()

    db.add(
        Education(
            user_id=user.id,
            institution="GITAM University",
            degree="B.Tech CSE",
            field_of_study="Computer Science",
            start_year="2024",
            end_year="2028",
            grade_or_gpa="8.58/10",
        )
    )
    db.add(
        WorkExperience(
            user_id=user.id,
            company="Kee Crochet Shop",
            role="Freelance Full-Stack Developer",
            start_date="2026",
            end_date="Present",
            is_current=True,
            bullets=["Built atomic SQL checkout reservations with Razorpay webhooks."],
        )
    )
    db.add(SocialLink(user_id=user.id, platform="portfolio", url="https://hiak-harsha.github.io", label="Portfolio"))

    dom_ai = Domain(name="AI & Machine Learning", description="ML systems")
    dom_se = Domain(name="Software Engineering", description="Backend and tooling")
    db.add_all([dom_ai, dom_se])
    db.flush()

    for dom in (dom_ai, dom_se):
        db.add(
            DomainProgress(
                user_id=user.id,
                domain_id=dom.id,
                evidence_score=0.9,
                depth_score=0.85,
                exposure_score=0.9,
                current_level="STRONG",
            )
        )

    skill_rows = {}
    for name, cat, ev_count, depth in [
        ("Python", "LANGUAGE", 23, 0.78),
        ("TypeScript", "LANGUAGE", 17, 0.77),
        ("FastAPI", "FRAMEWORK", 12, 0.80),
        ("Mako", "LANGUAGE", 5, 0.90),
        ("Makefile", "TOOL", 4, 0.92),
        ("Batchfile", "TOOL", 9, 0.88),
        ("Dockerfile", "TOOL", 13, 0.85),
    ]:
        sk = Skill(name=name, category=cat)
        db.add(sk)
        db.flush()
        skill_rows[name] = sk
        db.add(
            SkillProgress(
                user_id=user.id,
                skill_id=sk.id,
                evidence_count=ev_count,
                depth_score=depth,
                usage_frequency=min(ev_count / 12.0, 1.0),
                current_level="ADVANCED",
            )
        )

    proj_specs = [
        ("Quant-Alpha-Engine", "Multi-horizon walk-forward backtesting engine.", 8.0, "https://github.com/u/quant", dom_ai),
        ("dynamic-dual-model", "Dual-mode Brain/Muscle adaptive LLM runtime.", 8.0, "https://github.com/u/dual", dom_ai),
        ("ChainSentinal", "Unfinished Bitcoin forensics prototype.", 9.5, "https://github.com/u/chain", dom_se),
        ("BharatSR", "Incomplete satellite super-resolution draft.", 9.5, "https://github.com/u/bharat", dom_ai),
        ("ProjectDock", "Centralized deployment control plane.", 7.5, "https://github.com/u/dock", dom_se),
    ]
    for title, desc, comp, url, dom in proj_specs:
        p = Project(
            user_id=user.id,
            title=title,
            description=desc,
            complexity_score=comp,
            repository_url=url,
            visibility="PUBLIC",
            status="COMPLETED",
        )
        db.add(p)
        db.flush()
        db.execute(project_domains.insert().values(project_id=p.id, domain_id=dom.id))
        for s_name in ("Python", "FastAPI", "Mako", "Makefile"):
            db.execute(project_skills.insert().values(project_id=p.id, skill_id=skill_rows[s_name].id, status="user_confirmed"))
        db.add(Claim(user_id=user.id, project_id=p.id, claim=f"implemented core pipeline for {title}", status="user_confirmed", confidence=0.95))

    db.commit()
    try:
        yield user, db
    finally:
        db.close()
        engine.dispose()


def test_group_skills_excludes_all_noise():
    mixed = ["Python", "Mako", "Makefile", "Batchfile", "VBScript", "Dockerfile", "Shell", "TypeScript", "FastAPI", "CMake", "Nix"]
    grouped = _group_skills_by_category(mixed)
    flat = {s.lower() for items in grouped.values() for s in items}
    assert flat.isdisjoint(NOISE_SKILLS), f"Noise leaked into grouped skills: {flat & NOISE_SKILLS}"
    assert {"python", "typescript", "fastapi"}.issubset(flat)


def test_normalize_action_bullet_clean_and_no_fabrication():
    out = _normalize_action_bullet("fast query engine", tech_hint="DuckDB")
    assert out.startswith("Engineered")
    assert "DuckDB" in out
    assert out.endswith(".")
    assert "%" not in out and "$" not in out


@pytest.mark.parametrize("role", TEST_ROLES)
def test_resume_strategy_and_exports_quality_across_roles(eval_env, role: str):
    user, db = eval_env

    strategy = generate_resume_strategy_for_role(user, role, db)
    assert strategy.is_sufficient_evidence is True
    for s in strategy.skills_to_emphasize:
        assert s.lower().strip() not in NOISE_SKILLS, f"Noise skill '{s}' leaked for role '{role}'"

    # Flagships must beat WIP repos even when WIP repos have higher raw complexity
    assert strategy.projects_to_highlight[0] in {"Quant-Alpha-Engine", "dynamic-dual-model"}
    assert strategy.projects_to_highlight[1] in {"Quant-Alpha-Engine", "dynamic-dual-model"}
    assert "ChainSentinal" not in strategy.projects_to_highlight
    assert "BharatSR" not in strategy.projects_to_highlight

    jr = build_json_resume(user, db)
    skill_names = [s["name"].lower() for s in jr["skills"]]
    assert not (set(skill_names) & NOISE_SKILLS), f"Noise leaked in JSON Resume: {set(skill_names) & NOISE_SKILLS}"
    assert jr["skills"][0]["name"] == "Python"  # Breadth (23 repos) beats higher raw depth_score
    assert jr["projects"][0]["name"] in {"Quant-Alpha-Engine", "dynamic-dual-model"}
    assert jr["projects"][1]["name"] in {"Quant-Alpha-Engine", "dynamic-dual-model"}
    assert len(jr["education"]) == 1
    assert len(jr["work"]) == 1

    tex = build_resume_latex(user, db, target_role=role)
    assert r"\section*{Projects}" in tex
    assert r"\section*{Verified Engineering Projects}" not in tex
    assert "Mako" not in tex and "Makefile" not in tex

    md = build_portfolio_markdown(user, db)
    assert "Test Engineer" in md and "GITAM University" in md
