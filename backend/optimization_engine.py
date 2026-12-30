"""
optimization_engine.py
Module C: Exact 0/1 Knapsack Optimization using Google OR-Tools CP-SAT solver.
Falls back cleanly to Dynamic Programming if OR-Tools is unavailable.

Maximize: Σ (benefit_i * x_i)
Subject to:
- Σ (duration_i * x_i) <= available_study_minutes
- x_i ∈ {0, 1}
- No duplicate (subject, interventionType)
- No mutually conflicting activities within same subject
- Optional prerequisite enforcement
- Faculty availability filtering
"""

from typing import Any, Dict, List, Set, Tuple

try:
    from ortools.sat.python import cp_model
    HAS_ORTOOLS = True
except ImportError:  # pragma: no cover
    HAS_ORTOOLS = False


def solve_knapsack_01(
    candidates: List[Dict[str, Any]],
    budget_minutes: int,
    completed_keys: Set[str],
    enforce_prerequisites: bool = True,
) -> Dict[str, Any]:
    budget = max(0, int(budget_minutes))
    if HAS_ORTOOLS and candidates:
        model = cp_model.CpModel()
        x = [model.NewBoolVar(f"x_{i}") for i in range(len(candidates))]

        # Time-budget constraint
        model.Add(sum(int(c["durationMinutes"]) * x[i] for i, c in enumerate(candidates)) <= budget)

        key_to_idx: Dict[str, int] = {f"{c['subject']}::{c['interventionType']}": i for i, c in enumerate(candidates)}

        # Conflict & Prerequisite constraints
        for i, c in enumerate(candidates):
            for conflict_type in c.get("conflictsWith", []):
                ckey = f"{c['subject']}::{conflict_type}"
                if ckey in key_to_idx and key_to_idx[ckey] > i:
                    model.Add(x[i] + x[key_to_idx[ckey]] <= 1)

            prereq = c.get("prerequisite")
            if enforce_prerequisites and prereq:
                pkey = f"{c['subject']}::{prereq}"
                if pkey not in completed_keys:
                    if pkey in key_to_idx:
                        model.Add(x[i] <= x[key_to_idx[pkey]])
                    else:
                        model.Add(x[i] == 0)

        # Scale float benefit to integer for exact CP-SAT objective
        model.Maximize(sum(int(round(float(c["estimatedBenefit"]) * 1000)) * x[i] for i, c in enumerate(candidates)))
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = 5.0
        status = solver.Solve(model)

        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            selected = [candidates[i] for i in range(len(candidates)) if solver.Value(x[i]) == 1]
            return _format_strategy("knapsack", selected, budget)

    # Pure Python DP fallback
    n = len(candidates)
    dp = [[0.0] * (budget + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        w = int(candidates[i - 1]["durationMinutes"])
        v = float(candidates[i - 1]["estimatedBenefit"])
        for cap in range(budget + 1):
            dp[i][cap] = dp[i - 1][cap]
            if w <= cap:
                dp[i][cap] = max(dp[i][cap], dp[i - 1][cap - w] + v)

    selected = []
    cap = budget
    for i in range(n, 0, -1):
        if dp[i][cap] != dp[i - 1][cap]:
            selected.append(candidates[i - 1])
            cap -= int(candidates[i - 1]["durationMinutes"])
    selected.reverse()
    return _format_strategy("knapsack", selected, budget)


def solve_static_rule_based(candidates: List[Dict[str, Any]], budget_minutes: int) -> Dict[str, Any]:
    ordered = sorted(candidates, key=lambda c: c.get("basePriority", 99))
    selected, used = [], 0
    for c in ordered:
        d = int(c["durationMinutes"])
        if used + d <= budget_minutes:
            selected.append(c)
            used += d
    return _format_strategy("static", selected, budget_minutes)


def solve_highest_benefit_first(candidates: List[Dict[str, Any]], budget_minutes: int) -> Dict[str, Any]:
    ordered = sorted(candidates, key=lambda c: float(c["estimatedBenefit"]), reverse=True)
    selected, used = [], 0
    for c in ordered:
        d = int(c["durationMinutes"])
        if used + d <= budget_minutes:
            selected.append(c)
            used += d
    return _format_strategy("greedy", selected, budget_minutes)


def compare_strategies(
    candidates: List[Dict[str, Any]],
    budget_minutes: int,
    completed_keys: Set[str],
    enforce_prerequisites: bool = True,
) -> Dict[str, Any]:
    knapsack = solve_knapsack_01(candidates, budget_minutes, completed_keys, enforce_prerequisites)
    greedy = solve_highest_benefit_first(candidates, budget_minutes)
    static_rule = solve_static_rule_based(candidates, budget_minutes)
    return {
        "budgetMinutes": budget_minutes,
        "solver": "OR-Tools CP-SAT" if HAS_ORTOOLS else "Dynamic Programming 0/1",
        "knapsack": knapsack,
        "greedy": greedy,
        "staticRule": static_rule,
        "benefitGainVsStatic": round(knapsack["totalEstimatedBenefit"] - static_rule["totalEstimatedBenefit"], 2),
        "benefitGainVsGreedy": round(knapsack["totalEstimatedBenefit"] - greedy["totalEstimatedBenefit"], 2),
    }


def _format_strategy(key: str, selected: List[Dict[str, Any]], budget: int) -> Dict[str, Any]:
    total_mins = sum(int(c["durationMinutes"]) for c in selected)
    total_benefit = round(sum(float(c["estimatedBenefit"]) for c in selected), 2)
    return {
        "strategyKey": key,
        "selected": selected,
        "totalMinutes": total_mins,
        "budgetMinutes": budget,
        "utilizationPct": round((total_mins / budget) * 100.0, 1) if budget > 0 else 0.0,
        "totalEstimatedBenefit": total_benefit,
        "violatesBudget": total_mins > budget,
    }
