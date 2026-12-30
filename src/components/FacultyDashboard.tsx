import React, { useState, useMemo, useRef } from "react";
import { StudentAcademicRecord } from "../data/studentsDataset";
import { StudentProfileData } from "../data/studentProfiles";
import {
  getTrainedModel,
  identifyRiskFactors,
  predictRiskIndependently
} from "../utils/mlEngine";
import { ParentNotificationModal } from "./ParentNotificationModal";
import { NotificationLog, getNotificationLogs } from "../utils/notificationService";
import {
  exportDatasetToExcel,
  parseUploadedExcelDetailed,
  resetDatasetToInitial
} from "../utils/datasetManager";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
  Legend
} from "recharts";
import {
  AlertTriangle,
  Search,
  Mail,
  Upload,
  Download,
  ShieldCheck,
  CheckCircle2,
  Send,
  Sparkles,
  RotateCcw,
  PieChart as PieChartIcon,
  Info
} from "lucide-react";

interface FacultyDashboardProps {
  dataset: StudentAcademicRecord[];
  profiles: Record<string, StudentProfileData>;
  facultyEmail: string;
  onDatasetUpdated: (newDataset: StudentAcademicRecord[]) => void;
  onProfileUpdated: (updated: StudentProfileData) => void;
  externalActiveTab?: "students" | "ml_diagnostics" | "notification_history";
  onOpenParisForStudent?: (studentId: string) => void;
}

const RISK_COLORS: Record<"High" | "Medium" | "Low", string> = {
  High: "#e11d48",
  Medium: "#d97706",
  Low: "#059669"
};

const riskBadgeClasses = (level: "High" | "Medium" | "Low") => {
  if (level === "High") return "bg-rose-100 text-rose-800 border border-rose-200";
  if (level === "Medium") return "bg-amber-100 text-amber-800 border border-amber-200";
  return "bg-emerald-100 text-emerald-800 border border-emerald-200";
};

export const FacultyDashboard: React.FC<FacultyDashboardProps> = ({
  dataset,
  profiles,
  facultyEmail,
  onDatasetUpdated,
  onProfileUpdated,
  externalActiveTab,
  onOpenParisForStudent
}) => {
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDept, setFilterDept] = useState("All");
  const [filterYear, setFilterYear] = useState("All");
  const [filterRisk, setFilterRisk] = useState("All");
  const [filterAttendance, setFilterAttendance] = useState("All");
  const [filterMarks, setFilterMarks] = useState("All");

  // Selected Student for Detailed View & Parent Notification
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [showNotificationModal, setShowNotificationModal] = useState(false);

  // Tab View for Faculty
  const [facultyActiveTab, setFacultyActiveTab] = useState<
    "students" | "ml_diagnostics" | "notification_history"
  >(externalActiveTab || "students");

  React.useEffect(() => {
    if (externalActiveTab) {
      setFacultyActiveTab(externalActiveTab);
    }
  }, [externalActiveTab]);

  // File Upload Ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [uploadWarnings, setUploadWarnings] = useState<string[]>([]);

  // Notification logs state
  const [logs, setLogs] = useState<NotificationLog[]>(getNotificationLogs());

  // Dynamic Statistics (counts + percentages)
  const stats = useMemo(() => {
    const total = dataset.length;
    const highRisk = dataset.filter((s) => s.Academic_Risk_Level === "High").length;
    const mediumRisk = dataset.filter((s) => s.Academic_Risk_Level === "Medium").length;
    const lowRisk = dataset.filter((s) => s.Academic_Risk_Level === "Low").length;

    const pct = (count: number) => (total > 0 ? +((count / total) * 100).toFixed(1) : 0);

    const avgMarks =
      total > 0
        ? (dataset.reduce((acc, s) => acc + s.Academic_Marks_100, 0) / total).toFixed(1)
        : "0.0";

    const avgAttendance =
      total > 0
        ? (dataset.reduce((acc, s) => acc + s.Attendance_Percentage, 0) / total).toFixed(1)
        : "0.0";

    return {
      total,
      highRisk,
      mediumRisk,
      lowRisk,
      highPct: pct(highRisk),
      mediumPct: pct(mediumRisk),
      lowPct: pct(lowRisk),
      avgMarks,
      avgAttendance
    };
  }, [dataset]);

  const riskChartData = useMemo(
    () => [
      { name: "High Risk", key: "High" as const, count: stats.highRisk, pct: stats.highPct },
      { name: "Medium Risk", key: "Medium" as const, count: stats.mediumRisk, pct: stats.mediumPct },
      { name: "Low Risk", key: "Low" as const, count: stats.lowRisk, pct: stats.lowPct }
    ],
    [stats]
  );

  // Trained ML Model Diagnostics (retrained automatically when dataset signature changes)
  const { evalInfo } = useMemo(() => getTrainedModel(dataset), [dataset]);

  // Independent ML prediction map keyed by Student Roll No
  const mlPredictionMap = useMemo(() => {
    const map = new Map<
      string,
      { prediction: "High" | "Medium" | "Low"; probabilities: { High: number; Medium: number; Low: number } }
    >();
    dataset.forEach((s) => {
      map.set(s.Student_ID, predictRiskIndependently(s, dataset));
    });
    return map;
  }, [dataset]);

  // Filtered Students Table Data
  const filteredStudents = useMemo(() => {
    return dataset.filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        s.Student_ID.toLowerCase().includes(q) ||
        s.Name.toLowerCase().includes(q) ||
        s.Department.toLowerCase().includes(q);

      const matchDept = filterDept === "All" || s.Department === filterDept;
      const matchYear = filterYear === "All" || s.Year === filterYear;
      const matchRisk = filterRisk === "All" || s.Academic_Risk_Level === filterRisk;

      let matchAtt = true;
      if (filterAttendance === "low") matchAtt = s.Attendance_Percentage < 75;
      if (filterAttendance === "ok") matchAtt = s.Attendance_Percentage >= 75;

      let matchMarks = true;
      if (filterMarks === "below50") matchMarks = s.Academic_Marks_100 < 50;
      if (filterMarks === "50to74") matchMarks = s.Academic_Marks_100 >= 50 && s.Academic_Marks_100 < 75;
      if (filterMarks === "above75") matchMarks = s.Academic_Marks_100 >= 75;

      return matchSearch && matchDept && matchYear && matchRisk && matchAtt && matchMarks;
    });
  }, [dataset, searchQuery, filterDept, filterYear, filterRisk, filterAttendance, filterMarks]);

  const selectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return dataset.find((s) => s.Student_ID === selectedStudentId) || null;
  }, [selectedStudentId, dataset]);

  const selectedProfile = useMemo(() => {
    if (!selectedStudent) return null;
    const rollSuffix = selectedStudent.Student_ID.slice(-4).toLowerCase();
    const cleanName = selectedStudent.Name.toLowerCase().replace(/[^a-z]/g, "");
    return (
      profiles[selectedStudent.Student_ID] || {
        Student_ID: selectedStudent.Student_ID,
        FullName: selectedStudent.Name,
        Gender: selectedStudent.Gender || "Not Specified",
        Age: selectedStudent.Age || 20,
        DateOfBirth: "2005-01-15",
        MobileNumber: "+91 9840000000",
        Email: `${cleanName}${rollSuffix}@kgr.ac.in`,
        FathersName: "Parent",
        MothersName: "Parent",
        ParentsMobileNumber: "+91 9440000000",
        ParentEmail: `parent.${cleanName}${rollSuffix}@gmail.com`,
        Department: selectedStudent.Department,
        Year: selectedStudent.Year,
        Batch: "2023-2027",
        Degree: "B.Tech",
        ProgramCode: "67",
        SemesterNumber: "Semester 5",
        Section: "A"
      }
    );
  }, [selectedStudent, profiles]);

  // Handle Excel Upload with deduplication and validation reporting
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError("");
    setUploadSuccess("");
    setUploadWarnings([]);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const summary = await parseUploadedExcelDetailed(file);
      onDatasetUpdated(summary.records);
      setSelectedStudentId(null);
      setUploadSuccess(
        `Loaded ${summary.records.length} unique student records from ${file.name} (${summary.duplicatesSkipped} duplicate(s) skipped, ${summary.invalidRowsSkipped} invalid row(s) skipped).`
      );
      setUploadWarnings(summary.warnings.slice(0, 8));
    } catch (err: any) {
      setUploadError(err.message || "Failed to parse spreadsheet file.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleResetDataset = () => {
    const initial = resetDatasetToInitial();
    onDatasetUpdated(initial);
    setSelectedStudentId(null);
    setUploadError("");
    setUploadWarnings([]);
    setUploadSuccess(`Reset to the uploaded ${initial.length}-student dataset (student_academic_dataset_with_risk_levels.xlsx).`);
    setTimeout(() => setUploadSuccess(""), 4500);
  };

  const departments = useMemo(
    () => ["All", ...Array.from(new Set(dataset.map((s) => s.Department)))],
    [dataset]
  );
  const years = useMemo(
    () => ["All", ...Array.from(new Set(dataset.map((s) => s.Year)))],
    [dataset]
  );

  const selectedMlPred = selectedStudent ? mlPredictionMap.get(selectedStudent.Student_ID) : undefined;

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-slate-200 gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              FACULTY ACADEMIC MONITORING
            </h1>
            <p className="text-xs text-slate-500">
              Active dataset monitoring, risk distribution analytics, and independent ML diagnostics
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => exportDatasetToExcel(dataset)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              Export Excel (.xlsx)
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              Upload Dataset
            </button>

            <button
              onClick={handleResetDataset}
              title="Restore uploaded 100-student Excel dataset"
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              Reset Default (100)
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleExcelUpload}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
          </div>
        </div>

        {uploadSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl space-y-1.5 mb-4">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
            {uploadWarnings.length > 0 && (
              <ul className="list-disc pl-6 text-[11px] text-amber-800 space-y-0.5">
                {uploadWarnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {uploadError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* 6 Summary Stat Cards (Counts + Percentages for Risk Levels) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              TOTAL STUDENTS
            </span>
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {stats.total}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Unique Roll Nos</span>
          </div>

          <div className="p-4 bg-rose-50/70 border border-rose-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">
              HIGH RISK
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-rose-800 tabular-nums">
                {stats.highRisk}
              </span>
              <span className="text-xs font-bold font-mono text-rose-600">
                ({stats.highPct}%)
              </span>
            </div>
            <span className="text-[11px] text-rose-600 block mt-0.5">Immediate Support</span>
          </div>

          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">
              MEDIUM RISK
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-amber-800 tabular-nums">
                {stats.mediumRisk}
              </span>
              <span className="text-xs font-bold font-mono text-amber-600">
                ({stats.mediumPct}%)
              </span>
            </div>
            <span className="text-[11px] text-amber-600 block mt-0.5">Monitoring Pool</span>
          </div>

          <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
              LOW RISK
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-emerald-800 tabular-nums">
                {stats.lowRisk}
              </span>
              <span className="text-xs font-bold font-mono text-emerald-600">
                ({stats.lowPct}%)
              </span>
            </div>
            <span className="text-[11px] text-emerald-600 block mt-0.5">On Track</span>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              AVG ACADEMIC
            </span>
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {stats.avgMarks}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Out of 100</span>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              AVG ATTENDANCE
            </span>
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {stats.avgAttendance}%
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Target: 75%</span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation for Faculty */}
      <div className="flex border-b border-slate-200 gap-6 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setFacultyActiveTab("students")}
          className={`pb-2.5 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
            facultyActiveTab === "students"
              ? "border-indigo-600 text-indigo-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Student Performance Monitoring ({filteredStudents.length})
        </button>
        <button
          onClick={() => setFacultyActiveTab("ml_diagnostics")}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            facultyActiveTab === "ml_diagnostics"
              ? "border-indigo-600 text-indigo-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          ML Risk Model &amp; Confusion Matrix
        </button>
        <button
          onClick={() => setFacultyActiveTab("notification_history")}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            facultyActiveTab === "notification_history"
              ? "border-indigo-600 text-indigo-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Mail className="w-3.5 h-3.5 text-indigo-600" />
          Parent Notification History ({logs.length})
        </button>
      </div>

      {/* TAB 1: STUDENT PERFORMANCE MONITORING + RISK DISTRIBUTION CHART */}
      {facultyActiveTab === "students" && (
        <div className="space-y-4">
          {/* RISK DISTRIBUTION VISUALIZATION */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-indigo-600" />
                <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Academic Risk Level Distribution (N = {stats.total})
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="text-rose-700 font-semibold">
                  High: {stats.highRisk} ({stats.highPct}%)
                </span>
                <span className="text-amber-700 font-semibold">
                  Medium: {stats.mediumRisk} ({stats.mediumPct}%)
                </span>
                <span className="text-emerald-700 font-semibold">
                  Low: {stats.lowRisk} ({stats.lowPct}%)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={riskChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                    <Tooltip
                      formatter={(value: any, _name: any, item: any) => [
                        `${value} students (${item?.payload?.pct ?? 0}%)`,
                        "Count"
                      ]}
                      contentStyle={{
                        fontSize: "12px",
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0"
                      }}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={64}>
                      {riskChartData.map((entry) => (
                        <Cell key={entry.key} fill={RISK_COLORS[entry.key]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={riskChartData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                      label={({ name, payload }) => `${name}: ${payload?.pct ?? 0}%`}
                    >
                      {riskChartData.map((entry) => (
                        <Cell key={entry.key} fill={RISK_COLORS[entry.key]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: any, _name: any, item: any) => [
                        `${value} students (${item?.payload?.pct ?? 0}%)`,
                        item?.payload?.name
                      ]}
                      contentStyle={{
                        fontSize: "12px",
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0"
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* SEARCH & FILTERS BAR */}
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              <div className="lg:col-span-2 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by Roll No or Student Name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Risk Level
                </label>
                <select
                  value={filterRisk}
                  onChange={(e) => setFilterRisk(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="All">All Risk Levels</option>
                  <option value="High">High Risk</option>
                  <option value="Medium">Medium Risk</option>
                  <option value="Low">Low Risk</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Attendance
                </label>
                <select
                  value={filterAttendance}
                  onChange={(e) => setFilterAttendance(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="All">All Attendance</option>
                  <option value="low">&lt; 75% (Warning)</option>
                  <option value="ok">≥ 75% (Regular)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Academic Marks
                </label>
                <select
                  value={filterMarks}
                  onChange={(e) => setFilterMarks(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="All">All Marks</option>
                  <option value="below50">&lt; 50 / 100</option>
                  <option value="50to74">50–74 / 100</option>
                  <option value="above75">≥ 75 / 100</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Department
                </label>
                <select
                  value={filterDept}
                  onChange={(e) => setFilterDept(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Academic Year
                </label>
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* TABLE WITH NEW DATASET COLUMNS + SEPARATE ML PREDICTED RISK */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-3.5 bg-slate-50/80 border-b border-slate-200 flex justify-between items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                STUDENT PERFORMANCE MONITORING
              </span>
              <span className="text-xs text-slate-500 font-mono">
                Showing {filteredStudents.length} of {dataset.length} Students
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-100/80 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4 text-right">Assignment (/100)</th>
                    <th className="py-3 px-4 text-right">Internal (/100)</th>
                    <th className="py-3 px-4 text-right">Academic (/100)</th>
                    <th className="py-3 px-4 text-right">Attendance (%)</th>
                    <th className="py-3 px-4 text-right">Curr Study (h/d)</th>
                    <th className="py-3 px-4 text-right">Rec Study (h/d)</th>
                    <th className="py-3 px-4 text-center">Dataset Risk</th>
                    <th className="py-3 px-4 text-center">ML Predicted Risk</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-slate-400">
                        No student records match the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const mlPred = mlPredictionMap.get(s.Student_ID);
                      const mlLevel = mlPred?.prediction ?? s.Academic_Risk_Level;
                      const mlConf = mlPred
                        ? Math.round((mlPred.probabilities[mlLevel] || 0) * 100)
                        : 0;
                      const differs = mlLevel !== s.Academic_Risk_Level;
                      return (
                        <tr
                          key={s.Student_ID}
                          className={`hover:bg-indigo-50/40 transition-colors ${
                            selectedStudentId === s.Student_ID ? "bg-indigo-50/70" : ""
                          }`}
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {s.Student_ID}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-800">{s.Name}</td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700">
                            {s.Assignment_Marks_100.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700">
                            {s.Internal_Marks_100.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-right tabular-nums text-slate-900">
                            {s.Academic_Marks_100.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums">
                            <span
                              className={
                                s.Attendance_Percentage < 75
                                  ? "text-rose-600 font-bold"
                                  : "text-slate-800"
                              }
                            >
                              {s.Attendance_Percentage.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700">
                            {s.Study_Hours_Per_Day.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums text-indigo-700 font-semibold">
                            {s.Recommended_Study_Hours_Per_Day.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${riskBadgeClasses(
                                s.Academic_Risk_Level
                              )}`}
                            >
                              {s.Academic_Risk_Level} Risk
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              title={
                                differs
                                  ? "Independent ML prediction differs from dataset label"
                                  : "Independent ML prediction aligns with dataset label"
                              }
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${riskBadgeClasses(
                                mlLevel
                              )}`}
                            >
                              {mlLevel} ({mlConf}%){differs ? "*" : ""}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setSelectedStudentId(s.Student_ID)}
                                title="View Details"
                                className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                              >
                                Inspect
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedStudentId(s.Student_ID);
                                  setShowNotificationModal(true);
                                }}
                                title="Notify Parent"
                                className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <Mail className="w-3 h-3" />
                                Notify
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-2.5 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span>
                Asterisk (*) marks rows where the independent Random Forest prediction differs from the dataset&apos;s threshold-derived risk label.
              </span>
            </div>
          </div>

          {/* FACULTY STUDENT DETAILS CARD */}
          {selectedStudent && selectedProfile && (
            <div className="p-6 bg-white border-2 border-indigo-200 rounded-2xl shadow-md space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shrink-0">
                    {selectedStudent.Name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {selectedStudent.Name} ({selectedStudent.Student_ID})
                    </h2>
                    <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-slate-500">
                      <span>
                        {selectedStudent.Department} · {selectedStudent.Year}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${riskBadgeClasses(
                          selectedStudent.Academic_Risk_Level
                        )}`}
                      >
                        Dataset: {selectedStudent.Academic_Risk_Level} Risk
                      </span>
                      {selectedMlPred && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${riskBadgeClasses(
                            selectedMlPred.prediction
                          )}`}
                        >
                          ML: {selectedMlPred.prediction} Risk (
                          {Math.round(selectedMlPred.probabilities[selectedMlPred.prediction] * 100)}%)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {onOpenParisForStudent && (
                    <button
                      onClick={() => onOpenParisForStudent(selectedStudent.Student_ID)}
                      className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      PARIS Recovery Plan
                    </button>
                  )}
                  <button
                    onClick={() => setShowNotificationModal(true)}
                    className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    PARENT NOTIFICATION
                  </button>
                  <button
                    onClick={() => setSelectedStudentId(null)}
                    className="px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              {/* Snapshot of updated /100 metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase block font-semibold">
                    Assignment
                  </span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {selectedStudent.Assignment_Marks_100.toFixed(1)}/100
                  </span>
                  <span className="text-[10px] text-slate-500 block">Target: 70/100</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase block font-semibold">
                    Internal
                  </span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {selectedStudent.Internal_Marks_100.toFixed(1)}/100
                  </span>
                  <span className="text-[10px] text-slate-500 block">Target: 65/100</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase block font-semibold">
                    Academic Marks
                  </span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {selectedStudent.Academic_Marks_100.toFixed(1)}/100
                  </span>
                  <span className="text-[10px] text-slate-500 block">Target: 75/100</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase block font-semibold">
                    Attendance
                  </span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {selectedStudent.Attendance_Percentage.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-slate-500 block">Target: 75%</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase block font-semibold">
                    Current Study
                  </span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {selectedStudent.Study_Hours_Per_Day.toFixed(1)} hrs/d
                  </span>
                  <span className="text-[10px] text-slate-500 block">Daily pace</span>
                </div>

                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
                  <span className="text-[10px] text-indigo-700 uppercase block font-semibold">
                    Recommended
                  </span>
                  <span className="text-base font-bold text-indigo-900 font-mono tabular-nums">
                    {selectedStudent.Recommended_Study_Hours_Per_Day.toFixed(1)} hrs/d
                  </span>
                  <span className="text-[10px] text-indigo-600 block">
                    Gap: +
                    {Math.max(
                      0,
                      selectedStudent.Recommended_Study_Hours_Per_Day -
                        selectedStudent.Study_Hours_Per_Day
                    ).toFixed(1)}{" "}
                    hrs/d
                  </span>
                </div>
              </div>

              {/* Identified Risk Factors for Selected Student */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Identified Academic Risk Factors
                </h3>
                {identifyRiskFactors(selectedStudent).length === 0 ? (
                  <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>All core indicators meet institutional target thresholds.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {identifyRiskFactors(selectedStudent).map((factor) => (
                      <div
                        key={factor.id}
                        className="p-3 bg-rose-50/70 rounded-xl border border-rose-200 text-xs flex items-start gap-2"
                      >
                        <span className="text-sm">{factor.severity === "high" ? "🔴" : "🟠"}</span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-rose-950">{factor.title}</span>
                            <span className="text-[10px] font-mono text-rose-700 bg-white px-1.5 py-0.5 rounded border border-rose-200">
                              {factor.currentValue}
                            </span>
                          </div>
                          <p className="text-[11px] text-rose-800/80 mt-0.5">{factor.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Parent Notification Banner */}
              <div className="p-5 bg-gradient-to-r from-rose-50 to-indigo-50 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-5 h-5 text-rose-600" />
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      PARENT NOTIFICATION DISPATCH
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 max-w-xl">
                    Review this student&apos;s academic performance report and notify the registered
                    guardian ({selectedProfile.ParentEmail} / {selectedProfile.ParentsMobileNumber}) via Email, SMS, or Both.
                  </p>
                </div>

                <button
                  onClick={() => setShowNotificationModal(true)}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  Configure &amp; Send Notification
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ML RISK MODEL & CONFUSION MATRIX */}
      {facultyActiveTab === "ml_diagnostics" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 mb-4 gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {evalInfo.modelName} Evaluation
                </h2>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                {evalInfo.validationMethod} (Train: {evalInfo.trainCount} / Test: {evalInfo.testCount})
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-4">{evalInfo.notes}</p>

            {/* Excluded Features (Zero Leakage Guarantee) */}
            <div className="flex items-center gap-2 flex-wrap mb-6">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Excluded from Inputs:
              </span>
              {evalInfo.excludedFeatures.map((feat) => (
                <span
                  key={feat}
                  className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                >
                  {feat}
                </span>
              ))}
            </div>

            {/* Model Evaluation Metrics Grid (Held-Out Test Set) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <span className="text-xs font-semibold text-slate-500 uppercase block">
                  Test Accuracy
                </span>
                <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                  {(evalInfo.accuracy * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  On {evalInfo.testCount} unseen records
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <span className="text-xs font-semibold text-slate-500 uppercase block">
                  Precision
                </span>
                <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                  {(evalInfo.precision * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Macro Precision</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <span className="text-xs font-semibold text-slate-500 uppercase block">Recall</span>
                <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                  {(evalInfo.recall * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Macro Recall</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <span className="text-xs font-semibold text-slate-500 uppercase block">
                  F1 Score
                </span>
                <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                  {(evalInfo.f1Score * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Harmonic Mean</span>
              </div>
            </div>

            {/* Confusion Matrix and Feature Importances */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                  Confusion Matrix — Held-Out Test Set (n = {evalInfo.testCount})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-xs font-mono">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600">
                        <th className="p-2 text-left">Actual \ Predicted</th>
                        <th className="p-2">High</th>
                        <th className="p-2">Medium</th>
                        <th className="p-2">Low</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {evalInfo.confusionMatrix.labels.map((rowLabel, rIdx) => (
                        <tr key={rowLabel}>
                          <td className="p-2.5 font-bold text-slate-800 text-left bg-slate-50">
                            {rowLabel}
                          </td>
                          {evalInfo.confusionMatrix.matrix[rIdx].map((val, cIdx) => (
                            <td
                              key={cIdx}
                              className={`p-2.5 tabular-nums ${
                                rIdx === cIdx
                                  ? "bg-emerald-50 text-emerald-800 font-bold"
                                  : val > 0
                                  ? "bg-rose-50/50 text-rose-700"
                                  : "text-slate-400"
                              }`}
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                  Dynamic Feature Importance (Split Share)
                </h3>
                <div className="space-y-2.5">
                  {evalInfo.featureImportances.map((item) => (
                    <div key={item.feature} className="text-xs">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-slate-700 font-medium">{item.feature}</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {(item.importance * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5">
                        <div
                          className="bg-indigo-600 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, item.importance * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Dataset Scope Notice:</strong> The uploaded dataset contains{" "}
                {evalInfo.sampleCount} illustrative student records with threshold-derived risk
                labels and no separate future-semester mark column. Replace with historical
                verified outcomes for production deployment.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NOTIFICATION HISTORY LOGS */}
      {facultyActiveTab === "notification_history" && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex justify-between items-center">
            <div>
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                PARENT NOTIFICATION AUDIT TRAIL
              </h2>
              <p className="text-[11px] text-slate-500">
                Log of parent alerts dispatched by faculty advisors
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-600">
              Total Logged: {logs.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Roll Number</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Recipient Email</th>
                  <th className="py-3 px-4">Email Status</th>
                  <th className="py-3 px-4">Recipient Phone</th>
                  <th className="py-3 px-4">SMS Status</th>
                  <th className="py-3 px-4">Faculty Advisor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No parent notifications have been dispatched yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-500">{log.timestamp}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{log.studentName}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{log.studentId}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {log.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {log.recipientParentEmail || "—"}
                      </td>
                      <td className="py-3 px-4">
                        {log.emailStatus === "SENT" ? (
                          <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            ✓ Sent
                          </span>
                        ) : log.emailStatus === "NOT_CONFIGURED" ? (
                          <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            ⚠ Unconfigured
                          </span>
                        ) : (
                          <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            ✕ Failed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {log.recipientParentPhone || "—"}
                      </td>
                      <td className="py-3 px-4">
                        {log.smsStatus === "SENT" ? (
                          <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            ✓ Sent
                          </span>
                        ) : log.smsStatus === "NOT_CONFIGURED" ? (
                          <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            ⚠ Unconfigured
                          </span>
                        ) : (
                          <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            ✕ Failed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">{log.sentByFaculty}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Parent Notification Modal */}
      {selectedStudent && selectedProfile && (
        <ParentNotificationModal
          student={selectedStudent}
          profile={selectedProfile}
          facultyEmail={facultyEmail}
          isOpen={showNotificationModal}
          onClose={() => setShowNotificationModal(false)}
          onNotificationSent={(newLog) => {
            setLogs([newLog, ...logs]);
          }}
          onProfileUpdated={onProfileUpdated}
        />
      )}
    </div>
  );
};
