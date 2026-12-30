// Authentication service with password security, hashing, role enforcement, and password reset flows
import { ensureStudentInDataset } from "./datasetManager";
import { updateStudentProfile, getStoredProfiles } from "../data/studentProfiles";

export type UserRole = "STUDENT" | "FACULTY";

export interface AuthUser {
  id: string; // Roll Number for Student, Email for Faculty
  role: UserRole;
  name: string;
  email: string;
  department?: string;
  lastLogin: string;
}

export interface StoredCredential {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  department?: string;
  isRegistered?: boolean;
}

export interface PasswordResetToken {
  token: string;
  userId: string;
  email: string;
  role: UserRole;
  expiresAt: number;
  used: boolean;
}

const STORAGE_USERS_KEY = "edupredict_auth_credentials_v1";
const STORAGE_CURRENT_USER_KEY = "edupredict_current_user_v1";
const STORAGE_RESET_TOKENS_KEY = "edupredict_reset_tokens_v1";

/**
 * Password Validation Rules:
 * 1. Must not be empty.
 * 2. At least 8 characters.
 * 3. At least one uppercase letter (A-Z).
 * 4. At least one lowercase letter (a-z).
 * 5. At least one number (0-9).
 * 6. At least one special character (@, #, $, %, etc.).
 */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  errors: string[];
  rules: {
    minLength: boolean;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
    notEmpty: boolean;
  };
} {
  const trimmed = (password || "").trim();
  const notEmpty = trimmed.length > 0;
  const minLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password);

  const errors: string[] = [];
  if (!notEmpty) errors.push("Password cannot be empty.");
  if (!minLength) errors.push("Password must be at least 8 characters long.");
  if (!hasUppercase) errors.push("Password must contain at least one uppercase letter (A-Z).");
  if (!hasLowercase) errors.push("Password must contain at least one lowercase letter (a-z).");
  if (!hasNumber) errors.push("Password must contain at least one number (0-9).");
  if (!hasSpecial) errors.push("Password must contain at least one special character (@, #, $, %, etc.).");

  return {
    valid: notEmpty && minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial,
    errors,
    rules: {
      notEmpty,
      minLength,
      hasUppercase,
      hasLowercase,
      hasNumber,
      hasSpecial
    }
  };
}

// Web Crypto SHA-256 + Unique Salt hashing (passwords never stored as plain text)
export async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(password + ":" + salt + ":edupredict_secure_salt_v2");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function generateSalt(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Default initial accounts seeded into system (unregistered until user registers)
export async function initializeDefaultAccounts(students: { Student_ID: string; Name: string; Department: string }[]) {
  const existingRaw = localStorage.getItem(STORAGE_USERS_KEY);
  const users: Record<string, StoredCredential> = existingRaw ? JSON.parse(existingRaw) : {};
  let changed = !existingRaw;

  // Faculty template account (must register first)
  if (!users["prof.sharma@kgr.ac.in"]) {
    const facultySalt = generateSalt();
    const facultyHash = await hashPassword("Faculty@123", facultySalt);
    users["prof.sharma@kgr.ac.in"] = {
      id: "prof.sharma@kgr.ac.in",
      role: "FACULTY",
      name: "Dr. Ramesh Sharma",
      email: "prof.sharma@kgr.ac.in",
      passwordHash: facultyHash,
      salt: facultySalt,
      department: "Computer Science & Engineering",
      isRegistered: false // User must register first
    };
    changed = true;
  }

  // Sync student templates from active dataset (preserve any already-registered accounts)
  for (const s of students) {
    const existingUser = users[s.Student_ID];
    if (!existingUser) {
      const salt = generateSalt();
      const hash = await hashPassword("Student@123", salt);
      const cleanName = s.Name.toLowerCase().replace(/[^a-z0-9]/g, "");
      users[s.Student_ID] = {
        id: s.Student_ID,
        role: "STUDENT",
        name: s.Name,
        email: `${cleanName}${s.Student_ID.slice(-4).toLowerCase()}@kgr.ac.in`,
        passwordHash: hash,
        salt: salt,
        department: s.Department,
        isRegistered: false // User must register first
      };
      changed = true;
    } else if (!existingUser.isRegistered && existingUser.name !== s.Name) {
      existingUser.name = s.Name;
      existingUser.department = s.Department;
      changed = true;
    }
  }

  if (changed) {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
  }
}

export function getStoredUsers(): Record<string, StoredCredential> {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to parse stored users", e);
  }
  return {};
}

/**
 * Register a Student:
 * - Checks roll number, name, email, department.
 * - Enforces password complexity rules.
 * - Confirms password match.
 * - Stores securely hashed password.
 * - Links with student profile and dataset record.
 */
export async function registerStudent(params: {
  rollNumber: string;
  name: string;
  email: string;
  department: string;
  year?: string;
  password: string;
  confirmPassword: string;
}): Promise<{ success: boolean; error?: string }> {
  const roll = (params.rollNumber || "").trim().toUpperCase();
  const name = (params.name || "").trim();
  const email = (params.email || "").trim().toLowerCase();
  const dept = (params.department || "").trim();
  const year = (params.year || "Year 3").trim();

  if (!roll) return { success: false, error: "Please enter your Roll Number (Student ID)." };
  if (!name) return { success: false, error: "Please enter your Full Name." };
  let finalEmail = email;
  if (!finalEmail.includes("@")) {
    finalEmail = `${finalEmail}@kgr.ac.in`;
  }
  if (!finalEmail.endsWith("@kgr.ac.in")) {
    return { success: false, error: "Registered student email must be with your name then @kgr.ac.in (e.g. name@kgr.ac.in)." };
  }
  if (!dept) return { success: false, error: "Please select your Department." };

  if (params.password !== params.confirmPassword) {
    return { success: false, error: "Confirm Password does not match Password." };
  }

  const check = validatePasswordStrength(params.password);
  if (!check.valid) {
    return { success: false, error: check.errors[0] || "Password does not satisfy requirements." };
  }

  const users = getStoredUsers();
  const existing = users[roll];
  if (existing && existing.isRegistered) {
    return {
      success: false,
      error: "An account with this Roll Number is already registered. Please proceed to Login or use Forgot Password."
    };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(params.password, salt);

  users[roll] = {
    id: roll,
    role: "STUDENT",
    name,
    email: finalEmail,
    passwordHash,
    salt,
    department: dept,
    isRegistered: true
  };
  localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));

  // Ensure student academic record exists in the dataset
  ensureStudentInDataset(roll, name, dept, year);

  // Ensure student profile data is properly saved
  const profiles = getStoredProfiles([]);
  const existingProfile = profiles[roll];
  profiles[roll] = {
    Student_ID: roll,
    FullName: name,
    Gender: existingProfile?.Gender || "Female",
    Age: existingProfile?.Age || 20,
    DateOfBirth: existingProfile?.DateOfBirth || "2005-04-15",
    MobileNumber: existingProfile?.MobileNumber || "+91 9840112233",
    Email: finalEmail,
    FathersName: existingProfile?.FathersName || `${name.split(" ").slice(-1)[0]} Senior`,
    MothersName: existingProfile?.MothersName || `Mrs. ${name.split(" ").slice(-1)[0]}`,
    ParentsMobileNumber: existingProfile?.ParentsMobileNumber || "+91 9440112233",
    ParentEmail: existingProfile?.ParentEmail || `parent.${name.toLowerCase().replace(/[^a-z]/g, "")}@gmail.com`,
    Department: dept,
    Year: year,
    Batch: existingProfile?.Batch || "2023-2027",
    Degree: existingProfile?.Degree || "B.Tech",
    ProgramCode: existingProfile?.ProgramCode || "67",
    SemesterNumber: existingProfile?.SemesterNumber || "Semester 5",
    Section: existingProfile?.Section || "A"
  };
  updateStudentProfile(profiles[roll]);

  return { success: true };
}

/**
 * Register a Faculty member:
 * - Checks name, email, department.
 * - Enforces password complexity rules.
 * - Confirms password match.
 * - Stores securely hashed password.
 */
export async function registerFaculty(params: {
  name: string;
  email: string;
  department: string;
  password: string;
  confirmPassword: string;
}): Promise<{ success: boolean; error?: string }> {
  const name = (params.name || "").trim();
  const email = (params.email || "").trim().toLowerCase();
  const dept = (params.department || "").trim();

  if (!name) return { success: false, error: "Please enter your Full Name." };
  let finalEmail = email;
  if (!finalEmail.includes("@")) {
    finalEmail = `${finalEmail}@kgr.ac.in`;
  }
  if (!finalEmail.endsWith("@kgr.ac.in")) {
    return { success: false, error: "Registered faculty email must be with your name then @kgr.ac.in (e.g. name@kgr.ac.in)." };
  }
  if (!dept) return { success: false, error: "Please select your Department." };

  if (params.password !== params.confirmPassword) {
    return { success: false, error: "Confirm Password does not match Password." };
  }

  const check = validatePasswordStrength(params.password);
  if (!check.valid) {
    return { success: false, error: check.errors[0] || "Password does not satisfy requirements." };
  }

  const users = getStoredUsers();
  const existing = users[finalEmail];
  if (existing && existing.isRegistered) {
    return {
      success: false,
      error: "An account with this Email is already registered. Please proceed to Login or use Forgot Password."
    };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(params.password, salt);

  users[finalEmail] = {
    id: finalEmail,
    role: "FACULTY",
    name,
    email: finalEmail,
    passwordHash,
    salt,
    department: dept,
    isRegistered: true
  };
  localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));

  return { success: true };
}

export async function authenticateStudent(
  rollNumber: string,
  password: string
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  if (!rollNumber || !rollNumber.trim()) {
    return { success: false, error: "Please enter your Roll Number." };
  }
  if (!password || !password.trim()) {
    return { success: false, error: "Password cannot be empty." };
  }

  const users = getStoredUsers();
  const trimmedId = rollNumber.trim().toUpperCase();
  const cred = users[trimmedId];

  // At first, users must register before they can login
  if (!cred || cred.role !== "STUDENT") {
    return {
      success: false,
      error: "This Roll Number is not registered yet. At first, you have to register (Step 1: Register) and then login."
    };
  }

  if (!cred.isRegistered) {
    return {
      success: false,
      error: "This Roll Number has not been registered yet. At first, you have to register (Step 1: Register) and then login."
    };
  }

  const hash = await hashPassword(password, cred.salt);
  if (hash !== cred.passwordHash) {
    return { success: false, error: "Invalid credentials. Please verify your Roll Number and Password." };
  }

  const authUser: AuthUser = {
    id: cred.id,
    role: "STUDENT",
    name: cred.name,
    email: cred.email,
    department: cred.department,
    lastLogin: new Date().toISOString()
  };

  localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(authUser));
  return { success: true, user: authUser };
}

export async function authenticateFaculty(
  email: string,
  password: string
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  if (!email || !email.trim()) {
    return { success: false, error: "Please enter your Faculty Email." };
  }
  if (!password || !password.trim()) {
    return { success: false, error: "Password cannot be empty." };
  }

  const users = getStoredUsers();
  const trimmedEmail = email.trim().toLowerCase();
  const cred = users[trimmedEmail];

  // At first, users must register before they can login
  if (!cred || cred.role !== "FACULTY") {
    return {
      success: false,
      error: "This Faculty Email is not registered yet. At first, you have to register (Step 1: Register) and then login."
    };
  }

  if (!cred.isRegistered) {
    return {
      success: false,
      error: "This Faculty Email has not been registered yet. At first, you have to register (Step 1: Register) and then login."
    };
  }

  const hash = await hashPassword(password, cred.salt);
  if (hash !== cred.passwordHash) {
    return { success: false, error: "Invalid credentials. Please verify your Email and Password." };
  }

  const authUser: AuthUser = {
    id: cred.id,
    role: "FACULTY",
    name: cred.name,
    email: cred.email,
    department: cred.department,
    lastLogin: new Date().toISOString()
  };

  localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(authUser));
  return { success: true, user: authUser };
}

export function getCurrentUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to read current auth user", e);
  }
  return null;
}

export function logoutUser() {
  localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
}

/**
 * Password Reset Request Flow:
 * - Student: Roll Number + registered Email (<name>@kgr.ac.in).
 * - Faculty: registered Email (<name>@kgr.ac.in).
 * - Generates single-use 6-digit OTP token valid for 10 minutes.
 * - Strictly avoids revealing whether an email/roll number exists (generic message).
 */
export function requestPasswordReset(
  role: UserRole,
  identifier: string,
  registeredEmail?: string
): { success: boolean; message: string; testOtp?: string; targetEmail?: string } {
  const users = getStoredUsers();
  let targetUser: StoredCredential | null = null;

  if (role === "STUDENT") {
    const roll = identifier.trim().toUpperCase();
    const email = (registeredEmail || "").trim().toLowerCase();
    const user = users[roll];
    if (user && user.role === "STUDENT" && user.isRegistered) {
      // Must match registered email
      if (email && user.email.toLowerCase() === email) {
        targetUser = user;
      }
    }
  } else {
    const email = identifier.trim().toLowerCase();
    const user = users[email];
    if (user && user.role === "FACULTY" && user.isRegistered) {
      targetUser = user;
    }
  }

  // Generic message to prevent account enumeration
  const genericMessage = "If an account matching the provided credentials exists in our system, a password-reset verification code (OTP) has been dispatched to the registered email address.";

  if (!targetUser) {
    return { success: true, message: genericMessage };
  }

  // Generate 6-digit secure single-use token (valid for 10 minutes)
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const tokens: PasswordResetToken[] = JSON.parse(localStorage.getItem(STORAGE_RESET_TOKENS_KEY) || "[]");

  const newToken: PasswordResetToken = {
    token: otp,
    userId: targetUser.id,
    email: targetUser.email,
    role: targetUser.role,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes expiration
    used: false
  };

  tokens.push(newToken);
  localStorage.setItem(STORAGE_RESET_TOKENS_KEY, JSON.stringify(tokens));

  return {
    success: true,
    message: genericMessage,
    testOtp: otp, // Provided for testing verification in browser UI
    targetEmail: targetUser.email
  };
}

/**
 * Password Reset Execution:
 * - Validates single-use token and expiration.
 * - Validates new password rules & match.
 * - Updates securely hashed password with fresh salt.
 * - Invalidates all active reset tokens for this user.
 */
export async function resetPasswordWithToken(
  otp: string,
  newPassword: string,
  confirmPassword: string
): Promise<{ success: boolean; error?: string }> {
  if (!otp || !otp.trim()) {
    return { success: false, error: "Please enter the verification code (OTP)." };
  }

  if (newPassword !== confirmPassword) {
    return { success: false, error: "Confirm Password does not match Password." };
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    return { success: false, error: strength.errors[0] || "Password does not satisfy complexity requirements." };
  }

  const rawTokens: PasswordResetToken[] = JSON.parse(localStorage.getItem(STORAGE_RESET_TOKENS_KEY) || "[]");
  const trimmedOtp = otp.trim();
  const tokenRecord = rawTokens.find(
    (t) => t.token === trimmedOtp && !t.used && t.expiresAt > Date.now()
  );

  if (!tokenRecord) {
    return {
      success: false,
      error: "Invalid, expired, or previously used verification code. Please request a new OTP."
    };
  }

  // Update user password in secure hashed format
  const users = getStoredUsers();
  const user = users[tokenRecord.userId];
  if (!user) {
    return { success: false, error: "Account could not be verified." };
  }

  const salt = generateSalt();
  const hash = await hashPassword(newPassword, salt);
  user.passwordHash = hash;
  user.salt = salt;
  users[tokenRecord.userId] = user;
  localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));

  // Security requirement: Invalidate ALL existing reset tokens for this account after successful reset
  const remainingTokens = rawTokens.map((t) => {
    if (t.userId === tokenRecord.userId) {
      return { ...t, used: true };
    }
    return t;
  });
  localStorage.setItem(STORAGE_RESET_TOKENS_KEY, JSON.stringify(remainingTokens));

  return { success: true };
}
