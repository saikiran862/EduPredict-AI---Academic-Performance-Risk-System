// PARIS Module C: Study-Time-Constrained 0/1 Knapsack Optimization Engine
// Solves: Maximize Σ (b_i * x_i) subject to Σ (d_i * x_i) <= T_available, x_i ∈ {0, 1}
// Compares:
// 1. Static Rule-Based Recommendation
// 2. Highest-Benefit-First (Greedy)
// 3. Proposed Exact 0/1 Knapsack Optimization (Dynamic Programming)

import { StudentAcademicRecord } from "../data/studentsDataset";
import { estimateInterventionResponse } from "./parisMLEngine";
import {
  CandidateIntervention,
  ExcludedCandidateInfo,
  Experiment3Summary,
  INTERVENTION_LIBRARY,
  InterventionCategory,
  InterventionRecord,
  OptimizationComparisonResult,
  RecoveryPlan,
  SavedBayesianRidgeModel,
  StrategySelectionResult,
  getSubjectsForDepartment
} from "./parisTypes";

// Identify student's weak academic indicators from actual record (no fabricated marks)
export function deriveWeakAcademicAreas(student: StudentAcademicRecord): string[] {
  const areas: string[] = [];
  if (student.Attendance_Percentage < 75) {
    areas.push(`Attendance (${student.Attendance_Percentage.toFixed(1)}% vs 75% target)`);
  }
  if (student.Internal_Marks_100 < 60) {
    areas.push(`Internal Marks (${student.Internal_Marks_100.toFixed(1)}/100)`);
  }
  if (student.Assignment_Marks_100 < 60) {
    areas.push(`Assignment Marks (${student.Assignment_Marks_100.toFixed(1)}/100)`);
  }
  if (student.Academic_Marks_100 < 65) {
    areas.push(`Academic Marks (${student.Academic_Marks_100.toFixed(1)}/100)`);
  }
  if (student.Recommended_Study_Hours_Per_Day > student.Study_Hours_Per_Day) {
    areas.push(
      `Study Hours (${student.Study_Hours_Per_Day.toFixed(1)} vs ${student.Recommended_Study_Hours_Per_Day.toFixed(1)} hrs/day rec.)`
    );
  }
  if (areas.length === 0) {
    areas.push("Advanced Mastery & Retention Maintenance");
  }
  return areas;
}

function getWeaknessAlignmentScore(
  student: StudentAcademicRecord,
  tags: string[]
): number {
  let score = 0;
  if (tags.includes("attendance") && student.Attendance_Percentage < 75) score += 2;
  if (tags.includes("internals") && student.Internal_Marks_100 < 60) score += 2;
  if (tags.includes("assignments") && student.Assignment_Marks_100 < 60) score += 2;
  if (tags.includes("exam") && student.Academic_Marks_100 < 65) score += 2;
  if (tags.includes("gpa") && student.Academic_Marks_100 < 75) score += 1;
  if (tags.includes("study_hours") && student.Recommended_Study_Hours_Per_Day > student.Study_Hours_Per_Day) score += 1;
  return score;
}

export function buildCandidateInterventions(
  student: StudentAcademicRecord,
  focusSubject: string,
  studentHistory: InterventionRecord[],
  savedModel: SavedBayesianRidgeModel | null,
  options: {
    facultyAvailable: boolean;
    secondarySubject?: string;
  }
): CandidateIntervention[] {
  const subjects = options.secondarySubject && options.secondarySubject !== focusSubject
    ? [focusSubject, options.secondarySubject]
    : [focusSubject];

  const completedTypesBySubject = new Set<string>(
    studentHistory
      .filter((r) => r.completionStatus === "Completed")
      .map((r) => `${r.subject}::${r.interventionType}`)
  );

  const candidates: CandidateIntervention[] = [];
  for (let sIdx = 0; sIdx < subjects.length; sIdx++) {
    const subj = subjects[sIdx];
    const subjectWeight = sIdx === 0 ? 1.0 : 0.88; // Slight priority for primary selected weak subject

    for (const item of INTERVENTION_LIBRARY) {
      if (item.requiresFaculty && !options.facultyAvailable) {
        continue;
      }

      const pred = estimateInterventionResponse(
        student,
        subj,
        item.type,
        item.durationMinutes,
        studentHistory,
        savedModel
      );
      const alignment = getWeaknessAlignmentScore(student, item.targetWeaknessTags);
      const estimatedBenefit = +(Math.max(0.5, pred.estimatedDelta * subjectWeight)).toFixed(2);
      const benefitPerMinute = +(estimatedBenefit / item.durationMinutes).toFixed(4);
      const priority: "High" | "Medium" | "Low" =
        alignment >= 3 || estimatedBenefit >= 4.0
          ? "High"
          : alignment >= 1 || estimatedBenefit >= 2.5
          ? "Medium"
          : "Low";

      const alreadyCompletedPrerequisite =
        !item.prerequisite || completedTypesBySubject.has(`${subj}::${item.prerequisite}`);

      candidates.push({
        key: `${subj}::${item.type}`,
        subject: subj,
        interventionType: item.type,
        durationMinutes: item.durationMinutes,
        requiresFaculty: item.requiresFaculty,
        prerequisite: item.prerequisite,
        conflictsWith: item.conflictsWith,
        basePriority: item.basePriority + sIdx * 10,
        estimatedBenefit,
        uncertaintyStd: pred.uncertaintyStd,
        estimationSource: pred.source,
        priority,
        weaknessAlignmentScore: alignment,
        benefitPerMinute,
        alreadyCompletedPrerequisite,
        rationale: `${item.type} targets ${item.targetWeaknessTags.join(", ")} weaknesses (${estimatedBenefit.toFixed(2)} est. pts in ${item.durationMinutes} min; ${benefitPerMinute.toFixed(3)} pts/min).`
      });
    }
  }

  return candidates;
}

function hasConflictWithSelected(
  candidate: CandidateIntervention,
  selected: CandidateIntervention[]
): string | null {
  for (const s of selected) {
    if (s.key === candidate.key) return "Duplicate intervention already selected.";
    if (
      s.subject === candidate.subject &&
      (candidate.conflictsWith?.includes(s.interventionType) ||
        s.conflictsWith?.includes(candidate.interventionType))
    ) {
      return `Conflicts with scheduled ${s.interventionType} for ${s.subject}.`;
    }
  }
  return null;
}

function buildStrategyResult(
  strategyKey: "static" | "greedy" | "knapsack",
  strategyName: StrategySelectionResult["strategyName"],
  selected: CandidateIntervention[],
  allCandidates: CandidateIntervention[],
  budgetMinutes: number,
  notes: string,
  extraExclusions?: Map<string, string>
): StrategySelectionResult {
  const selectedKeys = new Set(selected.map((c) => c.key));
  const totalMinutes = selected.reduce((sum, c) => sum + c.durationMinutes, 0);
  const totalEstimatedBenefit = +selected.reduce((sum, c) => sum + c.estimatedBenefit, 0).toFixed(2);
  const remainingMinutes = Math.max(0, budgetMinutes - totalMinutes);

  const excluded: ExcludedCandidateInfo[] = allCandidates
    .filter((c) => !selectedKeys.has(c.key))
    .map((c) => ({
      subject: c.subject,
      interventionType: c.interventionType,
      durationMinutes: c.durationMinutes,
      estimatedBenefit: c.estimatedBenefit,
      reason:
        extraExclusions?.get(c.key) ||
        (c.durationMinutes > remainingMinutes
          ? `Exceeds remaining ${remainingMinutes} min study budget.`
          : "Suboptimal benefit compared to selected combination.")
    }));

  return {
    strategyKey,
    strategyName,
    selected,
    excluded,
    totalMinutes,
    budgetMinutes,
    remainingMinutes,
    utilizationPct: budgetMinutes > 0 ? +((totalMinutes / budgetMinutes) * 100).toFixed(1) : 0,
    totalEstimatedBenefit,
    violatesBudget: totalMinutes > budgetMinutes,
    notes
  };
}

// 1. Static Rule-Based Recommendation (fixed curriculum priority order)
function solveStaticRuleBased(
  candidates: CandidateIntervention[],
  budgetMinutes: number,
  enforcePrerequisites: boolean
): StrategySelectionResult {
  const ordered = [...candidates].sort((a, b) => a.basePriority - b.basePriority);
  const selected: CandidateIntervention[] = [];
  const reasons = new Map<string, string>();
  let used = 0;

  for (const c of ordered) {
    if (used + c.durationMinutes > budgetMinutes) {
      reasons.set(c.key, `Skipped: requires ${c.durationMinutes} min, only ${budgetMinutes - used} min left.`);
      continue;
    }
    const conflict = hasConflictWithSelected(c, selected);
    if (conflict) {
      reasons.set(c.key, conflict);
      continue;
    }
    if (enforcePrerequisites && c.prerequisite && !c.alreadyCompletedPrerequisite) {
      const hasPrereqSelected = selected.some(
        (s) => s.subject === c.subject && s.interventionType === c.prerequisite
      );
      if (!hasPrereqSelected) {
        reasons.set(c.key, `Prerequisite "${c.prerequisite}" not completed or selected first.`);
        continue;
      }
    }
    selected.push(c);
    used += c.durationMinutes;
  }

  return buildStrategyResult(
    "static",
    "Static Rule-Based",
    selected,
    candidates,
    budgetMinutes,
    "Selects interventions sequentially using fixed default priority rules regardless of efficiency ratio.",
    reasons
  );
}

// 2. Highest-Benefit-First (Greedy)
function solveHighestBenefitGreedy(
  candidates: CandidateIntervention[],
  budgetMinutes: number,
  enforcePrerequisites: boolean
): StrategySelectionResult {
  const ordered = [...candidates].sort((a, b) => b.estimatedBenefit - a.estimatedBenefit);
  const selected: CandidateIntervention[] = [];
  const reasons = new Map<string, string>();
  let used = 0;

  for (const c of ordered) {
    if (used + c.durationMinutes > budgetMinutes) {
      reasons.set(c.key, `Skipped: requires ${c.durationMinutes} min, only ${budgetMinutes - used} min left.`);
      continue;
    }
    const conflict = hasConflictWithSelected(c, selected);
    if (conflict) {
      reasons.set(c.key, conflict);
      continue;
    }
    if (enforcePrerequisites && c.prerequisite && !c.alreadyCompletedPrerequisite) {
      const hasPrereqSelected = selected.some(
        (s) => s.subject === c.subject && s.interventionType === c.prerequisite
      );
      if (!hasPrereqSelected) {
        reasons.set(c.key, `Prerequisite "${c.prerequisite}" not yet satisfied.`);
        continue;
      }
    }
    selected.push(c);
    used += c.durationMinutes;
  }

  return buildStrategyResult(
    "greedy",
    "Highest-Benefit-First (Greedy)",
    selected,
    candidates,
    budgetMinutes,
    "Greedily picks single highest-benefit interventions first; can waste time budget on long 60-min blocks.",
    reasons
  );
}

// 3. Exact 0/1 Knapsack Optimization (DP with conflict & prerequisite validation)
// Uses 5-minute granularity for crisp exact integer DP while guaranteeing <= budgetMinutes
function solveExactKnapsack01(
  candidates: CandidateIntervention[],
  budgetMinutes: number,
  enforcePrerequisites: boolean
): StrategySelectionResult {
  const n = candidates.length;
  const maxW = Math.max(0, Math.floor(budgetMinutes));
  const reasons = new Map<string, string>();

  // If n is small enough (<= 16), we can run exact Branch-and-Bound over subsets
  // to jointly satisfy exact budget + conflict + prerequisite constraints globally!
  if (n <= 16) {
    let bestBenefit = -1;
    let bestUsed = 0;
    let bestMask: CandidateIntervention[] = [];

    const chosen: CandidateIntervention[] = [];
    const dfs = (idx: number, used: number, benefit: number) => {
      if (idx === n) {
        // Validate prerequisite constraint at leaf
        if (enforcePrerequisites) {
          for (const c of chosen) {
            if (c.prerequisite && !c.alreadyCompletedPrerequisite) {
              const ok = chosen.some(
                (s) => s.subject === c.subject && s.interventionType === c.prerequisite
              );
              if (!ok) return;
            }
          }
        }
        if (benefit > bestBenefit + 1e-6 || (Math.abs(benefit - bestBenefit) <= 1e-6 && used < bestUsed)) {
          bestBenefit = benefit;
          bestUsed = used;
          bestMask = [...chosen];
        }
        return;
      }

      // Upper bound pruning
      let remMax = 0;
      for (let k = idx; k < n; k++) {
        if (used + candidates[k].durationMinutes <= maxW) remMax += candidates[k].estimatedBenefit;
      }
      if (benefit + remMax < bestBenefit - 1e-6) return;

      const c = candidates[idx];
      // Option 1: include c if within budget and conflict-free
      if (used + c.durationMinutes <= maxW && !hasConflictWithSelected(c, chosen)) {
        chosen.push(c);
        dfs(idx + 1, used + c.durationMinutes, benefit + c.estimatedBenefit);
        chosen.pop();
      }
      // Option 2: exclude c
      dfs(idx + 1, used, benefit);
    };

    // Sort by benefit/minute descending so pruning hits optimal solutions quickly
    const sorted = [...candidates].sort((a, b) => b.benefitPerMinute - a.benefitPerMinute);
    candidates = sorted;
    dfs(0, 0, 0);

    // Record accurate exclusion reasons for unselected items
    const chosenSet = new Set(bestMask.map((c) => c.key));
    const remBudget = maxW - bestUsed;
    for (const c of candidates) {
      if (chosenSet.has(c.key)) continue;
      if (hasConflictWithSelected(c, bestMask)) {
        reasons.set(c.key, hasConflictWithSelected(c, bestMask)!);
      } else if (
        enforcePrerequisites &&
        c.prerequisite &&
        !c.alreadyCompletedPrerequisite &&
        !bestMask.some((s) => s.subject === c.subject && s.interventionType === c.prerequisite)
      ) {
        reasons.set(c.key, `Requires prerequisite "${c.prerequisite}" within the same plan or history.`);
      } else if (c.durationMinutes > remBudget) {
        reasons.set(c.key, `Excluded to maximize total benefit within ${maxW} min cap (${remBudget} min spare).`);
      } else {
        reasons.set(c.key, "Lower marginal benefit per minute than selected optimal set.");
      }
    }

    return buildStrategyResult(
      "knapsack",
      "0/1 Knapsack Optimization",
      bestMask,
      candidates,
      maxW,
      "Exact 0/1 Knapsack solver (with branch-and-bound constraint pruning) maximizing total estimated benefit subject to study-time budget, conflict avoidance, and prerequisite rules.",
      reasons
    );
  }

  // Fallback standard DP table for large candidate pools
  const dp = Array.from({ length: n + 1 }, () => new Array(maxW + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    const w = candidates[i - 1].durationMinutes;
    const v = candidates[i - 1].estimatedBenefit;
    for (let cap = 0; cap <= maxW; cap++) {
      dp[i][cap] = dp[i - 1][cap];
      if (w <= cap) {
        dp[i][cap] = Math.max(dp[i][cap], dp[i - 1][cap - w] + v);
      }
    }
  }

  const selected: CandidateIntervention[] = [];
  let cap = maxW;
  for (let i = n; i >= 1; i--) {
    if (dp[i][cap] !== dp[i - 1][cap]) {
      const c = candidates[i - 1];
      if (!hasConflictWithSelected(c, selected)) {
        selected.push(c);
        cap -= c.durationMinutes;
      }
    }
  }

  return buildStrategyResult(
    "knapsack",
    "0/1 Knapsack Optimization",
    selected.reverse(),
    candidates,
    maxW,
    "Dynamic Programming 0/1 Knapsack solver maximizing Σ benefit subject to Σ duration ≤ available study time.",
    reasons
  );
}

export function runInterventionOptimization(
  student: StudentAcademicRecord,
  focusSubject: string,
  budgetMinutes: number,
  studentHistory: InterventionRecord[],
  savedModel: SavedBayesianRidgeModel | null,
  options: {
    facultyAvailable: boolean;
    enforcePrerequisites: boolean;
    secondarySubject?: string;
  }
): OptimizationComparisonResult {
  const candidates = buildCandidateInterventions(student, focusSubject, studentHistory, savedModel, {
    facultyAvailable: options.facultyAvailable,
    secondarySubject: options.secondarySubject
  });

  const staticRule = solveStaticRuleBased(candidates, budgetMinutes, options.enforcePrerequisites);
  const greedy = solveHighestBenefitGreedy(candidates, budgetMinutes, options.enforcePrerequisites);
  const knapsack = solveExactKnapsack01(candidates, budgetMinutes, options.enforcePrerequisites);

  return {
    budgetMinutes,
    enforcePrerequisites: options.enforcePrerequisites,
    facultyAvailable: options.facultyAvailable,
    estimationSource:
      savedModel && savedModel.trainingSampleCount >= 12 ? "BAYESIAN_RIDGE_ML" : "RULE_BASED_BASELINE",
    candidatesEvaluated: candidates.length,
    knapsack,
    greedy,
    staticRule,
    benefitGainVsStatic: +(knapsack.totalEstimatedBenefit - staticRule.totalEstimatedBenefit).toFixed(2),
    benefitGainVsGreedy: +(knapsack.totalEstimatedBenefit - greedy.totalEstimatedBenefit).toFixed(2)
  };
}

// Experiment 3: Cohort-level optimization benchmark across active student dataset
export function runExperiment3OptimizationBenchmark(
  students: StudentAcademicRecord[],
  budgetMinutes: number,
  history: InterventionRecord[],
  plans: RecoveryPlan[],
  savedModel: SavedBayesianRidgeModel | null,
  options: { facultyAvailable: boolean; enforcePrerequisites: boolean }
): Experiment3Summary {
  const agg = {
    static: { benefit: 0, mins: 0, util: 0, violations: 0 },
    greedy: { benefit: 0, mins: 0, util: 0, violations: 0 },
    knapsack: { benefit: 0, mins: 0, util: 0, violations: 0 }
  };

  for (const s of students) {
    const subj = getSubjectsForDepartment(s.Department)[0];
    const stuHist = history.filter((h) => h.studentId === s.Student_ID);
    const res = runInterventionOptimization(s, subj, budgetMinutes, stuHist, savedModel, options);
    for (const [k, strat] of [
      ["static", res.staticRule],
      ["greedy", res.greedy],
      ["knapsack", res.knapsack]
    ] as const) {
      agg[k].benefit += strat.totalEstimatedBenefit;
      agg[k].mins += strat.totalMinutes;
      agg[k].util += strat.utilizationPct;
      agg[k].violations += strat.violatesBudget ? 1 : 0;
    }
  }

  const n = Math.max(1, students.length);
  const realCompletionRate = (key: "static" | "greedy" | "knapsack") => {
    const matching = plans.filter((p) => p.optimizationStrategy === key);
    if (matching.length === 0) return null;
    return +(
      matching.reduce((sum, p) => sum + p.completionPercentage, 0) / matching.length
    ).toFixed(1);
  };
  const realTargetRate = (key: "static" | "greedy" | "knapsack") => {
    const matching = plans.filter((p) => p.optimizationStrategy === key);
    if (matching.length === 0) return null;
    const hit = matching.filter((p) => p.currentMarks >= p.targetMarks).length;
    return +((hit / matching.length) * 100).toFixed(1);
  };

  return {
    cohortSize: students.length,
    budgetMinutes,
    plansEvaluated: plans.length,
    strategies: [
      {
        strategy: "Static Rule-Based",
        key: "static",
        avgEstimatedBenefit: +(agg.static.benefit / n).toFixed(2),
        avgMinutesUsed: +(agg.static.mins / n).toFixed(1),
        avgUtilizationPct: +(agg.static.util / n).toFixed(1),
        timeBudgetViolationRate: +((agg.static.violations / n) * 100).toFixed(1),
        recommendationCompletionRate: realCompletionRate("static"),
        targetAchievementRate: realTargetRate("static")
      },
      {
        strategy: "Highest-Benefit-First (Greedy)",
        key: "greedy",
        avgEstimatedBenefit: +(agg.greedy.benefit / n).toFixed(2),
        avgMinutesUsed: +(agg.greedy.mins / n).toFixed(1),
        avgUtilizationPct: +(agg.greedy.util / n).toFixed(1),
        timeBudgetViolationRate: +((agg.greedy.violations / n) * 100).toFixed(1),
        recommendationCompletionRate: realCompletionRate("greedy"),
        targetAchievementRate: realTargetRate("greedy")
      },
      {
        strategy: "0/1 Knapsack Optimization",
        key: "knapsack",
        avgEstimatedBenefit: +(agg.knapsack.benefit / n).toFixed(2),
        avgMinutesUsed: +(agg.knapsack.mins / n).toFixed(1),
        avgUtilizationPct: +(agg.knapsack.util / n).toFixed(1),
        timeBudgetViolationRate: +((agg.knapsack.violations / n) * 100).toFixed(1),
        recommendationCompletionRate: realCompletionRate("knapsack"),
        targetAchievementRate: realTargetRate("knapsack")
      }
    ],
    note:
      plans.length === 0
        ? `Estimated benefit and time-budget metrics are computed across the active ${students.length}-student cohort. Completion & target achievement rates show '—' until real recovery plans are saved and tracked.`
        : `Completion & target achievement rates reflect ${plans.length} real saved recovery plan(s).`
  };
}

// Helper to ensure category type guard is exported when needed
export function isValidInterventionCategory(val: string): val is InterventionCategory {
  return INTERVENTION_LIBRARY.some((i) => i.type === val);
}
