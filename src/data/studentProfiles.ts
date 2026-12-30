// Student profile details stored separately from academic performance metrics

export interface StudentProfileData {
  Student_ID: string; // Roll Number
  // Personal Details
  FullName: string;
  Gender: string;
  Age: number;
  DateOfBirth: string;
  MobileNumber: string;
  Email: string;
  FathersName: string;
  MothersName: string;
  ParentsMobileNumber: string;
  ParentEmail: string;
  // Academic Details
  Department: string;
  Year: string;
  Batch: string;
  Degree: string;
  ProgramCode: string;
  SemesterNumber: string;
  Section: string;
}

const OLD_LOCAL_STORAGE_PROFILES_KEY = "edupredict_student_profiles_v1";
const LOCAL_STORAGE_PROFILES_KEY = "edupredict_student_profiles_v2";

// Generates initial profiles for students based on their Student_ID, Name, Gender, Age, Department, Year
export function generateInitialProfiles(students: {
  Student_ID: string;
  Name: string;
  Gender: string;
  Age: number;
  Department: string;
  Year: string;
}[]): Record<string, StudentProfileData> {
  const profiles: Record<string, StudentProfileData> = {};

  students.forEach((s) => {
    // Derive realistic batch, semester, and program code based on department and year
    const yearNum = s.Year.includes("1") ? 1 : s.Year.includes("2") ? 2 : s.Year.includes("3") ? 3 : 4;
    const gradYear = 2024 + (4 - yearNum);
    const startYear = gradYear - 4;
    const batch = `${startYear}-${gradYear}`;
    const semesterNumber = `Semester ${yearNum * 2 - 1}`;
    
    // Standard program code mapping
    const programCodeMap: Record<string, string> = {
      "CSE-DS": "67 (Data Science)",
      "CSE": "05 (Computer Science)",
      "AI&ML": "66 (Artificial Intelligence)",
      "ECE": "04 (Electronics & Comm)",
      "IT": "12 (Information Technology)",
      "MECH": "03 (Mechanical Engg)"
    };

    const cleanName = s.Name.toLowerCase().replace(/[^a-z]/g, "");
    const birthYear = 2026 - (s.Age || 20);
    const dob = `${birthYear}-0${(cleanName.length % 9) + 1}-15`;

    profiles[s.Student_ID] = {
      Student_ID: s.Student_ID,
      FullName: s.Name,
      Gender: s.Gender || "Not Specified",
      Age: s.Age || 20,
      DateOfBirth: dob,
      MobileNumber: `+91 984${String(1000000 + (s.Student_ID.slice(-4).split("").reduce((a, b) => a + b.charCodeAt(0), 0) * 12345) % 8999999).slice(0, 7)}`,
      Email: `${cleanName}${s.Student_ID.slice(-4).toLowerCase()}@kgr.ac.in`,
      FathersName: `${s.Name.split(" ").slice(-1)[0]} Senior`,
      MothersName: `Mrs. ${s.Name.split(" ").slice(-1)[0]}`,
      ParentsMobileNumber: `+91 944${String(2000000 + (s.Student_ID.slice(-4).split("").reduce((a, b) => a + b.charCodeAt(0), 0) * 54321) % 8999999).slice(0, 7)}`,
      ParentEmail: `parent.${cleanName}${s.Student_ID.slice(-2)}@gmail.com`,
      Department: s.Department,
      Year: s.Year,
      Batch: batch,
      Degree: "B.Tech",
      ProgramCode: programCodeMap[s.Department] || "67 (Data Science)",
      SemesterNumber: semesterNumber,
      Section: "A"
    };
  });

  return profiles;
}

export function getStoredProfiles(fallbackStudents: any[]): Record<string, StudentProfileData> {
  try {
    if (localStorage.getItem(OLD_LOCAL_STORAGE_PROFILES_KEY)) {
      localStorage.removeItem(OLD_LOCAL_STORAGE_PROFILES_KEY);
    }
    const raw = localStorage.getItem(LOCAL_STORAGE_PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (fallbackStudents.length === 0) return parsed;
      // Ensure every student in active dataset has an up-to-date profile name
      const fresh = generateInitialProfiles(fallbackStudents);
      const merged: Record<string, StudentProfileData> = {};
      fallbackStudents.forEach((s) => {
        merged[s.Student_ID] = parsed[s.Student_ID]
          ? { ...parsed[s.Student_ID], FullName: s.Name, Department: s.Department, Year: s.Year }
          : fresh[s.Student_ID];
      });
      saveStoredProfiles(merged);
      return merged;
    }
  } catch (e) {
    console.error("Failed to read profiles from localStorage", e);
  }
  const defaults = generateInitialProfiles(fallbackStudents);
  saveStoredProfiles(defaults);
  return defaults;
}

export function saveStoredProfiles(profiles: Record<string, StudentProfileData>) {
  try {
    localStorage.setItem(LOCAL_STORAGE_PROFILES_KEY, JSON.stringify(profiles));
  } catch (e) {
    console.error("Failed to save profiles to localStorage", e);
  }
}

export function updateStudentProfile(profile: StudentProfileData) {
  try {
    const all = getStoredProfiles([]);
    all[profile.Student_ID] = profile;
    saveStoredProfiles(all);
    return all;
  } catch (e) {
    console.error("Failed to update student profile", e);
    return null;
  }
}
