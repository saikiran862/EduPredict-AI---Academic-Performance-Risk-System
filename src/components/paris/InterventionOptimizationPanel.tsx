import React, { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { StudentAcademicRecord } from "../../data/studentsDataset";
import {
  FacultyAvailabilityConfig,
  InterventionRecord,
  SavedBayesianRidgeModel,
  getSubjectsForDepartment
} from "../../utils/parisTypes";
import { runInterventionOptimization } from "../../utils/parisOptimizer";
import { CheckCircle2, Info, SlidersHorizontal, XCircle } from "lucide-react";

interface InterventionOptimizationPanelProps {
  isFaculty: boolean;
  dataset: StudentAcademicRecord[];
  activeStudent: StudentAcademicRecord;
  onChangeActiveStudent?: (studentId: string) => void;
  history: InterventionRecord[];
  savedModel: SavedBayesianRidgeModel | null;
  availability: FacultyAvailabilityConfig;
}

export const InterventionOptimizationPanel: React.FC<InterventionOptimizationPanelProps> = ({
  isFaculty,
  dataset,
  activeStudent,
  onChangeActiveStudent,
  history,
  savedModel,
  availability
}) => {
  const subjects = useMemo(
    () => getSubjectsForDepartment(activeStudent.Department),
    [activeStudent.Department]
  );

  const [budgetMinutes, setBudgetMinutes] = useState<number>(120);
  const [primarySubject, setPrimarySubject] = useState<string>(subjects[0] || "Core Subject");
  const [secondarySubject, setSecondarySubject] = useState<string>(subjects[1] || "");
  const [facultyAvailable, setFacultyAvailable] = useState<boolean>(availability.facultyAvailable);
  const [enforcePrereqs, setEnforcePrereqs] = useState<boolean>(availability.enforcePrerequisites);

  React.useEffect(() => {
    const subs = getSubjectsForDepartment(activeStudent.Department);
    setPrimarySubject(subs[0] || "Core Subject");
    setSecondarySubject(subs[1] || "");
  }, [activeStudent.Student_ID, activeStudent.Department]);

  const studentHistory = useMemo(
    () => history.filter((h) => h.studentId === activeStudent.Student_ID),
    [history, activeStudent.Student_ID]
  );

  const result = useMemo(
    () =>
      runInterventionOptimization(
        activeStudent,
        primarySubject,
        budgetMinutes,
        studentHistory,
        savedModel,
        {
          facultyAvailable,
          enforcePrerequisites: enforcePrereqs,
          secondarySubject: secondarySubject || undefined
        }
      ),
    [
      activeStudent,
      primarySubject,
      secondarySubject,
      budgetMinutes,
      studentHistory,
      savedModel,
      facultyAvailable,
      enforcePrereqs
    ]
  );

  const chartData = [
    {
      strategy: "Static Rule-Based",
      estimatedBenefit: result.staticRule.totalEstimatedBenefit,
      minutesUsed: result.staticRule.totalMinutes,
      budget: result.budgetMinutes
    },
    {
      strategy: "Greedy (Max Benefit)",
      estimatedBenefit: result.greedy.totalEstimatedBenefit,
      minutesUsed: result.greedy.totalMinutes,
      budget: result.budgetMinutes
    },
    {
      strategy: "0/1 Knapsack (Proposed)",
      estimatedBenefit: result.knapsack.totalEstimatedBenefit,
      minutesUsed: result.knapsack.totalMinutes,
      budget: result.budgetMinutes
    }
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                0/1 Knapsack Intervention Optimization Engine
              </h2>
              <p className="text-[11px] text-slate-500">
                Maximize Σ b<sub>i</sub>·x<sub>i</sub> subject to Σ d<sub>i</sub>·x<sub>i</sub> ≤{" "}
                {budgetMinutes} min, x<sub>i</sub> ∈ &#123;0, 1&#125;, no duplicates/conflicts, and optional prerequisite enforcement.
              </p>
            </div>
          </div>

          <span
            className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border uppercase self-start ${
              result.estimationSource === "BAYESIAN_RIDGE_ML"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {result.estimationSource === "BAYESIAN_RIDGE_ML"
              ? "Bayesian Ridge ML"
              : "Heuristic Baseline (N < 12)"}
          </span>
        </div>

        {/* Solver Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {isFaculty && onChangeActiveStudent && (
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Student
              </label>
              <select
                value={activeStudent.Student_ID}
                onChange={(e) => onChangeActiveStudent(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              >
                {dataset.map((s) => (
                  <option key={s.Student_ID} value={s.Student_ID}>
                    {s.Student_ID} — {s.Name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Primary Subject
            </label>
            <select
              value={primarySubject}
              onChange={(e) => setPrimarySubject(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Secondary Subject
            </label>
            <select
              value={secondarySubject}
              onChange={(e) => setSecondarySubject(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              <option value="">Single subject only</option>
              {subjects
                .filter((s) => s !== primarySubject)
                .map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Time Budget: <span className="font-mono text-indigo-700">{budgetMinutes} min</span>
            </label>
            <input
              type="range"
              min={30}
              max={240}
              step={15}
              value={budgetMinutes}
              onChange={(e) => setBudgetMinutes(Number(e.target.value))}
              className="w-full accent-indigo-600 mt-1.5"
            />
          </div>

          <div className="flex flex-col justify-center gap-1.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={facultyAvailable}
                onChange={(e) => setFacultyAvailable(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Faculty slots open</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={enforcePrereqs}
                onChange={(e) => setEnforcePrereqs(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Enforce prerequisites</span>
            </label>
          </div>
        </div>
      </div>

      {/* 3-Way Comparison KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[result.staticRule, result.greedy, result.knapsack].map((strat) => {
          const isBest = strat.strategyKey === "knapsack";
          return (
            <div
              key={strat.strategyKey}
              className={`rounded-2xl p-5 border shadow-xs ${
                isBest
                  ? "bg-indigo-50/50 border-indigo-300 ring-1 ring-indigo-200"
                  : "bg-white border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-900">{strat.strategyName}</span>
                {isBest && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-600 text-white uppercase">
                    Optimal
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-2xl font-extrabold font-mono text-slate-900 tabular-nums">
                  +{strat.totalEstimatedBenefit.toFixed(2)}
                </span>
                <span className="text-xs text-slate-500">est. pts*</span>
              </div>
              <div className="text-xs font-mono text-slate-600 mb-2">
                {strat.totalMinutes} / {strat.budgetMinutes} min ({strat.utilizationPct}% used) ·{" "}
                {strat.violatesBudget ? (
                  <span className="text-rose-600 font-bold">VIOLATION</span>
                ) : (
                  <span className="text-emerald-700 font-semibold">0 violations</span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">{strat.notes}</p>
              {isBest && (result.benefitGainVsStatic > 0 || result.benefitGainVsGreedy > 0) && (
                <div className="mt-2 pt-2 border-t border-indigo-200/70 text-[11px] font-semibold text-indigo-800">
                  Gain vs Static: +{result.benefitGainVsStatic.toFixed(2)} · vs Greedy: +
                  {result.benefitGainVsGreedy.toFixed(2)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Comparison Bar Chart */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
          Strategy Comparison: Estimated Benefit vs. Time Allocated
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="strategy" tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#475569" }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                yAxisId="left"
                dataKey="estimatedBenefit"
                name="Estimated Benefit (pts)"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                yAxisId="right"
                dataKey="minutesUsed"
                name="Time Allocated (min)"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Selected vs Excluded Rationale Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
              Selected by 0/1 Knapsack ({result.knapsack.selected.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {result.knapsack.selected.map((c) => (
              <div key={c.key} className="p-4 text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-900">
                    {c.interventionType}{" "}
                    <span className="font-normal text-slate-500">· {c.subject}</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-700">
                    {c.durationMinutes}m | +{c.estimatedBenefit.toFixed(2)} pts
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">{c.rationale}</p>
              </div>
            ))}
            {result.knapsack.selected.length === 0 && (
              <p className="p-6 text-xs text-slate-500 text-center">No feasible items selected.</p>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
            <XCircle className="w-4 h-4 text-slate-500" />
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Excluded Candidates ({result.knapsack.excluded.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {result.knapsack.excluded.map((e, idx) => (
              <div key={`${e.subject}-${e.interventionType}-${idx}`} className="p-4 text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-slate-700">
                    {e.interventionType}{" "}
                    <span className="font-normal text-slate-500">· {e.subject}</span>
                  </span>
                  <span className="font-mono text-slate-500">
                    {e.durationMinutes}m | +{e.estimatedBenefit.toFixed(2)} pts
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{e.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-2 text-[11px] text-slate-600">
        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <span>
          *Estimated intervention benefits are associational model outputs (or transparent rule-based heuristic scores when historical outcome data is insufficient) — never guaranteed causal improvements.
        </span>
      </div>
    </div>
  );
};
