import React, { useMemo, useState } from "react";
import { AuthUser } from "../../utils/authService";
import { StudentAcademicRecord } from "../../data/studentsDataset";
import {
  INTERVENTION_CATEGORIES,
  INTERVENTION_LIBRARY,
  InterventionCategory,
  InterventionRecord,
  InterventionStatus,
  MIN_DISTINCT_STUDENTS,
  MIN_TRAINING_SAMPLES,
  SavedBayesianRidgeModel,
  getSubjectsForDepartment
} from "../../utils/parisTypes";
import {
  createInterventionRecord,
  deleteInterventionRecord,
  recordAssessmentOutcome,
  updateFacultyInterventionFeedback,
  updateStudentInterventionProgress
} from "../../utils/parisStorage";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Plus,
  Trash2,
  TrendingUp,
  UserCheck,
  MessageSquare,
  Download
} from "lucide-react";

interface InterventionManagementPanelProps {
  mode: "management" | "history";
  currentUser: AuthUser;
  dataset: StudentAcademicRecord[];
  history: InterventionRecord[];
  savedModel: SavedBayesianRidgeModel | null;
  onRefresh: () => void;
  onExportAnonymized?: () => void;
  selectedStudentId?: string;
}

const STATUS_BADGE: Record<InterventionStatus, string> = {
  Recommended: "bg-slate-100 text-slate-700 border-slate-200",
  Assigned: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Accepted: "bg-blue-50 text-blue-700 border-blue-200",
  "In Progress": "bg-amber-50 text-amber-800 border-amber-200",
  Completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Incomplete: "bg-rose-50 text-rose-700 border-rose-200"
};

export const InterventionManagementPanel: React.FC<InterventionManagementPanelProps> = ({
  mode,
  currentUser,
  dataset,
  history,
  savedModel,
  onRefresh,
  onExportAnonymized,
  selectedStudentId
}) => {
  const isFaculty = currentUser.role === "FACULTY";
  const defaultStudent = useMemo(() => {
    if (!isFaculty) return dataset.find((s) => s.Student_ID === currentUser.id) || dataset[0];
    if (selectedStudentId) return dataset.find((s) => s.Student_ID === selectedStudentId) || dataset[0];
    return dataset[0];
  }, [dataset, isFaculty, currentUser.id, selectedStudentId]);

  // Faculty Assignment Form State
  const [assignStudentId, setAssignStudentId] = useState<string>(defaultStudent?.Student_ID || "");
  const selectedStudent = useMemo(
    () => dataset.find((s) => s.Student_ID === assignStudentId) || defaultStudent,
    [dataset, assignStudentId, defaultStudent]
  );
  const subjectOptions = useMemo(
    () => getSubjectsForDepartment(selectedStudent?.Department || "CSE-DS"),
    [selectedStudent]
  );

  const [subject, setSubject] = useState<string>(subjectOptions[0] || "Data Structures & Algorithms");
  const [interventionType, setInterventionType] = useState<InterventionCategory>("Concept revision");
  const [allocatedMinutes, setAllocatedMinutes] = useState<number>(30);
  const [previousMarks, setPreviousMarks] = useState<number>(
    selectedStudent ? +(selectedStudent.GPA_10 * 10).toFixed(1) : 60
  );
  const [facultyFeedback, setFacultyFeedback] = useState<string>("");

  // Filters for History view
  const [filterStudent, setFilterStudent] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [filterType, setFilterType] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Active row edit modals/state
  const [editingStudentRow, setEditingStudentRow] = useState<InterventionRecord | null>(null);
  const [editStatus, setEditStatus] = useState<InterventionStatus>("Completed");
  const [editActualMinutes, setEditActualMinutes] = useState<number>(30);
  const [editFeedback, setEditFeedback] = useState<string>("");

  const [outcomeTarget, setOutcomeTarget] = useState<InterventionRecord | null>(null);
  const [subsequentMarks, setSubsequentMarks] = useState<string>("");
  const [assessmentDate, setAssessmentDate] = useState<string>(new Date().toISOString().slice(0, 10));

  const [facultyNoteTarget, setFacultyNoteTarget] = useState<InterventionRecord | null>(null);
  const [facultyNoteText, setFacultyNoteText] = useState<string>("");

  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const showNotice = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleStudentChange = (newId: string) => {
    setAssignStudentId(newId);
    const st = dataset.find((s) => s.Student_ID === newId);
    if (st) {
      setPreviousMarks(+(st.GPA_10 * 10).toFixed(1));
      const subs = getSubjectsForDepartment(st.Department);
      if (subs.length > 0) setSubject(subs[0]);
    }
  };

  const handleInterventionTypeChange = (type: InterventionCategory) => {
    setInterventionType(type);
    const lib = INTERVENTION_LIBRARY.find((i) => i.type === type);
    if (lib) setAllocatedMinutes(lib.durationMinutes);
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    try {
      const risk: "High" | "Medium" | "Low" =
        selectedStudent.Academic_Risk_Level === "High"
          ? "High"
          : selectedStudent.Academic_Risk_Level === "Low"
          ? "Low"
          : "Medium";

      createInterventionRecord(currentUser, {
        studentId: selectedStudent.Student_ID,
        department: selectedStudent.Department,
        subject,
        riskCategory: risk,
        interventionType,
        allocatedMinutes: Number(allocatedMinutes),
        previousMarks: Number(previousMarks),
        facultyFeedback
      });
      setFacultyFeedback("");
      onRefresh();
      showNotice(
        "success",
        `Assigned "${interventionType}" (${allocatedMinutes} min) for ${selectedStudent.Name} in ${subject}.`
      );
    } catch (err: any) {
      showNotice("error", err.message || "Could not assign intervention.");
    }
  };

  const openStudentUpdate = (rec: InterventionRecord) => {
    setEditingStudentRow(rec);
    setEditStatus(rec.completionStatus === "Assigned" || rec.completionStatus === "Recommended" ? "Completed" : rec.completionStatus);
    setEditActualMinutes(rec.actualMinutes > 0 ? rec.actualMinutes : rec.allocatedMinutes);
    setEditFeedback(rec.studentFeedback || "");
  };

  const handleSaveStudentUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudentRow) return;
    try {
      updateStudentInterventionProgress(currentUser, editingStudentRow.id, {
        completionStatus: editStatus,
        actualMinutes: Number(editActualMinutes),
        studentFeedback: editFeedback
      });
      setEditingStudentRow(null);
      onRefresh();
      showNotice("success", "Intervention completion status and study time updated.");
    } catch (err: any) {
      showNotice("error", err.message || "Failed to update progress.");
    }
  };

  const handleSaveOutcome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeTarget) return;
    try {
      const marks = Number(subsequentMarks);
      const res = recordAssessmentOutcome(currentUser, {
        interventionId: outcomeTarget.id,
        subsequentAssessment: marks,
        assessmentDate,
        estimationSource: savedModel ? "BAYESIAN_RIDGE_ML" : "RULE_BASED_BASELINE"
      });
      setOutcomeTarget(null);
      setSubsequentMarks("");
      onRefresh();
      const deltaStr =
        res.outcome.observedMarkChange >= 0
          ? `+${res.outcome.observedMarkChange}`
          : `${res.outcome.observedMarkChange}`;
      showNotice(
        "success",
        `Outcome recorded (observed ΔM = ${deltaStr} pts). Total paired records: ${res.eligibleForTrainingCount}/${MIN_TRAINING_SAMPLES} across ${res.distinctStudentCount}/${MIN_DISTINCT_STUDENTS} students.${
          res.retrainingReady ? " Response model is ready to train/retrain!" : ""
        }`
      );
    } catch (err: any) {
      showNotice("error", err.message || "Failed to record assessment outcome.");
    }
  };

  const handleSaveFacultyNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyNoteTarget) return;
    try {
      updateFacultyInterventionFeedback(currentUser, facultyNoteTarget.id, {
        facultyFeedback: facultyNoteText
      });
      setFacultyNoteTarget(null);
      onRefresh();
      showNotice("success", "Faculty feedback saved.");
    } catch (err: any) {
      showNotice("error", err.message || "Failed to update faculty feedback.");
    }
  };

  const handleDelete = (rec: InterventionRecord) => {
    try {
      deleteInterventionRecord(currentUser, rec.id);
      onRefresh();
      showNotice("success", "Intervention record removed.");
    } catch (err: any) {
      showNotice("error", err.message || "Failed to remove record.");
    }
  };

  const filteredHistory = useMemo(() => {
    return history.filter((r) => {
      if (filterStudent !== "All" && r.studentId !== filterStudent) return false;
      if (filterStatus !== "All" && r.completionStatus !== filterStatus) return false;
      if (filterType !== "All" && r.interventionType !== filterType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          r.anonymousId.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.interventionType.toLowerCase().includes(q) ||
          r.studentId.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [history, filterStudent, filterStatus, filterType, searchQuery]);

  const studentNameMap = useMemo(() => {
    const map = new Map<string, string>();
    dataset.forEach((s) => map.set(s.Student_ID, s.Name));
    return map;
  }, [dataset]);

  const outcomeCount = useMemo(() => history.filter((r) => r.subsequentMarks !== null).length, [history]);
  const completedCount = useMemo(() => history.filter((r) => r.completionStatus === "Completed").length, [history]);

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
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

      {/* Summary Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Total Interventions
          </span>
          <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {history.length}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">Real database records</span>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
            Completed
          </span>
          <span className="text-2xl font-bold font-mono text-emerald-700 tabular-nums">
            {completedCount}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            {history.length > 0 ? `${Math.round((completedCount / history.length) * 100)}% completion` : "No records yet"}
          </span>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">
            Outcomes Recorded
          </span>
          <span className="text-2xl font-bold font-mono text-indigo-700 tabular-nums">
            {outcomeCount}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            Paired pre/post marks
          </span>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            ML Training Threshold
          </span>
          <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {outcomeCount}/{MIN_TRAINING_SAMPLES}
          </span>
          <span className="text-[11px] text-slate-500 block mt-0.5">
            {outcomeCount >= MIN_TRAINING_SAMPLES ? "Ready for Bayesian Ridge" : "Baseline heuristic active"}
          </span>
        </div>
      </div>

      {/* Faculty Assignment Form (Management View) */}
      {isFaculty && mode === "management" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Assign Academic Intervention
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">Saved to intervention_history</span>
          </div>

          <form onSubmit={handleAssignSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Student
              </label>
              <select
                value={assignStudentId}
                onChange={(e) => handleStudentChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
              >
                {dataset.map((s) => (
                  <option key={s.Student_ID} value={s.Student_ID}>
                    {s.Student_ID} — {s.Name} ({s.Academic_Risk_Level})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
              >
                {subjectOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Intervention Category
              </label>
              <select
                value={interventionType}
                onChange={(e) => handleInterventionTypeChange(e.target.value as InterventionCategory)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
              >
                {INTERVENTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Time Allocated (min)
              </label>
              <input
                type="number"
                min={10}
                max={240}
                value={allocatedMinutes}
                onChange={(e) => setAllocatedMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Previous Marks (/100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={previousMarks}
                onChange={(e) => setPreviousMarks(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                required
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Faculty Instructions / Feedback
              </label>
              <input
                type="text"
                value={facultyFeedback}
                onChange={(e) => setFacultyFeedback(e.target.value)}
                placeholder="Focus on unit 2 derivations and timed practice..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Assign
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History / Records Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-indigo-600" />
              {mode === "history"
                ? "Intervention History & Outcome Audit"
                : isFaculty
                ? "Assigned Interventions & Outcome Monitoring"
                : "My Assigned Interventions"}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isFaculty
                ? "Records distinguish assigned, accepted, completed, incomplete, and outcome-verified activities."
                : "Update completion status, log actual time spent, and add your feedback."}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter subject, ID, type..."
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-600 focus:outline-none"
            />
            {isFaculty && (
              <select
                value={filterStudent}
                onChange={(e) => setFilterStudent(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
              >
                <option value="All">All Students</option>
                {Array.from(new Set(history.map((h) => h.studentId))).map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            )}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
            >
              <option value="All">All Statuses</option>
              <option value="Recommended">Recommended</option>
              <option value="Assigned">Assigned</option>
              <option value="Accepted">Accepted</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Incomplete">Incomplete</option>
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
            >
              <option value="All">All Types</option>
              {INTERVENTION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {isFaculty && onExportAnonymized && (
              <button
                onClick={onExportAnonymized}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                title="Export anonymized JSON bundle for Python/FastAPI ML pipeline"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-100/80 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">{isFaculty ? "Student (Anon ID)" : "Anon ID"}</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Intervention</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Time (Act/Alloc)</th>
                <th className="py-3 px-4 text-right">Pre → Post</th>
                <th className="py-3 px-4 text-right">ΔM Observed</th>
                <th className="py-3 px-4">Feedback</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 px-6 text-center text-slate-500">
                    <div className="max-w-md mx-auto space-y-1.5">
                      <ClipboardCheck className="w-7 h-7 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-700 text-sm">
                        No intervention records recorded yet
                      </p>
                      <p className="text-xs text-slate-500">
                        {isFaculty
                          ? "PARIS does not seed fake intervention histories. Assign a real intervention above or save a generated recovery plan to begin tracking."
                          : "Once you accept a recovery plan or faculty assigns an intervention, it will appear here for progress tracking."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((r) => {
                  const delta =
                    r.subsequentMarks !== null ? +(r.subsequentMarks - r.previousMarks).toFixed(1) : null;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-600">{r.assignedDate}</td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-[11px] font-bold text-slate-800 block">
                          {isFaculty ? studentNameMap.get(r.studentId) || r.studentId : r.anonymousId}
                        </span>
                        {isFaculty && (
                          <span className="text-[10px] font-mono text-slate-400">
                            {r.anonymousId}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-800 max-w-[180px] truncate">{r.subject}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            r.riskCategory === "High"
                              ? "bg-rose-100 text-rose-800"
                              : r.riskCategory === "Medium"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {r.riskCategory}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-semibold">{r.interventionType}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            STATUS_BADGE[r.completionStatus]
                          }`}
                        >
                          {r.completionStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {r.actualMinutes} / {r.allocatedMinutes}m
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {r.previousMarks.toFixed(1)} →{" "}
                        {r.subsequentMarks !== null ? r.subsequentMarks.toFixed(1) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        {delta === null ? (
                          <span className="text-slate-400 font-normal">Pending</span>
                        ) : delta >= 0 ? (
                          <span className="text-emerald-700">+{delta.toFixed(1)}</span>
                        ) : (
                          <span className="text-rose-700">{delta.toFixed(1)}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-[180px] truncate text-[11px] text-slate-600">
                        {r.facultyFeedback || r.studentFeedback || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => openStudentUpdate(r)}
                            className="px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer flex items-center gap-1"
                            title="Update completion status and study time"
                          >
                            <UserCheck className="w-3 h-3" />
                            Progress
                          </button>
                          {isFaculty && (
                            <>
                              <button
                                onClick={() => {
                                  setOutcomeTarget(r);
                                  setSubsequentMarks(r.subsequentMarks !== null ? String(r.subsequentMarks) : "");
                                }}
                                className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer flex items-center gap-1"
                                title="Record subsequent assessment marks"
                              >
                                <TrendingUp className="w-3 h-3" />
                                Outcome
                              </button>
                              <button
                                onClick={() => {
                                  setFacultyNoteTarget(r);
                                  setFacultyNoteText(r.facultyFeedback || "");
                                }}
                                className="p-1 text-slate-500 hover:text-indigo-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                                title="Edit faculty feedback"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(r)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                title="Delete record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Student / Progress Update */}
      {editingStudentRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Update Intervention Progress</h4>
                <p className="text-[11px] text-slate-500">
                  {editingStudentRow.interventionType} · {editingStudentRow.subject}
                </p>
              </div>
              <Clock className="w-4 h-4 text-indigo-600" />
            </div>

            <form onSubmit={handleSaveStudentUpdate} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Completion Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as InterventionStatus)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                >
                  <option value="Accepted">Accepted</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Incomplete">Incomplete</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Actual Time Spent (minutes — allocated {editingStudentRow.allocatedMinutes}m)
                </label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={editActualMinutes}
                  onChange={(e) => setEditActualMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Student Feedback / Reflection
                </label>
                <textarea
                  rows={3}
                  value={editFeedback}
                  onChange={(e) => setEditFeedback(e.target.value)}
                  placeholder="Share which concepts improved or remained challenging..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudentRow(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                >
                  Save Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Faculty Record Subsequent Assessment Outcome */}
      {outcomeTarget && isFaculty && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Record Subsequent Assessment Outcome</h4>
              <p className="text-[11px] text-slate-500">
                {outcomeTarget.subject} · {outcomeTarget.interventionType} · Previous Marks:{" "}
                <strong className="font-mono">{outcomeTarget.previousMarks}/100</strong>
              </p>
            </div>

            <form onSubmit={handleSaveOutcome} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Subsequent Assessment Marks (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={subsequentMarks}
                  onChange={(e) => setSubsequentMarks(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Assessment Date
                </label>
                <input
                  type="date"
                  value={assessmentDate}
                  onChange={(e) => setAssessmentDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  required
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                Observed change (ΔM = Subsequent − Previous) is saved to{" "}
                <code className="font-mono font-semibold">intervention_outcomes</code> as an observational
                association—never interpreted automatically as proof of causation.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOutcomeTarget(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
                >
                  Record Outcome
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Faculty Feedback */}
      {facultyNoteTarget && isFaculty && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Faculty Feedback — {facultyNoteTarget.interventionType}
            </h4>
            <form onSubmit={handleSaveFacultyNote} className="space-y-3">
              <textarea
                rows={4}
                value={facultyNoteText}
                onChange={(e) => setFacultyNoteText(e.target.value)}
                placeholder="Enter structured faculty guidance or observation..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFacultyNoteTarget(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                >
                  Save Feedback
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
