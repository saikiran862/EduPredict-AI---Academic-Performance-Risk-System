import React, { useState, useMemo, useEffect } from "react";
import { StudentAcademicRecord } from "../data/studentsDataset";
import { simulateWhatIfPerformance } from "../utils/mlEngine";
import {
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  RotateCcw,
  CheckCircle,
  Sparkles,
  Save,
  BookOpen,
  GraduationCap,
  CalendarCheck,
  FileCheck,
  Clock,
  Target
} from "lucide-react";

interface WhatIfSimulatorProps {
  student: StudentAcademicRecord;
  allStudents: StudentAcademicRecord[];
  onUpdateStudentRecord?: (updatedRecord: StudentAcademicRecord) => void;
}

export const WhatIfSimulator: React.FC<WhatIfSimulatorProps> = ({
  student,
  allStudents,
  onUpdateStudentRecord
}) => {
  // 5 Interactive Semester Academic Levers
  const [attendance, setAttendance] = useState<number>(student.Attendance_Percentage);
  const [internalMarks, setInternalMarks] = useState<number>(student.Internal_Marks_20);
  const [assignmentMarks, setAssignmentMarks] = useState<number>(student.Assignment_Marks_20);
  const [semesterExam, setSemesterExam] = useState<number>(student.Semester_Exam_Marks_100);
  const [studyHours, setStudyHours] = useState<number>(student.Study_Hours_Per_Day);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Sync state if student prop updates
  useEffect(() => {
    setAttendance(student.Attendance_Percentage);
    setInternalMarks(student.Internal_Marks_20);
    setAssignmentMarks(student.Assignment_Marks_20);
    setSemesterExam(student.Semester_Exam_Marks_100);
    setStudyHours(student.Study_Hours_Per_Day);
  }, [student]);

  // Dynamic simulation: GPA automatically changes based on the 5 levers
  const simulation = useMemo(() => {
    return simulateWhatIfPerformance(
      student,
      {
        attendance,
        internalMarks,
        assignmentMarks,
        semesterExamMarks: semesterExam,
        studyHours
      },
      allStudents
    );
  }, [student, allStudents, attendance, internalMarks, assignmentMarks, semesterExam, studyHours]);

  const handleReset = () => {
    setAttendance(student.Attendance_Percentage);
    setInternalMarks(student.Internal_Marks_20);
    setAssignmentMarks(student.Assignment_Marks_20);
    setSemesterExam(student.Semester_Exam_Marks_100);
    setStudyHours(student.Study_Hours_Per_Day);
    setSaveSuccessMsg(null);
  };

  const hasAnyLeverChanged =
    attendance !== student.Attendance_Percentage ||
    internalMarks !== student.Internal_Marks_20 ||
    assignmentMarks !== student.Assignment_Marks_20 ||
    semesterExam !== student.Semester_Exam_Marks_100 ||
    studyHours !== student.Study_Hours_Per_Day;

  const handleApplySimulatedToRecord = () => {
    if (onUpdateStudentRecord) {
      const updatedRecord: StudentAcademicRecord = {
        ...student,
        GPA_10: simulation.simulatedGpa,
        Attendance_Percentage: attendance,
        Internal_Marks_20: internalMarks,
        Assignment_Marks_20: assignmentMarks,
        Semester_Exam_Marks_100: semesterExam,
        Study_Hours_Per_Day: studyHours
      };
      onUpdateStudentRecord(updatedRecord);
      setSaveSuccessMsg(
        `Dynamic GPA (${simulation.simulatedGpa.toFixed(2)}) and simulated academic levers saved to student record!`
      );
      setTimeout(() => setSaveSuccessMsg(null), 4500);
    }
  };

  const internalPct = ((internalMarks / 20) * 100).toFixed(1);
  const assignPct = ((assignmentMarks / 20) * 100).toFixed(1);
  const gpaDiff = simulation.estimatedImprovement;
  const isTargetAchieved = simulation.simulatedGpa >= student.Target_GPA;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">What-If Academic Simulation</h2>
            <p className="text-xs text-slate-500">
              GPA automatically updates in real time as you adjust semester performance levers below
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {hasAnyLeverChanged && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Levers
            </button>
          )}

          {onUpdateStudentRecord && hasAnyLeverChanged && (
            <button
              type="button"
              onClick={handleApplySimulatedToRecord}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Save this dynamic GPA & simulated metrics into the student record"
            >
              <Save className="w-3.5 h-3.5" />
              Apply to Student Record
            </button>
          )}
        </div>
      </div>

      {/* Success Notification Alert */}
      {saveSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs cursor-pointer font-bold px-2 py-0.5"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Outcomes Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-sm">
        {/* Baseline GPA */}
        <div className="bg-slate-800/40 rounded-lg p-2.5 border border-slate-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider block">
              Current Baseline GPA
            </span>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-700/60 text-slate-300">
              Actual Record
            </span>
          </div>
          <div className="my-1">
            <span className="text-2xl font-bold font-mono text-white tabular-nums">
              {student.GPA_10.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1">/ 10</span>
          </div>
          <span className="text-[11px] text-slate-400">Baseline Starting Point</span>
        </div>

        {/* Dynamic Simulated GPA (Auto-Calculated) */}
        <div className="bg-slate-800/60 rounded-lg p-2.5 border border-indigo-400/50 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-400" />
              Simulated GPA
            </span>
            {gpaDiff !== 0 ? (
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                  gpaDiff > 0
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                }`}
              >
                {gpaDiff > 0 ? `+${gpaDiff.toFixed(2)}` : gpaDiff.toFixed(2)}
              </span>
            ) : (
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-700/60 text-slate-300">
                At Baseline
              </span>
            )}
          </div>
          <div className="my-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-emerald-300 tabular-nums">
              {simulation.simulatedGpa.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-emerald-400/80">/ 10</span>
            {gpaDiff !== 0 && (
              <span className="text-xs font-bold text-emerald-400 flex items-center">
                {gpaDiff > 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5 inline text-emerald-400" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 inline text-rose-400" />
                )}
              </span>
            )}
          </div>
          <span className="text-[11px] text-indigo-200/90 font-medium">
            Auto-calculated from levers
          </span>
        </div>

        {/* Target Milestone */}
        <div className="bg-slate-800/40 rounded-lg p-2.5 border border-slate-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider block">
              Target Goal
            </span>
            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                isTargetAchieved
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
              }`}
            >
              {isTargetAchieved ? "Goal Achieved" : "In Progress"}
            </span>
          </div>
          <div className="my-1">
            <span className="text-2xl font-bold font-mono text-white tabular-nums">
              {student.Target_GPA.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1">/ 10</span>
          </div>
          <span className="text-[11px] text-slate-300">
            {isTargetAchieved
              ? "Exceeds target by +" + (simulation.simulatedGpa - student.Target_GPA).toFixed(2)
              : (student.Target_GPA - simulation.simulatedGpa).toFixed(2) + " to reach target"}
          </span>
        </div>

        {/* Simulated Risk Level */}
        <div className="bg-slate-800/40 rounded-lg p-2.5 border border-slate-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Simulated Risk Level
            </span>
            <span className="text-[9px] font-mono text-slate-400">Random Forest</span>
          </div>
          <div className="my-1">
            <span
              className={`inline-block px-2.5 py-0.5 text-xs font-bold rounded-md uppercase ${
                simulation.simulatedRiskLevel === "High"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : simulation.simulatedRiskLevel === "Medium"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              }`}
            >
              {simulation.simulatedRiskLevel} Risk
            </span>
          </div>
          <span className="text-[11px] text-slate-400 block">
            {(simulation.simulatedProbabilities[simulation.simulatedRiskLevel] * 100).toFixed(0)}% model confidence
          </span>
        </div>
      </div>

      {/* Dynamic Breakdown & Impact Banner */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
          <span className="font-semibold text-slate-800">Automatic GPA Calculation:</span>
          <span className="text-slate-500 hidden sm:inline">
            GPA automatically shifts as you move semester marks, study hours, or attendance.
          </span>
        </div>

        {/* Live Lever Contributions */}
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono">
          <span className="text-[10px] font-sans font-bold text-slate-400 uppercase mr-1">
            Impact:
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border ${
              simulation.leverContributions.examContribution >= 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
            title="Semester Exam contribution"
          >
            Exam: {simulation.leverContributions.examContribution >= 0 ? "+" : ""}
            {simulation.leverContributions.examContribution.toFixed(2)}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border ${
              simulation.leverContributions.internalContribution >= 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
            title="Internal Marks contribution"
          >
            Internal: {simulation.leverContributions.internalContribution >= 0 ? "+" : ""}
            {simulation.leverContributions.internalContribution.toFixed(2)}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border ${
              simulation.leverContributions.assignmentContribution >= 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
            title="Assignment Score contribution"
          >
            Assign: {simulation.leverContributions.assignmentContribution >= 0 ? "+" : ""}
            {simulation.leverContributions.assignmentContribution.toFixed(2)}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border ${
              simulation.leverContributions.attendanceContribution >= 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
            title="Academic Percentage / Attendance contribution"
          >
            Acad %: {simulation.leverContributions.attendanceContribution >= 0 ? "+" : ""}
            {simulation.leverContributions.attendanceContribution.toFixed(2)}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border ${
              simulation.leverContributions.studyHoursContribution >= 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
            title="Study Hours contribution"
          >
            Hours: {simulation.leverContributions.studyHoursContribution >= 0 ? "+" : ""}
            {simulation.leverContributions.studyHoursContribution.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Semester Academic Performance Levers Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
            Semester Academic Performance Levers
          </h3>
          <span className="text-[11px] text-slate-500 font-medium">
            Adjust levers to dynamically simulate GPA
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Academic Percentage (Attendance %) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-slate-300 transition-colors flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                    <CalendarCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block">
                      Academic Percentage (Attendance %)
                    </label>
                    <span className="text-[10px] text-slate-500">Class & Lab Attendance Rate</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg tabular-nums">
                  {attendance.toFixed(1)}%
                </span>
              </div>

              <input
                type="range"
                min="40"
                max="100"
                step="0.5"
                value={attendance}
                onChange={(e) => setAttendance(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 my-2"
              />

              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>40%</span>
                <span className="font-semibold text-slate-700">
                  Baseline: {student.Attendance_Percentage.toFixed(1)}%
                </span>
                <span>100%</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Min Criterion: 80%</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAttendance((prev) => Math.max(40, +(prev - 1).toFixed(1)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  -1%
                </button>
                <button
                  type="button"
                  onClick={() => setAttendance((prev) => Math.min(100, +(prev + 1).toFixed(1)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  +1%
                </button>
              </div>
            </div>
          </div>

          {/* 2. Internal Marks (/20) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-slate-300 transition-colors flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <FileCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block">
                      Internal Marks (/20)
                    </label>
                    <span className="text-[10px] text-slate-500">Mid-term assessments ({internalPct}%)</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg tabular-nums">
                  {internalMarks.toFixed(1)} / 20
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="20"
                step="0.25"
                value={internalMarks}
                onChange={(e) => setInternalMarks(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 my-2"
              />

              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0</span>
                <span className="font-semibold text-slate-700">
                  Baseline: {student.Internal_Marks_20.toFixed(1)}/20
                </span>
                <span>20</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Weight: ~25%</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setInternalMarks((prev) => Math.max(0, +(prev - 0.5).toFixed(2)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  -0.5
                </button>
                <button
                  type="button"
                  onClick={() => setInternalMarks((prev) => Math.min(20, +(prev + 0.5).toFixed(2)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  +0.5
                </button>
              </div>
            </div>
          </div>

          {/* 3. Assignment Score (/20) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-slate-300 transition-colors flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block">
                      Assignment Score (/20)
                    </label>
                    <span className="text-[10px] text-slate-500">Coursework quality ({assignPct}%)</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg tabular-nums">
                  {assignmentMarks.toFixed(1)} / 20
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="20"
                step="0.25"
                value={assignmentMarks}
                onChange={(e) => setAssignmentMarks(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 my-2"
              />

              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0</span>
                <span className="font-semibold text-slate-700">
                  Baseline: {student.Assignment_Marks_20.toFixed(1)}/20
                </span>
                <span>20</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Weight: ~15%</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAssignmentMarks((prev) => Math.max(0, +(prev - 0.5).toFixed(2)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  -0.5
                </button>
                <button
                  type="button"
                  onClick={() => setAssignmentMarks((prev) => Math.min(20, +(prev + 0.5).toFixed(2)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  +0.5
                </button>
              </div>
            </div>
          </div>

          {/* 4. Semester Exam Marks (/100) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-slate-300 transition-colors flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block">
                      Semester Exam Marks (/100)
                    </label>
                    <span className="text-[10px] text-slate-500">End-semester theory examinations</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg tabular-nums">
                  {semesterExam.toFixed(1)} / 100
                </span>
              </div>

              <input
                type="range"
                min="30"
                max="100"
                step="0.5"
                value={semesterExam}
                onChange={(e) => setSemesterExam(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 my-2"
              />

              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>30</span>
                <span className="font-semibold text-slate-700">
                  Baseline: {student.Semester_Exam_Marks_100.toFixed(1)}/100
                </span>
                <span>100</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Highest Weight: ~45%</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSemesterExam((prev) => Math.max(30, +(prev - 1).toFixed(1)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => setSemesterExam((prev) => Math.min(100, +(prev + 1).toFixed(1)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  +1
                </button>
              </div>
            </div>
          </div>

          {/* 5. Study Hours Per Day */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-slate-300 transition-colors flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block">
                      Study Hours Per Day
                    </label>
                    <span className="text-[10px] text-slate-500">Daily focused academic study</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg tabular-nums">
                  {studyHours.toFixed(1)} hrs/day
                </span>
              </div>

              <input
                type="range"
                min="0.5"
                max="8.0"
                step="0.2"
                value={studyHours}
                onChange={(e) => setStudyHours(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 my-2"
              />

              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0.5 hr</span>
                <span className="font-semibold text-slate-700">
                  Baseline: {student.Study_Hours_Per_Day.toFixed(1)} hrs
                </span>
                <span>8.0 hrs</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Effort Multiplier</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setStudyHours((prev) => Math.max(0.5, +(prev - 0.5).toFixed(1)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  -0.5h
                </button>
                <button
                  type="button"
                  onClick={() => setStudyHours((prev) => Math.min(8.0, +(prev + 0.5).toFixed(1)))}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer"
                >
                  +0.5h
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
