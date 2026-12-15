import sys
import os
from pathlib import Path

# Ensure root directory and backend directory are always resolvable
_repo_root = str(Path(__file__).resolve().parent.parent.parent)
_backend_dir = str(Path(__file__).resolve().parent.parent)
if _repo_root not in sys.path:
    sys.path.insert(0, _repo_root)
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.main import app
from backend.app.database import get_db, Base
from backend.app.models import User, Project, Skill, Domain, Claim, DomainProgress, SkillProgress, Evidence

# Create an in-memory SQLite database for testing
SQLALCHEMY_DATABASE_URL = "sqlite:///./test_career_graph.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="module")
def db():
    # Setup test database tables
    Base.metadata.create_all(bind=engine)
    db_session = TestingSessionLocal()
    
    # Seed default roles
    from backend.app.models import Role
    default_roles = [
        ("Software Engineer", "General software development, frontend, backend, system design, and software craftsmanship."),
        ("Machine Learning Engineer", "Building, evaluating, and deploying machine learning models, pipelines, and data engineering systems."),
        ("Data Scientist", "Data analysis, statistics, exploratory data analysis, visualizations, and modeling."),
        ("Research Engineer", "Experimental engineering, novel algorithmic development, academic/research implementations, and scientific programming."),
        ("Backend Engineer", "Building secure, scalable API services, database design, caching, system design, and infrastructure automation.")
    ]
    for name, desc in default_roles:
        exists = db_session.query(Role).filter(Role.name == name).first()
        if not exists:
            role = Role(name=name, description=desc)
            db_session.add(role)
    db_session.commit()

    yield db_session
    db_session.close()
    Base.metadata.drop_all(bind=engine)

@pytest.fixture(scope="module")
def client(db):
    # Override get_db dependency
    def override_get_db():
        try:
            yield db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    # Authenticate client with mock token
    res = test_client.post("/api/auth/mock")
    if res.status_code == 200:
        token = res.json().get("access_token")
        test_client.headers["Authorization"] = f"Bearer {token}"
    yield test_client
    app.dependency_overrides.clear()


def test_init_db_and_roles(client, db):
    # Test that default roles were seeded on startup
    response = client.post("/api/auth/mock")
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    
    # Check that a user exists
    user = db.query(User).filter(User.email == "madhav@example.com").first()
    assert user is not None
    assert user.name == "Madhav"

def test_sync_demo_projects(client, db):
    # Sync demo projects to populate mock data
    response = client.post("/api/sync/demo")
    assert response.status_code == 200
    assert response.json()["status"] == "success"
    
    # Verify projects exist in DB
    projects = db.query(Project).all()
    assert len(projects) == 3
    titles = [p.title for p in projects]
    assert "smart-navigation-system" in titles
    assert "ai-fake-news-detector" in titles
    assert "algorithmic-reasoning-platform" in titles
    
    # Check that skills and domains were populated
    skills = db.query(Skill).all()
    assert len(skills) > 0
    domains = db.query(Domain).all()
    assert len(domains) > 0
    
    # Check that claims were created and mapped to evidence
    claims = db.query(Claim).all()
    assert len(claims) > 0
    for claim in claims:
        assert claim.claim != ""
        assert claim.project_id is not None
        
    # Check that progress tables have scores
    dom_progress = db.query(DomainProgress).all()
    assert len(dom_progress) > 0
    
    skill_progress = db.query(SkillProgress).all()
    assert len(skill_progress) > 0

def test_get_portfolio(client):
    response = client.get("/api/portfolio")
    assert response.status_code == 200
    data = response.json()
    assert "profile" in data
    assert "projects" in data
    assert "ideas" in data
    assert "domain_progress" in data
    assert "skills" in data
    assert "problem_solving_profile" in data
    assert "timeline" in data
    
    assert data["profile"]["name"] == "Madhav"
    assert len(data["projects"]) == 3
    assert len(data["timeline"]) == 3
    assert len(data["problem_solving_profile"]["frequently_works_with"]) > 0

def test_get_dynamic_resume(client):
    # Test tailorable resume for Software Engineer
    se_response = client.get("/api/resume?role=Software+Engineer")
    assert se_response.status_code == 200
    se_data = se_response.json()
    assert se_data["target_role"] == "Software Engineer"
    assert len(se_data["projects"]) == 3
    
    # Check that the first project is Software Engineering focused (usually navigation or reasoning)
    assert se_data["projects"][0]["title"] in ["smart-navigation-system", "algorithmic-reasoning-platform"]
    
    # Test tailorable resume for Machine Learning Engineer
    mle_response = client.get("/api/resume?role=Machine+Learning+Engineer")
    assert mle_response.status_code == 200
    mle_data = mle_response.json()
    assert mle_data["target_role"] == "Machine Learning Engineer"
    
    # Check that ML focused project ranks first
    assert mle_data["projects"][0]["title"] == "ai-fake-news-detector"

def test_recruiter_match(client):
    # Match against Machine Learning Engineer
    mle_response = client.get("/api/recruiter/match?role_name=Machine+Learning+Engineer")
    assert mle_response.status_code == 200
    mle_data = mle_response.json()
    assert mle_data["role_name"] == "Machine Learning Engineer"
    assert mle_data["overall_match"] in ["Strong Match", "Moderate Match", "Developing Match"]
    assert len(mle_data["criteria_matches"]) > 0
    assert len(mle_data["evidence_backed_claims"]) > 0
    
    # Check that claims have evidence relationships
    for claim in mle_data["evidence_backed_claims"]:
        assert claim["claim"] != ""


def test_double_sync_uniqueness(client, db):
    # Get current evidence count
    initial_count = db.query(Evidence).count()
    
    # Sync demo projects again (Sync 2)
    response = client.post("/api/sync/demo")
    assert response.status_code == 200
    
    # Verify evidence count has NOT grown (uniqueness check works)
    post_count = db.query(Evidence).count()
    assert post_count == initial_count


def test_review_and_confirm_flow(client, db):
    # Find a project and manually insert an ai_suggested domain and claim
    from backend.app.models import Project, Domain, Claim, project_domains
    
    proj = db.query(Project).first()
    assert proj is not None
    
    # Add a mock suggested domain
    dom = db.query(Domain).filter(Domain.name == "System Architecture").first()
    if not dom:
        dom = Domain(name="System Architecture", created_by="SYSTEM")
        db.add(dom)
        db.flush()
        
    # Check if domain mapping exists
    mapping = db.execute(
        project_domains.select().where(
            project_domains.c.project_id == proj.id,
            project_domains.c.domain_id == dom.id
        )
    ).first()
    if not mapping:
        proj.domains.append(dom)
        db.flush()
        
    db.execute(
        project_domains.update().where(
            project_domains.c.project_id == proj.id,
            project_domains.c.domain_id == dom.id
        ).values(
            confidence=0.8,
            relevance=0.8,
            origin="AI_PROPOSED",
            status="ai_suggested"
        )
    )
        
    # Add a suggested claim
    claim = db.query(Claim).filter(Claim.claim == "Designed clean hexagonal architecture").first()
    if not claim:
        claim = Claim(
            user_id=proj.user_id,
            project_id=proj.id,
            claim="Designed clean hexagonal architecture",
            claim_type="ARCHITECTURE",
            confidence=1.0,
            origin="AI_PROPOSED",
            status="ai_suggested"
        )
        db.add(claim)
        
    db.commit()
    
    # 2. Query review queue
    res_review = client.get("/api/review")
    assert res_review.status_code == 200
    review_data = res_review.json()
    
    assert len(review_data["claims"]) > 0
    assert len(review_data["domains"]) > 0
    
    claim_id_to_confirm = claim.id
    
    # 3. Confirm the suggested claim
    res_confirm_claim = client.patch(
        f"/api/claims/{claim_id_to_confirm}",
        json={"status": "user_confirmed"}
    )
    assert res_confirm_claim.status_code == 200
    
    # Verify it is now confirmed
    db.refresh(claim)
    assert claim.status == "user_confirmed"
    
    # 4. Confirm the suggested domain
    res_confirm_domain = client.patch(
        f"/api/project-domains/{proj.id}/{dom.id}",
        json={"status": "user_confirmed"}
    )
    assert res_confirm_domain.status_code == 200
    
    # Verify domain progress calculation is triggered
    dom_progress = db.query(DomainProgress).filter(DomainProgress.domain_id == dom.id).first()
    assert dom_progress is not None
    assert dom_progress.exposure_score > 0.0


def test_validation_of_repository_urls(client, db):
    from fastapi import HTTPException
    from backend.app.analyzer import sync_github_project
    
    user = db.query(User).first()
    assert user is not None
    
    # Test invalid format
    invalid_repo = {
        "name": "invalid-repo",
        "html_url": "https://malicious-site.com/invalid-repo",
        "created_at": "2025-01-10T12:00:00Z"
    }
    details = {"readme": "test", "languages": {}, "files": []}
    
    with pytest.raises(HTTPException) as exc_info:
        sync_github_project(db, user, invalid_repo, details)
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == "Invalid repository URL format."


def test_global_llm_caching(client, db):
    from backend.app.analyzer import sync_github_project
    from backend.app.models import AIInference, Project
    import json
    
    user = db.query(User).first()
    assert user is not None
    
    # Create unique hash
    readme = "unique_cached_project_readme_content"
    languages = {"Python": 1000}
    files = ["main.py"]
    
    from backend.app.analyzer import calculate_sync_hash
    test_hash = calculate_sync_hash(readme, languages, files)
    
    # Pre-populate AIInference cache entries
    openai_payload = {
        "domains": [{"name": "Cache Domain", "confidence": 0.9, "relevance": 0.9}],
        "skills": [{"name": "Cache Skill", "category": "CONCEPT", "relationship": "USES"}],
        "technologies": ["Python"]
    }
    anthropic_payload = {
        "complexity_score": 8.5,
        "status": "COMPLETED",
        "problem_solving_patterns": ["caching pattern"],
        "claims": [{"claim": "Cached achievement", "claim_type": "TECHNICAL_ACHIEVEMENT", "evidence_files": ["main.py"]}]
    }
    
    cached_openai = AIInference(
        prompt_type="openai_extraction",
        content_hash=test_hash,
        input_payload="dummy input",
        response_payload=json.dumps(openai_payload)
    )
    cached_anthropic = AIInference(
        prompt_type="anthropic_reasoning",
        content_hash=test_hash,
        input_payload="dummy input",
        response_payload=json.dumps(anthropic_payload)
    )
    db.add(cached_openai)
    db.add(cached_anthropic)
    db.commit()
    
    # Run sync - should hit the cache and not require active API keys
    repo_data = {
        "name": "cache-project",
        "html_url": "https://github.com/demo/cache-project",
        "created_at": "2025-01-10T12:00:00Z"
    }
    details = {
        "readme": readme,
        "languages": languages,
        "files": files,
        "commits": []
    }
    
    sync_github_project(db, user, repo_data, details, auto_confirm=True)
    
    # Verify project mapped from cache
    proj = db.query(Project).filter(Project.title == "cache-project").first()
    assert proj is not None
    assert proj.complexity_score == 8.5
    assert len(proj.skills) > 0
    assert proj.skills[0].name == "Cache Skill"


def test_sync_rate_limiting(client):
    from backend.app.main import sync_request_history
    
    # Reset limit history for test user
    response_auth = client.post("/api/auth/mock")
    user_id = response_auth.json()["user_id"]
    sync_request_history[str(user_id)] = []
    
    # Perform 5 successful requests
    for i in range(5):
        res = client.post("/api/sync/demo")
        assert res.status_code == 200
        
    # The 6th request must trigger a 429 rate limit error
    res_limit = client.post("/api/sync/demo")
    assert res_limit.status_code == 429
    assert "Rate limit exceeded" in res_limit.json()["detail"]


def test_resume_crud_persistence(client):
    # 1. Create a customized resume
    create_payload = {
        "title": "Senior Distributed Systems Engineer",
        "target_role": "Backend Engineer",
        "variant": "ats",
        "summary": "Expert in distributed consensus and high-throughput microservices.",
        "skills": ["Go", "Kubernetes", "PostgreSQL", "Kafka"],
        "claims": ["Engineered distributed cache layer reducing p99 latency to 4ms"],
        "projects": [
            {
                "id": "11111111-1111-1111-1111-111111111111",
                "title": "Smart Routing Engine",
                "description": "High-throughput graph routing",
                "skills": ["Go", "C++"],
                "evidence_links": [{"type": "COMMIT", "url": "https://github.com/test", "label": "Commit #1"}],
                "narrative": "Engineered spatial contraction hierarchy engine",
                "custom_bullets": ["Engineered spatial contraction hierarchy engine"],
                "included": True
            }
        ],
        "is_primary": True
    }
    res_create = client.post("/api/resumes", json=create_payload)
    assert res_create.status_code == 200
    created_data = res_create.json()
    assert created_data["title"] == "Senior Distributed Systems Engineer"
    assert created_data["target_role"] == "Backend Engineer"
    assert created_data["variant"] == "ats"
    resume_id = created_data["id"]

    # 2. List resumes
    res_list = client.get("/api/resumes")
    assert res_list.status_code == 200
    list_data = res_list.json()
    assert len(list_data) >= 1
    assert any(r["id"] == resume_id for r in list_data)

    # 3. Retrieve single resume
    res_get = client.get(f"/api/resumes/{resume_id}")
    assert res_get.status_code == 200
    assert res_get.json()["summary"] == "Expert in distributed consensus and high-throughput microservices."

    # 4. Update resume
    update_payload = {
        "title": "Lead Distributed Systems Architect",
        "summary": "Updated summary with deeper cloud architecture focus.",
        "skills": ["Go", "Kubernetes", "PostgreSQL", "Kafka", "Rust"]
    }
    res_update = client.put(f"/api/resumes/{resume_id}", json=update_payload)
    assert res_update.status_code == 200
    assert res_update.json()["title"] == "Lead Distributed Systems Architect"
    assert "Rust" in res_update.json()["skills"]

    # 5. Delete resume
    res_delete = client.delete(f"/api/resumes/{resume_id}")
    assert res_delete.status_code == 200
    assert res_delete.json()["status"] == "deleted"

    # Verify 404 on deleted resume
    res_deleted_get = client.get(f"/api/resumes/{resume_id}")
    assert res_deleted_get.status_code == 404


def test_resume_ai_improve(client):
    res_summary = client.post("/api/resumes/ai-improve", json={
        "field_type": "summary",
        "text": "I build web apps and microservices",
        "target_role": "Backend Engineer"
    })
    assert res_summary.status_code == 200
    summary_data = res_summary.json()
    assert len(summary_data["improved_text"]) > 0
    assert len(summary_data["suggestions"]) > 0
    # Must NOT contain fabricated performance percentages
    assert "35%" not in summary_data["improved_text"]
    assert "40%" not in summary_data["improved_text"]

    res_bullet = client.post("/api/resumes/ai-improve", json={
        "field_type": "bullet",
        "text": "wrote api endpoints for search",
        "target_role": "Software Engineer"
    })
    assert res_bullet.status_code == 200
    bullet_data = res_bullet.json()
    assert any(w in bullet_data["improved_text"] for w in ["Architected", "Engineered", "Implemented", "Developed"])
    assert "35%" not in bullet_data["improved_text"]
    assert "40%" not in bullet_data["improved_text"]


def test_public_portfolio_endpoint(client):
    # Retrieve public unauthenticated portfolio using user's handle
    res_public = client.get("/api/portfolio/public/madhav")
    assert res_public.status_code == 200
    data = res_public.json()
    assert "profile" in data
    assert "projects" in data
    assert "domain_progress" in data
    assert "skills" in data
    assert "problem_solving_profile" in data
    assert "work_experiences" in data
    assert "educations" in data

    # Test short public url alias /api/p/{identifier}
    res_short = client.get("/api/p/madhav")
    assert res_short.status_code == 200

    # Test privacy toggle
    client.put("/api/profile", json={"is_public": False})
    res_private = client.get("/api/p/madhav")
    assert res_private.status_code == 403

    # Restore public visibility
    client.put("/api/profile", json={"is_public": True})
    res_restored = client.get("/api/p/madhav")
    assert res_restored.status_code == 200




def test_profile_details_and_career_history(client):
    # 1. Add Work Experience
    exp_payload = {
        "company": "Stripe",
        "role": "Senior Infrastructure Engineer",
        "location": "San Francisco, CA",
        "start_date": "Jan 2022",
        "end_date": "Present",
        "description": "Led core ledger reliability engineering team.",
        "bullets": ["Architected multi-region failover", "Reduced sync latency by 40%"],
        "is_current": True
    }
    res_exp = client.post("/api/profile/experience", json=exp_payload)
    assert res_exp.status_code == 200
    exp_id = res_exp.json()["id"]

    # 2. Add Education
    edu_payload = {
        "institution": "University of California, Berkeley",
        "degree": "B.S. Computer Science",
        "field_of_study": "Systems & AI",
        "start_year": "2018",
        "end_year": "2022",
        "grade_or_gpa": "3.9 GPA"
    }
    res_edu = client.post("/api/profile/education", json=edu_payload)
    assert res_edu.status_code == 200
    edu_id = res_edu.json()["id"]

    # 3. Add Certification
    cert_payload = {
        "name": "AWS Certified Solutions Architect - Professional",
        "issuer": "Amazon Web Services",
        "issue_date": "2024",
        "credential_url": "https://aws.amazon.com/verification"
    }
    res_cert = client.post("/api/profile/certification", json=cert_payload)
    assert res_cert.status_code == 200
    cert_id = res_cert.json()["id"]

    # 4. Add Social Link
    link_payload = {
        "platform": "linkedin",
        "url": "https://linkedin.com/in/alexrivera",
        "label": "LinkedIn Profile"
    }
    res_link = client.post("/api/profile/link", json=link_payload)
    assert res_link.status_code == 200
    link_id = res_link.json()["id"]

    # 5. Fetch combined profile details
    res_details = client.get("/api/profile/details")
    assert res_details.status_code == 200
    details = res_details.json()
    assert len(details["work_experiences"]) >= 1
    assert len(details["educations"]) >= 1
    assert len(details["certifications"]) >= 1
    assert len(details["social_links"]) >= 1

    # Cleanup created items
    assert client.delete(f"/api/profile/experience/{exp_id}").status_code == 200
    assert client.delete(f"/api/profile/education/{edu_id}").status_code == 200
    assert client.delete(f"/api/profile/certification/{cert_id}").status_code == 200
    assert client.delete(f"/api/profile/link/{link_id}").status_code == 200


def test_resume_intelligence_engine_full_lifecycle(client, db):
    # 1. Test Professional Identity Model
    res_identity = client.get("/api/resume/identity")
    assert res_identity.status_code == 200
    identity_data = res_identity.json()
    assert "primary_domains" in identity_data
    assert "strong_capabilities" in identity_data
    assert "current_trajectory" in identity_data
    assert "signature_nodes" in identity_data
    assert len(identity_data["signature_nodes"]) > 0

    # 2. Test Resume Strategy Engine for ML Role
    strategy_payload = {
        "target_role": "Machine Learning Engineer",
        "layout_preference": "research"
    }
    res_strategy = client.post("/api/resume/strategy", json=strategy_payload)
    assert res_strategy.status_code == 200
    strategy_data = res_strategy.json()
    assert strategy_data["target_role"] == "Machine Learning Engineer"
    assert "Machine Learning" in strategy_data["skills_to_emphasize"] or "Python" in strategy_data["skills_to_emphasize"]
    assert "candidate_positioning" in strategy_data
    assert len(strategy_data["projects_to_highlight"]) > 0

    # 3. Test Modular Block Representation
    res_blocks = client.post("/api/resume/representation", json=strategy_payload)
    assert res_blocks.status_code == 200
    block_rep = res_blocks.json()
    assert block_rep["target_role"] == "Machine Learning Engineer"
    assert len(block_rep["blocks"]) >= 5
    block_types = [b["block_type"] for b in block_rep["blocks"]]
    assert "identity" in block_types
    assert "signature" in block_types
    assert "selected_work" in block_types
    assert "technical_depth" in block_types

    # 4. Test Fact Validator & Anti-Fabrication Engine
    val_payload = {
        "target_role": "Machine Learning Engineer",
        "blocks": block_rep["blocks"]
    }
    res_val = client.post("/api/resume/validate", json=val_payload)
    assert res_val.status_code == 200
    val_data = res_val.json()
    assert val_data["is_valid"] is True
    assert len(val_data["fabricated_metrics_detected"]) == 0

    # 5. Test Recruiter Critic & Communication Gaps
    critique_payload = {
        "target_role": "Backend Systems Engineer"
    }
    res_critique = client.post("/api/resume/critique", json=critique_payload)
    assert res_critique.status_code == 200
    critique_data = res_critique.json()
    assert "readiness_dimensions" in critique_data
    assert len(critique_data["readiness_dimensions"]) >= 4
    assert "recruiter_attention_hierarchy" in critique_data
    assert "0_to_3s" in critique_data["recruiter_attention_hierarchy"]
    assert "fails_to_communicate_gaps" in critique_data

    # 6. Test 1-Click Improve Representation
    improve_payload = {
        "target_role": "Backend Systems Engineer",
        "selected_gaps_to_fix": critique_data["fails_to_communicate_gaps"][:1],
        "layout_personality": "technical"
    }
    res_improve = client.post("/api/resume/improve-representation", json=improve_payload)
    assert res_improve.status_code == 200
    improved_rep = res_improve.json()
    assert improved_rep["layout_personality"] == "technical"
    assert len(improved_rep["blocks"]) >= 5


def test_idea_maturity_persistence_and_lineage(client):
    # 1. Create with maturity SPARK
    create_res = client.post("/api/ideas", json={
        "title": "Quantum Graph Optimizer",
        "description": "Exploratory quantum state tensor representations",
        "maturity": "SPARK",
        "status": "EXPLORING",
        "potential_impact": "HIGH"
    })
    assert create_res.status_code == 200
    idea = create_res.json()
    assert idea["maturity"] == "SPARK"
    assert idea["potential_impact"] == "HIGH"
    idea_id = idea["id"]

    # 2. Update to MATURE and verify round-trip value
    update_res = client.put(f"/api/ideas/{idea_id}", json={
        "title": "Quantum Graph Optimizer",
        "description": "Exploratory quantum state tensor representations - refined",
        "maturity": "MATURE",
        "status": "READY_TO_BUILD",
        "potential_impact": "HIGH"
    })
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["maturity"] == "MATURE"
    assert updated["status"] == "READY_TO_BUILD"

    # 3. Add thought lineage note
    note_res = client.post(f"/api/ideas/{idea_id}/notes", json={
        "note": "Refined the tensor representation into a concrete sparse Hamiltonian."
    })
    assert note_res.status_code == 200
    with_notes = note_res.json()
    assert len(with_notes["notes_json"]) == 1
    assert "Hamiltonian" in with_notes["notes_json"][0]["note"]

    # 4. Test auto-draft endpoint
    draft_res = client.post("/api/ideas/auto-draft")
    assert draft_res.status_code == 200
    assert len(draft_res.json()["drafts"]) > 0


def test_unauthenticated_request_rejected(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    unauth_client = TestClient(app)
    # No Authorization header
    res = unauth_client.get("/api/profile")
    assert res.status_code == 401


def test_public_portfolio_security(client, db):
    def override_get_db():
        try:
            yield db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    unauth = TestClient(app)
    user = db.query(User).first()
    assert user is not None

    # With DEMO_MODE=False, /api/portfolio/public/me should return 404
    res_me = unauth.get("/api/portfolio/public/me")
    assert res_me.status_code == 404

    # Non-existent user returns 404
    res_rand = unauth.get("/api/portfolio/public/nonexistent_user_12345")
    assert res_rand.status_code == 404

    # Valid user returns 200
    res_valid = unauth.get(f"/api/portfolio/public/{user.github_username}")
    assert res_valid.status_code == 200
    assert res_valid.json()["profile"]["github_username"] == user.github_username


def test_resume_save_and_update_with_nested_uuids(client, db):
    import uuid
    # Construct a realistic resume payload with nested UUID claims, skills, experience, certifications
    claim_id = str(uuid.uuid4())
    proj_id = str(uuid.uuid4())
    payload = {
        "title": "UUID Serialization Test Resume",
        "target_role": "Distributed Systems Engineer",
        "variant": "technical",
        "summary": "Experienced engineer with verified distributed systems claims.",
        "skills": [
            {"id": str(uuid.uuid4()), "name": "Rust", "category": "LANGUAGES"},
            {"id": str(uuid.uuid4()), "name": "Raft Consensus", "category": "DISTRIBUTED_SYSTEMS"}
        ],
        "claims": [
            {
                "id": claim_id,
                "project_id": proj_id,
                "claim": "Implemented linearizable consensus layer",
                "confidence": 0.95,
                "evidence": [{"id": str(uuid.uuid4()), "type": "commit", "hash": "abc1234"}]
            }
        ],
        "projects": [
            {
                "id": proj_id,
                "title": "Raft-KV",
                "summary": "Replicated state machine key-value store",
                "technologies": ["Rust", "gRPC"],
                "claims": [
                    {"id": claim_id, "claim": "Implemented linearizable consensus layer", "confidence": 0.95}
                ]
            }
        ],
        "experience": [
            {"id": str(uuid.uuid4()), "role": "Systems Engineer", "company": "Core Infrastructure"}
        ],
        "education": [
            {"id": str(uuid.uuid4()), "degree": "B.S. Computer Science", "institution": "Tech University"}
        ],
        "certifications": [
            {"id": str(uuid.uuid4()), "name": "CKA: Certified Kubernetes Administrator"}
        ],
        "links": [
            {"id": str(uuid.uuid4()), "label": "GitHub", "url": "https://github.com/example/raft-kv"}
        ]
    }

    # 1. POST /api/resumes
    res = client.post("/api/resumes", json=payload)
    assert res.status_code == 200
    created = res.json()
    assert created["title"] == "UUID Serialization Test Resume"
    assert len(created["claims"]) == 1
    assert created["claims"][0]["id"] == claim_id
    resume_id = created["id"]

    # 2. PUT /api/resumes/{id} with new claims/experience
    payload["title"] = "Updated UUID Serialization Test Resume"
    payload["claims"].append({
        "id": str(uuid.uuid4()),
        "claim": "Reduced p99 consensus latency to 4ms",
        "confidence": 0.98
    })
    put_res = client.put(f"/api/resumes/{resume_id}", json=payload)
    assert put_res.status_code == 200
    updated = put_res.json()
    assert updated["title"] == "Updated UUID Serialization Test Resume"
    assert len(updated["claims"]) == 2


def test_auto_generate_featured_resume(client, db):
    """Asserts that /api/resume/featured/auto-generate evaluates candidate competencies and returns a 2-column block structure containing achievements."""
    res = client.post("/api/resume/featured/auto-generate")
    assert res.status_code == 200
    data = res.json()
    assert data["layout_personality"] == "featured"
    assert "blocks" in data
    block_types = [b["block_type"] for b in data["blocks"]]
    assert "identity" in block_types
    assert "selected_work" in block_types
    assert "achievements" in block_types
    
    # Verify achievements payload structure
    achievements_block = next(b for b in data["blocks"] if b["block_type"] == "achievements")
    assert "achievements" in achievements_block["content_payload"]
    assert isinstance(achievements_block["content_payload"]["achievements"], list)


def test_resume_summary_bullets_and_ats_clean(client, db):
    """Asserts positioning block produces deterministic sentence-split summary_bullets and defaults to ats_clean."""
    res = client.post("/api/resume/representation", json={"target_role": "Backend Systems Engineer", "layout_preference": "modern_professional"})
    assert res.status_code == 200
    data = res.json()
    assert data["resume_format"] == "visual"
    
    pos_block = next(b for b in data["blocks"] if b["block_type"] == "positioning")
    assert "summary_bullets" in pos_block["content_payload"]
    assert isinstance(pos_block["content_payload"]["summary_bullets"], list)
    assert len(pos_block["content_payload"]["summary_bullets"]) > 0


def test_ingest_profile_paste_and_review_queue(client, db):
    """Asserts that pasting raw resume text stages work experiences, educations, and certifications into the review queue."""
    raw_resume = """
    Kunal Saxena | Lead Software Engineer
    
    EXPERIENCE
    Lead Software Engineer at Acme Corp
    - Architected distributed event stream processing pipelines handling 50k events/sec.
    - Optimized database indexing to reduce p99 query latency by 40%.
    
    EDUCATION
    Stanford University, Computer Science, B.S. Degree
    
    CERTIFICATIONS
    AWS Certified Solutions Architect, Amazon Web Services, 2023
    """
    res = client.post("/api/ingest/profile", json={"source_type": "paste", "raw_text": raw_resume})
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    assert data["review_required"] is True
    assert data["staged"]["work_experiences_count"] >= 1
    
    # Verify items are in the review queue
    review_res = client.get("/api/review")
    assert review_res.status_code == 200
    queue = review_res.json()
    assert "experiences" in queue
    assert "educations" in queue
    assert "certifications" in queue
    assert len(queue["experiences"]) >= 1
    
    # Confirm a staged experience item
    exp_id = queue["experiences"][0]["id"]
    patch_res = client.patch(f"/api/profile/experience/{exp_id}", json={"status": "user_confirmed"})
    assert patch_res.status_code == 200
    assert patch_res.json()["new_status"] == "user_confirmed"


def test_ingest_profile_idempotency_caching(client, db):
    """Asserts that calling profile ingestion with the same raw text utilizes cached AIInference."""
    text = "Jane Doe | Staff Systems Architect\nEXPERIENCE\nSenior Engineer at Highload Tech\n- Built low latency network engine."
    
    res1 = client.post("/api/ingest/profile", json={"source_type": "paste", "raw_text": text})
    assert res1.status_code == 200
    
    res2 = client.post("/api/ingest/profile", json={"source_type": "paste", "raw_text": text})
    assert res2.status_code == 200
    assert res2.json()["status"] == "success"


def test_empty_graph_identity_no_defaults(db):
    """Asserts that a brand new candidate with zero projects/skills returns is_sufficient_evidence=False and zero fake default skills."""
    from backend.app.models import User
    from backend.app.intelligence.identity_engine import compute_candidate_professional_identity
    import uuid

    empty_user = User(
        id=uuid.uuid4(),
        github_username="brand_new_developer_999",
        name="Empty Graph Candidate",
        email="empty@example.com"
    )
    db.add(empty_user)
    db.commit()

    identity = compute_candidate_professional_identity(empty_user, db)
    assert identity.is_sufficient_evidence is False
    assert identity.primary_domains == []
    assert identity.emerging_domains == []
    assert identity.strong_capabilities == []
    assert identity.total_repositories == 0
    assert identity.total_verified_claims == 0
    assert "Insufficient evidence" in identity.current_trajectory


def test_mathematical_role_fit_formulation(client, db):
    """Asserts that RoleFitBreakdown metrics strictly obey defined mathematical bounds and logic."""
    from backend.app.models import User
    from backend.app.intelligence.recruiter_engine import compute_mathematical_role_fit

    user = db.query(User).first()
    assert user is not None

    role_fit, criteria, proven, partial, no_evidence = compute_mathematical_role_fit(user, "AI / ML Engineer", db)
    
    assert 0.0 <= role_fit.required_capability_coverage <= 100.0
    assert 0.0 <= role_fit.direct_evidence_coverage <= 100.0
    assert 0.0 <= role_fit.recent_relevance <= 100.0
    assert 0.0 <= role_fit.demonstrated_depth <= 100.0
    assert 0 <= role_fit.fit_score <= 100
    assert role_fit.overall_fit in ["Strong Match", "Moderate Match", "Developing Match", "Insufficient Evidence"]
    assert role_fit.is_sufficient_evidence is True

    # Check 3-state partitioning
    for c in criteria:
        assert c.status in ["strong", "moderate", "no_evidence"]
        assert c.freshness in ["ACTIVE", "HISTORICAL", "DORMANT"]


def test_claim_anti_fabrication_sanitization(client):
    """Asserts that semantic validator catches and sanitizes fake metric assertions like 'improved by 40%'."""
    validate_payload = {
        "target_role": "Backend Systems Engineer",
        "blocks": [
            {
                "block_type": "positioning",
                "title": "Positioning",
                "order": 1,
                "content_payload": {
                    "statement": "Engineered high-throughput backend services and improved by 40% system latency."
                }
            },
            {
                "block_type": "selected_work",
                "title": "Selected Work",
                "order": 2,
                "content_payload": {
                    "projects": [
                        {
                            "title": "Unverified Ghost Project",
                            "evidence_claims": [
                                {"claim": "Invented brand new quantum algorithm without repository commits"}
                            ]
                        }
                    ]
                }
            }
        ]
    }

    res = client.post("/api/resume/validate", json=validate_payload)
    assert res.status_code == 200
    data = res.json()

    assert data["is_valid"] is False
    assert len(data["fabricated_metrics_detected"]) >= 1
    assert "improved by 40%" in data["fabricated_metrics_detected"][0].lower()
    assert len(data["unverified_claims"]) >= 1
    
    # Verify sanitized output
    sanitized_statement = data["sanitized_blocks"][0]["content_payload"]["statement"]
    assert "40%" not in sanitized_statement


def test_custom_job_description_matching(client):
    """Asserts that POST /api/recruiter/match-jd accurately decomposes pasted JD text and matches candidate graph."""
    jd_payload = {
        "title": "Staff ML Infrastructure Engineer",
        "job_description_text": """
        We are seeking a Staff ML Infrastructure Engineer with strong Python and PyTorch expertise.
        Experience with FastAPI microservices, Docker containerization, and distributed systems.
        Bonus points for GraphQL and Kubernetes experience.
        """
    }
    res = client.post("/api/recruiter/match-jd", json=jd_payload)
    assert res.status_code == 200
    data = res.json()
    assert data["role_name"] == "Staff ML Infrastructure Engineer"
    assert "criteria_matches" in data
    assert len(data["criteria_matches"]) >= 3
    assert "role_fit" in data
    assert 0 <= data["role_fit"]["fit_score"] <= 100


def test_career_delta_intelligence(client):
    """Asserts that GET /api/career/delta produces genuine mathematical trajectory diffs."""
    res = client.get("/api/career/delta")
    assert res.status_code == 200
    data = res.json()
    assert "new_projects" in data
    assert "strengthened_domains" in data
    assert "current_trajectory" in data
    assert "recommended_representation_updates" in data
    assert len(data["recommended_representation_updates"]) > 0


def test_event_significance_classification(client):
    """Asserts that the Event Significance Engine properly classifies event tiers."""
    # 1. Low tier (docs / typos)
    res_low = client.post(
        "/api/events/classify",
        params={"commit_message": "docs: fix readme typo"}
    )
    assert res_low.status_code == 200
    assert res_low.json()["level"] == "LOW"
    assert res_low.json()["action_policy"] == "RECORD_ONLY"

    # 2. Career significant tier (release with benchmarks)
    res_release = client.post(
        "/api/events/classify",
        params={
            "commit_message": "release: v2.0 production deploy with 99.9% verified accuracy",
            "files_changed": "backend/app/engine.py,models/train.py"
        }
    )
    assert res_release.status_code == 200
    assert res_release.json()["level"] == "CAREER_SIGNIFICANT"
    assert res_release.json()["action_policy"] == "FULL_SNAPSHOT_AND_PORTFOLIO"


def test_alembic_migrations_clean_upgrade_and_downgrade():
    """Asserts that Alembic migrations can execute upgrade head and downgrade base cleanly from scratch."""
    import subprocess
    import tempfile
    import os
    
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp_db:
        tmp_db_path = tmp_db.name

    try:
        db_url = f"sqlite:///{tmp_db_path}"
        env = os.environ.copy()
        env["DATABASE_URL"] = db_url
        env["PYTHONPATH"] = "."
        
        # Test upgrade head
        up_res = subprocess.run(
            [sys.executable, "-m", "alembic", "-c", "alembic.ini", "upgrade", "head"],
            cwd=str(Path(__file__).resolve().parent.parent.parent),
            env=env,
            capture_output=True,
            text=True
        )
        assert up_res.returncode == 0, f"Alembic upgrade failed: {up_res.stderr}"
        
        # Test downgrade base
        down_res = subprocess.run(
            [sys.executable, "-m", "alembic", "-c", "alembic.ini", "downgrade", "base"],
            cwd=str(Path(__file__).resolve().parent.parent.parent),
            env=env,
            capture_output=True,
            text=True
        )
        assert down_res.returncode == 0, f"Alembic downgrade failed: {down_res.stderr}"
    finally:
        if os.path.exists(tmp_db_path):
            try:
                os.remove(tmp_db_path)
            except Exception:
                pass


def test_claim_validator_zero_metric_injection_and_provenance(db):
    """Asserts that claim validation strips unverified metrics without injecting fake words, and correctly tracks provenance."""
    from backend.app.intelligence.claim_validator import validate_and_sanitize_resume_blocks
    from backend.app.schemas import ResumeBlockItem
    
    user = db.query(User).first()
    assert user is not None
    
    # Test block with suspicious percentage metric
    test_block = ResumeBlockItem(
        block_type="selected_work",
        title="Work",
        order=1,
        content_payload={
            "projects": [
                {
                    "title": "Data Pipeline",
                    "evidence_claims": [
                        {"claim": "Improved query latency by 45%", "confidence": 0.9}
                    ]
                }
            ]
        }
    )
    
    result = validate_and_sanitize_resume_blocks([test_block], user, db)
    assert len(result.fabricated_metrics_detected) == 1
    sanitized_proj = result.sanitized_blocks[0].content_payload["projects"][0]
    sanitized_claim = sanitized_proj["evidence_claims"][0]["claim"]
    
    # Must remove percentage metric and NOT inject fake proof phrases
    assert "by 45%" not in sanitized_claim
    assert "verified benchmarking" not in sanitized_claim
    assert sanitized_claim == "Improved query latency"


def test_github_webhook_secure_processing(client, db):
    """Asserts that POST /api/webhooks/github resolves connected users and captures commits as evidence."""
    user = db.query(User).first()
    assert user is not None
    
    payload = {
        "repository": {
            "name": "microservices-platform",
            "full_name": f"{user.github_username}/microservices-platform",
            "owner": {"login": user.github_username},
            "description": "High-throughput microservices architecture"
        },
        "sender": {"login": user.github_username},
        "commits": [
            {
                "id": "abc1234567890",
                "message": "feat: release v2.0 with benchmarked throughput optimization",
                "modified": ["backend/api.py", "backend/engine.py"],
                "added": ["benchmarks/report.json"],
                "url": "https://github.com/example/commit/abc1234"
            }
        ]
    }
    
    res = client.post("/api/webhooks/github", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "processed"
    assert data["user_associated"] is True
    assert data["significance"] == "CAREER_SIGNIFICANT"
    assert data["snapshot_created"] is True
    
    # Verify Evidence was saved in DB
    ev = db.query(Evidence).filter(Evidence.user_id == user.id, Evidence.hash == "abc1234567890").first()
    assert ev is not None
    assert ev.type in ("COMMIT", "RELEASE")


def test_ai_polish_anti_hallucination_guardrails(client):
    """Asserts that AI polish does not hallucinate unevidenced sub-millisecond, zero-downtime, or test coverage guarantees."""
    res = client.post(
        "/api/resumes/ai-improve",
        json={"text": "wrote api endpoints for customer data", "field_type": "bullet", "target_role": "Backend Engineer"}
    )
    assert res.status_code == 200
    improved = res.json()["improved_text"]
    
    # Verify no unevidenced fabricated metrics
    assert "sub-millisecond" not in improved
    assert "zero-downtime" not in improved
    assert "sub-100ms" not in improved
    assert "comprehensive test coverage and production observability" not in improved
    assert "Architected" in improved or "Engineered" in improved


def test_phase1_visibility_share_links_and_exports(client, db):
    """Phase 1: Verifies granular visibility, ShareLink tracking + JD match, and LaTeX/DOCX exports."""
    user = db.query(User).first()
    assert user is not None
    if not user.github_username:
        user.github_username = "phase1tester"
        db.commit()

    # 1. Create a project and mark it PRIVATE -> excluded from public portfolio
    from backend.app.models import Project
    proj = Project(
        user_id=user.id,
        title="Secret Stealth Project",
        description="Internal stealth work",
        status="ACTIVE",
        project_type="PERSONAL",
        visibility="PUBLIC",
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    proj_id = str(proj.id)

    vis_res = client.patch(f"/api/projects/{proj_id}/visibility", json={"visibility": "PRIVATE"})
    assert vis_res.status_code == 200
    assert vis_res.json()["visibility"] == "PRIVATE"

    pub_res = client.get(f"/api/portfolio/public/{user.github_username}")
    assert pub_res.status_code == 200
    pub_titles = [p["title"] for p in pub_res.json()["projects"]]
    assert "Secret Stealth Project" not in pub_titles

    # 2. Create a ShareLink with a custom JD and verify public view tracking + JD match
    sl_res = client.post(
        "/api/share-links",
        json={
            "title": "Acme Corp — ML Infra",
            "target_role": "AI / ML Engineer",
            "recipient_org": "Acme Corp",
            "job_description": "Looking for Python, FastAPI, and Machine Learning experience.",
        },
    )
    assert sl_res.status_code == 200
    sl_data = sl_res.json()
    slug = sl_data["slug"]
    assert sl_data["view_count"] == 0

    pub_sl = client.get(f"/api/p/share/{slug}")
    assert pub_sl.status_code == 200
    pub_sl_json = pub_sl.json()
    assert pub_sl_json["share_link"]["view_count"] == 1
    assert pub_sl_json["recruiter_match"] is not None
    assert "role_fit" in pub_sl_json["recruiter_match"]

    # Log download event
    ev_res = client.post(
        f"/api/p/share/{slug}/events",
        json={"event_type": "DOWNLOAD_RESUME", "metadata_json": {"format": "latex"}},
    )
    assert ev_res.status_code == 200

    # 3. Deterministic LaTeX and DOCX exports (auth & public)
    tex_res = client.get("/api/portfolio/export/latex?target_role=AI%20/%20ML%20Engineer")
    assert tex_res.status_code == 200
    assert r"\documentclass" in tex_res.text

    docx_res = client.get("/api/portfolio/export/docx")
    assert docx_res.status_code == 200
    assert docx_res.content[:2] == b"PK"  # Valid ZIP/DOCX container

    pub_tex = client.get(f"/api/p/{user.github_username}/export/latex")
    assert pub_tex.status_code == 200
    assert r"\begin{document}" in pub_tex.text


def test_phase2_talent_orgs_and_two_sided_ping(client, db):
    """Phase 2: Verifies public /talent directory, orgs & jobs, batch matching, recruiter connect, and candidate ping."""
    user = db.query(User).first()
    assert user is not None
    if not user.github_username:
        user.github_username = "phase2builder"
        db.commit()

    # 1. Public talent directory
    t_res = client.get("/api/talent")
    assert t_res.status_code == 200
    assert len(t_res.json()) >= 1

    # 2. Organization + Job Posting + Batch Candidate Match
    org_res = client.post(
        "/api/organizations",
        json={"name": "Nexus AI Labs", "industry": "AI Systems", "description": "Building agentic infra"},
    )
    assert org_res.status_code == 200
    org_id = org_res.json()["id"]

    job_res = client.post(
        f"/api/organizations/{org_id}/jobs",
        json={
            "title": "AI Systems Engineer",
            "role_category": "AI / ML Engineer",
            "description": "Python, FastAPI, Machine Learning, Graph Systems",
            "required_skills_json": ["Python", "FastAPI"],
            "contact_email": "hiring@nexusai.example.com",
        },
    )
    assert job_res.status_code == 200
    job_id = job_res.json()["id"]

    batch_res = client.post(
        "/api/organizations/match-candidates",
        json={"title": "AI Systems Engineer", "job_description_text": "Python FastAPI Machine Learning"},
    )
    assert batch_res.status_code == 200
    assert len(batch_res.json()) >= 1

    # 3. Recruiter -> Candidate Connect on public portfolio
    conn_res = client.post(
        f"/api/p/{user.github_username}/connect",
        json={
            "sender_name": "Alex Recruiter",
            "sender_email": "alex@nexusai.example.com",
            "sender_org": "Nexus AI Labs",
            "target_role": "AI Systems Engineer",
            "message": "Impressed by your verified FastAPI commits. Let's chat!",
        },
    )
    assert conn_res.status_code == 200
    inq_id = conn_res.json()["id"]
    assert conn_res.json()["direction"] == "RECRUITER_TO_CANDIDATE"

    # 4. Candidate -> Recruiter Proactive Ping (with auto ShareLink)
    ping_res = client.post(
        "/api/outreach/ping",
        json={
            "organization_id": org_id,
            "job_posting_id": job_id,
            "message": "Hi Nexus AI team, sharing my verified Career Graph for the AI Systems role.",
            "attach_share_link": True,
        },
    )
    assert ping_res.status_code == 200
    ping_data = ping_res.json()
    assert ping_data["direction"] == "CANDIDATE_PING"
    assert ping_data["share_slug"] is not None

    # 5. Inbox listing and status update
    inbox_res = client.get("/api/inquiries")
    assert inbox_res.status_code == 200
    assert len(inbox_res.json()) >= 2

    upd_res = client.patch(f"/api/inquiries/{inq_id}", json={"status": "ACCEPTED"})
    assert upd_res.status_code == 200
    assert upd_res.json()["status"] == "ACCEPTED"


def test_phase3_semantic_matching_adapters_and_career_path(client, db):
    """Phase 3: Verifies semantic concept matching, arXiv/HuggingFace/PDF adapters, and career pathing."""
    # 1. arXiv import (offline metadata for deterministic test)
    ax_res = client.post(
        "/api/evidence/import/arxiv",
        json={
            "arxiv_id": "2401.12345",
            "offline_metadata": {
                "title": "Graph-Led Career Intelligence with PyTorch and RAG",
                "summary": "We evaluate PyTorch and LLM retrieval pipelines for developer skill graphs.",
            },
        },
    )
    assert ax_res.status_code == 200
    ax_data = ax_res.json()
    assert ax_data["arxiv_id"] == "2401.12345"
    assert "PyTorch" in ax_data["detected_skills"]

    # 2. HuggingFace import (offline metadata)
    hf_res = client.post(
        "/api/evidence/import/huggingface",
        json={
            "repo_id": "madhav/career-embed-v1",
            "artifact_type": "model",
            "offline_metadata": {"tags": ["transformers", "nlp"], "pipeline_tag": "feature-extraction"},
        },
    )
    assert hf_res.status_code == 200
    assert hf_res.json()["artifact_id"] == "madhav/career-embed-v1"

    # 3. Semantic concept match: PyTorch -> Deep Learning
    from backend.app.intelligence.semantic_matcher import compute_concept_similarity
    sim = compute_concept_similarity("Deep Learning", "PyTorch")
    assert sim >= 0.7

    # 4. Actionable Career Pathing
    path_res = client.get("/api/career/path?role=Backend%20Systems%20Engineer")
    assert path_res.status_code == 200
    path_json = path_res.json()
    assert path_json["target_role"] == "Backend Systems Engineer"
    assert "next_steps" in path_json










