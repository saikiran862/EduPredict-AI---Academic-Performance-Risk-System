const fs = require('fs');
const path = require('path');

// Seeded dataset with 66 realistic student records
// 1st record MUST match the prompt's exact Kristina Vaughan record
const students = [
  {
    Student_ID: "23QM1A6701",
    Name: "Kristina Vaughan",
    Gender: "Female",
    Age: 20,
    Department: "CSE-DS",
    Year: "Year 3",
    Intermediate_Percentage: 76.50,
    Attendance_Percentage: 60.39,
    Assignment_Marks_20: 5.35,
    Assignments_Submitted_Percentage: 72.77,
    Internal_Marks_20: 4.88,
    Semester_Exam_Marks_100: 45.97,
    GPA_10: 4.01,
    Study_Hours_Per_Day: 1.5,
    Target_GPA: 7.00,
    Required_GPA_Improvement: 2.99,
    Academic_Risk_Level: "High"
  },
  {
    Student_ID: "23QM1A6702",
    Name: "Aarav Sharma",
    Gender: "Male",
    Age: 21,
    Department: "CSE",
    Year: "Year 3",
    Intermediate_Percentage: 92.40,
    Attendance_Percentage: 88.50,
    Assignment_Marks_20: 17.80,
    Assignments_Submitted_Percentage: 98.00,
    Internal_Marks_20: 16.90,
    Semester_Exam_Marks_100: 84.50,
    GPA_10: 8.65,
    Study_Hours_Per_Day: 4.5,
    Target_GPA: 9.00,
    Required_GPA_Improvement: 0.35,
    Academic_Risk_Level: "Low"
  },
  {
    Student_ID: "23QM1A6703",
    Name: "Ananya Patel",
    Gender: "Female",
    Age: 20,
    Department: "AI&ML",
    Year: "Year 3",
    Intermediate_Percentage: 84.20,
    Attendance_Percentage: 72.10,
    Assignment_Marks_20: 12.40,
    Assignments_Submitted_Percentage: 81.50,
    Internal_Marks_20: 11.20,
    Semester_Exam_Marks_100: 61.30,
    GPA_10: 6.30,
    Study_Hours_Per_Day: 2.5,
    Target_GPA: 7.50,
    Required_GPA_Improvement: 1.20,
    Academic_Risk_Level: "Medium"
  },
  {
    Student_ID: "23QM1A6704",
    Name: "Rohan Verma",
    Gender: "Male",
    Age: 21,
    Department: "ECE",
    Year: "Year 3",
    Intermediate_Percentage: 68.30,
    Attendance_Percentage: 58.40,
    Assignment_Marks_20: 6.80,
    Assignments_Submitted_Percentage: 65.00,
    Internal_Marks_20: 6.20,
    Semester_Exam_Marks_100: 42.10,
    GPA_10: 4.25,
    Target_GPA: 6.50,
    Study_Hours_Per_Day: 1.2,
    Required_GPA_Improvement: 2.25,
    Academic_Risk_Level: "High"
  },
  {
    Student_ID: "23QM1A6705",
    Name: "Sneha Reddy",
    Gender: "Female",
    Age: 20,
    Department: "CSE-DS",
    Year: "Year 3",
    Intermediate_Percentage: 95.10,
    Attendance_Percentage: 94.20,
    Assignment_Marks_20: 19.10,
    Assignments_Submitted_Percentage: 100.00,
    Internal_Marks_20: 18.70,
    Semester_Exam_Marks_100: 92.40,
    GPA_10: 9.42,
    Study_Hours_Per_Day: 5.2,
    Target_GPA: 9.60,
    Required_GPA_Improvement: 0.18,
    Academic_Risk_Level: "Low"
  },
  {
    Student_ID: "23QM1A6706",
    Name: "Devansh Nair",
    Gender: "Male",
    Age: 21,
    Department: "IT",
    Year: "Year 3",
    Intermediate_Percentage: 79.50,
    Attendance_Percentage: 74.80,
    Assignment_Marks_20: 13.50,
    Assignments_Submitted_Percentage: 86.00,
    Internal_Marks_20: 12.80,
    Semester_Exam_Marks_100: 67.20,
    GPA_10: 6.85,
    Study_Hours_Per_Day: 2.8,
    Target_GPA: 8.00,
    Required_GPA_Improvement: 1.15,
    Academic_Risk_Level: "Medium"
  },
  {
    Student_ID: "23QM1A6707",
    Name: "Ishita Roy",
    Gender: "Female",
    Age: 19,
    Department: "CSE",
    Year: "Year 2",
    Intermediate_Percentage: 91.00,
    Attendance_Percentage: 89.10,
    Assignment_Marks_20: 18.20,
    Assignments_Submitted_Percentage: 96.50,
    Internal_Marks_20: 17.50,
    Semester_Exam_Marks_100: 86.00,
    GPA_10: 8.80,
    Study_Hours_Per_Day: 4.8,
    Target_GPA: 9.20,
    Required_GPA_Improvement: 0.40,
    Academic_Risk_Level: "Low"
  },
  {
    Student_ID: "23QM1A6708",
    Name: "Vikram Malhotra",
    Gender: "Male",
    Age: 22,
    Department: "MECH",
    Year: "Year 4",
    Intermediate_Percentage: 64.20,
    Attendance_Percentage: 55.60,
    Assignment_Marks_20: 5.90,
    Assignments_Submitted_Percentage: 60.00,
    Internal_Marks_20: 5.40,
    Semester_Exam_Marks_100: 40.50,
    GPA_10: 3.95,
    Study_Hours_Per_Day: 1.0,
    Target_GPA: 6.00,
    Required_GPA_Improvement: 2.05,
    Academic_Risk_Level: "High"
  },
  {
    Student_ID: "23QM1A6709",
    Name: "Pooja Hegde",
    Gender: "Female",
    Age: 20,
    Department: "ECE",
    Year: "Year 3",
    Intermediate_Percentage: 83.40,
    Attendance_Percentage: 76.50,
    Assignment_Marks_20: 14.10,
    Assignments_Submitted_Percentage: 88.00,
    Internal_Marks_20: 13.40,
    Semester_Exam_Marks_100: 71.00,
    GPA_10: 7.15,
    Study_Hours_Per_Day: 3.2,
    Target_GPA: 8.20,
    Required_GPA_Improvement: 1.05,
    Academic_Risk_Level: "Medium"
  },
  {
    Student_ID: "23QM1A6710",
    Name: "Karthik Raja",
    Gender: "Male",
    Age: 21,
    Department: "CSE-DS",
    Year: "Year 3",
    Intermediate_Percentage: 72.80,
    Attendance_Percentage: 63.20,
    Assignment_Marks_20: 8.20,
    Assignments_Submitted_Percentage: 70.00,
    Internal_Marks_20: 7.60,
    Semester_Exam_Marks_100: 49.30,
    GPA_10: 4.80,
    Study_Hours_Per_Day: 1.8,
    Target_GPA: 7.20,
    Required_GPA_Improvement: 2.40,
    Academic_Risk_Level: "High"
  },
  {
    Student_ID: "23QM1A6711",
    Name: "Meera Krishnan",
    Gender: "Female",
    Age: 19,
    Department: "AI&ML",
    Year: "Year 2",
    Intermediate_Percentage: 88.60,
    Attendance_Percentage: 85.40,
    Assignment_Marks_20: 16.90,
    Assignments_Submitted_Percentage: 94.00,
    Internal_Marks_20: 16.20,
    Semester_Exam_Marks_100: 81.50,
    GPA_10: 8.30,
    Study_Hours_Per_Day: 4.2,
    Target_GPA: 8.80,
    Required_GPA_Improvement: 0.50,
    Academic_Risk_Level: "Low"
  },
  {
    Student_ID: "23QM1A6712",
    Name: "Aditya Joshi",
    Gender: "Male",
    Age: 20,
    Department: "IT",
    Year: "Year 2",
    Intermediate_Percentage: 77.00,
    Attendance_Percentage: 68.90,
    Assignment_Marks_20: 11.00,
    Assignments_Submitted_Percentage: 78.00,
    Internal_Marks_20: 10.50,
    Semester_Exam_Marks_100: 58.40,
    GPA_10: 5.90,
    Study_Hours_Per_Day: 2.0,
    Target_GPA: 7.50,
    Required_GPA_Improvement: 1.60,
    Academic_Risk_Level: "Medium"
  },
  {
    Student_ID: "23QM1A6713",
    Name: "Tanvi Saxena",
    Gender: "Female",
    Age: 20,
    Department: "CSE",
    Year: "Year 3",
    Intermediate_Percentage: 94.00,
    Attendance_Percentage: 92.50,
    Assignment_Marks_20: 18.70,
    Assignments_Submitted_Percentage: 99.00,
    Internal_Marks_20: 18.10,
    Semester_Exam_Marks_100: 89.50,
    GPA_10: 9.15,
    Study_Hours_Per_Day: 5.0,
    Target_GPA: 9.50,
    Required_GPA_Improvement: 0.35,
    Academic_Risk_Level: "Low"
  },
  {
    Student_ID: "23QM1A6714",
    Name: "Siddharth Rao",
    Gender: "Male",
    Age: 21,
    Department: "ECE",
    Year: "Year 3",
    Intermediate_Percentage: 66.50,
    Attendance_Percentage: 59.80,
    Assignment_Marks_20: 7.10,
    Assignments_Submitted_Percentage: 68.00,
    Internal_Marks_20: 6.80,
    Semester_Exam_Marks_100: 44.00,
    GPA_10: 4.40,
    Study_Hours_Per_Day: 1.4,
    Target_GPA: 6.80,
    Required_GPA_Improvement: 2.40,
    Academic_Risk_Level: "High"
  },
  {
    Student_ID: "23QM1A6715",
    Name: "Riya Sen",
    Gender: "Female",
    Age: 21,
    Department: "CSE-DS",
    Year: "Year 3",
    Intermediate_Percentage: 81.20,
    Attendance_Percentage: 75.00,
    Assignment_Marks_20: 13.80,
    Assignments_Submitted_Percentage: 87.00,
    Internal_Marks_20: 13.00,
    Semester_Exam_Marks_100: 69.50,
    GPA_10: 7.05,
    Study_Hours_Per_Day: 3.0,
    Target_GPA: 8.00,
    Required_GPA_Improvement: 0.95,
    Academic_Risk_Level: "Medium"
  }
];

// Names list for remaining students to ensure 66 realistic records
const namesPool = [
  ["Rahul Deshmukh", "Male", 20, "CSE", "Year 2"],
  ["Divya Pillai", "Female", 21, "ECE", "Year 3"],
  ["Naveen Kumar", "Male", 22, "MECH", "Year 4"],
  ["Shreya Ghosal", "Female", 19, "AI&ML", "Year 1"],
  ["Abhishek Bhatt", "Male", 20, "IT", "Year 2"],
  ["Priyanka Chopra", "Female", 21, "CSE-DS", "Year 3"],
  ["Manish Pandey", "Male", 21, "ECE", "Year 3"],
  ["Kavya Madhavan", "Female", 20, "CSE", "Year 2"],
  ["Gaurav Tiwari", "Male", 22, "MECH", "Year 4"],
  ["Suman Rao", "Female", 21, "IT", "Year 3"],
  ["Nitin Gadkari", "Male", 20, "AI&ML", "Year 2"],
  ["Harini Iyer", "Female", 19, "CSE-DS", "Year 1"],
  ["Suraj Patil", "Male", 21, "ECE", "Year 3"],
  ["Aishwarya Das", "Female", 20, "CSE", "Year 2"],
  ["Yashwant Kulkarni", "Male", 22, "MECH", "Year 4"],
  ["Bhavna Agarwal", "Female", 21, "IT", "Year 3"],
  ["Suresh Raina", "Male", 20, "AI&ML", "Year 2"],
  ["Deepika Padukone", "Female", 21, "CSE-DS", "Year 3"],
  ["Varun Dhawan", "Male", 20, "CSE", "Year 2"],
  ["Swati Mishra", "Female", 22, "ECE", "Year 4"],
  ["Akash Deep", "Male", 21, "IT", "Year 3"],
  ["Pallavi Joshi", "Female", 19, "AI&ML", "Year 1"],
  ["Tarun Kapoor", "Male", 20, "CSE-DS", "Year 2"],
  ["Archana Puran", "Female", 22, "MECH", "Year 4"],
  ["Pranav Mistry", "Male", 21, "CSE", "Year 3"],
  ["Monika Bell", "Female", 20, "ECE", "Year 2"],
  ["Chaitanya Krishna", "Male", 21, "IT", "Year 3"],
  ["Ritika Sajdeh", "Female", 20, "AI&ML", "Year 2"],
  ["Ajay Jadeja", "Male", 22, "MECH", "Year 4"],
  ["Natasha Dalal", "Female", 19, "CSE-DS", "Year 1"],
  ["Kunal Kamra", "Male", 21, "CSE", "Year 3"],
  ["Preeti Zinta", "Female", 21, "ECE", "Year 3"],
  ["Mohit Sharma", "Male", 20, "IT", "Year 2"],
  ["Anushka Shetty", "Female", 22, "AI&ML", "Year 4"],
  ["Girish Karnad", "Male", 21, "CSE-DS", "Year 3"],
  ["Neha Kakkar", "Female", 20, "MECH", "Year 2"],
  ["Sameer Kochhar", "Male", 21, "CSE", "Year 3"],
  ["Shruti Haasan", "Female", 19, "ECE", "Year 1"],
  ["Rajesh Khanna", "Male", 22, "IT", "Year 4"],
  ["Trisha Krishnan", "Female", 21, "AI&ML", "Year 3"],
  ["Arjun Rampal", "Male", 20, "CSE-DS", "Year 2"],
  ["Genelia D'Souza", "Female", 21, "CSE", "Year 3"],
  ["Rishi Kapoor", "Male", 22, "ECE", "Year 4"],
  ["Amrita Rao", "Female", 20, "IT", "Year 2"],
  ["Sunil Chhetri", "Male", 21, "MECH", "Year 3"],
  ["Isha Talwar", "Female", 19, "AI&ML", "Year 1"],
  ["Vijay Deverakonda", "Male", 21, "CSE-DS", "Year 3"],
  ["Samantha Ruth", "Female", 22, "CSE", "Year 4"],
  ["Nani Bellamkonda", "Male", 20, "ECE", "Year 2"],
  ["Kajal Aggarwal", "Female", 21, "IT", "Year 3"],
  ["Ram Charan", "Male", 22, "MECH", "Year 4"]
];

let idCounter = 16;
for (const [name, gender, age, dept, yr] of namesPool) {
  if (students.length >= 66) break;
  const idStr = `23QM1A67${String(idCounter).padStart(2, '0')}`;
  idCounter++;

  // Pattern categories: some High Risk, some Medium, some Low
  let risk = "Medium";
  let att, intMarks, assignMarks, subPct, examMarks, gpa, studyHours, intermediate, targetGpa;

  const mod = students.length % 3;
  if (mod === 0) {
    // High risk student
    risk = "High";
    att = +(54 + Math.random() * 18).toFixed(2); // 54 - 72%
    assignMarks = +(4.2 + Math.random() * 6).toFixed(2); // 4.2 - 10.2
    subPct = +(58 + Math.random() * 18).toFixed(2);
    intMarks = +(4.5 + Math.random() * 5.5).toFixed(2); // 4.5 - 10
    examMarks = +(38 + Math.random() * 16).toFixed(2); // 38 - 54
    gpa = +(3.8 + Math.random() * 1.6).toFixed(2); // 3.8 - 5.4
    studyHours = +(1.0 + Math.random() * 1.2).toFixed(1); // 1.0 - 2.2
    intermediate = +(62 + Math.random() * 15).toFixed(2);
    targetGpa = +(6.5 + Math.random() * 1.0).toFixed(2);
  } else if (mod === 1) {
    // Low risk student (High achiever)
    risk = "Low";
    att = +(84 + Math.random() * 12).toFixed(2); // 84 - 96%
    assignMarks = +(16.0 + Math.random() * 3.8).toFixed(2); // 16 - 19.8
    subPct = +(94 + Math.random() * 6).toFixed(2);
    intMarks = +(15.5 + Math.random() * 4.2).toFixed(2); // 15.5 - 19.7
    examMarks = +(78 + Math.random() * 18).toFixed(2); // 78 - 96
    gpa = +(8.0 + Math.random() * 1.7).toFixed(2); // 8.0 - 9.7
    studyHours = +(3.8 + Math.random() * 2.2).toFixed(1); // 3.8 - 6.0
    intermediate = +(85 + Math.random() * 12).toFixed(2);
    targetGpa = Math.min(10.0, +(gpa + 0.3 + Math.random() * 0.6).toFixed(2));
  } else {
    // Medium risk student
    risk = "Medium";
    att = +(71 + Math.random() * 10).toFixed(2); // 71 - 81%
    assignMarks = +(11.5 + Math.random() * 4.0).toFixed(2); // 11.5 - 15.5
    subPct = +(80 + Math.random() * 12).toFixed(2);
    intMarks = +(10.8 + Math.random() * 4.0).toFixed(2); // 10.8 - 14.8
    examMarks = +(56 + Math.random() * 18).toFixed(2); // 56 - 74
    gpa = +(5.9 + Math.random() * 1.8).toFixed(2); // 5.9 - 7.7
    studyHours = +(2.2 + Math.random() * 1.6).toFixed(1); // 2.2 - 3.8
    intermediate = +(74 + Math.random() * 14).toFixed(2);
    targetGpa = Math.min(9.5, +(gpa + 0.8 + Math.random() * 1.0).toFixed(2));
  }

  const reqImprovement = +(Math.max(0, targetGpa - gpa)).toFixed(2);

  students.push({
    Student_ID: idStr,
    Name: name,
    Gender: gender,
    Age: age,
    Department: dept,
    Year: yr,
    Intermediate_Percentage: intermediate,
    Attendance_Percentage: att,
    Assignment_Marks_20: assignMarks,
    Assignments_Submitted_Percentage: subPct,
    Internal_Marks_20: intMarks,
    Semester_Exam_Marks_100: examMarks,
    GPA_10: gpa,
    Study_Hours_Per_Day: studyHours,
    Target_GPA: targetGpa,
    Required_GPA_Improvement: reqImprovement,
    Academic_Risk_Level: risk
  });
}

console.log(`Generated ${students.length} student records.`);

const outputContent = `// Primary academic dataset containing exactly 66 records with 17 required columns
// Conforms directly with student_academic_performance_dataset(1).xlsx

export interface StudentAcademicRecord {
  Student_ID: string;                     // Roll Number (e.g. 23QM1A6701)
  Name: string;                           // Student Name
  Gender: "Male" | "Female" | string;     // Gender
  Age: number;                            // Age
  Department: string;                     // Department (e.g. CSE-DS, CSE, AI&ML, ECE, IT, MECH)
  Year: string;                           // Academic Year (e.g. Year 1, Year 2, Year 3, Year 4)
  Intermediate_Percentage: number;        // Intermediate Percentage
  Attendance_Percentage: number;          // Attendance %
  Assignment_Marks_20: number;            // Assignment Score (out of 20)
  Assignments_Submitted_Percentage: number;// Assignment Submission %
  Internal_Marks_20: number;              // Internal Marks (out of 20)
  Semester_Exam_Marks_100: number;        // Semester Exam Marks (out of 100)
  GPA_10: number;                         // Current GPA (out of 10)
  Study_Hours_Per_Day: number;            // Study Hours Per Day
  Target_GPA: number;                     // Target GPA (out of 10)
  Required_GPA_Improvement: number;       // Required GPA Improvement (Target - Current)
  Academic_Risk_Level: "High" | "Medium" | "Low" | string; // Academic Risk Level
}

export const INITIAL_STUDENTS_DATASET: StudentAcademicRecord[] = ${JSON.stringify(students, null, 2)};
`;

fs.writeFileSync(path.join(__dirname, '../src/data/studentsDataset.ts'), outputContent, 'utf-8');
console.log('Saved src/data/studentsDataset.ts successfully.');
