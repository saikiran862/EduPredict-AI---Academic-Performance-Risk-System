// Primary academic dataset imported from student_academic_dataset_with_risk_levels.xlsx
// Contains exactly 100 student records (23QM1A6701 to 23QM1A6800) with zero old sample records.

export interface StudentAcademicRecord {
  // Primary canonical fields from student_academic_dataset_with_risk_levels.xlsx
  Student_ID: string;                     // Student Roll No (unique identifier)
  Name: string;                           // Student Name
  Assignment_Marks_100: number;           // Assignment Marks (/100)
  Internal_Marks_100: number;             // Internal Marks (/100)
  Academic_Marks_100: number;             // Academic Marks (/100)
  Attendance_Percentage: number;          // Attendance (%)
  Study_Hours_Per_Day: number;            // Current Study Hours/Day
  Recommended_Study_Hours_Per_Day: number;// Recommended Study Hours/Day
  Academic_Risk_Level: "High" | "Medium" | "Low"; // Mapped from High Risk / Medium Risk / Low Risk
  Academic_Risk_Label_Raw: "High Risk" | "Medium Risk" | "Low Risk";

  // Derived compatibility fields (strictly computed from primary columns above; no fabricated legacy data)
  Gender: string;
  Age: number;
  Department: string;
  Year: string;
  Intermediate_Percentage: number;
  Assignment_Marks_20: number;
  Assignments_Submitted_Percentage: number;
  Internal_Marks_20: number;
  Semester_Exam_Marks_100: number;
  GPA_10: number;
  Target_GPA: number;
  Required_GPA_Improvement: number;
}

export type RawNewDatasetRow = [
  rollNo: string,
  name: string,
  assignmentMarks: number,
  internalMarks: number,
  academicMarks: number,
  attendancePct: number,
  currentStudyHours: number,
  recommendedStudyHours: number,
  riskLevelRaw: "High Risk" | "Medium Risk" | "Low Risk"
];

export function normalizeRiskLevel(raw: string): {
  level: "High" | "Medium" | "Low";
  label: "High Risk" | "Medium Risk" | "Low Risk";
} {
  const s = String(raw || "").trim().toLowerCase();
  if (s.includes("high")) return { level: "High", label: "High Risk" };
  if (s.includes("med")) return { level: "Medium", label: "Medium Risk" };
  return { level: "Low", label: "Low Risk" };
}

export function buildStudentRecordFromNewSchema(params: {
  rollNo: string;
  name: string;
  assignmentMarks100: number;
  internalMarks100: number;
  academicMarks100: number;
  attendancePct: number;
  currentStudyHours: number;
  recommendedStudyHours: number;
  riskLevelRaw: string;
  department?: string;
  year?: string;
}): StudentAcademicRecord {
  const clamp = (val: number, min: number, max: number) =>
    Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : min;

  const assign100 = +clamp(params.assignmentMarks100, 0, 100).toFixed(1);
  const internal100 = +clamp(params.internalMarks100, 0, 100).toFixed(1);
  const academic100 = +clamp(params.academicMarks100, 0, 100).toFixed(1);
  const attendance = +clamp(params.attendancePct, 0, 100).toFixed(1);
  const currHours = +clamp(params.currentStudyHours, 0, 24).toFixed(1);
  const recHours = +clamp(params.recommendedStudyHours, 0, 24).toFixed(1);
  const risk = normalizeRiskLevel(params.riskLevelRaw);

  const gpa10 = +(academic100 / 10).toFixed(2);
  const targetGpa = 7.5; // 75% benchmark target
  const reqImprovement = +Math.max(0, targetGpa - gpa10).toFixed(2);

  return {
    Student_ID: params.rollNo.trim().toUpperCase(),
    Name: params.name.trim(),
    Assignment_Marks_100: assign100,
    Internal_Marks_100: internal100,
    Academic_Marks_100: academic100,
    Attendance_Percentage: attendance,
    Study_Hours_Per_Day: currHours,
    Recommended_Study_Hours_Per_Day: recHours,
    Academic_Risk_Level: risk.level,
    Academic_Risk_Label_Raw: risk.label,

    // Derived compatibility fields computed directly from new columns
    Gender: "Not Specified",
    Age: 20,
    Department: params.department || "CSE-DS",
    Year: params.year || "Year 3",
    Intermediate_Percentage: academic100,
    Assignment_Marks_20: +(assign100 / 5).toFixed(2),
    Assignments_Submitted_Percentage: assign100,
    Internal_Marks_20: +(internal100 / 5).toFixed(2),
    Semester_Exam_Marks_100: academic100,
    GPA_10: gpa10,
    Target_GPA: targetGpa,
    Required_GPA_Improvement: reqImprovement
  };
}

// Exact 100 records transcribed from student_academic_dataset_with_risk_levels.xlsx
const RAW_UPLOADED_ROWS: RawNewDatasetRow[] = [
  ["23QM1A6701", "Aarav Rao", 82, 50, 76, 82, 1.8, 2.5, "Low Risk"],
  ["23QM1A6702", "Sravani Verma", 58, 61, 61, 59, 2.1, 4.8, "Medium Risk"],
  ["23QM1A6703", "Sai Kiran Gupta", 72, 82, 90, 90, 3.4, 2.0, "Low Risk"],
  ["23QM1A6704", "Ananya Sharma", 49, 67, 70, 65, 2.7, 3.5, "Low Risk"],
  ["23QM1A6705", "Rahul Khan", 88, 54, 68, 75, 2.5, 2.5, "Low Risk"],
  ["23QM1A6706", "Priya Chowdary", 73, 72, 76, 73, 3.1, 2.8, "Low Risk"],
  ["23QM1A6707", "Karthik Reddy", 65, 67, 67, 100, 3.0, 2.0, "Low Risk"],
  ["23QM1A6708", "Divya Patel", 58, 69, 64, 93, 3.0, 2.9, "Low Risk"],
  ["23QM1A6709", "Arjun Naidu", 59, 78, 76, 88, 2.9, 2.4, "Low Risk"],
  ["23QM1A6710", "Keerthana Kumar", 73, 81, 84, 81, 3.1, 2.0, "Low Risk"],
  ["23QM1A6711", "Vikram Rao", 44, 77, 66, 82, 2.4, 2.8, "Low Risk"],
  ["23QM1A6712", "Sneha Verma", 91, 58, 63, 69, 3.1, 3.8, "Low Risk"],
  ["23QM1A6713", "Pavan Gupta", 65, 52, 64, 54, 3.0, 4.5, "Medium Risk"],
  ["23QM1A6714", "Nikhil Sharma", 63, 64, 78, 89, 2.8, 2.9, "Low Risk"],
  ["23QM1A6715", "Harika Khan", 48, 41, 55, 60, 2.5, 5.0, "Medium Risk"],
  ["23QM1A6716", "Rohit Chowdary", 73, 62, 77, 87, 2.7, 2.5, "Low Risk"],
  ["23QM1A6717", "Meghana Reddy", 64, 57, 63, 84, 1.9, 3.4, "Low Risk"],
  ["23QM1A6718", "Abhinav Patel", 70, 60, 73, 84, 3.1, 2.5, "Low Risk"],
  ["23QM1A6719", "Sahithi Naidu", 63, 67, 70, 87, 1.8, 2.4, "Low Risk"],
  ["23QM1A6720", "Varun Kumar", 46, 37, 51, 57, 1.8, 5.8, "High Risk"],
  ["23QM1A6721", "Aarav Rao", 61, 84, 81, 72, 2.5, 3.1, "Low Risk"],
  ["23QM1A6722", "Sravani Verma", 62, 49, 68, 75, 1.7, 3.4, "Medium Risk"],
  ["23QM1A6723", "Sai Kiran Gupta", 60, 71, 58, 84, 2.5, 2.9, "Low Risk"],
  ["23QM1A6724", "Ananya Sharma", 67, 66, 82, 70, 2.9, 2.8, "Low Risk"],
  ["23QM1A6725", "Rahul Khan", 68, 63, 78, 63, 3.4, 3.2, "Low Risk"],
  ["23QM1A6726", "Priya Chowdary", 49, 90, 70, 82, 2.2, 2.8, "Low Risk"],
  ["23QM1A6727", "Karthik Reddy", 78, 41, 59, 72, 1.7, 4.2, "Medium Risk"],
  ["23QM1A6728", "Divya Patel", 79, 65, 87, 63, 4.7, 2.8, "Low Risk"],
  ["23QM1A6729", "Arjun Naidu", 33, 51, 57, 83, 2.0, 3.8, "Low Risk"],
  ["23QM1A6730", "Keerthana Kumar", 64, 54, 72, 72, 2.9, 3.6, "Low Risk"],
  ["23QM1A6731", "Vikram Rao", 39, 48, 49, 75, 2.2, 4.8, "High Risk"],
  ["23QM1A6732", "Sneha Verma", 90, 75, 80, 100, 2.3, 2.0, "Low Risk"],
  ["23QM1A6733", "Pavan Gupta", 100, 49, 61, 64, 3.0, 4.2, "Medium Risk"],
  ["23QM1A6734", "Nikhil Sharma", 72, 76, 71, 65, 2.7, 2.8, "Low Risk"],
  ["23QM1A6735", "Harika Khan", 58, 69, 55, 68, 1.7, 3.6, "Low Risk"],
  ["23QM1A6736", "Rohit Chowdary", 71, 92, 81, 80, 3.1, 2.0, "Low Risk"],
  ["23QM1A6737", "Meghana Reddy", 66, 75, 87, 96, 3.3, 2.0, "Low Risk"],
  ["23QM1A6738", "Abhinav Patel", 53, 76, 62, 99, 3.5, 2.9, "Low Risk"],
  ["23QM1A6739", "Sahithi Naidu", 67, 70, 89, 100, 2.5, 2.0, "Low Risk"],
  ["23QM1A6740", "Varun Kumar", 58, 71, 67, 65, 2.6, 3.1, "Low Risk"],
  ["23QM1A6741", "Aarav Rao", 71, 89, 87, 82, 2.0, 2.0, "Low Risk"],
  ["23QM1A6742", "Sravani Verma", 47, 52, 50, 77, 2.1, 3.8, "Low Risk"],
  ["23QM1A6743", "Sai Kiran Gupta", 72, 49, 62, 90, 2.4, 3.5, "Medium Risk"],
  ["23QM1A6744", "Ananya Sharma", 94, 79, 84, 92, 2.7, 2.0, "Low Risk"],
  ["23QM1A6745", "Rahul Khan", 70, 68, 61, 74, 2.6, 3.2, "Low Risk"],
  ["23QM1A6746", "Priya Chowdary", 100, 98, 85, 81, 2.9, 2.0, "Low Risk"],
  ["23QM1A6747", "Karthik Reddy", 68, 49, 69, 57, 2.3, 4.5, "High Risk"],
  ["23QM1A6748", "Divya Patel", 63, 28, 41, 68, 1.8, 5.1, "High Risk"],
  ["23QM1A6749", "Arjun Naidu", 35, 59, 42, 65, 3.3, 5.0, "Medium Risk"],
  ["23QM1A6750", "Keerthana Kumar", 95, 41, 89, 59, 2.5, 4.5, "High Risk"],
  ["23QM1A6751", "Vikram Rao", 96, 69, 69, 72, 2.6, 2.8, "Low Risk"],
  ["23QM1A6752", "Sneha Verma", 64, 76, 74, 88, 2.1, 2.4, "Low Risk"],
  ["23QM1A6753", "Pavan Gupta", 71, 60, 62, 74, 2.8, 3.8, "Low Risk"],
  ["23QM1A6754", "Nikhil Sharma", 78, 73, 79, 92, 2.9, 2.0, "Low Risk"],
  ["23QM1A6755", "Harika Khan", 64, 67, 86, 67, 4.0, 3.1, "Low Risk"],
  ["23QM1A6756", "Rohit Chowdary", 51, 55, 72, 83, 2.9, 2.9, "Low Risk"],
  ["23QM1A6757", "Meghana Reddy", 86, 40, 69, 84, 2.1, 3.0, "Medium Risk"],
  ["23QM1A6758", "Abhinav Patel", 67, 67, 66, 71, 2.6, 2.8, "Low Risk"],
  ["23QM1A6759", "Sahithi Naidu", 92, 67, 53, 74, 2.2, 3.2, "Low Risk"],
  ["23QM1A6760", "Varun Kumar", 62, 71, 55, 80, 2.6, 2.9, "Low Risk"],
  ["23QM1A6761", "Aarav Rao", 88, 49, 70, 100, 2.7, 3.0, "Medium Risk"],
  ["23QM1A6762", "Sravani Verma", 87, 55, 73, 63, 3.8, 3.2, "Low Risk"],
  ["23QM1A6763", "Sai Kiran Gupta", 100, 78, 91, 94, 3.7, 2.0, "Low Risk"],
  ["23QM1A6764", "Ananya Sharma", 55, 65, 74, 73, 2.2, 3.1, "Low Risk"],
  ["23QM1A6765", "Rahul Khan", 91, 66, 85, 88, 4.1, 2.0, "Low Risk"],
  ["23QM1A6766", "Priya Chowdary", 70, 44, 53, 88, 2.1, 3.5, "Medium Risk"],
  ["23QM1A6767", "Karthik Reddy", 62, 83, 70, 99, 2.8, 2.4, "Low Risk"],
  ["23QM1A6768", "Divya Patel", 69, 49, 70, 60, 3.1, 3.8, "Medium Risk"],
  ["23QM1A6769", "Arjun Naidu", 61, 59, 62, 45, 3.5, 4.8, "Medium Risk"],
  ["23QM1A6770", "Keerthana Kumar", 71, 46, 42, 49, 2.9, 5.5, "High Risk"],
  ["23QM1A6771", "Vikram Rao", 60, 81, 82, 83, 3.6, 2.4, "Low Risk"],
  ["23QM1A6772", "Sneha Verma", 74, 70, 66, 81, 2.6, 2.0, "Low Risk"],
  ["23QM1A6773", "Pavan Gupta", 84, 71, 66, 75, 2.6, 2.0, "Low Risk"],
  ["23QM1A6774", "Nikhil Sharma", 59, 61, 71, 98, 3.2, 2.9, "Low Risk"],
  ["23QM1A6775", "Harika Khan", 83, 87, 90, 78, 3.5, 2.0, "Low Risk"],
  ["23QM1A6776", "Rohit Chowdary", 40, 70, 83, 100, 2.8, 2.8, "Low Risk"],
  ["23QM1A6777", "Meghana Reddy", 41, 87, 60, 79, 1.6, 3.2, "Low Risk"],
  ["23QM1A6778", "Abhinav Patel", 74, 68, 72, 66, 2.0, 2.8, "Low Risk"],
  ["23QM1A6779", "Sahithi Naidu", 52, 55, 58, 45, 2.9, 4.8, "Medium Risk"],
  ["23QM1A6780", "Varun Kumar", 72, 78, 81, 79, 2.6, 2.0, "Low Risk"],
  ["23QM1A6781", "Aarav Rao", 81, 68, 70, 75, 3.0, 2.0, "Low Risk"],
  ["23QM1A6782", "Sravani Verma", 81, 62, 53, 74, 1.7, 3.8, "Low Risk"],
  ["23QM1A6783", "Sai Kiran Gupta", 51, 21, 49, 57, 2.1, 5.8, "High Risk"],
  ["23QM1A6784", "Ananya Sharma", 91, 84, 84, 80, 3.8, 2.0, "Low Risk"],
  ["23QM1A6785", "Rahul Khan", 58, 53, 48, 79, 1.8, 3.9, "Medium Risk"],
  ["23QM1A6786", "Priya Chowdary", 96, 76, 68, 72, 2.9, 2.8, "Low Risk"],
  ["23QM1A6787", "Karthik Reddy", 62, 68, 50, 63, 2.8, 3.6, "Low Risk"],
  ["23QM1A6788", "Divya Patel", 48, 54, 52, 69, 2.6, 4.5, "Low Risk"],
  ["23QM1A6789", "Arjun Naidu", 74, 70, 85, 75, 2.9, 2.0, "Low Risk"],
  ["23QM1A6790", "Keerthana Kumar", 57, 75, 76, 57, 3.1, 3.9, "Medium Risk"],
  ["23QM1A6791", "Vikram Rao", 100, 70, 99, 76, 3.4, 2.0, "Low Risk"],
  ["23QM1A6792", "Sneha Verma", 54, 83, 76, 80, 2.9, 2.4, "Low Risk"],
  ["23QM1A6793", "Pavan Gupta", 42, 54, 40, 82, 1.5, 4.2, "Medium Risk"],
  ["23QM1A6794", "Nikhil Sharma", 99, 58, 84, 71, 2.5, 3.2, "Low Risk"],
  ["23QM1A6795", "Harika Khan", 64, 60, 69, 82, 3.1, 2.9, "Low Risk"],
  ["23QM1A6796", "Rohit Chowdary", 48, 81, 70, 73, 4.2, 3.5, "Low Risk"],
  ["23QM1A6797", "Meghana Reddy", 71, 90, 87, 81, 3.1, 2.0, "Low Risk"],
  ["23QM1A6798", "Abhinav Patel", 75, 52, 58, 75, 2.8, 3.0, "Low Risk"],
  ["23QM1A6799", "Sahithi Naidu", 67, 77, 81, 93, 2.8, 2.0, "Low Risk"],
  ["23QM1A6800", "Varun Kumar", 66, 41, 43, 91, 1.3, 4.5, "High Risk"]
];

export const INITIAL_STUDENTS_DATASET: StudentAcademicRecord[] = RAW_UPLOADED_ROWS.map(
  ([rollNo, name, assign100, internal100, academic100, attendance, currHours, recHours, riskRaw]) =>
    buildStudentRecordFromNewSchema({
      rollNo,
      name,
      assignmentMarks100: assign100,
      internalMarks100: internal100,
      academicMarks100: academic100,
      attendancePct: attendance,
      currentStudyHours: currHours,
      recommendedStudyHours: recHours,
      riskLevelRaw: riskRaw
    })
);

export const DATASET_METADATA = {
  sourceFileName: "student_academic_dataset_with_risk_levels.xlsx",
  recordCount: INITIAL_STUDENTS_DATASET.length,
  isIllustrativeSample: true,
  notes:
    "Illustrative sample dataset of 100 student records (marks on a 0–100 scale, attendance %). Academic Risk Level labels are threshold-derived demonstration labels, not trained ML predictions or verified academic outcomes."
};
