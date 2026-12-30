import React, { useState } from "react";
import {
  UserRole,
  authenticateStudent,
  authenticateFaculty,
  registerStudent,
  registerFaculty,
  requestPasswordReset,
  resetPasswordWithToken,
  validatePasswordStrength
} from "../utils/authService";
import { GraduationCap, KeyRound, AlertCircle, CheckCircle2, ArrowRight, UserPlus, LogIn, Eye, EyeOff, Mail, User, Hash } from "lucide-react";

interface AuthPageProps {
  onLoginSuccess: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onLoginSuccess }) => {
  // Mode: "REGISTER" (First requirement) or "LOGIN"
  const [authMode, setAuthMode] = useState<"REGISTER" | "LOGIN">("REGISTER");
  const [role, setRole] = useState<UserRole>("STUDENT");

  // Show/Hide password toggles ("Make that password can be seen while making")
  const [showRegPassword, setShowRegPassword] = useState(true); // Default visible while making so users can see
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(true);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(true);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(true);

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Register Form State
  const [regRollNumber, setRegRollNumber] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmailPrefix, setRegEmailPrefix] = useState("");
  const [emailCustomized, setEmailCustomized] = useState(false);
  const [regDepartment, setRegDepartment] = useState("CSE-DS");
  const [regYear, setRegYear] = useState("Year 3");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regError, setRegError] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState("");

  // Password Reset Modal State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<"request" | "reset">("request");
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetSecondaryEmailPrefix, setResetSecondaryEmailPrefix] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [resetError, setResetError] = useState("");
  const [demoOtpHint, setDemoOtpHint] = useState("");

  // Full registered email calculation with guaranteed <name>@kgr.ac.in
  const cleanEmailPrefix = regEmailPrefix.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");

  // Handle Full Name change: automatically syncs email prefix with name then @kgr.ac.in
  const handleNameChange = (val: string) => {
    setRegName(val);
    if (!emailCustomized) {
      // Auto-extract name without spaces and special chars
      const autoClean = val.toLowerCase().replace(/[^a-z0-9]/g, "");
      setRegEmailPrefix(autoClean);
    }
  };

  // Handle Login Submission
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setRegSuccessMsg("");
    setLoginLoading(true);

    try {
      if (role === "STUDENT") {
        const res = await authenticateStudent(loginIdentifier, loginPassword);
        if (res.success) {
          onLoginSuccess();
        } else {
          setLoginError(res.error || "Authentication failed. Check your Roll Number and Password.");
        }
      } else {
        // Faculty email normalization
        let facultyEmailInput = loginIdentifier.trim().toLowerCase();
        if (!facultyEmailInput.includes("@")) {
          facultyEmailInput = `${facultyEmailInput}@kgr.ac.in`;
        }
        const res = await authenticateFaculty(facultyEmailInput, loginPassword);
        if (res.success) {
          onLoginSuccess();
        } else {
          setLoginError(res.error || "Authentication failed. Check your Faculty Email and Password.");
        }
      }
    } catch (err: any) {
      setLoginError(err.message || "An unexpected error occurred during login.");
    } finally {
      setLoginLoading(false);
    }
  };

  // Handle Registration Submission
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError("");
    setRegSuccessMsg("");
    setRegLoading(true);

    if (!cleanEmailPrefix) {
      setRegError("Please enter your name for the registered email (<name>@kgr.ac.in).");
      setRegLoading(false);
      return;
    }

    const finalEmail = `${cleanEmailPrefix}@kgr.ac.in`;

    try {
      if (role === "STUDENT") {
        const res = await registerStudent({
          rollNumber: regRollNumber,
          name: regName,
          email: finalEmail,
          department: regDepartment,
          year: regYear,
          password: regPassword,
          confirmPassword: regConfirmPassword
        });

        if (res.success) {
          const registeredRoll = regRollNumber.trim().toUpperCase();
          setRegSuccessMsg(
            `Registration successful! Your institutional email ${finalEmail} has been registered. Now please log in with your Roll Number: ${registeredRoll}`
          );
          setLoginIdentifier(registeredRoll);
          setLoginPassword("");
          // Clear registration inputs
          setRegRollNumber("");
          setRegName("");
          setRegEmailPrefix("");
          setEmailCustomized(false);
          setRegPassword("");
          setRegConfirmPassword("");
          // Transition to Login mode after brief confirmation
          setTimeout(() => {
            setAuthMode("LOGIN");
          }, 1500);
        } else {
          setRegError(res.error || "Failed to register student account.");
        }
      } else {
        const res = await registerFaculty({
          name: regName,
          email: finalEmail,
          department: regDepartment,
          password: regPassword,
          confirmPassword: regConfirmPassword
        });

        if (res.success) {
          setRegSuccessMsg(
            `Registration successful! Your faculty email ${finalEmail} has been registered. Now please log in with your Faculty Email.`
          );
          setLoginIdentifier(finalEmail);
          setLoginPassword("");
          // Clear registration inputs
          setRegName("");
          setRegEmailPrefix("");
          setEmailCustomized(false);
          setRegPassword("");
          setRegConfirmPassword("");
          // Transition to Login mode after brief confirmation
          setTimeout(() => {
            setAuthMode("LOGIN");
          }, 1500);
        } else {
          setRegError(res.error || "Failed to register faculty account.");
        }
      }
    } catch (err: any) {
      setRegError(err.message || "An error occurred during registration.");
    } finally {
      setRegLoading(false);
    }
  };

  // Handle Forgot Password Request
  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetMsg("");

    if (!resetIdentifier.trim()) {
      setResetError(role === "STUDENT" ? "Please enter your Roll Number." : "Please enter your registered Email prefix or full email.");
      return;
    }

    let secondaryEmail = "";
    if (role === "STUDENT") {
      const cleanPrefix = resetSecondaryEmailPrefix.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
      if (!cleanPrefix) {
        setResetError("Please enter your registered student email (<name>@kgr.ac.in).");
        return;
      }
      secondaryEmail = `${cleanPrefix}@kgr.ac.in`;
    }

    let facultyEmail = "";
    if (role === "FACULTY") {
      let raw = resetIdentifier.trim().toLowerCase();
      if (!raw.includes("@")) {
        raw = `${raw.replace(/[^a-z0-9._-]/g, "")}@kgr.ac.in`;
      }
      facultyEmail = raw;
    }

    const res = requestPasswordReset(role, role === "STUDENT" ? resetIdentifier : facultyEmail, secondaryEmail);
    setResetMsg(res.message);
    if (res.testOtp) {
      setDemoOtpHint(res.testOtp);
    }
    setForgotStep("reset");
  };

  // Handle Password Reset Execution
  const handlePerformReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");

    if (!newPassword.trim()) {
      setResetError("Password cannot be empty.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError("Confirm Password does not match Password.");
      return;
    }

    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      setResetError(check.errors[0] || "Password requirements not satisfied.");
      return;
    }

    const res = await resetPasswordWithToken(resetOtp, newPassword, confirmPassword);
    if (res.success) {
      setResetMsg("Password reset successfully! Prior tokens invalidated. Returning to login...");
      setTimeout(() => {
        setShowForgotModal(false);
        setForgotStep("request");
        setResetIdentifier("");
        setResetSecondaryEmailPrefix("");
        setResetOtp("");
        setNewPassword("");
        setConfirmPassword("");
        setResetMsg("");
        setResetError("");
        setDemoOtpHint("");
        setAuthMode("LOGIN");
      }, 1800);
    } else {
      setResetError(res.error || "Failed to reset password.");
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl p-6 sm:p-8">
        
        {/* Header Icon & Brand Title */}
        <div className="text-center mb-4">
          <div className="inline-flex p-3 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-700 mb-2.5 shadow-inner">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            WELCOME
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            At first register your account, and then log in with your registered credentials.
          </p>
        </div>

        {/* PRIMARY STEP TABS: 1. REGISTER FIRST -> 2. THEN LOGIN */}
        <div className="p-1 bg-slate-100 rounded-xl mb-4 border border-slate-200 grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode("REGISTER");
              setRegError("");
              setLoginError("");
            }}
            className={`py-2.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              authMode === "REGISTER"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>1. REGISTER (First)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("LOGIN");
              setLoginError("");
              setRegError("");
            }}
            className={`py-2.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              authMode === "LOGIN"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>2. THEN LOGIN</span>
          </button>
        </div>

        {/* ROLE SELECTOR: STUDENT OR FACULTY */}
        <div className="flex p-1 bg-slate-50 rounded-lg mb-4 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setRole("STUDENT");
              setLoginError("");
              setRegError("");
            }}
            className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
              role === "STUDENT"
                ? "bg-white text-indigo-900 shadow-xs border border-indigo-100"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            STUDENT
          </button>
          <button
            type="button"
            onClick={() => {
              setRole("FACULTY");
              setLoginError("");
              setRegError("");
            }}
            className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
              role === "FACULTY"
                ? "bg-white text-indigo-900 shadow-xs border border-indigo-100"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            FACULTY
          </button>
        </div>

        {/* Success Banner when registration completes */}
        {regSuccessMsg && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-start gap-2 animate-in fade-in duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{regSuccessMsg}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 1. REGISTRATION FORM (REQUIRED FIRST STEP)                                 */}
        {/* ========================================================================= */}
        {authMode === "REGISTER" && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
                Step 1: Register {role === "STUDENT" ? "Student" : "Faculty"} Account
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                Mandatory before login
              </span>
            </div>

            {/* Student Roll Number (Student ID) */}
            {role === "STUDENT" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Roll Number (Student ID) *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={regRollNumber}
                    onChange={(e) => setRegRollNumber(e.target.value)}
                    placeholder="e.g. 23QM1A6701"
                    className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  />
                  <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            )}

            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder={role === "STUDENT" ? "Enter student full name" : "Enter faculty full name"}
                  className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* Registered Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Email *
              </label>
              <div className="flex rounded-xl overflow-hidden border border-slate-300 bg-slate-50 focus-within:ring-2 focus-within:ring-indigo-600 focus-within:bg-white focus-within:border-transparent">
                <div className="relative flex-1 flex items-center">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={regEmailPrefix}
                    onChange={(e) => {
                      setEmailCustomized(true);
                      // Extract prefix, stripping any domain if typed or pasted
                      const raw = e.target.value;
                      const prefixOnly = raw.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "");
                      setRegEmailPrefix(prefixOnly);
                    }}
                    placeholder="name"
                    className="w-full pl-9 pr-2 py-2 bg-transparent text-xs font-mono text-slate-900 focus:outline-none"
                  />
                </div>
                <div className="inline-flex items-center px-3 bg-indigo-50 border-l border-indigo-200 text-indigo-700 text-xs font-mono font-bold select-none">
                  @kgr.ac.in
                </div>
              </div>
            </div>

            {/* Department and Academic Year / Designation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department *
                </label>
                <select
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                >
                  <option value="CSE-DS">CSE-DS (Data Science)</option>
                  <option value="CSE">CSE (Computer Science)</option>
                  <option value="AI&ML">AI&ML (Artificial Intelligence)</option>
                  <option value="ECE">ECE (Electronics & Comm)</option>
                  <option value="IT">IT (Information Technology)</option>
                  <option value="MECH">MECH (Mechanical)</option>
                </select>
              </div>

              {role === "STUDENT" ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Academic Year *
                  </label>
                  <select
                    value={regYear}
                    onChange={(e) => setRegYear(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  >
                    <option value="Year 1">Year 1</option>
                    <option value="Year 2">Year 2</option>
                    <option value="Year 3">Year 3</option>
                    <option value="Year 4">Year 4</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    disabled
                    value="Assistant Professor"
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-500 font-medium"
                  />
                </div>
              )}
            </div>

            {/* Password Field (Can be seen while making) */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showRegPassword ? "Hide password" : "Show password"}</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showRegPassword ? "text" : "password"}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
                  title={showRegPassword ? "Hide password" : "Show password"}
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm Password Field (Can be seen while making) */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Confirm Password *
                </label>
                <button
                  type="button"
                  onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  {showRegConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showRegConfirmPassword ? "Hide confirm password" : "Show confirm password"}</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showRegConfirmPassword ? "text" : "password"}
                  required
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="Confirm matching password"
                  className="w-full pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
                  title={showRegConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showRegConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Master Show/Hide Toggle Checkbox for Convenience */}
            <div className="flex items-center justify-between pt-0.5 pb-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={showRegPassword && showRegConfirmPassword}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShowRegPassword(checked);
                    setShowRegConfirmPassword(checked);
                  }}
                  className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                />
                <span>Show passwords while typing</span>
              </label>
              <span className="text-[10px] text-slate-400">Never stored as plain text</span>
            </div>

            {regError && (
              <div className="flex items-start gap-2 p-2.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{regError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={regLoading}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {regLoading ? "Registering & Hashing Password..." : `COMPLETE REGISTRATION (STEP 1)`}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center pt-2">
              <span className="text-xs text-slate-500">
                Already registered your account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("LOGIN");
                    setRegError("");
                    setLoginError("");
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  Proceed to Login (Step 2) →
                </button>
              </span>
            </div>
          </form>
        )}

        {/* ========================================================================= */}
        {/* 2. LOGIN FORM (PERFORMED AFTER REGISTRATION)                               */}
        {/* ========================================================================= */}
        {authMode === "LOGIN" && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                Step 2: Sign In as Registered {role === "STUDENT" ? "Student" : "Faculty"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("REGISTER");
                  setLoginError("");
                }}
                className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                ← Need to Register?
              </button>
            </div>

            {/* Roll Number (Student) or Institutional Faculty Email */}
            {role === "STUDENT" ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Roll Number (Student ID) *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Enter registered Roll Number"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all"
                  />
                  <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Faculty Email *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="e.g. name@kgr.ac.in"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            )}

            {/* Password Field with Eye Visibility Toggle */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showLoginPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showLoginPassword ? "text" : "password"}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter registered password"
                  className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
                  title={showLoginPassword ? "Hide password" : "Show password"}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Display with quick switch to Register if account not registered */}
            {loginError && (
              <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
                {loginError.toLowerCase().includes("register") && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("REGISTER");
                      if (role === "STUDENT" && loginIdentifier) {
                        setRegRollNumber(loginIdentifier);
                      }
                      setLoginError("");
                    }}
                    className="w-full py-1.5 px-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Register Account Now (Step 1) →
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className={`w-full py-3 px-4 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                role === "STUDENT" ? "bg-indigo-600 hover:bg-indigo-700" : "bg-slate-900 hover:bg-slate-800"
              }`}
            >
              {loginLoading ? "Authenticating..." : `LOGIN AS ${role}`}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setResetIdentifier(loginIdentifier);
                  setShowForgotModal(true);
                  setResetError("");
                  setResetMsg("");
                  setForgotStep("request");
                }}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
              >
                Forgot Password?
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("REGISTER");
                  setLoginError("");
                }}
                className="text-xs text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
              >
                At first, Register First →
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ========================================================================= */}
      {/* PASSWORD RESET MODAL (STUDENT & FACULTY SECURE FLOW)                       */}
      {/* ========================================================================= */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Password Reset ({role === "STUDENT" ? "Student" : "Faculty"})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Secure verification and password update
                  </p>
                </div>
              </div>
            </div>

            {forgotStep === "request" ? (
              <form onSubmit={handleRequestReset} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {role === "STUDENT"
                    ? "Enter your Roll Number and registered institutional Email address (<name>@kgr.ac.in). A secure single-use verification code (OTP) will be dispatched to your email."
                    : "Enter your registered Faculty Email address (<name>@kgr.ac.in). A secure single-use verification code (OTP) will be dispatched to your email."}
                </p>

                {role === "STUDENT" ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Roll Number (Student ID) *
                      </label>
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        placeholder="e.g. 23QM1A6701"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Registered Student Email *
                      </label>
                      <div className="flex rounded-xl overflow-hidden border border-slate-300 bg-slate-50 focus-within:ring-2 focus-within:ring-indigo-600 focus-within:bg-white">
                        <input
                          type="text"
                          required
                          value={resetSecondaryEmailPrefix}
                          onChange={(e) => {
                            const val = e.target.value;
                            const clean = val.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "");
                            setResetSecondaryEmailPrefix(clean);
                          }}
                          placeholder="name"
                          className="flex-1 px-3 py-2 bg-transparent text-xs font-mono focus:outline-none"
                        />
                        <span className="inline-flex items-center px-3 bg-indigo-50 border-l border-indigo-200 text-indigo-700 text-xs font-mono font-bold select-none">
                          @kgr.ac.in
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registered Faculty Email *
                    </label>
                    <div className="flex rounded-xl overflow-hidden border border-slate-300 bg-slate-50 focus-within:ring-2 focus-within:ring-indigo-600 focus-within:bg-white">
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => {
                          const val = e.target.value;
                          setResetIdentifier(val);
                        }}
                        placeholder="e.g. name@kgr.ac.in"
                        className="flex-1 px-3 py-2 bg-transparent text-xs font-mono focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500 leading-relaxed">
                  <span className="font-semibold text-slate-700 block mb-0.5">Security Notice:</span>
                  Reset tokens are single-use and expire in 10 minutes. In keeping with account security standards, our system uses generic responses to protect user privacy.
                </div>

                {resetError && (
                  <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    {resetError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false);
                      setResetError("");
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    Send Verification Code (OTP)
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePerformReset} className="space-y-4">
                {resetMsg && (
                  <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-900 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <p>{resetMsg}</p>
                      {demoOtpHint && (
                        <p className="mt-1.5 font-mono text-indigo-800 bg-white/80 px-2 py-1 rounded border border-indigo-200 inline-block">
                          Verification OTP: <strong>{demoOtpHint}</strong> (Valid for 10 min)
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* 6-Digit OTP */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit Verification Code (OTP) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono tracking-widest text-center focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Single-use token · Expiring in 10 minutes</p>
                </div>

                {/* New Password (Can be seen while making) */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      New Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                    >
                      {showResetPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showResetPassword ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showResetPassword ? "text" : "password"}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
                      title={showResetPassword ? "Hide password" : "Show password"}
                    >
                      {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password (Can be seen while making) */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Confirm New Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                    >
                      {showResetConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showResetConfirmPassword ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showResetConfirmPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
                      title={showResetConfirmPassword ? "Hide password" : "Show password"}
                    >
                      {showResetConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Checkbox to keep password visible while creating */}
                <div className="flex items-center justify-between pb-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={showResetPassword && showResetConfirmPassword}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowResetPassword(checked);
                        setShowResetConfirmPassword(checked);
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                    <span>Show password while creating</span>
                  </label>
                </div>

                {resetError && (
                  <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    {resetError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep("request");
                      setResetError("");
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    Reset & Secure Password
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
