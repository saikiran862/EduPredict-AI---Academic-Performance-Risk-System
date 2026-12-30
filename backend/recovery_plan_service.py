"""
recovery_plan_service.py
Module D: Personalized Academic Recovery Plan Generator & Persistence (Firestore: recovery_plans).
"""

from datetime import datetime, timezone
from typing import Any, Dict, List

from intervention_response_model import predict_intervention_response
from optimization_engine import compare_strategies


DEFAULT_LIBRARY = [
    {"interventionType": "Concept revision", "durationMinutes": 30, "requiresFaculty": False, "basePriority": 1},
    {"interventionType": "Practice tests", "durationMinutes": 30, "requiresFaculty": False, "prerequisite": "Concept revision", "basePriority": 2},
    {"interventionType": "Doubt-clearing sessions", "durationMinutes": 30, "requiresFaculty": True, "basePriority": 3},
    {"interventionType": "Video-based learning", "durationMinutes": 30, "requiresFaculty": False, "basePriority": 4},
    {"interventionType": "Assignment improvement", "durationMinutes": 45, "requiresFaculty": False, "basePriority": 5},
    {"interventionType": "Faculty mentoring", "durationMinutes": 30, "requiresFaculty": True, "basePriority": 6},
    {"interventionType": "Extra classes", "durationMinutes": 60, "requiresFaculty": True, "conflictsWith": ["Mock examinations"], "basePriority": 7},
    {"interventionType": "Mock examinations", "durationMinutes": 60, "requiresFaculty": False, "prerequisite": "Concept revision", "conflictsWith": ["Extra classes"], "basePriority": 8},
]


class RecoveryPlanService:
    def __init__(self, db_client: Any, intervention_service: Any):
        self.db = db_client
        self.interventions = intervention_service

    def generate_and_save_plan(
        self,
        actor: Dict[str, Any],
        student_payload: Dict[str, Any],
        available_minutes: int,
        target_marks: float,
        subjects: List[str],
        faculty_available: bool = True,
        enforce_prerequisites: bool = True,
    ) -> Dict[str, Any]:
        student_id = student_payload["studentId"].strip().upper()
        if actor["role"] == "STUDENT" and actor["uid"].upper() != student_id:
            raise PermissionError("Students can only generate recovery plans for themselves.")

        history = self.interventions.list_interventions(actor, student_id=student_id)
        completed_keys = {
            f"{r['subject']}::{r['interventionType']}"
            for r in history
            if r.get("completionStatus") == "Completed"
        }
        prior_completed_count = sum(1 for r in history if r.get("completionStatus") == "Completed")

        candidates: List[Dict[str, Any]] = []
        for idx, subject in enumerate(subjects):
            for item in DEFAULT_LIBRARY:
                if item["requiresFaculty"] and not faculty_available:
                    continue
                pred = predict_intervention_response(
                    {
                        **student_payload,
                        "interventionType": item["interventionType"],
                        "priorCompletedInterventions": prior_completed_count,
                    }
                )
                candidates.append(
                    {
                        **item,
                        "subject": subject,
                        "estimatedBenefit": round(max(0.5, pred["estimatedDelta"] * (1.0 if idx == 0 else 0.88)), 2),
                        "uncertaintyStd": pred["uncertaintyStd"],
                        "estimationSource": pred["source"],
                    }
                )

        comparison = compare_strategies(
            candidates,
            int(available_minutes),
            completed_keys=completed_keys,
            enforce_prerequisites=enforce_prerequisites,
        )
        optimal = comparison["knapsack"]

        now = datetime.now(timezone.utc).isoformat()
        doc_ref = self.db.collection("recovery_plans").document()
        plan = {
            "id": doc_ref.id,
            "studentId": student_id,
            "generatedDate": now,
            "targetMarks": float(target_marks),
            "predictedMarks": float(student_payload.get("predictedMarks", student_payload.get("previousMarks", 60.0))),
            "availableStudyMinutes": int(available_minutes),
            "totalAllocatedMinutes": optimal["totalMinutes"],
            "selectedInterventions": optimal["selected"],
            "estimatedBenefit": optimal["totalEstimatedBenefit"],
            "facultyApprovalStatus": "Approved" if actor["role"] == "FACULTY" else "Pending Review",
            "completionPercentage": 0,
            "optimizationComparison": comparison,
        }
        doc_ref.set(plan)
        return plan
