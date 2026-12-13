"""Continuous Feedback & Affinity Learning Loop for Career Graph."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

DEFAULT_STATE_PATH = Path(__file__).resolve().parents[2] / "learning_state.json"


class CareerLearningLoop:
    """Tracks user/recruiter feedback to continuously refine project, domain, and skill ranking."""

    def __init__(self, state_path: Path = DEFAULT_STATE_PATH) -> None:
        self.state_path = state_path

    def _load(self) -> Dict[str, Any]:
        if self.state_path.exists():
            try:
                return json.loads(self.state_path.read_text(encoding="utf-8"))
            except Exception:
                pass
        return {
            "entity_weights": {},
            "total_feedback": 0,
            "positive_feedback": 0,
            "negative_feedback": 0,
        }

    def _save(self, data: Dict[str, Any]) -> None:
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        self.state_path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def record_feedback(self, entity_key: str, signal: str) -> Dict[str, Any]:
        """Update affinity weight via bounded gradient step ('accepted'/'positive' vs 'rejected'/'negative')."""
        data = self._load()
        weights = data.setdefault("entity_weights", {})
        cur = float(weights.get(entity_key, 0.0))

        sig = signal.strip().lower()
        if sig in ("accepted", "positive", "useful", "highlight"):
            nxt = min(1.5, round(cur + 0.12, 4))
            data["positive_feedback"] = int(data.get("positive_feedback", 0)) + 1
        else:
            nxt = max(-1.0, round(cur - 0.15, 4))
            data["negative_feedback"] = int(data.get("negative_feedback", 0)) + 1

        weights[entity_key] = nxt
        data["total_feedback"] = int(data.get("total_feedback", 0)) + 1
        self._save(data)
        return {"entity_key": entity_key, "affinity": nxt, "status": self.get_status()}

    def get_project_boost(self, project_title: str, domain_names: List[str]) -> float:
        data = self._load()
        weights = data.get("entity_weights", {})
        boost = float(weights.get(f"project::{project_title}", 0.0))
        for dom in domain_names:
            boost += 0.35 * float(weights.get(f"domain::{dom}", 0.0))
        return round(boost, 4)

    def get_status(self) -> Dict[str, Any]:
        data = self._load()
        total = int(data.get("total_feedback", 0))
        pos = int(data.get("positive_feedback", 0))
        return {
            "total_feedback": total,
            "positive_feedback": pos,
            "negative_feedback": int(data.get("negative_feedback", 0)),
            "positive_rate": round(pos / total, 3) if total > 0 else 1.0,
            "learned_entities": len(data.get("entity_weights", {})),
        }
