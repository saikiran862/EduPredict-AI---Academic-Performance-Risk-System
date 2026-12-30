"""
intervention_response_model.py
Module B: Student-Specific Intervention Response Prediction

Model: ΔM = f(student characteristics, intervention characteristics, academic history)
Algorithms: BayesianRidge (primary with predictive std/CI), LinearRegression, RandomForestRegressor
Strict anti-leakage rules:
- Excludes studentId from predictive features.
- Computes priorCompletedInterventions strictly from records assigned before the current record.
- Refuses to claim ML readiness when fewer than MIN_TRAINING_SAMPLES real outcomes exist.
- Disclaims associational estimates (NOT causal treatment effects).
"""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import BayesianRidge, LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from intervention_service import INTERVENTION_CATEGORIES

MODEL_PATH = Path("artifacts/paris_bayesian_ridge.joblib")
MIN_TRAINING_SAMPLES = 12
MIN_DISTINCT_STUDENTS = 3

NUMERIC_FEATURES = [
    "previousMarks",
    "attendancePct",
    "subjectPerformance",
    "assignmentPct",
    "studyHoursPerDay",
    "isCompleted",
    "timeRatio",
    "priorCompletedInterventions",
]
CATEGORICAL_FEATURES = ["interventionType"]


def build_preprocessor() -> ColumnTransformer:
    numeric_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "encoder",
                OneHotEncoder(
                    categories=[INTERVENTION_CATEGORIES],
                    handle_unknown="ignore",
                    sparse_output=False,
                ),
            ),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipe, NUMERIC_FEATURES),
            ("cat", categorical_pipe, CATEGORICAL_FEATURES),
        ]
    )


def prepare_training_frame(records: List[Dict[str, Any]]) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    """Chronologically builds leak-free features strictly from completed/scored records."""
    eligible = [r for r in records if r.get("subsequentMarks") is not None]
    eligible.sort(key=lambda r: r.get("assignedDate", ""))

    prior_counts: Dict[str, int] = {}
    rows: List[Dict[str, Any]] = []
    targets: List[float] = []
    groups: List[str] = []

    for r in eligible:
        sid = r["studentId"]
        prior_done = prior_counts.get(sid, 0)
        alloc = max(1.0, float(r.get("allocatedMinutes", 30)))
        actual = float(r.get("actualMinutes", 0))
        prev_marks = float(r["previousMarks"])

        rows.append(
            {
                "previousMarks": prev_marks,
                "attendancePct": r.get("attendancePct", np.nan),
                "subjectPerformance": r.get("subjectPerformance", prev_marks),
                "assignmentPct": r.get("assignmentPct", np.nan),
                "studyHoursPerDay": r.get("studyHoursPerDay", np.nan),
                "isCompleted": 1.0 if r.get("completionStatus") == "Completed" else 0.0,
                "timeRatio": min(2.0, actual / alloc),
                "priorCompletedInterventions": float(prior_done),
                "interventionType": r["interventionType"],
            }
        )
        targets.append(float(r["subsequentMarks"]) - prev_marks)
        groups.append(sid)

        if r.get("completionStatus") == "Completed":
            prior_counts[sid] = prior_done + 1

    return pd.DataFrame(rows), np.array(targets, dtype=float), np.array(groups)


def _evaluate_model_group_cv(
    estimator_factory,
    X: pd.DataFrame,
    y: np.ndarray,
    groups: np.ndarray,
    with_uncertainty: bool = False,
) -> Dict[str, Any]:
    unique_groups = np.unique(groups)
    n_splits = min(4, len(unique_groups))
    gkf = GroupKFold(n_splits=n_splits)

    y_true_all, y_pred_all, covered = [], [], []
    for tr_idx, te_idx in gkf.split(X, y, groups):
        pipe = Pipeline([("prep", build_preprocessor()), ("model", estimator_factory())])
        pipe.fit(X.iloc[tr_idx], y[tr_idx])
        if with_uncertainty:
            preds, stds = pipe.named_steps["model"].predict(
                pipe.named_steps["prep"].transform(X.iloc[te_idx]), return_std=True
            )
            for yt, yp, sd in zip(y[te_idx], preds, stds):
                covered.append(1.0 if (yp - 1.96 * sd <= yt <= yp + 1.96 * sd) else 0.0)
        else:
            preds = pipe.predict(X.iloc[te_idx])
        y_true_all.extend(y[te_idx])
        y_pred_all.extend(preds)

    mae = float(mean_absolute_error(y_true_all, y_pred_all))
    rmse = float(np.sqrt(mean_squared_error(y_true_all, y_pred_all)))
    r2 = float(r2_score(y_true_all, y_pred_all)) if len(y_true_all) >= 2 else 0.0

    return {
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "r2": round(r2, 3),
        "picp95": round(float(np.mean(covered)), 3) if with_uncertainty and covered else None,
        "validationMethod": f"{n_splits}-Fold Student-Grouped CV",
        "sampleCount": len(y_true_all),
    }


def train_and_save_response_models(records: List[Dict[str, Any]]) -> Dict[str, Any]:
    X, y, groups = prepare_training_frame(records)
    distinct_students = int(len(np.unique(groups))) if len(groups) else 0

    if len(X) < MIN_TRAINING_SAMPLES or distinct_students < MIN_DISTINCT_STUDENTS:
        return {
            "status": "INSUFFICIENT_DATA",
            "sampleCount": len(X),
            "distinctStudents": distinct_students,
            "minSamplesRequired": MIN_TRAINING_SAMPLES,
            "minStudentsRequired": MIN_DISTINCT_STUDENTS,
            "message": (
                f"Need at least {MIN_TRAINING_SAMPLES} paired pre/post records across "
                f"{MIN_DISTINCT_STUDENTS} students before training Bayesian Ridge Regression."
            ),
        }

    comparison = {
        "bayesianRidge": _evaluate_model_group_cv(
            lambda: BayesianRidge(compute_score=True), X, y, groups, with_uncertainty=True
        ),
        "linearRegression": _evaluate_model_group_cv(lambda: LinearRegression(), X, y, groups),
        "randomForest": _evaluate_model_group_cv(
            lambda: RandomForestRegressor(n_estimators=100, max_depth=5, random_state=42),
            X,
            y,
            groups,
        ),
    }

    final_pipeline = Pipeline(
        [("prep", build_preprocessor()), ("model", BayesianRidge(compute_score=True))]
    )
    final_pipeline.fit(X, y)

    artifact = {
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "trainingSampleCount": len(X),
        "distinctStudents": distinct_students,
        "comparison": comparison,
        "pipeline": final_pipeline,
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, MODEL_PATH)

    return {
        "status": "TRAINED",
        "trainedAt": artifact["trainedAt"],
        "trainingSampleCount": artifact["trainingSampleCount"],
        "distinctStudents": artifact["distinctStudents"],
        "comparison": comparison,
        "disclaimer": "Estimated ΔM values are associational estimates, not causal treatment effects.",
    }


def predict_intervention_response(student_features: Dict[str, Any]) -> Dict[str, Any]:
    if not MODEL_PATH.exists():
        # Transparent rule-based heuristic fallback when model file does not exist
        prev = float(student_features.get("previousMarks", 60.0))
        att = float(student_features.get("attendancePct", 75.0))
        gap = max(0.0, 75.0 - prev)
        heuristic = round(min(9.0, max(1.5, 2.0 + gap * 0.05 + max(0.0, 80.0 - att) * 0.03)), 2)
        return {
            "estimatedDelta": heuristic,
            "lowerBound95": None,
            "upperBound95": None,
            "uncertaintyStd": None,
            "source": "RULE_BASED_BASELINE",
            "message": "No trained Bayesian Ridge model found. Using transparent rule-based baseline.",
        }

    artifact = joblib.load(MODEL_PATH)
    pipeline = artifact["pipeline"]
    df = pd.DataFrame(
        [
            {
                "previousMarks": float(student_features.get("previousMarks", 60.0)),
                "attendancePct": float(student_features.get("attendancePct", 75.0)),
                "subjectPerformance": float(
                    student_features.get("subjectPerformance", student_features.get("previousMarks", 60.0))
                ),
                "assignmentPct": float(student_features.get("assignmentPct", 65.0)),
                "studyHoursPerDay": float(student_features.get("studyHoursPerDay", 2.5)),
                "isCompleted": 1.0,
                "timeRatio": 1.0,
                "priorCompletedInterventions": float(student_features.get("priorCompletedInterventions", 0)),
                "interventionType": student_features["interventionType"],
            }
        ]
    )
    X_t = pipeline.named_steps["prep"].transform(df)
    mean_pred, std_pred = pipeline.named_steps["model"].predict(X_t, return_std=True)
    mu = float(mean_pred[0])
    sd = float(std_pred[0])
    return {
        "estimatedDelta": round(mu, 2),
        "lowerBound95": round(mu - 1.96 * sd, 2),
        "upperBound95": round(mu + 1.96 * sd, 2),
        "uncertaintyStd": round(sd, 2),
        "source": "BAYESIAN_RIDGE_ML",
        "trainingSampleCount": artifact["trainingSampleCount"],
        "disclaimer": "Associational prediction learned from observational history; not a causal guarantee.",
    }
