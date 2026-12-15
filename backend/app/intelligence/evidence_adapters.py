"""Multi-source evidence ingestion adapters (arXiv, HuggingFace, PDF documents)."""
from __future__ import annotations

import io
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from pypdf import PdfReader
from sqlalchemy.orm import Session

from backend.app.analyzer import (
    update_domain_progress_scores,
    update_skill_progress_scores,
)
from backend.app.models import (
    Claim,
    Domain,
    Evidence,
    Project,
    Skill,
    User,
    project_domains,
    project_skills,
)

_TECH_KEYWORDS = [
    "Python", "PyTorch", "TensorFlow", "Transformers", "NLP", "Computer Vision",
    "Machine Learning", "Deep Learning", "FastAPI", "React", "Next.js", "TypeScript",
    "PostgreSQL", "Docker", "Kubernetes", "Graph Theory", "RAG", "LLM", "Scikit-Learn",
]


def _extract_keywords(text: str) -> List[str]:
    low = text.lower()
    found: List[str] = []
    for kw in _TECH_KEYWORDS:
        if kw.lower() in low:
            found.append(kw)
    return found or ["Research Engineering"]


def _attach_skills_and_domains(
    project: Project,
    skill_names: List[str],
    domain_names: List[str],
    db: Session,
) -> None:
    for s_name in skill_names:
        sk = db.query(Skill).filter(Skill.name == s_name).first()
        if not sk:
            sk = Skill(name=s_name, category="Technical")
            db.add(sk)
            db.flush()
        exists = db.execute(
            project_skills.select().where(
                project_skills.c.project_id == project.id,
                project_skills.c.skill_id == sk.id,
            )
        ).first()
        if not exists:
            db.execute(
                project_skills.insert().values(
                    project_id=project.id,
                    skill_id=sk.id,
                    status="user_confirmed",
                    origin="USER",
                )
            )

    for d_name in domain_names:
        dom = db.query(Domain).filter(Domain.name == d_name).first()
        if not dom:
            dom = Domain(name=d_name, description=f"{d_name} domain")
            db.add(dom)
            db.flush()
        exists = db.execute(
            project_domains.select().where(
                project_domains.c.project_id == project.id,
                project_domains.c.domain_id == dom.id,
            )
        ).first()
        if not exists:
            db.execute(
                project_domains.insert().values(
                    project_id=project.id,
                    domain_id=dom.id,
                    status="user_confirmed",
                    origin="USER",
                )
            )


def import_arxiv_paper(
    user: User,
    arxiv_id_or_url: str,
    db: Session,
    offline_metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Ingests an arXiv paper into Project + Evidence(PAPER) + Claim + Skills."""
    m = re.search(r"(\d{4}\.\d{4,5}(?:v\d+)?)", arxiv_id_or_url.strip())
    arxiv_id = m.group(1) if m else arxiv_id_or_url.strip()
    source_url = f"https://arxiv.org/abs/{arxiv_id}"

    title = f"arXiv:{arxiv_id}"
    summary = ""
    if offline_metadata:
        title = offline_metadata.get("title") or title
        summary = offline_metadata.get("summary") or ""
    else:
        try:
            resp = httpx.get(
                f"https://export.arxiv.org/api/query?id_list={arxiv_id}",
                timeout=10.0,
            )
            if resp.status_code == 200:
                root = ET.fromstring(resp.text)
                ns = {"atom": "http://www.w3.org/2005/Atom"}
                entry = root.find("atom:entry", ns)
                if entry is not None:
                    t_el = entry.find("atom:title", ns)
                    s_el = entry.find("atom:summary", ns)
                    if t_el is not None and t_el.text:
                        title = " ".join(t_el.text.split())
                    if s_el is not None and s_el.text:
                        summary = " ".join(s_el.text.split())
        except Exception:
            pass

    proj = Project(
        user_id=user.id,
        title=title[:255],
        description=summary[:1200] if summary else f"Research publication arXiv:{arxiv_id}",
        status="COMPLETED",
        project_type="RESEARCH",
        demo_url=source_url,
        complexity_score=0.85,
        visibility="PUBLIC",
        started_at=datetime.now(timezone.utc),
    )
    db.add(proj)
    db.flush()

    ev = Evidence(
        user_id=user.id,
        project_id=proj.id,
        type="PAPER",
        source="arXiv",
        source_url=source_url,
        source_identifier=arxiv_id,
        content=summary[:2000] if summary else title,
        confidence=1.0,
    )
    db.add(ev)
    db.flush()

    claim = Claim(
        user_id=user.id,
        project_id=proj.id,
        claim=f"Authored/indexed research paper '{title[:140]}' (arXiv:{arxiv_id}).",
        claim_type="RESEARCH_PUBLICATION",
        confidence=1.0,
        origin="USER",
        status="user_confirmed",
    )
    db.add(claim)
    db.flush()
    claim.evidence.append(ev)

    detected_skills = _extract_keywords(f"{title} {summary}")
    _attach_skills_and_domains(proj, detected_skills, ["Research Engineering", "AI / ML"], db)
    db.commit()

    update_domain_progress_scores(db, user.id)
    update_skill_progress_scores(db, user.id)

    return {
        "source": "arxiv",
        "arxiv_id": arxiv_id,
        "project_id": str(proj.id),
        "title": proj.title,
        "detected_skills": detected_skills,
        "source_url": source_url,
    }


def import_huggingface_artifact(
    user: User,
    repo_id_or_url: str,
    artifact_type: str,
    db: Session,
    offline_metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Ingests a HuggingFace model or dataset into Project + Evidence(MODEL_ARTIFACT) + Claim."""
    cleaned = repo_id_or_url.strip().replace("https://huggingface.co/", "").strip("/")
    if cleaned.startswith("datasets/"):
        cleaned = cleaned[len("datasets/"):]
        artifact_type = "dataset"
    kind = "datasets" if artifact_type.lower() == "dataset" else "models"
    source_url = (
        f"https://huggingface.co/datasets/{cleaned}"
        if kind == "datasets"
        else f"https://huggingface.co/{cleaned}"
    )

    tags: List[str] = []
    pipeline_tag = ""
    if offline_metadata:
        tags = list(offline_metadata.get("tags", []))
        pipeline_tag = offline_metadata.get("pipeline_tag", "")
    else:
        try:
            resp = httpx.get(f"https://huggingface.co/api/{kind}/{cleaned}", timeout=10.0)
            if resp.status_code == 200:
                data = resp.json()
                tags = data.get("tags", []) or []
                pipeline_tag = data.get("pipeline_tag", "") or ""
        except Exception:
            pass

    summary_text = f"HuggingFace {artifact_type}: {cleaned}. Pipeline: {pipeline_tag}. Tags: {', '.join(tags[:8])}"
    proj = Project(
        user_id=user.id,
        title=f"HF {artifact_type.title()}: {cleaned}"[:255],
        description=summary_text,
        status="COMPLETED",
        project_type="RESEARCH",
        demo_url=source_url,
        complexity_score=0.8,
        visibility="PUBLIC",
        started_at=datetime.now(timezone.utc),
    )
    db.add(proj)
    db.flush()

    ev = Evidence(
        user_id=user.id,
        project_id=proj.id,
        type="MODEL_ARTIFACT",
        source="HuggingFace",
        source_url=source_url,
        source_identifier=cleaned,
        content=summary_text,
        confidence=1.0,
    )
    db.add(ev)
    db.flush()

    claim = Claim(
        user_id=user.id,
        project_id=proj.id,
        claim=f"Published HuggingFace {artifact_type} '{cleaned}' ({pipeline_tag or 'ML artifact'}).",
        claim_type="ML_ARTIFACT",
        confidence=1.0,
        origin="USER",
        status="user_confirmed",
    )
    db.add(claim)
    db.flush()
    claim.evidence.append(ev)

    detected_skills = _extract_keywords(f"{summary_text} PyTorch Transformers")
    _attach_skills_and_domains(proj, detected_skills, ["Machine Learning", "AI / ML"], db)
    db.commit()

    update_domain_progress_scores(db, user.id)
    update_skill_progress_scores(db, user.id)

    return {
        "source": "huggingface",
        "artifact_id": cleaned,
        "artifact_type": artifact_type,
        "project_id": str(proj.id),
        "detected_skills": detected_skills,
        "source_url": source_url,
    }


def import_pdf_evidence(
    user: User,
    filename: str,
    pdf_bytes: bytes,
    db: Session,
) -> Dict[str, Any]:
    """Extracts text from an uploaded PDF resume/paper via pypdf and stores verified Evidence."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages_text = [page.extract_text() or "" for page in reader.pages[:15]]
    full_text = "\n".join(pages_text).strip()
    detected_skills = _extract_keywords(full_text)

    ev = Evidence(
        user_id=user.id,
        type="DOCUMENT",
        source="PDF Upload",
        source_identifier=filename[:255],
        content=full_text[:4000] if full_text else f"Uploaded PDF: {filename}",
        confidence=0.95,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)

    return {
        "source": "pdf",
        "evidence_id": str(ev.id),
        "filename": filename,
        "page_count": len(reader.pages),
        "extracted_chars": len(full_text),
        "detected_skills": detected_skills,
        "preview": full_text[:400],
    }
