import React, { useMemo, useState } from "react";
import { AuthUser } from "../../utils/authService";
import { StudentAcademicRecord } from "../../data/studentsDataset";
import { predictFuturePerformance } from "../../utils/mlEngine";
import {
  FacultyAvailabilityConfig,
  InterventionRecord,
  InterventionStatus,
  RecoveryPlan,
  RecoveryPlanItem,
  SavedBayesianRidgeModel,
  getSubjectsForDepartment
} from "../../utils/parisTypes";
import {
  deriveWeakAcademicAreas,
  runInterventionOptimization
} from "../../utils/parisOptimizer";
import {
  reviewRecoveryPlanFaculty,
  saveRecoveryPlan,
  updateRecoveryPlanItemStudent
} from "../../utils/parisStorage";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
  ThumbsDown,
  ThumbsUp,
  XCircle
} from "lucide-react";

interface RecoveryPlannerPanelProps {
  currentUser: AuthUser;
  dataset: StudentAcademicRecord[];
  activeStudent: StudentAcademicRecord;
  onChangeActiveStudent?: (studentId: string) => void;
  history: InterventionRecord[];
  plans: RecoveryPlan[];
  savedModel: SavedBayesianRidgeModel | null;
  availability: FacultyAvailabilityConfig;
  onRefresh: () => void;
}

export const RecoveryPlannerPanel: React.FC<RecoveryPlannerPanelProps> = ({
  currentUser,
  dataset,
  activeStudent,
  onChangeActiveStudent,
  history,
  plans,
  savedModel,
  availability,
  onRefresh
}) => {
  const isFaculty = currentUser.role === "FACULTY";
  const subjects = useMemo(
    () => getSubjectsForDepartment(activeStudent.Department),
    [activeStudent.Department]
  );

  // Reuse existing prediction module (no duplication!)
  const existingPred = useMemo(
    () => predictFuturePerformance(activeStudent, dataset),
    [activeStudent, dataset]
  );

  const currentMarks = +(activeStudent.GPA_10 * 10).toFixed(1);
  const predictedMarks = existingPred.withoutInterventionPct;

  const [targetMarks, setTargetMarks] = useState<number>(+(activeStudent.Target_GPA * 10).toFixed(1));
  const [availableMinutes, setAvailableMinutes] = useState<number>(120);
  const [primarySubject, setPrimarySubject] = useState<string>(subjects[0] || "Core Subject");
  const [secondarySubject, setSecondarySubject] = useState<string>("");
  const [facultyAvailable, setFacultyAvailable] = useState<boolean>(availability.facultyAvailable);
  const [enforcePrereqs, setEnforcePrereqs] = useState<boolean>(availability.enforcePrerequisites);
  const [strategyChoice, setStrategyChoice] = useState<"knapsack" | "greedy" | "static">("knapsack");

  // Sync subject & target when student changes
  React.useEffect(() => {
    setTargetMarks(+(activeStudent.Target_GPA * 10).toFixed(1));
    const subs = getSubjectsForDepartment(activeStudent.Department);
    setPrimarySubject(subs[0] || "Core Subject");
    setSecondarySubject("");
  }, [activeStudent.Student_ID, activeStudent.Target_GPA, activeStudent.Department]);

  const studentHistory = useMemo(
    () => history.filter((h) => h.studentId === activeStudent.Student_ID),
    [history, activeStudent.Student_ID]
  );
  const studentPlans = useMemo(
    () => plans.filter((p) => p.studentId === activeStudent.Student_ID),
    [plans, activeStudent.Student_ID]
  );

  const weakAreas = useMemo(() => deriveWeakAcademicAreas(activeStudent), [activeStudent]);
  const targetGap = +(Math.max(0, targetMarks - predictedMarks)).toFixed(1);

  const optimization = useMemo(
    () =>
      runInterventionOptimization(
        activeStudent,
        primarySubject,
        availableMinutes,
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
      availableMinutes,
      studentHistory,
      savedModel,
      facultyAvailable,
      enforcePrereqs,
      secondarySubject
    ]
  );

  const activeStrategy =
    strategyChoice === "knapsack"
      ? optimization.knapsack
      : strategyChoice === "greedy"
      ? optimization.greedy
      : optimization.staticRule;

  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [facultyPlanFeedback, setFacultyPlanFeedback] = useState<Record<string, string>>({});

  const showNotice = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleSaveGeneratedPlan = () => {
    try {
      const items: RecoveryPlanItem[] = activeStrategy.selected.map((c, idx) => ({
        id: `item_${Date.now()}_${idx}`,
        subject: c.subject,
        interventionType: c.interventionType,
        durationMinutes: c.durationMinutes,
        priority: c.priority,
        estimatedBenefit: c.estimatedBenefit,
        uncertaintyStd: c.uncertaintyStd,
        estimationSource: c.estimationSource,
        requiresFaculty: c.requiresFaculty,
        prerequisite: c.prerequisite,
        selectionReason: c.rationale,
        status: isFaculty ? "Assigned" : "Recommended",
        facultyApproved: isFaculty ? true : null,
        actualMinutes: 0,
        studentFeedback: "",
        facultyNote: ""
      }));

      const riskCat: "High" | "Medium" | "Low" =
        activeStudent.Academic_Risk_Level === "High"
          ? "High"
          : activeStudent.Academic_Risk_Level === "Low"
          ? "Low"
          : "Medium";

      saveRecoveryPlan(
        currentUser,
        {
          studentId: activeStudent.Student_ID,
          department: activeStudent.Department,
          currentMarks,
          predictedMarks,
          targetMarks,
          targetGap,
          availableStudyMinutes: availableMinutes,
          totalAllocatedMinutes: activeStrategy.totalMinutes,
          weakAreas,
          selectedInterventions: items,
          estimatedBenefit: activeStrategy.totalEstimatedBenefit,
          estimationSource: optimization.estimationSource,
          facultyApprovalStatus: isFaculty ? "Approved" : "Pending Review",
          facultyFeedback: "",
          optimizationStrategy: strategyChoice
        },
        riskCat,
        true
      );

      onRefresh();
      showNotice(
        "success",
        `Recovery plan saved (${activeStrategy.totalMinutes}/${availableMinutes} min, ${items.length} activities) and linked to Intervention History.`
      );
    } catch (err: any) {
      showNotice("error", err.message || "Failed to save recovery plan.");
    }
  };

  const handleUpdatePlanItem = (
    planId: string,
    item: RecoveryPlanItem,
    status: InterventionStatus,
    actualMinutes: number,
    studentFeedback: string
  ) => {
    try {
      updateRecoveryPlanItemStudent(currentUser, planId, item.id, {
        status,
        actualMinutes,
        studentFeedback
      });
      onRefresh();
      showNotice("success", `Updated "${item.interventionType}" to ${status}.`);
    } catch (err: any) {
      showNotice("error", err.message || "Could not update item.");
    }
  };

  const handleFacultyApprovePlan = (
    plan: RecoveryPlan,
    overall: RecoveryPlan["facultyApprovalStatus"],
    itemApprovals?: Record<string, { approved: boolean | null; note: string }>
  ) => {
    try {
      reviewRecoveryPlanFaculty(currentUser, plan.id, {
        facultyApprovalStatus: overall,
        facultyFeedback: facultyPlanFeedback[plan.id] ?? plan.facultyFeedback,
        itemApprovals
      });
      onRefresh();
      showNotice("success", `Plan review status set to "${overall}".`);
    } catch (err: any) {
      showNotice("error", err.message || "Could not update plan review.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Student Selector (Faculty) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Personalized Academic Recovery Planner
          </h2>
          <p className="text-xs text-slate-500">
            Reuses existing risk &amp; GPA predictions with 0/1 Knapsack optimization within your daily study-time budget.
          </p>
        </div>
        {isFaculty && onChangeActiveStudent && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Student:</span>
            <select
              value={activeStudent.Student_ID}
              onChange={(e) => onChangeActiveStudent(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium"
            >
              {dataset.map((s) => (
                <option key={s.Student_ID} value={s.Student_ID}>
                  {s.Student_ID} — {s.Name} ({s.Academic_Risk_Level})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Academic Status Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Current Risk</span>
          <span
            className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
              existingPred.predictedRiskLevel === "High"
                ? "bg-rose-100 text-rose-800"
                : existingPred.predictedRiskLevel === "Medium"
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {existingPred.predictedRiskLevel} Risk
          </span>
          <span className="text-[11px] text-slate-500 block mt-1">Existing RF/Risk Engine</span>
        </div>

        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Predicted Score</span>
          <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {predictedMarks.toFixed(1)}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            Current GPA eq: {currentMarks.toFixed(1)}
          </span>
        </div>

        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-indigo-700 uppercase block">Desired Target</span>
          <span className="text-2xl font-bold font-mono text-indigo-700 tabular-nums">
            {targetMarks.toFixed(1)}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">Marks / 100 scale</span>
        </div>

        <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-amber-800 uppercase block">Target Gap</span>
          <span className="text-2xl font-bold font-mono text-amber-900 tabular-nums">
            {targetGap > 0 ? `+${targetGap.toFixed(1)}` : "0.0"}
          </span>
          <span className="text-[11px] text-amber-700 block mt-0.5">Points to close</span>
        </div>

        <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl shadow-xs col-span-2 lg:col-span-1">
          <span className="text-[10px] font-bold text-emerald-800 uppercase block">Study Budget</span>
          <span className="text-2xl font-bold font-mono text-emerald-900 tabular-nums">
            {availableMinutes}m
          </span>
          <span className="text-[11px] text-emerald-700 block mt-0.5">
            {activeStrategy.totalMinutes}m planned ({activeStrategy.utilizationPct}%)
          </span>
        </div>
      </div>

      {/* Controls & Generated Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Planner Configuration */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Target className="w-4 h-4 text-indigo-600" />
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Plan Constraints &amp; Targets
            </h3>
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
              <span>Desired Academic Target (Marks/100)</span>
              <span className="font-mono text-indigo-700">{targetMarks.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={50}
              max={98}
              step={1}
              value={targetMarks}
              onChange={(e) => setTargetMarks(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
              <span>Available Study Time (min / day)</span>
              <span className="font-mono text-indigo-700">{availableMinutes} min</span>
            </div>
            <input
              type="range"
              min={30}
              max={240}
              step={15}
              value={availableMinutes}
              onChange={(e) => setAvailableMinutes(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>30m</span>
              <span>120m</span>
              <span>240m</span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Primary Weak Subject
            </label>
            <select
              value={primarySubject}
              onChange={(e) => setPrimarySubject(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Secondary Subject (Optional)
            </label>
            <select
              value={secondarySubject}
              onChange={(e) => setSecondarySubject(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              <option value="">None (focus single subject)</option>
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
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Selection Algorithm
            </label>
            <select
              value={strategyChoice}
              onChange={(e) => setStrategyChoice(e.target.value as "knapsack" | "greedy" | "static")}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            >
              <option value="knapsack">0/1 Knapsack Optimization (Proposed)</option>
              <option value="greedy">Highest-Benefit-First (Greedy)</option>
              <option value="static">Static Rule-Based Recommendation</option>
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={facultyAvailable}
                onChange={(e) => setFacultyAvailable(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Faculty available (extra classes / mentoring)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={enforcePrereqs}
                onChange={(e) => setEnforcePrereqs(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Enforce intervention prerequisites</span>
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1.5">
              Detected Weak Areas (Actual Data)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {weakAreas.map((w) => (
                <span
                  key={w}
                  className="px-2 py-1 text-[11px] bg-rose-50 text-rose-800 border border-rose-200 rounded-lg"
                >
                  {w}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Proposed Optimized Plan */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Proposed Plan — {activeStrategy.strategyName}
                </h3>
              </div>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border uppercase ${
                  optimization.estimationSource === "BAYESIAN_RIDGE_ML"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                {optimization.estimationSource === "BAYESIAN_RIDGE_ML"
                  ? "Bayesian Ridge ML Estimate"
                  : "Baseline Heuristic (Insufficient ML Data)"}
              </span>
            </div>

            {/* Time Budget Utilization Bar */}
            <div className="mb-4">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">
                  Allocated Study Time:{" "}
                  <strong className="font-mono text-slate-900">
                    {activeStrategy.totalMinutes} / {availableMinutes} min
                  </strong>
                </span>
                <span className="font-mono text-indigo-700 font-bold">
                  Est. Total ΔM: +{activeStrategy.totalEstimatedBenefit.toFixed(2)} pts*
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, activeStrategy.utilizationPct)}%` }}
                />
              </div>
            </div>

            {activeStrategy.selected.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                No feasible interventions fit within {availableMinutes} minutes under the current prerequisite and faculty availability constraints. Try increasing available study time.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeStrategy.selected.map((c, idx) => (
                  <div
                    key={c.key}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-5 h-5 rounded-md bg-slate-900 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {c.interventionType}
                        </span>
                        <span className="text-[11px] text-slate-500">· {c.subject}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            c.priority === "High"
                              ? "bg-rose-100 text-rose-800"
                              : c.priority === "Medium"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {c.priority} Priority
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">{c.rationale}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono text-right">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          {c.durationMinutes} min
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {c.requiresFaculty ? "Faculty-led" : "Self-paced"}
                        </span>
                      </div>
                      <div className="pl-3 border-l border-slate-200">
                        <span className="text-xs font-bold text-emerald-700 block">
                          +{c.estimatedBenefit.toFixed(2)} pts*
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {c.uncertaintyStd !== null ? `±${(1.96 * c.uncertaintyStd).toFixed(1)}` : "heuristic"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-1.5 text-[11px] text-slate-500 max-w-md">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              <span>
                *Associational estimates only (not guaranteed causal effects). Saving creates real records in{" "}
                <code className="font-mono">recovery_plans</code> and{" "}
                <code className="font-mono">intervention_history</code>.
              </span>
            </div>
            <button
              onClick={handleSaveGeneratedPlan}
              disabled={activeStrategy.selected.length === 0}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {isFaculty ? "Save & Approve Plan" : "Save Plan for Review"}
            </button>
          </div>
        </div>
      </div>

      {/* Saved Recovery Plans List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            Saved Recovery Plans ({studentPlans.length})
          </h3>
        </div>

        {studentPlans.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
            No recovery plans saved for {activeStudent.Name} yet. Configure study time above and save a plan to start tracking progress.
          </div>
        ) : (
          studentPlans.map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">
                      Plan ({plan.generatedDate.slice(0, 10)})
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                      {plan.optimizationStrategy}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                        plan.facultyApprovalStatus === "Approved"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : plan.facultyApprovalStatus === "Rejected"
                          ? "bg-rose-50 text-rose-800 border-rose-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {plan.facultyApprovalStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Budget: {plan.totalAllocatedMinutes}/{plan.availableStudyMinutes} min · Target:{" "}
                    {plan.targetMarks.toFixed(1)} (Gap {plan.targetGap.toFixed(1)}) · Completion:{" "}
                    <strong className="font-mono text-slate-800">{plan.completionPercentage}%</strong>
                  </p>
                </div>

                <div className="w-40">
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${plan.completionPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Intervention</th>
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3 text-right">Est. Time</th>
                      <th className="py-2.5 px-3 text-right">Actual Time</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Faculty Approval</th>
                      <th className="py-2.5 px-3 text-right">Update</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {plan.selectedInterventions.map((item) => (
                      <PlanItemRow
                        key={item.id}
                        item={item}
                        isFaculty={isFaculty}
                        onStudentUpdate={(status, mins, fb) =>
                          handleUpdatePlanItem(plan.id, item, status, mins, fb)
                        }
                        onFacultyItemDecision={(approved) =>
                          handleFacultyApprovePlan(plan, plan.facultyApprovalStatus, {
                            [item.id]: { approved, note: item.facultyNote || "" }
                          })
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {isFaculty && (
                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <input
                    type="text"
                    value={facultyPlanFeedback[plan.id] ?? plan.facultyFeedback}
                    onChange={(e) =>
                      setFacultyPlanFeedback((prev) => ({ ...prev, [plan.id]: e.target.value }))
                    }
                    placeholder="Add faculty review notes for this recovery plan..."
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleFacultyApprovePlan(plan, "Approved")}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => handleFacultyApprovePlan(plan, "Revision Requested")}
                      className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Revise
                    </button>
                    <button
                      onClick={() => handleFacultyApprovePlan(plan, "Rejected")}
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {!isFaculty && plan.facultyFeedback && (
                <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs text-indigo-900">
                  <span className="font-bold">Faculty Review:</span> {plan.facultyFeedback}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

interface PlanItemRowProps {
  item: RecoveryPlanItem;
  isFaculty: boolean;
  onStudentUpdate: (status: InterventionStatus, actualMinutes: number, feedback: string) => void;
  onFacultyItemDecision: (approved: boolean) => void;
}

const PlanItemRow: React.FC<PlanItemRowProps> = ({
  item,
  isFaculty,
  onStudentUpdate,
  onFacultyItemDecision
}) => {
  const [mins, setMins] = useState<number>(item.actualMinutes || item.durationMinutes);
  const [fb, setFb] = useState<string>(item.studentFeedback || "");

  return (
    <tr className="hover:bg-slate-50/60">
      <td className="py-2.5 px-3 font-semibold text-slate-900">{item.interventionType}</td>
      <td className="py-2.5 px-3 text-slate-600">{item.subject}</td>
      <td className="py-2.5 px-3 text-right font-mono">{item.durationMinutes}m</td>
      <td className="py-2.5 px-3 text-right">
        <input
          type="number"
          min={0}
          max={240}
          value={mins}
          onChange={(e) => setMins(Number(e.target.value))}
          className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-xs font-mono text-right"
        />
      </td>
      <td className="py-2.5 px-3">
        <span className="text-[11px] font-semibold text-slate-700">{item.status}</span>
      </td>
      <td className="py-2.5 px-3">
        {item.facultyApproved === true ? (
          <span className="text-emerald-700 font-bold text-[11px]">Approved</span>
        ) : item.facultyApproved === false ? (
          <span className="text-rose-700 font-bold text-[11px]">Rejected</span>
        ) : (
          <span className="text-amber-700 font-semibold text-[11px]">Pending</span>
        )}
      </td>
      <td className="py-2.5 px-3 text-right">
        <div className="flex items-center justify-end gap-1.5">
          {!isFaculty && (
            <>
              <input
                type="text"
                value={fb}
                onChange={(e) => setFb(e.target.value)}
                placeholder="Note..."
                className="w-24 px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
              />
              <button
                onClick={() => onStudentUpdate("Completed", mins, fb)}
                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold cursor-pointer"
              >
                Done
              </button>
              <button
                onClick={() => onStudentUpdate("Incomplete", mins, fb)}
                className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[11px] font-semibold cursor-pointer"
              >
                Skip
              </button>
            </>
          )}
          {isFaculty && (
            <>
              <button
                onClick={() => onFacultyItemDecision(true)}
                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                title="Approve intervention"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onFacultyItemDecision(false)}
                className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                title="Reject intervention"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};
