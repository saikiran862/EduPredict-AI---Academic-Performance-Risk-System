"""
intervention_service.py
Database-driven service for PARIS collections in Firebase Firestore:
- intervention_history
- intervention_outcomes
- recovery_plans

Enforces RBAC and generates deterministic salted anonymous student identifiers.
Never seeds fake intervention histories or fabricated outcomes.
"""

from datetime import datetime, timezone
import hashlib
import os
from typing import Any, Dict, List, Optional

try:
    from firebase_admin import firestore
except ImportError:  # pragma: no cover
    firestore = None


INTERVENTION_CATEGORIES = [
    "Concept revision",
    "Practice tests",
    "Extra classes",
    "Doubt-clearing sessions",
    "Assignment improvement",
    "Video-based learning",
    "Faculty mentoring",
    "Mock examinations",
]

ALLOWED_STATUSES = {
    "Recommended",
    "Assigned",
    "Accepted",
    "In Progress",
    "Completed",
    "Incomplete",
}


def anonymize_student_id(student_id: str) -> str:
    salt = os.getenv("PARIS_ANON_SALT", "change-me-in-production")
    digest = hashlib.sha256(f"{salt}:{student_id.strip().upper()}".encode("utf-8")).hexdigest()
    return f"ANON-{digest[:8].upper()}"


class InterventionService:
    def __init__(self, db_client: Any):
        self.db = db_client

    def create_intervention(self, actor: Dict[str, Any], payload: Dict[str, Any]) -> Dict[str, Any]:
        student_id = payload["studentId"].strip().upper()
        if actor["role"] == "STUDENT" and actor["uid"].upper() != student_id:
            raise PermissionError("Students may only create/accept interventions for themselves.")
        if payload["interventionType"] not in INTERVENTION_CATEGORIES:
            raise ValueError("Unsupported intervention category.")
        if payload["allocatedMinutes"] <= 0:
            raise ValueError("allocatedMinutes must be positive.")

        now = datetime.now(timezone.utc).isoformat()
        doc_ref = self.db.collection("intervention_history").document()
        record = {
            "id": doc_ref.id,
            "studentId": student_id,
            "anonymousId": anonymize_student_id(student_id),
            "department": payload.get("department", ""),
            "subject": payload["subject"].strip(),
            "riskCategory": payload.get("riskCategory", "Medium"),
            "interventionType": payload["interventionType"],
            "assignedDate": payload.get("assignedDate", now[:10]),
            "completionStatus": payload.get(
                "completionStatus",
                "Assigned" if actor["role"] == "FACULTY" else "Accepted",
            ),
            "allocatedMinutes": int(payload["allocatedMinutes"]),
            "actualMinutes": 0,
            "previousMarks": float(payload["previousMarks"]),
            "subsequentMarks": None,
            "facultyFeedback": (payload.get("facultyFeedback") or "").strip(),
            "studentFeedback": "",
            "assignedBy": actor["email"],
            "sourcePlanId": payload.get("sourcePlanId"),
            "updatedAt": now,
        }
        doc_ref.set(record)
        return record

    def list_interventions(
        self,
        actor: Dict[str, Any],
        student_id: Optional[str] = None,
        department: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        query = self.db.collection("intervention_history")
        if actor["role"] == "STUDENT":
            query = query.where("studentId", "==", actor["uid"].upper())
        else:
            if student_id:
                query = query.where("studentId", "==", student_id.strip().upper())
            elif department:
                query = query.where("department", "==", department)

        docs = [d.to_dict() for d in query.stream()]
        docs.sort(key=lambda r: r.get("assignedDate", ""), reverse=True)
        return docs

    def update_completion(
        self,
        actor: Dict[str, Any],
        intervention_id: str,
        completion_status: str,
        actual_minutes: int,
        student_feedback: str = "",
    ) -> Dict[str, Any]:
        if completion_status not in ALLOWED_STATUSES:
            raise ValueError(f"Invalid completionStatus: {completion_status}")

        doc_ref = self.db.collection("intervention_history").document(intervention_id)
        snap = doc_ref.get()
        if not snap.exists:
            raise KeyError("Intervention record not found.")

        data = snap.to_dict()
        if actor["role"] == "STUDENT" and data["studentId"].upper() != actor["uid"].upper():
            raise PermissionError("Students can only update their own intervention records.")

        updates = {
            "completionStatus": completion_status,
            "actualMinutes": max(0, int(actual_minutes)),
            "studentFeedback": student_feedback.strip(),
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        }
        doc_ref.update(updates)
        data.update(updates)
        return data

    def record_outcome(
        self,
        actor: Dict[str, Any],
        intervention_id: str,
        subsequent_assessment: float,
        assessment_date: str,
        predicted_delta: Optional[float] = None,
        estimation_source: Optional[str] = None,
    ) -> Dict[str, Any]:
        if actor["role"] != "FACULTY":
            raise PermissionError("Only faculty can record subsequent assessment outcomes.")
        if not (0.0 <= subsequent_assessment <= 100.0):
            raise ValueError("subsequentAssessment must be between 0 and 100.")

        h_ref = self.db.collection("intervention_history").document(intervention_id)
        h_snap = h_ref.get()
        if not h_snap.exists:
            raise KeyError("Linked intervention record not found.")

        h_data = h_snap.to_dict()
        now = datetime.now(timezone.utc).isoformat()
        observed_change = round(float(subsequent_assessment) - float(h_data["previousMarks"]), 2)

        h_ref.update({"subsequentMarks": float(subsequent_assessment), "updatedAt": now})

        o_ref = self.db.collection("intervention_outcomes").document(intervention_id)
        outcome = {
            "id": o_ref.id,
            "studentId": h_data["studentId"],
            "anonymousId": h_data["anonymousId"],
            "department": h_data.get("department", ""),
            "subject": h_data["subject"],
            "interventionId": intervention_id,
            "interventionType": h_data["interventionType"],
            "previousAssessment": float(h_data["previousMarks"]),
            "subsequentAssessment": float(subsequent_assessment),
            "observedMarkChange": observed_change,
            "completionStatus": h_data["completionStatus"],
            "allocatedMinutes": int(h_data["allocatedMinutes"]),
            "actualMinutes": int(h_data["actualMinutes"]),
            "assessmentDate": assessment_date or now[:10],
            "predictedDelta": predicted_delta,
            "estimationSource": estimation_source,
            "recordedBy": actor["email"],
            "updatedAt": now,
        }
        o_ref.set(outcome)
        return outcome
