import React from "react";
import { StudentAcademicRecord } from "../data/studentsDataset";
import { StudentProfileData } from "../data/studentProfiles";
import {
  predictFuturePerformance,
  identifyRiskFactors,
  calculateRequiredImprovement,
  generateRecommendations
} from "../utils/mlEngine";
import {
  User,
  TrendingUp,
  AlertTriangle,
  Target,
  CheckCircle2,
  Clock,
  Compass,
  Info,
  Sparkles,
  ShieldCheck
} from "lucide-react";

interface StudentDashboardProps {
  student: StudentAcademicRecord;
  profile: StudentProfileData;
  allStudents: StudentAcademicRecord[];
  onOpenProfileModal: () => void;
}

const riskBadgeClasses = (level: "High" | "Medium" | "Low") => {
  if (level === "High") return "bg-rose-100 text-rose-800 border-rose-200";
  if (level === "Medium") return "bg-amber-100 text-amber-800 border-amber-200";
  return "bg-emerald-100 text-emerald-800 border-emerald-200";
};

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  student,
  profile,
  allStudents,
  onOpenProfileModal
}) => {
  // Calculations derived strictly from the active dataset schema
  const prediction = predictFuturePerformance(student, allStudents);
  const riskFactors = identifyRiskFactors(student);
  const improvementItems = calculateRequiredImprovement(student);
  const recommendations = generateRecommendations(student);

  const studyGap = +(student.Recommended_Study_Hours_Per_Day - student.Study_Hours_Per_Day).toFixed(1);
  const mlConfidencePct = Math.round(
    (prediction.riskProbabilities[prediction.predictedRiskLevel] || 0) * 100
  );
  const datasetRiskLabel = student.Academic_Risk_Label_Raw || `${student.Academic_Risk_Level} Risk`;
  const hasDemographics = student.Gender && student.Gender !== "Not Specified";

  return (
    <div className="space-y-6">
      {/* Student Profile Quick Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
            {student.Name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {student.Name}
              </h1>
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                {student.Student_ID}
              </span>
              <span
                title="Label recorded in uploaded dataset"
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${riskBadgeClasses(
                  student.Academic_Risk_Level
                )}`}
              >
                Dataset: {datasetRiskLabel}
              </span>
              <span
                title="Independent prediction from Random Forest model trained without target leakage"
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${riskBadgeClasses(
                  prediction.predictedRiskLevel
                )}`}
              >
                ML: {prediction.predictedRiskLevel} Risk ({mlConfidencePct}%)
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 flex-wrap">
              <span>{student.Department}</span>
              <span aria-hidden="true">·</span>
              <span>{student.Year}</span>
              <span aria-hidden="true">·</span>
              <span>Batch: {profile.Batch}</span>
              {hasDemographics && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Age: {student.Age} ({student.Gender})
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenProfileModal}
            className="px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors border border-indigo-100 flex items-center gap-1.5 cursor-pointer"
          >
            <User className="w-3.5 h-3.5" />
            View Student Profile
          </button>
        </div>
      </div>

      {/*
        SECTION 1: STUDENT DETAILS
        Displays exact uploaded dataset columns on /100 scale + Current vs Recommended Study Hours
      */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              1. STUDENT DETAILS
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Roll No: <strong className="font-mono text-slate-700">{student.Student_ID}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-6 w-1/3">Metric</th>
                <th className="py-3 px-6 w-1/3">Current Value</th>
                <th className="py-3 px-6 w-1/3">Target / Recommended</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-3.5 px-6 font-semibold text-slate-900">Assignment Marks (/100)</td>
                <td className="py-3.5 px-6 font-mono font-bold text-slate-800 tabular-nums">
                  {student.Assignment_Marks_100.toFixed(1)} / 100
                </td>
                <td className="py-3.5 px-6 font-mono font-semibold text-indigo-600 tabular-nums">
                  70.0 / 100
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-3.5 px-6 font-semibold text-slate-900">Internal Marks (/100)</td>
                <td className="py-3.5 px-6 font-mono font-bold text-slate-800 tabular-nums">
                  {student.Internal_Marks_100.toFixed(1)} / 100
                </td>
                <td className="py-3.5 px-6 font-mono font-semibold text-indigo-600 tabular-nums">
                  65.0 / 100
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-3.5 px-6 font-semibold text-slate-900">Academic Marks (/100)</td>
                <td className="py-3.5 px-6 font-mono font-bold text-slate-800 tabular-nums">
                  {student.Academic_Marks_100.toFixed(1)} / 100
                </td>
                <td className="py-3.5 px-6 font-mono font-semibold text-indigo-600 tabular-nums">
                  75.0 / 100
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-3.5 px-6 font-semibold text-slate-900">Attendance (%)</td>
                <td className="py-3.5 px-6 font-mono font-bold text-slate-800 tabular-nums">
                  {student.Attendance_Percentage.toFixed(1)}%
                </td>
                <td className="py-3.5 px-6 font-mono font-semibold text-indigo-600 tabular-nums">
                  75.0%
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-3.5 px-6 font-semibold text-slate-900">Daily Study Hours</td>
                <td className="py-3.5 px-6 font-mono font-bold text-slate-800 tabular-nums">
                  {student.Study_Hours_Per_Day.toFixed(1)} hrs/day
                </td>
                <td className="py-3.5 px-6 font-mono font-bold text-emerald-700 tabular-nums">
                  {student.Recommended_Study_Hours_Per_Day.toFixed(1)} hrs/day
                  {studyGap > 0 && (
                    <span className="ml-2 text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      +{studyGap.toFixed(1)} hrs/day needed
                    </span>
                  )}
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50 transition-colors bg-slate-50/40">
                <td className="py-3.5 px-6 font-semibold text-slate-900">Academic Risk Classification</td>
                <td className="py-3.5 px-6">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block mb-1">
                    Dataset Risk Label
                  </span>
                  <span
                    className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${riskBadgeClasses(
                      student.Academic_Risk_Level
                    )}`}
                  >
                    {datasetRiskLabel}
                  </span>
                </td>
                <td className="py-3.5 px-6">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block mb-1">
                    Independent ML Prediction
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${riskBadgeClasses(
                        prediction.predictedRiskLevel
                      )}`}
                    >
                      {prediction.predictedRiskLevel} Risk ({mlConfidencePct}%)
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      H:{Math.round(prediction.riskProbabilities.High * 100)}% · M:
                      {Math.round(prediction.riskProbabilities.Medium * 100)}% · L:
                      {Math.round(prediction.riskProbabilities.Low * 100)}%
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/*
        GRID ROW:
        SECTION 2: INDICATOR-BASED PERFORMANCE ESTIMATE & ML RISK (Amber)
        SECTION 3: IDENTIFIED RISK FACTORS (Rose)
      */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 2: PERFORMANCE ESTIMATE & INDEPENDENT ML RISK */}
        <div className="bg-gradient-to-br from-amber-500/10 via-amber-50/40 to-white border border-amber-200/90 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-amber-200/60 mb-4 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-700" />
                <h2 className="text-sm font-bold text-amber-950 uppercase tracking-wider">
                  2. PERFORMANCE ESTIMATE &amp; ML RISK
                </h2>
              </div>
              <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded">
                Indicator Estimate
              </span>
            </div>

            <div className="space-y-3">
              {/* Current Baseline */}
              <div className="p-4 rounded-xl bg-white/80 border border-amber-200 shadow-xs">
                <span className="text-xs font-bold text-slate-700 block mb-1">
                  Without Additional Intervention (Indicator Estimate)
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-amber-900 font-mono tabular-nums">
                    {prediction.withoutInterventionPct.toFixed(1)} / 100
                  </span>
                  <span className="text-xs font-semibold text-slate-500 font-mono">
                    (equiv. {prediction.withoutInterventionGpa.toFixed(2)} / 10)
                  </span>
                </div>
              </div>

              {/* With Recommended Improvement */}
              <div className="p-4 rounded-xl bg-white/90 border border-emerald-300 shadow-xs">
                <span className="text-xs font-bold text-emerald-900 block mb-1">
                  With Recommended Study Hours &amp; Targets
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
                    {prediction.withImprovementPct.toFixed(1)} / 100
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 font-mono">
                    (equiv. {prediction.withImprovementGpa.toFixed(2)} / 10)
                  </span>
                </div>
              </div>

              {/* Independent ML Risk Probabilities */}
              <div className="p-4 rounded-xl bg-white/90 border border-indigo-200 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    Independent ML Risk Probabilities
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${riskBadgeClasses(
                      prediction.predictedRiskLevel
                    )}`}
                  >
                    {prediction.predictedRiskLevel} Risk
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
                  <div className="p-1.5 rounded-lg bg-rose-50 border border-rose-100 text-rose-800">
                    High: <strong>{Math.round(prediction.riskProbabilities.High * 100)}%</strong>
                  </div>
                  <div className="p-1.5 rounded-lg bg-amber-50 border border-amber-100 text-amber-800">
                    Med: <strong>{Math.round(prediction.riskProbabilities.Medium * 100)}%</strong>
                  </div>
                  <div className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-800">
                    Low: <strong>{Math.round(prediction.riskProbabilities.Low * 100)}%</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-amber-200/60 text-[11px] text-amber-900/85 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
            <span>{prediction.projectionNote}</span>
          </div>
        </div>

        {/* SECTION 3: IDENTIFIED RISK FACTORS */}
        <div className="bg-gradient-to-br from-rose-500/10 via-rose-50/40 to-white border border-rose-200/90 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-rose-200/60 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-700" />
                <h2 className="text-sm font-bold text-rose-950 uppercase tracking-wider">
                  3. IDENTIFIED RISK FACTORS
                </h2>
              </div>
              <span className="text-[10px] font-semibold text-rose-800 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded">
                {riskFactors.length} Flagged
              </span>
            </div>

            <p className="text-xs text-rose-900/80 mb-4">
              Dynamic risk indicators computed from marks (/100), attendance, and study-hour gap:
            </p>

            {riskFactors.length === 0 ? (
              <div className="p-6 bg-white/80 rounded-xl border border-rose-200 text-center text-xs text-slate-600">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <p className="font-semibold text-slate-800">No Critical Risk Factors Identified</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Student maintains safe margins across attendance, assignments, internals, academic marks, and study pace.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {riskFactors.map((factor) => (
                  <div
                    key={factor.id}
                    className="p-3 bg-white/90 rounded-xl border border-rose-200/80 shadow-xs flex items-start gap-2.5"
                  >
                    <span className="text-sm mt-0.5">{factor.severity === "high" ? "🔴" : "🟠"}</span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-950">{factor.title}</span>
                        <span className="text-[10px] font-mono text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 whitespace-nowrap">
                          {factor.currentValue}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                        {factor.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-rose-200/60 text-[11px] text-rose-800/80 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 text-rose-600" />
            <span>
              Benchmark thresholds: Attendance 75%, Assignment 70/100, Internal 65/100, Academic 75/100.
            </span>
          </div>
        </div>
      </div>

      {/*
        SECTION 4: REQUIRED IMPROVEMENT (TO REACH TARGET)
      */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              4. REQUIRED IMPROVEMENT (TO REACH TARGET)
            </h2>
          </div>
          <span className="text-xs text-slate-500">Benchmark Gaps &amp; Actionable Targets</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-6">Metric</th>
                <th className="py-3 px-6">Current Value</th>
                <th className="py-3 px-6">Required Target</th>
                <th className="py-3 px-6">Improvement Needed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {improvementItems.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3.5 px-6 font-semibold text-slate-900">{item.metric}</td>
                  <td className="py-3.5 px-6 font-mono text-slate-700 tabular-nums">{item.currentValue}</td>
                  <td className="py-3.5 px-6 font-mono text-slate-700 tabular-nums">{item.requiredTarget}</td>
                  <td className="py-3.5 px-6 font-mono tabular-nums">
                    {item.isAchieved ? (
                      <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {item.improvementNeeded}
                      </span>
                    ) : (
                      <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                        {item.improvementNeeded}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/*
        SECTION 5: PERSONALIZED RECOMMENDATIONS (Green Card)
      */}
      <div className="bg-gradient-to-br from-emerald-500/10 via-emerald-50/50 to-white border border-emerald-200 rounded-2xl p-6 sm:p-7 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-emerald-200/70 mb-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-emerald-950 uppercase tracking-wider">
              5. PERSONALIZED RECOMMENDATIONS
            </h2>
          </div>
          <span className="text-xs font-semibold text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full border border-emerald-200">
            Tailored Action Plan
          </span>
        </div>

        {/* Dynamic Checklist */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
          {recommendations.recommendations.map((rec, idx) => (
            <div
              key={idx}
              className="p-3 bg-white/90 rounded-xl border border-emerald-200 shadow-xs flex items-start gap-2.5"
            >
              <span className="text-emerald-600 font-bold text-base leading-none mt-0.5">✓</span>
              <span className="text-xs text-slate-800 font-medium leading-relaxed">{rec}</span>
            </div>
          ))}
        </div>

        {/* Study Hours Comparison & Areas to Focus On */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-emerald-200/70">
          <div className="p-4 bg-white/90 rounded-xl border border-emerald-200 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-emerald-700" />
              <h3 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                Study Hours Plan
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-slate-500 uppercase block font-semibold">Current</span>
                <span className="text-sm font-bold text-slate-800 font-mono tabular-nums">
                  {recommendations.studyHoursCurrent.toFixed(1)} hrs/d
                </span>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] text-emerald-700 uppercase block font-semibold">Recommended</span>
                <span className="text-sm font-bold text-emerald-800 font-mono tabular-nums">
                  {recommendations.studyHoursRecommended.toFixed(1)} hrs/d
                </span>
              </div>
              <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200">
                <span className="text-[10px] text-indigo-700 uppercase block font-semibold">Additional</span>
                <span className="text-sm font-bold text-indigo-800 font-mono tabular-nums">
                  +{recommendations.studyHoursAdditional.toFixed(1)} hrs/d
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 mt-2.5">
              Directly reflects the uploaded dataset&apos;s Current Study Hours/Day vs Recommended Study Hours/Day difference.
            </p>
          </div>

          <div className="p-4 bg-white/90 rounded-xl border border-emerald-200 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Compass className="w-4 h-4 text-emerald-700" />
              <h3 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                Areas to Focus On
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recommendations.focusAreas.map((area, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg"
                >
                  • {area}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-3">
              Derived from assignment marks, internal marks, academic marks, attendance, and study-hour gap.
            </p>
          </div>
        </div>
      </div>

      {/*
        SECTION 6: EXPECTED OUTCOME (Blue Info Box)
      */}
      <div className="bg-gradient-to-r from-blue-500/10 via-indigo-50/50 to-blue-50 border border-blue-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 pb-2 mb-3 border-b border-blue-200/60">
          <Sparkles className="w-4 h-4 text-blue-700" />
          <h2 className="text-sm font-bold text-blue-950 uppercase tracking-wider">
            6. EXPECTED OUTCOME
          </h2>
        </div>

        <p className="text-xs text-blue-900 leading-relaxed">{recommendations.expectedOutcome}</p>

        <div className="mt-3 flex items-center gap-2 text-[11px] text-blue-700 font-medium">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>Indicator-based guidance only. Consistent execution and verified assessments determine real outcomes.</span>
        </div>
      </div>
    </div>
  );
};
