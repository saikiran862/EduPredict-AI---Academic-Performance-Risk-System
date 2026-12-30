import React, { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { AuthUser } from "../../utils/authService";
import { StudentAcademicRecord } from "../../data/studentsDataset";
import {
  InterventionOutcome,
  InterventionRecord,
  MIN_DISTINCT_STUDENTS,
  MIN_TRAINING_SAMPLES,
  RecoveryPlan,
  SavedBayesianRidgeModel
} from "../../utils/parisTypes";
import {
  getTrainingEligibility,
  runExperiment1AcademicBenchmark,
  trainInterventionResponseModels
} from "../../utils/parisMLEngine";
import { runExperiment3OptimizationBenchmark } from "../../utils/parisOptimizer";
import { saveResponseModel } from "../../utils/parisStorage";
import { AlertTriangle, BarChart3, CheckCircle2, Info, RefreshCw, TrendingUp } from "lucide-react";

interface ParisAnalyticsPanelProps {
  mode: "progress" | "research";
  currentUser: AuthUser;
  dataset: StudentAcademicRecord[];
  history: InterventionRecord[];
  outcomes: InterventionOutcome[];
  plans: RecoveryPlan[];
  savedModel: SavedBayesianRidgeModel | null;
  onModelUpdated: (model: SavedBayesianRidgeModel | null) => void;
}

export const ParisAnalyticsPanel: React.FC<ParisAnalyticsPanelProps> = ({
  mode,
  currentUser,
  dataset,
  history,
  outcomes,
  plans,
  savedModel,
  onModelUpdated
}) => {
  const isFaculty = currentUser.role === "FACULTY";
  const [cohortBudget, setCohortBudget] = useState<number>(120);
  const [trainMsg, setTrainMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const eligibility = useMemo(() => getTrainingEligibility(history), [history]);

  // Experiment 1: Real 5-fold CV on active student dataset
  const experiment1 = useMemo(
    () => (mode === "research" && isFaculty ? runExperiment1AcademicBenchmark(dataset) : null),
    [mode, isFaculty, dataset]
  );

  // Experiment 3: Real cohort comparison across active student dataset
  const experiment3 = useMemo(
    () =>
      mode === "research" && isFaculty
        ? runExperiment3OptimizationBenchmark(dataset, cohortBudget, history, plans, savedModel, {
            facultyAvailable: true,
            enforcePrerequisites: true
          })
        : null,
    [mode, isFaculty, dataset, cohortBudget, history, plans, savedModel]
  );

  const handleTrainModel = () => {
    const res = trainInterventionResponseModels(history, dataset);
    if (res.success && res.model) {
      saveResponseModel(res.model);
      onModelUpdated(res.model);
      setTrainMsg({
        type: "success",
        text: `Trained Bayesian Ridge, Linear Regression, and Random Forest on ${res.model.trainingSampleCount} verified outcome records.`
      });
    } else {
      setTrainMsg({
        type: "error",
        text: res.reason || "Insufficient data to train ML response model."
      });
    }
    setTimeout(() => setTrainMsg(null), 6000);
  };

  // Progress Charts Data (strictly from real records)
  const beforeAfterData = useMemo(
    () =>
      outcomes.slice(0, 12).map((o) => ({
        label: `${o.subject.split(" ")[0]} (${o.assessmentDate.slice(5)})`,
        before: o.previousAssessment,
        after: o.subsequentAssessment,
        observedChange: o.observedMarkChange
      })),
    [outcomes]
  );

  const subjectEffectivenessData = useMemo(() => {
    const map = new Map<string, { subject: string; sumDelta: number; count: number }>();
    for (const o of outcomes) {
      const cur = map.get(o.subject) || { subject: o.subject, sumDelta: 0, count: 0 };
      cur.sumDelta += o.observedMarkChange;
      cur.count += 1;
      map.set(o.subject, cur);
    }
    return Array.from(map.values()).map((v) => ({
      subject: v.subject.length > 18 ? v.subject.slice(0, 16) + "…" : v.subject,
      avgObservedDelta: +(v.sumDelta / v.count).toFixed(2),
      count: v.count
    }));
  }, [outcomes]);

  const timeComparisonData = useMemo(
    () =>
      plans.slice(0, 8).map((p) => ({
        plan: p.generatedDate.slice(5, 10),
        available: p.availableStudyMinutes,
        allocated: p.totalAllocatedMinutes
      })),
    [plans]
  );

  const predictedVsObservedData = useMemo(
    () =>
      outcomes
        .filter((o) => o.predictedDelta !== null && o.predictedDelta !== undefined)
        .map((o) => ({
          date: o.assessmentDate.slice(5),
          estimated: o.predictedDelta as number,
          observed: o.observedMarkChange
        })),
    [outcomes]
  );

  const avgCompletionPct = useMemo(() => {
    if (history.length === 0) return null;
    const completed = history.filter((h) => h.completionStatus === "Completed").length;
    return Math.round((completed / history.length) * 100);
  }, [history]);

  // EXPERIMENT 4: Completion status vs average observed ΔM
  const experiment4Data = useMemo(() => {
    const groups = new Map<string, { status: string; sum: number; count: number }>();
    for (const o of outcomes) {
      const key = o.completionStatus;
      const g = groups.get(key) || { status: key, sum: 0, count: 0 };
      g.sum += o.observedMarkChange;
      g.count += 1;
      groups.set(key, g);
    }
    return Array.from(groups.values()).map((g) => ({
      status: g.status,
      avgObservedChange: +(g.sum / g.count).toFixed(2),
      count: g.count
    }));
  }, [outcomes]);

  if (mode === "progress") {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Completion Rate
            </span>
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {avgCompletionPct !== null ? `${avgCompletionPct}%` : "—"}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              {history.length} logged intervention(s)
            </span>
          </div>
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Verified Outcomes
            </span>
            <span className="text-2xl font-bold font-mono text-emerald-700 tabular-nums">
              {outcomes.length}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Pre/post paired marks</span>
          </div>
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Saved Recovery Plans
            </span>
            <span className="text-2xl font-bold font-mono text-indigo-700 tabular-nums">
              {plans.length}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Active &amp; historical</span>
          </div>
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Avg Observed ΔM
            </span>
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {outcomes.length > 0
                ? `${
                    outcomes.reduce((a, b) => a + b.observedMarkChange, 0) / outcomes.length >= 0
                      ? "+"
                      : ""
                  }${(
                    outcomes.reduce((a, b) => a + b.observedMarkChange, 0) / outcomes.length
                  ).toFixed(2)}`
                : "—"}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Actual measured change</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Before vs After Performance */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Before vs. After Intervention Marks (Actual Measured)
            </h3>
            {beforeAfterData.length === 0 ? (
              <EmptyChartNotice message="Record at least one subsequent assessment outcome to visualize before vs. after performance." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={beforeAfterData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="before" name="Previous Marks" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="after" name="Subsequent Marks" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Available vs Allocated Study Time */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Available Study Time vs. Allocated Plan Time (Minutes)
            </h3>
            {timeComparisonData.length === 0 ? (
              <EmptyChartNotice message="Save a recovery plan to track daily available study time against allocated intervention time." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="plan" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="available" name="Available Budget (m)" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="allocated" name="Allocated Plan (m)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Subject-wise Observed Effectiveness */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Subject-Wise Observed Mark Change (Avg ΔM)
            </h3>
            {subjectEffectivenessData.length === 0 ? (
              <EmptyChartNotice message="No subject-level outcomes recorded yet. Zero fabricated data displayed." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectEffectivenessData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="subject" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="avgObservedDelta" name="Avg Observed ΔM" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Predicted vs Observed Improvement */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Recovery Trajectory &amp; Estimated vs. Observed ΔM
            </h3>
            {predictedVsObservedData.length === 0 ? (
              <EmptyChartNotice message="Pair estimated deltas with recorded subsequent assessment outcomes to compare estimated vs. actual values." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={predictedVsObservedData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line type="monotone" dataKey="estimated" name="Estimated ΔM" stroke="#6366f1" strokeDasharray="4 4" strokeWidth={2} />
                    <Line type="monotone" dataKey="observed" name="Actual Observed ΔM" stroke="#10b981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // RESEARCH ANALYTICS & EXPERIMENTATION (Faculty View)
  if (!isFaculty) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-600">
        Research experimentation benchmarks (Experiments 1–4) are restricted to authorized faculty accounts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Model Training & Retraining Status Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-600" />
              Module B: Bayesian Ridge Response Model Training &amp; Retraining
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Trains exclusively on real recorded pre/post assessment outcomes (no <code className="font-mono">studentId</code> feature, no future leakage).
            </p>
          </div>
          <button
            onClick={handleTrainModel}
            disabled={!eligibility.isReady}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {savedModel ? "Retrain Response Models" : "Train Response Models"}
          </button>
        </div>

        {trainMsg && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              trainMsg.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {trainMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{trainMsg.text}</span>
          </div>
        )}

        {!eligibility.isReady && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Insufficient Intervention History for ML Training
            </div>
            <p>
              Currently available: <strong>{eligibility.sampleCount}</strong> of{" "}
              <strong>{MIN_TRAINING_SAMPLES}</strong> required paired pre/post records across{" "}
              <strong>{eligibility.distinctStudentCount}</strong> of{" "}
              <strong>{MIN_DISTINCT_STUDENTS}</strong> distinct students. Missing{" "}
              <strong>{eligibility.missingRecords}</strong> outcome record(s) and{" "}
              <strong>{eligibility.missingStudents}</strong> distinct student(s). The system uses a transparent rule-based heuristic baseline until sufficient real outcomes are collected.
            </p>
          </div>
        )}
      </div>

      {/* EXPERIMENT 1: Academic Prediction (XGBoost-style vs RF vs Linear Regression) */}
      {experiment1 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                Experiment 1: Academic Performance &amp; Risk Prediction (N = {experiment1.sampleCount})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{experiment1.targetDescription}</p>
            </div>
            <span className="text-[10px] font-mono px-2 py-1 rounded bg-slate-100 text-slate-600">
              {experiment1.folds}-Fold Student-Grouped CV
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Model</th>
                  <th className="py-2.5 px-4 text-right">MAE ↓</th>
                  <th className="py-2.5 px-4 text-right">RMSE ↓</th>
                  <th className="py-2.5 px-4 text-right">R² ↑</th>
                  <th className="py-2.5 px-4 text-right">Precision</th>
                  <th className="py-2.5 px-4 text-right">Recall</th>
                  <th className="py-2.5 px-4 text-right">F1-Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {experiment1.rows.map((r) => (
                  <tr key={r.modelName} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-sans font-semibold text-slate-900">{r.modelName}</td>
                    <td className="py-2.5 px-4 text-right">{r.mae.toFixed(3)}</td>
                    <td className="py-2.5 px-4 text-right">{r.rmse.toFixed(3)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-indigo-700">{r.r2.toFixed(3)}</td>
                    <td className="py-2.5 px-4 text-right">{r.precision.toFixed(3)}</td>
                    <td className="py-2.5 px-4 text-right">{r.recall.toFixed(3)}</td>
                    <td className="py-2.5 px-4 text-right">{r.f1Score.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">{experiment1.validationNote}</p>
        </div>
      )}

      {/* EXPERIMENT 2: Intervention Response Estimation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
          Experiment 2: Bayesian Ridge vs. Linear Regression vs. Random Forest (Response ΔM)
        </h3>
        {!savedModel ? (
          <EmptyChartNotice message="Not yet trained — requires real paired pre/post outcome records (minimum 12 records across 3 students). No accuracy metrics are fabricated." />
        ) : (
          <div className="space-y-3">
            <div className="text-[11px] text-slate-600">
              Trained on <strong>{savedModel.trainingSampleCount}</strong> real records across{" "}
              <strong>{savedModel.distinctStudentCount}</strong> students · Method:{" "}
              <span className="font-mono">{savedModel.cvMetrics.validationMethod}</span> · α={savedModel.alpha}, β={savedModel.beta}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Model</th>
                    <th className="py-2.5 px-4 text-right">MAE ↓</th>
                    <th className="py-2.5 px-4 text-right">RMSE ↓</th>
                    <th className="py-2.5 px-4 text-right">R²</th>
                    <th className="py-2.5 px-4 text-right">95% Interval Coverage (PICP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {[
                    { name: "Bayesian Ridge Regression", m: savedModel.comparison.bayesianRidge },
                    { name: "Linear Regression", m: savedModel.comparison.linearRegression },
                    { name: "Random Forest Regressor", m: savedModel.comparison.randomForest }
                  ].map((row) => (
                    <tr key={row.name}>
                      <td className="py-2.5 px-4 font-sans font-semibold text-slate-900">{row.name}</td>
                      <td className="py-2.5 px-4 text-right">{row.m.mae.toFixed(3)}</td>
                      <td className="py-2.5 px-4 text-right">{row.m.rmse.toFixed(3)}</td>
                      <td className="py-2.5 px-4 text-right">{row.m.r2.toFixed(3)}</td>
                      <td className="py-2.5 px-4 text-right">
                        {row.name.includes("Bayesian")
                          ? `${(row.m.picp95 * 100).toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* EXPERIMENT 3: Optimization Comparison Across Active Student Cohort */}
      {experiment3 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Experiment 3: Static vs. Greedy vs. 0/1 Knapsack (Cohort N = {experiment3.cohortSize})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{experiment3.note}</p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600 font-semibold">Budget:</span>
              <select
                value={cohortBudget}
                onChange={(e) => setCohortBudget(Number(e.target.value))}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs"
              >
                <option value={60}>60 min</option>
                <option value={90}>90 min</option>
                <option value={120}>120 min</option>
                <option value={150}>150 min</option>
                <option value={180}>180 min</option>
              </select>
            </div>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={experiment3.strategies}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="strategy" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="avgEstimatedBenefit" name="Avg Est. Benefit (pts)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgUtilizationPct" name="Avg Budget Utilization (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Strategy</th>
                  <th className="py-2.5 px-4 text-right">Avg Benefit</th>
                  <th className="py-2.5 px-4 text-right">Avg Time Used</th>
                  <th className="py-2.5 px-4 text-right">Utilization</th>
                  <th className="py-2.5 px-4 text-right">Violation Rate</th>
                  <th className="py-2.5 px-4 text-right">Completion Rate</th>
                  <th className="py-2.5 px-4 text-right">Target Achieved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {experiment3.strategies.map((s) => (
                  <tr key={s.key} className={s.key === "knapsack" ? "bg-indigo-50/40" : ""}>
                    <td className="py-2.5 px-4 font-sans font-semibold text-slate-900">{s.strategy}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-indigo-700">
                      +{s.avgEstimatedBenefit.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right">{s.avgMinutesUsed.toFixed(1)}m</td>
                    <td className="py-2.5 px-4 text-right">{s.avgUtilizationPct.toFixed(1)}%</td>
                    <td className="py-2.5 px-4 text-right">{s.timeBudgetViolationRate.toFixed(1)}%</td>
                    <td className="py-2.5 px-4 text-right">
                      {s.recommendationCompletionRate !== null
                        ? `${s.recommendationCompletionRate}%`
                        : "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {s.targetAchievementRate !== null ? `${s.targetAchievementRate}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EXPERIMENT 4: Intervention Completion vs Observed Outcomes */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
          Experiment 4: Intervention Completion Status vs. Subsequent Observed Outcomes
        </h3>
        {experiment4Data.length === 0 ? (
          <EmptyChartNotice message="Record real post-intervention assessment outcomes to compare completed vs. incomplete intervention groups (associational only, not causal)." />
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={experiment4Data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="avgObservedChange" name="Avg Observed ΔM (pts)" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-2 text-[11px] text-slate-600">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Research Integrity Note: Observed score differences between completed and incomplete interventions reflect observational associations and must not be interpreted as proven causal treatment effects.
          </span>
        </div>
      </div>
    </div>
  );
};

const EmptyChartNotice: React.FC<{ message: string }> = ({ message }) => (
  <div className="h-44 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center p-6 text-center text-xs text-slate-500">
    {message}
  </div>
);
