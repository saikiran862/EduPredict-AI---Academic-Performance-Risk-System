# PARIS Python FastAPI Backend Companion

This directory contains the production Python backend for **Personalized Academic Recovery and Intervention Optimization System (PARIS)**.

## What Runs Where
- **Frontend SPA (`src/`)**: Runs fully inside the browser right now with real TypeScript implementations of Bayesian Ridge Regression (evidence maximization), 0/1 Knapsack optimization, 5-fold cross-validation, and RBAC-enforced `localStorage` collections mirroring Firestore (`intervention_history`, `intervention_outcomes`, `recovery_plans`).
- **Python Backend (`backend/`)**: Ready-to-run FastAPI service using **Scikit-learn** (`BayesianRidge`, `LinearRegression`, `RandomForestRegressor`), **XGBoost**, **Google OR-Tools CP-SAT**, and **Firebase Admin Firestore**.

## Quick Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/serviceAccountKey.json"
export PARIS_ANON_SALT="your-random-secret-salt"
uvicorn main:app --reload --port 8000
```

## Firestore Security Rules
Deploy `backend/firestore.rules` to your Firebase project:
```bash
firebase deploy --only firestore:rules
```

## Anonymized Research Export
From the React UI (**Adaptive Recovery System → Intervention Management → Export JSON**), faculty can export anonymized `intervention_history`, `intervention_outcomes`, and `recovery_plans` records directly for offline reproducible experiments with `intervention_evaluation.py`.
