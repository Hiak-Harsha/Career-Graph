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

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session
from backend.app.config import DATABASE_URL, APP_ENV
from backend.app.models import Base, Role

# Use check_same_thread=False only for SQLite
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL, connect_args={"check_same_thread": False}
    )
else:
    try:
        engine = create_engine(DATABASE_URL)
        # Eagerly test the connection to verify database is active
        with engine.connect() as conn:
            pass
    except Exception as e:
        if APP_ENV in ("production", "prod", "staging"):
            raise RuntimeError(
                f"FATAL: Production database connection to '{DATABASE_URL}' failed: {e}. "
                "Refusing silent fallback to local SQLite in non-development environment."
            ) from e
        print(f"Warning: Remote database connection failed ({e}). Falling back to local SQLite database for development.")
        DATABASE_URL = "sqlite:///./career_graph.db"
        engine = create_engine(
            DATABASE_URL, connect_args={"check_same_thread": False}
        )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def _migrate_sqlite_columns():
    """Ensure newly added columns exist in existing SQLite tables without dropping data."""
    try:
        with engine.connect() as conn:
            # Check ideas table columns
            cursor = conn.execute(text("PRAGMA table_info(ideas)"))
            existing_idea_cols = {row[1] for row in cursor.fetchall()}
            
            if existing_idea_cols:
                if "maturity" not in existing_idea_cols:
                    conn.execute(text("ALTER TABLE ideas ADD COLUMN maturity VARCHAR(50) DEFAULT 'EARLY'"))
                if "parent_project_id" not in existing_idea_cols:
                    conn.execute(text("ALTER TABLE ideas ADD COLUMN parent_project_id VARCHAR(36)"))
                if "skills_json" not in existing_idea_cols:
                    conn.execute(text("ALTER TABLE ideas ADD COLUMN skills_json TEXT"))
                if "domains_json" not in existing_idea_cols:
                    conn.execute(text("ALTER TABLE ideas ADD COLUMN domains_json TEXT"))
                if "notes_json" not in existing_idea_cols:
                    conn.execute(text("ALTER TABLE ideas ADD COLUMN notes_json TEXT"))
                conn.commit()

            # Check users table columns
            cursor_users = conn.execute(text("PRAGMA table_info(users)"))
            existing_user_cols = {row[1] for row in cursor_users.fetchall()}
            if existing_user_cols:
                if "is_public" not in existing_user_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN is_public BOOLEAN DEFAULT 1"))
                if "open_to_opportunities" not in existing_user_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN open_to_opportunities BOOLEAN DEFAULT 1"))
                if "public_directory_opt_in" not in existing_user_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN public_directory_opt_in BOOLEAN DEFAULT 1"))
                conn.commit()

            # Check visibility columns on projects, ideas, resumes
            for tbl in ("projects", "ideas", "resumes"):
                cur_tbl = conn.execute(text(f"PRAGMA table_info({tbl})"))
                cols = {row[1] for row in cur_tbl.fetchall()}
                if cols and "visibility" not in cols:
                    conn.execute(text(f"ALTER TABLE {tbl} ADD COLUMN visibility VARCHAR(20) DEFAULT 'PUBLIC'"))
                    conn.commit()
    except Exception as e:
        print(f"Notice: SQLite column migration check: {e}")


def init_db():
    # In production, schema migrations must be handled exclusively by Alembic (`alembic upgrade head`).
    if APP_ENV in ("production", "prod", "staging"):
        print("Production environment detected: Skipping runtime create_all() to enforce Alembic migration governance.")
    else:
        # Create all tables in local development / test database if they do not exist
        Base.metadata.create_all(bind=engine)
        _migrate_sqlite_columns()
    
    # Pre-populate default roles
    db = SessionLocal()
    try:
        default_roles = [
            ("Software Engineer", "General software development, frontend, backend, system design, and software craftsmanship."),
            ("Machine Learning Engineer", "Building, evaluating, and deploying machine learning models, pipelines, and data engineering systems."),
            ("Data Scientist", "Data analysis, statistics, exploratory data analysis, visualizations, and modeling."),
            ("Research Engineer", "Experimental engineering, novel algorithmic development, academic/research implementations, and scientific programming."),
            ("Backend Engineer", "Building secure, scalable API services, database design, caching, system design, and infrastructure automation.")
        ]
        for name, desc in default_roles:
            exists = db.query(Role).filter(Role.name == name).first()
            if not exists:
                role = Role(name=name, description=desc)
                db.add(role)
        db.commit()
    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()
