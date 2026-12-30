import React, { useState, useEffect } from "react";
import { AuthUser, getCurrentUser, logoutUser, initializeDefaultAccounts } from "./utils/authService";
import { StudentAcademicRecord } from "./data/studentsDataset";
import { StudentProfileData, getStoredProfiles, updateStudentProfile } from "./data/studentProfiles";
import { loadCurrentDataset, saveCurrentDataset } from "./utils/datasetManager";
import { Navbar } from "./components/Navbar";
import { AuthPage } from "./components/AuthPage";
import { StudentDashboard } from "./components/StudentDashboard";
import { WhatIfSimulator } from "./components/WhatIfSimulator";
import { StudentProfileModal } from "./components/StudentProfileModal";
import { FacultyDashboard } from "./components/FacultyDashboard";
import { AdaptiveRecoverySystem } from "./components/paris/AdaptiveRecoverySystem";

export function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [dataset, setDataset] = useState<StudentAcademicRecord[]>([]);
  const [profiles, setProfiles] = useState<Record<string, StudentProfileData>>({});
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [parisStudentId, setParisStudentId] = useState<string | undefined>(undefined);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Initialize dataset, profiles, and auth accounts on startup
  useEffect(() => {
    const loadedData = loadCurrentDataset();
    setDataset(loadedData);

    const loadedProfiles = getStoredProfiles(loadedData);
    setProfiles(loadedProfiles);

    // Seed default credentials (Student Roll Numbers & Faculty accounts)
    initializeDefaultAccounts(loadedData).then(() => {
      const user = getCurrentUser();
      setCurrentUser(user);
      if (user?.role === "FACULTY") {
        setActiveTab("overview");
      } else {
        setActiveTab("dashboard");
      }
      setLoading(false);
    });
  }, []);

  const handleLoginSuccess = () => {
    const user = getCurrentUser();
    setCurrentUser(user);
    if (user?.role === "FACULTY") {
      setActiveTab("overview");
    } else {
      setActiveTab("dashboard");
    }
  };

  const handleLogout = () => {
    logoutUser();
    setCurrentUser(null);
  };

  const handleDatasetUpdated = (newDataset: StudentAcademicRecord[]) => {
    setDataset(newDataset);
    saveCurrentDataset(newDataset);
    const updatedProfiles = getStoredProfiles(newDataset);
    setProfiles(updatedProfiles);
  };

  const handleUpdateStudentRecord = (updatedRecord: StudentAcademicRecord) => {
    const newDataset = dataset.map((s) => (s.Student_ID === updatedRecord.Student_ID ? updatedRecord : s));
    handleDatasetUpdated(newDataset);
  };

  const handleProfileUpdated = (updatedProfile: StudentProfileData) => {
    setProfiles((prev) => ({
      ...prev,
      [updatedProfile.Student_ID]: updatedProfile
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-semibold text-slate-500 font-mono">
            Loading Academic Intelligence Dataset...
          </span>
        </div>
      </div>
    );
  }

  // Not logged in: Show Authentication Page
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar
          currentUser={null}
          onLogout={() => {}}
          totalStudents={dataset.length}
        />
        <main className="flex-1">
          <AuthPage onLoginSuccess={handleLoginSuccess} />
        </main>
      </div>
    );
  }

  // Find student record if logged in as Student
  const studentRecord = dataset.find((s) => s.Student_ID === currentUser.id);
  const studentProfile = profiles[currentUser.id] || {
    Student_ID: currentUser.id,
    FullName: currentUser.name,
    Gender: "Female",
    Age: 20,
    DateOfBirth: "2006-03-15",
    MobileNumber: "+91 9840123456",
    Email: currentUser.email,
    FathersName: "Parent Senior",
    MothersName: "Mrs. Parent",
    ParentsMobileNumber: "+91 9440123456",
    ParentEmail: "parent.alert@gmail.com",
    Department: currentUser.department || "CSE-DS",
    Year: "Year 3",
    Batch: "2023-2027",
    Degree: "B.Tech",
    ProgramCode: "67 (Data Science)",
    SemesterNumber: "Semester 5",
    Section: "A"
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased">
      <Navbar
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalStudents={dataset.length}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        {currentUser.role === "STUDENT" ? (
          studentRecord ? (
            activeTab === "paris" ? (
              <AdaptiveRecoverySystem
                currentUser={currentUser}
                dataset={dataset}
              />
            ) : activeTab === "whatif" ? (
              <WhatIfSimulator
                student={studentRecord}
                allStudents={dataset}
                onUpdateStudentRecord={handleUpdateStudentRecord}
              />
            ) : (
              <StudentDashboard
                student={studentRecord}
                profile={studentProfile}
                allStudents={dataset}
                onOpenProfileModal={() => setIsProfileModalOpen(true)}
              />
            )
          ) : (
            <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center">
              <p className="text-sm font-semibold text-rose-700">
                Student record for Roll Number {currentUser.id} was not found in the loaded academic dataset.
              </p>
              <button
                onClick={handleLogout}
                className="mt-3 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Return to Login
              </button>
            </div>
          )
        ) : activeTab === "paris" ? (
          <AdaptiveRecoverySystem
            currentUser={currentUser}
            dataset={dataset}
            initialStudentId={parisStudentId}
          />
        ) : (
          /* FACULTY DASHBOARD */
          <FacultyDashboard
            dataset={dataset}
            profiles={profiles}
            facultyEmail={currentUser.email}
            onDatasetUpdated={handleDatasetUpdated}
            onProfileUpdated={handleProfileUpdated}
            externalActiveTab={
              activeTab === "ml_model"
                ? "ml_diagnostics"
                : activeTab === "notifications_log"
                ? "notification_history"
                : "students"
            }
            onOpenParisForStudent={(studentId) => {
              setParisStudentId(studentId);
              setActiveTab("paris");
            }}
          />
        )}
      </main>

      {/* Student Profile Modal */}
      {studentRecord && (
        <StudentProfileModal
          profile={studentProfile}
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          onProfileUpdated={handleProfileUpdated}
          isEditable={true}
        />
      )}
    </div>
  );
}
export default App;
