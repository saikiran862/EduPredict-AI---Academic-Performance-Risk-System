import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AuthUser } from "../../utils/authService";
import { StudentAcademicRecord } from "../../data/studentsDataset";
import {
  InterventionOutcome,
  InterventionRecord,
  MIN_TRAINING_SAMPLES,
  RecoveryPlan,
  SavedBayesianRidgeModel
} from "../../utils/parisTypes";
import {
  buildAnonymizedResearchExport,
  getFacultyAvailabilityConfig,
  getInterventionHistory,
  getInterventionOutcomes,
  getRecoveryPlans,
  getSavedResponseModel
} from "../../utils/parisStorage";
import { InterventionManagementPanel } from "./InterventionManagementPanel";
import { RecoveryPlannerPanel } from "./RecoveryPlannerPanel";
import { InterventionOptimizationPanel } from "./InterventionOptimizationPanel";
import { ParisAnalyticsPanel } from "./ParisAnalyticsPanel";
import {
  BarChart3,
  ClipboardList,
  Compass,
  History,
  SlidersHorizontal,
  Sparkles,
  TrendingUp
} from "lucide-react";

type ParisSubTab =
  | "planner"
  | "management"
  | "history"
  | "optimization"
  | "progress"
  | "analytics";

interface AdaptiveRecoverySystemProps {
  currentUser: AuthUser;
  dataset: StudentAcademicRecord[];
  initialStudentId?: string;
  initialSubTab?: ParisSubTab;
}

export const AdaptiveRecoverySystem: React.FC<AdaptiveRecoverySystemProps> = ({
  currentUser,
  dataset,
  initialStudentId,
  initialSubTab
}) => {
  const isFaculty = currentUser.role === "FACULTY";
  const [subTab, setSubTab] = useState<ParisSubTab>(initialSubTab || "planner");
  const [activeStudentId, setActiveStudentId] = useState<string>(
    isFaculty
      ? initialStudentId || dataset[0]?.Student_ID || ""
      : currentUser.id
  );

  const [history, setHistory] = useState<InterventionRecord[]>([]);
  const [outcomes, setOutcomes] = useState<InterventionOutcome[]>([]);
  const [plans, setPlans] = useState<RecoveryPlan[]>([]);
  const [savedModel, setSavedModel] = useState<SavedBayesianRidgeModel | null>(null);
  const availability = useMemo(() => getFacultyAvailabilityConfig(), []);

  const refreshAll = useCallback(() => {
    setHistory(getInterventionHistory(currentUser));
    setOutcomes(getInterventionOutcomes(currentUser));
    setPlans(getRecoveryPlans(currentUser));
    setSavedModel(getSavedResponseModel());
  }, [currentUser]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (initialStudentId && isFaculty) {
      setActiveStudentId(initialStudentId);
    }
  }, [initialStudentId, isFaculty]);

  const activeStudent = useMemo(() => {
    const id = isFaculty ? activeStudentId : currentUser.id;
    return dataset.find((s) => s.Student_ID === id) || dataset[0];
  }, [dataset, isFaculty, activeStudentId, currentUser.id]);

  const handleExportAnonymized = () => {
    const bundle = buildAnonymizedResearchExport(currentUser);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paris_anonymized_research_export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: ParisSubTab; label: string; icon: React.ReactNode; facultyOnly?: boolean }> = [
    { id: "planner", label: "Recovery Plan Generator", icon: <Compass className="w-3.5 h-3.5" /> },
    { id: "management", label: "Intervention Management", icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: "history", label: "Intervention History", icon: <History className="w-3.5 h-3.5" /> },
    { id: "optimization", label: "Intervention Optimization", icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: "progress", label: "Student Recovery Progress", icon: <TrendingUp className="w-3.5 h-3.5" /> },
    {
      id: "analytics",
      label: "Effectiveness & Research Analytics",
      icon: <BarChart3 className="w-3.5 h-3.5" />,
      facultyOnly: true
    }
  ];

  const visibleTabs = tabs.filter((t) => !t.facultyOnly || isFaculty);
  const eligibleOutcomeCount = outcomes.length;

  return (
    <div className="space-y-6">
      {/* Module Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Adaptive Recovery System (PARIS)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              Personalized Academic Recovery and Intervention Optimization — student-specific intervention learning and study-time-constrained 0/1 Knapsack planning.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700">
            Outcomes: <strong>{eligibleOutcomeCount}</strong>/{MIN_TRAINING_SAMPLES}
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
              savedModel
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}
          >
            {savedModel ? "Bayesian Ridge Trained" : "Heuristic Baseline Active"}
          </div>
        </div>
      </div>

      {/* Subpage Navigation Tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 min-w-full sm:min-w-0">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                subTab === t.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span className={subTab === t.id ? "text-indigo-600" : "text-slate-400"}>
                {t.icon}
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subpage Content */}
      {!activeStudent ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
          No student record is available for recovery planning.
        </div>
      ) : subTab === "planner" ? (
        <RecoveryPlannerPanel
          currentUser={currentUser}
          dataset={dataset}
          activeStudent={activeStudent}
          onChangeActiveStudent={isFaculty ? setActiveStudentId : undefined}
          history={history}
          plans={plans}
          savedModel={savedModel}
          availability={availability}
          onRefresh={refreshAll}
        />
      ) : subTab === "management" ? (
        <InterventionManagementPanel
          mode="management"
          currentUser={currentUser}
          dataset={dataset}
          history={history}
          savedModel={savedModel}
          onRefresh={refreshAll}
          onExportAnonymized={isFaculty ? handleExportAnonymized : undefined}
          selectedStudentId={isFaculty ? activeStudent.Student_ID : currentUser.id}
        />
      ) : subTab === "history" ? (
        <InterventionManagementPanel
          mode="history"
          currentUser={currentUser}
          dataset={dataset}
          history={history}
          savedModel={savedModel}
          onRefresh={refreshAll}
          onExportAnonymized={isFaculty ? handleExportAnonymized : undefined}
          selectedStudentId={isFaculty ? activeStudent.Student_ID : currentUser.id}
        />
      ) : subTab === "optimization" ? (
        <InterventionOptimizationPanel
          isFaculty={isFaculty}
          dataset={dataset}
          activeStudent={activeStudent}
          onChangeActiveStudent={isFaculty ? setActiveStudentId : undefined}
          history={history}
          savedModel={savedModel}
          availability={availability}
        />
      ) : subTab === "progress" ? (
        <ParisAnalyticsPanel
          mode="progress"
          currentUser={currentUser}
          dataset={dataset}
          history={history}
          outcomes={outcomes}
          plans={plans}
          savedModel={savedModel}
          onModelUpdated={(m) => {
            setSavedModel(m);
            refreshAll();
          }}
        />
      ) : (
        <ParisAnalyticsPanel
          mode="research"
          currentUser={currentUser}
          dataset={dataset}
          history={history}
          outcomes={outcomes}
          plans={plans}
          savedModel={savedModel}
          onModelUpdated={(m) => {
            setSavedModel(m);
            refreshAll();
          }}
        />
      )}
    </div>
  );
};
