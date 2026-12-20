<p align="center">
  <img src="docs/assets/hero-banner.svg" alt="Career Graph — Evidence-Backed Career Identity & Resume Intelligence Platform" width="100%" />
</p>

<p align="center">
  <a href="https://www.python.org/"><img src="https://img.shields.io/badge/Python-3.11%2B-2F4F4F?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" /></a>
  <a href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.3-1C1B19?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16.3" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19.2-3178C6?style=flat-square&logo=react&logoColor=white" alt="React 19.2" /></a>
  <a href="https://hiak-harsha.github.io/"><img src="https://img.shields.io/badge/Live%20Portfolio-hiak--harsha.github.io-15803D?style=flat-square" alt="Live Portfolio" /></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-1C1B19?style=flat-square" alt="License: MIT" /></a>
</p>

**Career Graph** is an evidence-backed career identity, calibrated skill graph, living portfolio, and resume intelligence platform built with **FastAPI** and **Next.js 16**. It ingests GitHub repositories, commits, PRs, and credentials into a structured graph—producing verifiable portfolios, role-tailored resumes, and ATS-safe exports (`JSON Resume`, `Markdown`, `LaTeX`, `DOCX`).

---

<p align="center">
  <img src="docs/assets/architecture.svg" alt="Career Graph Intelligence & Export Architecture" width="100%" />
</p>

---

## Key Capabilities

### 1. Editorial Living Portfolio (`/p/[username]`)
- **About Me & Hero:** `Newsreader` serif + `Plus Jakarta Sans` typography, drifting ambient gradient orbs, live snapshot counters, and section jump pills (`About Me`, `Flagship Work`, `Open Source`, `Live Links`, `Hackathons & DSA`, `Projects`, `Skills`).
- **Flagship Spotlight & Interactive Schematics:** Highlights selected flagships (`Quant-Alpha-Engine`, `dynamic-dual-model`) with interactive SVG architecture explorers, animated line draws, and direct live/repository links.
- **Live LeetCode Donut Widget:** Next.js API route (`/api/leetcode/[username]`) fetching Easy / Medium / Hard, streak, active days, and ranking with 1-hour caching and verified snapshot fallback.
- **Recruiter Mode (15s Skim):** High-contrast executive digest toggle summarizing primary focus, OSS signal, and top competencies.
- **Workspace Directory & Archive:** Instant search, domain filter pills, animated `Grid` / `List` toggle (`layoutId`), and a collapsed **In Progress & Experiments** drawer separating unfinished builds from flagship work.

### 2. Calibrated Skill Scoring Engine (`backend/app/analyzer.py`)
- Scales repository breadth (`evidence_count`) realistically across large portfolios (`min(evidence_count / 12.0, 1.0)`).
- Weighted formula: **55% breadth + 25% depth + 20% recency** so single-repo skills no longer saturate at `ADVANCED`.
- Filters template/config noise (`mako`, `makefile`, `batchfile`, `vbscript`, `dockerfile`, `shell`, `cmake`, `procfile`, `nix`, `jinja`, `smarty`) in both curated UI (`SkillProgressView`) and resume exports.

### 3. Upgraded Resume Engine & ATS Exports
- **Role Strategy (`resume_intelligence.py`):** Ranks projects with explicit flagship priority, de-prioritizes WIP/incomplete repos, groups verified skills into clean ATS categories, and normalizes bullets into strong action-verb phrasing without fabricating metrics.
- **Multi-Format Exporter (`export_service.py`):** Generates **JSON Resume v1.0**, **Markdown**, **LaTeX (`.tex`)**, and **DOCX** with breadth-ranked skills, noise filtering, flagship ordering, and canonical ATS section headers (`Summary`, `Education`, `Technical Skills`, `Experience`, `Projects`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy, Alembic, Pydantic, SQLite |
| **Frontend** | Next.js 16.3, React 19.2, TypeScript, Framer Motion, D3.js, Lucide Icons |
| **Exports** | `python-docx`, LaTeX (`.tex`), Markdown (`.md`), JSON Resume v1.0 |
| **Testing** | `pytest` (36 API tests), `vitest` + React Testing Library, `eslint`, `tsc` |

---

## Repository Structure

```text
Career-Graph/
├── backend/
│   ├── app/
│   │   ├── analyzer.py              # Breadth-calibrated skill & domain scoring
│   │   ├── main.py                  # FastAPI entrypoint & REST routes
│   │   ├── models.py                # SQLAlchemy ORM models
│   │   ├── schemas.py               # Pydantic response/request contracts
│   │   ├── intelligence/            # Identity, recruiter fit, delta & learning engines
│   │   └── services/
│   │       ├── resume_intelligence.py  # Flagship-aware strategy & skill grouping
│   │       └── export_service.py       # JSON Resume, MD, LaTeX & DOCX exporters
│   ├── migrations/                  # Alembic database migrations
│   └── tests/test_api.py            # Backend API integration suite (36 tests)
├── docs/assets/
│   ├── hero-banner.svg              # Editorial README hero banner
│   └── architecture.svg             # 5-stage system architecture diagram
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── api/leetcode/[username]/route.ts  # Live LeetCode proxy route
│       │   └── p/[username]/page.tsx             # Public shareable portfolio page
│       └── components/
│           ├── portfolio/PortfolioView.tsx       # Editorial showcase, About Me & LeetCode ring
│           ├── skills/SkillProgressView.tsx      # Curated breadth-ranked skill cards
│           ├── resume/                           # Interactive resume views & modals
│           └── graph/                            # D3 career graph & timeline spine
└── LICENSE
```

---

## Quick Start

### 1. Backend (FastAPI on port `8001`)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

### 2. Frontend (Next.js on port `3000`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` (or `http://localhost:3000/p/Hiak-Harsha` for the public portfolio view).

### 3. Run Verification Checks

```bash
# Backend tests
cd backend && pytest tests/test_api.py -q

# Frontend tests, lint & typecheck
cd frontend && npm test && npx eslint src/components/portfolio/PortfolioView.tsx && npx tsc --noEmit
```

---

## Related Portfolio

For the zero-backend, auto-synced static public site with downloadable ATS PDF resumes (rebuilt every 6 hours via GitHub Actions), see **[hiak-harsha.github.io](https://hiak-harsha.github.io/)** ([source](https://github.com/Hiak-Harsha/Hiak-Harsha.github.io)).

## License

MIT — see [LICENSE](LICENSE) for details.
