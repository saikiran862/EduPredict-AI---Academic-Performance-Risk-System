"""
main.py — FastAPI REST API for PARIS (KG Reddy College)
All sensitive endpoints verify Bearer ID tokens via Firebase Admin Auth and enforce RBAC.
"""

import os
from typing import List, Optional
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import firebase_admin
from firebase_admin import auth as fb_auth, credentials, firestore

from intervention_service import InterventionService
from intervention_response_model import (
    predict_intervention_response,
    train_and_save_response_models,
)
from recovery_plan_service import RecoveryPlanService

# Initialize Firebase Admin SDK from environment / service account path
if not firebase_admin._apps:
    cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if cred_path and os.path.exists(cred_path):
        firebase_admin.initialize_app(credentials.Certificate(cred_path))
    else:
        firebase_admin.initialize_app()

db = firestore.client()
intervention_svc = InterventionService(db)
recovery_plan_svc = RecoveryPlanService(db, intervention_svc)

app = FastAPI(
    title="PARIS API — Personalized Academic Recovery & Intervention Optimization System",
    version="1.0.0",
)

allowed_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in allowed_origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_current_actor(authorization: str = Header(...)):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        decoded = fb_auth.verify_id_token(token)
        role = decoded.get("role", "STUDENT").upper()
        return {
            "uid": decoded.get("studentId") or decoded["uid"],
            "email": decoded.get("email", ""),
            "role": "FACULTY" if role == "FACULTY" else "STUDENT",
            "department": decoded.get("department", ""),
        }
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired authentication token.")


class CreateInterventionBody(BaseModel):
    studentId: str
    department: str
    subject: str
    riskCategory: str = "Medium"
    interventionType: str
    allocatedMinutes: int = Field(..., gt=0, le=240)
    previousMarks: float = Field(..., ge=0, le=100)
    facultyFeedback: Optional[str] = ""


class UpdateCompletionBody(BaseModel):
    completionStatus: str
    actualMinutes: int = Field(..., ge=0, le=600)
    studentFeedback: Optional[str] = ""


class RecordOutcomeBody(BaseModel):
    interventionId: str
    subsequentAssessment: float = Field(..., ge=0, le=100)
    assessmentDate: str
    predictedDelta: Optional[float] = None
    estimationSource: Optional[str] = None


class GeneratePlanBody(BaseModel):
    studentId: str
    previousMarks: float = Field(..., ge=0, le=100)
    predictedMarks: float = Field(..., ge=0, le=100)
    attendancePct: float = Field(..., ge=0, le=100)
    assignmentPct: float = Field(..., ge=0, le=100)
    studyHoursPerDay: float = Field(..., ge=0, le=16)
    targetMarks: float = Field(..., ge=0, le=100)
    availableMinutes: int = Field(..., ge=30, le=300)
    subjects: List[str]
    facultyAvailable: bool = True
    enforcePrerequisites: bool = True


@app.get("/api/paris/health")
def health():
    return {"status": "ok", "module": "PARIS"}


@app.post("/api/paris/interventions")
def create_intervention(body: CreateInterventionBody, actor=Depends(get_current_actor)):
    try:
        return intervention_svc.create_intervention(actor, body.model_dump())
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/paris/interventions")
def list_interventions(studentId: Optional[str] = None, actor=Depends(get_current_actor)):
    return intervention_svc.list_interventions(
        actor, student_id=studentId, department=actor.get("department") or None
    )


@app.patch("/api/paris/interventions/{intervention_id}/completion")
def update_completion(
    intervention_id: str,
    body: UpdateCompletionBody,
    actor=Depends(get_current_actor),
):
    try:
        return intervention_svc.update_completion(
            actor,
            intervention_id,
            body.completionStatus,
            body.actualMinutes,
            body.studentFeedback or "",
        )
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/paris/outcomes")
def record_outcome(body: RecordOutcomeBody, actor=Depends(get_current_actor)):
    try:
        return intervention_svc.record_outcome(
            actor,
            body.interventionId,
            body.subsequentAssessment,
            body.assessmentDate,
            body.predictedDelta,
            body.estimationSource,
        )
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.post("/api/paris/model/train")
def train_model(actor=Depends(get_current_actor)):
    if actor["role"] != "FACULTY":
        raise HTTPException(status_code=403, detail="Only faculty may trigger model retraining.")
    records = intervention_svc.list_interventions(actor)
    return train_and_save_response_models(records)


@app.post("/api/paris/model/predict")
def predict_response(payload: dict, actor=Depends(get_current_actor)):
    return predict_intervention_response(payload)


@app.post("/api/paris/recovery-plans/generate")
def generate_recovery_plan(body: GeneratePlanBody, actor=Depends(get_current_actor)):
    try:
        return recovery_plan_svc.generate_and_save_plan(
            actor=actor,
            student_payload=body.model_dump(),
            available_minutes=body.availableMinutes,
            target_marks=body.targetMarks,
            subjects=body.subjects,
            faculty_available=body.facultyAvailable,
            enforce_prerequisites=body.enforcePrerequisites,
        )
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@app.get("/api/paris/analytics/summary")
def analytics_summary(actor=Depends(get_current_actor)):
    history = intervention_svc.list_interventions(actor)
    total = len(history)
    completed = sum(1 for r in history if r.get("completionStatus") == "Completed")
    scored = [r for r in history if r.get("subsequentMarks") is not None]
    avg_delta = (
        round(
            sum(float(r["subsequentMarks"]) - float(r["previousMarks"]) for r in scored) / len(scored),
            2,
        )
        if scored
        else None
    )
    return {
        "totalInterventions": total,
        "completedInterventions": completed,
        "completionRatePct": round((completed / total) * 100.0, 1) if total > 0 else None,
        "outcomesRecorded": len(scored),
        "avgObservedDelta": avg_delta,
    }
