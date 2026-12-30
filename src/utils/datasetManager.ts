import * as XLSX from "xlsx";
import {
  INITIAL_STUDENTS_DATASET,
  StudentAcademicRecord,
  buildStudentRecordFromNewSchema
} from "../data/studentsDataset";

// Bumped to v2 so old 66-record dataset is completely removed from active workflow
const OLD_STORAGE_DATASET_KEY = "edupredict_academic_dataset_v1";
const STORAGE_DATASET_KEY = "edupredict_academic_dataset_v2";

export function loadCurrentDataset(): StudentAcademicRecord[] {
  // Always clear legacy v1 cached dataset so old and new records are never mixed
  try {
    if (localStorage.getItem(OLD_STORAGE_DATASET_KEY)) {
      localStorage.removeItem(OLD_STORAGE_DATASET_KEY);
    }
  } catch {
    // ignore storage errors
  }

  try {
    const raw = localStorage.getItem(STORAGE_DATASET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && "Academic_Marks_100" in parsed[0]) {
        return parsed;
      }
    }
  } catch (e) {
    console.error("Failed to load dataset from localStorage", e);
  }
  saveCurrentDataset(INITIAL_STUDENTS_DATASET);
  return INITIAL_STUDENTS_DATASET;
}

export function saveCurrentDataset(dataset: StudentAcademicRecord[]) {
  try {
    localStorage.setItem(STORAGE_DATASET_KEY, JSON.stringify(dataset));
  } catch (e) {
    console.error("Failed to save dataset to localStorage", e);
  }
}

export function resetDatasetToInitial(): StudentAcademicRecord[] {
  localStorage.removeItem(OLD_STORAGE_DATASET_KEY);
  localStorage.removeItem(STORAGE_DATASET_KEY);
  saveCurrentDataset(INITIAL_STUDENTS_DATASET);
  return INITIAL_STUDENTS_DATASET;
}

export function getStudentByRollNumber(
  rollNumber: string,
  dataset?: StudentAcademicRecord[]
): StudentAcademicRecord | undefined {
  const list = dataset || loadCurrentDataset();
  const searchId = rollNumber.trim().toUpperCase();
  return list.find((s) => s.Student_ID.toUpperCase() === searchId);
}

export function ensureStudentInDataset(
  studentId: string,
  name: string,
  dept: string,
  year = "Year 3"
): StudentAcademicRecord {
  const current = loadCurrentDataset();
  const searchId = studentId.trim().toUpperCase();
  const existing = current.find((s) => s.Student_ID.toUpperCase() === searchId);
  if (existing) {
    existing.Name = name;
    existing.Department = dept;
    existing.Year = year;
    saveCurrentDataset(current);
    return existing;
  }

  const newRecord = buildStudentRecordFromNewSchema({
    rollNo: searchId,
    name,
    assignmentMarks100: 65,
    internalMarks100: 65,
    academicMarks100: 65,
    attendancePct: 75,
    currentStudyHours: 2.5,
    recommendedStudyHours: 3.0,
    riskLevelRaw: "Low Risk",
    department: dept,
    year
  });

  current.push(newRecord);
  saveCurrentDataset(current);
  return newRecord;
}

// Export dataset to Excel using the canonical new column names
export function exportDatasetToExcel(
  dataset: StudentAcademicRecord[],
  fileName = "student_academic_dataset_with_risk_levels.xlsx"
) {
  const rows = dataset.map((s) => ({
    "Student Roll No": s.Student_ID,
    "Student Name": s.Name,
    "Assignment Marks (/100)": s.Assignment_Marks_100,
    "Internal Marks (/100)": s.Internal_Marks_100,
    "Academic Marks (/100)": s.Academic_Marks_100,
    "Attendance (%)": s.Attendance_Percentage,
    "Current Study Hours/Day": s.Study_Hours_Per_Day,
    "Recommended Study Hours/Day": s.Recommended_Study_Hours_Per_Day,
    "Academic Risk Level": s.Academic_Risk_Label_Raw || `${s.Academic_Risk_Level} Risk`
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Student_Dataset");
  XLSX.writeFile(wb, fileName);
}

export interface DatasetImportSummary {
  records: StudentAcademicRecord[];
  duplicatesSkipped: number;
  invalidRowsSkipped: number;
  warnings: string[];
}

function parseNumeric(val: unknown, fallback: number, min: number, max: number, label: string, warnings: string[], roll: string): number {
  if (val === undefined || val === null || String(val).trim() === "") {
    warnings.push(`${roll}: missing "${label}", defaulted to ${fallback}.`);
    return fallback;
  }
  const num = Number(val);
  if (!Number.isFinite(num)) {
    warnings.push(`${roll}: invalid "${label}" ("${val}"), defaulted to ${fallback}.`);
    return fallback;
  }
  if (num < min || num > max) {
    warnings.push(`${roll}: "${label}" (${num}) clamped to valid range [${min}, ${max}].`);
    return Math.min(max, Math.max(min, num));
  }
  return num;
}

// Parse uploaded Excel or CSV file with deduplication and validation
export async function parseUploadedExcelDetailed(file: File): Promise<DatasetImportSummary> {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet);

  if (!rawRows || rawRows.length === 0) {
    throw new Error("The uploaded spreadsheet contains no readable rows.");
  }

  const seenRollNos = new Set<string>();
  const records: StudentAcademicRecord[] = [];
  const warnings: string[] = [];
  let duplicatesSkipped = 0;
  let invalidRowsSkipped = 0;

  rawRows.forEach((row, idx) => {
    const rawRoll = String(
      row["Student Roll No"] ??
        row["Roll No"] ??
        row["Student_ID"] ??
        row["Student ID"] ??
        row["Roll Number"] ??
        ""
    ).trim().toUpperCase();

    if (!rawRoll) {
      invalidRowsSkipped++;
      warnings.push(`Row ${idx + 2}: skipped because Student Roll No is missing.`);
      return;
    }

    if (seenRollNos.has(rawRoll)) {
      duplicatesSkipped++;
      warnings.push(`Row ${idx + 2}: duplicate Roll No "${rawRoll}" skipped.`);
      return;
    }
    seenRollNos.add(rawRoll);

    const name = String(row["Student Name"] ?? row["Name"] ?? row["Student_Name"] ?? "").trim();
    if (!name) {
      warnings.push(`${rawRoll}: missing Student Name, used Roll No as placeholder.`);
    }

    const assign100 = parseNumeric(
      row["Assignment Marks (/100)"] ?? row["Assignment Marks"] ?? row["Assignment_Marks_100"],
      0,
      0,
      100,
      "Assignment Marks (/100)",
      warnings,
      rawRoll
    );
    const internal100 = parseNumeric(
      row["Internal Marks (/100)"] ?? row["Internal Marks"] ?? row["Internal_Marks_100"],
      0,
      0,
      100,
      "Internal Marks (/100)",
      warnings,
      rawRoll
    );
    const academic100 = parseNumeric(
      row["Academic Marks (/100)"] ?? row["Academic Marks"] ?? row["Academic_Marks_100"],
      0,
      0,
      100,
      "Academic Marks (/100)",
      warnings,
      rawRoll
    );
    const attendance = parseNumeric(
      row["Attendance (%)"] ?? row["Attendance"] ?? row["Attendance_Percentage"],
      0,
      0,
      100,
      "Attendance (%)",
      warnings,
      rawRoll
    );
    const currHours = parseNumeric(
      row["Current Study Hours/Day"] ?? row["Study Hours Per Day"] ?? row["Study_Hours_Per_Day"],
      2.0,
      0,
      24,
      "Current Study Hours/Day",
      warnings,
      rawRoll
    );
    const recHours = parseNumeric(
      row["Recommended Study Hours/Day"] ?? row["Recommended_Study_Hours_Per_Day"],
      currHours,
      0,
      24,
      "Recommended Study Hours/Day",
      warnings,
      rawRoll
    );

    const riskRaw = String(
      row["Academic Risk Level"] ?? row["Academic_Risk_Level"] ?? "Low Risk"
    ).trim();

    records.push(
      buildStudentRecordFromNewSchema({
        rollNo: rawRoll,
        name: name || rawRoll,
        assignmentMarks100: assign100,
        internalMarks100: internal100,
        academicMarks100: academic100,
        attendancePct: attendance,
        currentStudyHours: currHours,
        recommendedStudyHours: recHours,
        riskLevelRaw: riskRaw
      })
    );
  });

  if (records.length === 0) {
    throw new Error("No valid student rows were found. Verify that 'Student Roll No' column is present.");
  }

  saveCurrentDataset(records);
  return { records, duplicatesSkipped, invalidRowsSkipped, warnings };
}

// Backwards-compatible wrapper returning records array directly
export async function parseUploadedExcel(file: File): Promise<StudentAcademicRecord[]> {
  const res = await parseUploadedExcelDetailed(file);
  return res.records;
}
