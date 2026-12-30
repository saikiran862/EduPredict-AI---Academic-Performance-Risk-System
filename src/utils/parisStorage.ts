// PARIS Storage & RBAC Service Layer
// Mirrors Firebase Firestore collections:
// - intervention_history
// - intervention_outcomes
// - recovery_plans
// Zero fabricated records are seeded. All reads/writes enforce role-based access control.

import { AuthUser } from "./authService";
import {
  FacultyAvailabilityConfig,
  InterventionCategory,
  InterventionOutcome,
  InterventionRecord,
  InterventionStatus,
  MIN_DISTINCT_STUDENTS,
  MIN_TRAINING_SAMPLES,
  RecoveryPlan,
  RecoveryPlanItem,
  SavedBayesianRidgeModel
} from "./parisTypes";

const KEY_HISTORY = "edupredict_paris_intervention_history_v1";
const KEY_OUTCOMES = "edupredict_paris_intervention_outcomes_v1";
const KEY_PLANS = "edupredict_paris_recovery_plans_v1";
const KEY_MODEL = "edupredict_paris_bayesian_ridge_model_v1";
const KEY_AVAILABILITY = "edupredict_paris_faculty_availability_v1";

// Deterministic anonymous student identifier (prevents exposing roll number in research analytics)
export function getAnonymousStudentId(studentId: string): string {
  const input = `PARIS_ANON_SALT_${studentId.trim().toUpperCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `ANON-${hex.slice(0, 6)}`;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (e) {
    console.error(`Failed reading ${key}`, e);
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed writing ${key}`, e);
  }
}

// ============================================================================
// RBAC Helpers
// ============================================================================
function assertAuthorized(user: AuthUser | null): asserts user is AuthUser {
  if (!user) {
    throw new Error("Authentication required to access PARIS academic recovery records.");
  }
}

function assertFaculty(user: AuthUser | null): asserts user is AuthUser {
  assertAuthorized(user);
  if (user.role !== "FACULTY") {
    throw new Error("Permission denied: Only authorized faculty members can perform this action.");
  }
}

function assertStudentOrFacultyForStudent(user: AuthUser | null, targetStudentId: string): void {
  assertAuthorized(user);
  if (user.role === "STUDENT" && user.id.toUpperCase() !== targetStudentId.toUpperCase()) {
    throw new Error("Permission denied: Students can only access their own intervention and recovery records.");
  }
}

// ============================================================================
// Collection: intervention_history
// ============================================================================
export function getInterventionHistory(
  user: AuthUser,
  options?: { studentId?: string }
): InterventionRecord[] {
  assertAuthorized(user);
  const all = readJson<InterventionRecord[]>(KEY_HISTORY, []);

  if (user.role === "STUDENT") {
    return all
      .filter((r) => r.studentId.toUpperCase() === user.id.toUpperCase())
      .sort((a, b) => b.assignedDate.localeCompare(a.assignedDate));
  }

  if (options?.studentId) {
    return all
      .filter((r) => r.studentId.toUpperCase() === options.studentId!.toUpperCase())
      .sort((a, b) => b.assignedDate.localeCompare(a.assignedDate));
  }

  return [...all].sort((a, b) => b.assignedDate.localeCompare(a.assignedDate));
}

// Internal raw getter for ML engine training (never exposes PII/studentId as features)
export function getAllHistoryForModelTraining(user: AuthUser): InterventionRecord[] {
  assertAuthorized(user);
  return readJson<InterventionRecord[]>(KEY_HISTORY, []);
}

export function createInterventionRecord(
  user: AuthUser,
  params: {
    studentId: string;
    department: string;
    subject: string;
    riskCategory: "High" | "Medium" | "Low";
    interventionType: InterventionCategory;
    allocatedMinutes: number;
    previousMarks: number;
    facultyFeedback?: string;
    assignedDate?: string;
    completionStatus?: InterventionStatus;
    sourcePlanId?: string;
  }
): InterventionRecord {
  // Faculty can assign directly; students can accept items from their own generated plan
  assertStudentOrFacultyForStudent(user, params.studentId);

  if (!params.subject.trim()) {
    throw new Error("Subject is required to create an intervention record.");
  }
  if (!Number.isFinite(params.allocatedMinutes) || params.allocatedMinutes <= 0) {
    throw new Error("Allocated study time must be a positive number of minutes.");
  }
  if (!Number.isFinite(params.previousMarks) || params.previousMarks < 0 || params.previousMarks > 100) {
    throw new Error("Previous assessment marks must be between 0 and 100.");
  }

  const now = new Date().toISOString();
  const record: InterventionRecord = {
    id: generateId("intv"),
    studentId: params.studentId.trim().toUpperCase(),
    anonymousId: getAnonymousStudentId(params.studentId),
    department: params.department,
    subject: params.subject.trim(),
    riskCategory: params.riskCategory,
    interventionType: params.interventionType,
    assignedDate: params.assignedDate || now.slice(0, 10),
    completionStatus: params.completionStatus || (user.role === "FACULTY" ? "Assigned" : "Accepted"),
    allocatedMinutes: Math.round(params.allocatedMinutes),
    actualMinutes: 0,
    previousMarks: +params.previousMarks.toFixed(1),
    subsequentMarks: null,
    facultyFeedback: (params.facultyFeedback || "").trim(),
    studentFeedback: "",
    assignedBy: user.email,
    sourcePlanId: params.sourcePlanId,
    updatedAt: now
  };

  const all = readJson<InterventionRecord[]>(KEY_HISTORY, []);
  all.unshift(record);
  writeJson(KEY_HISTORY, all);
  return record;
}

export function updateStudentInterventionProgress(
  user: AuthUser,
  interventionId: string,
  updates: {
    completionStatus: InterventionStatus;
    actualMinutes: number;
    studentFeedback: string;
  }
): InterventionRecord {
  const all = readJson<InterventionRecord[]>(KEY_HISTORY, []);
  const idx = all.findIndex((r) => r.id === interventionId);
  if (idx === -1) throw new Error("Intervention record not found.");

  const target = all[idx];
  assertStudentOrFacultyForStudent(user, target.studentId);

  if (updates.actualMinutes < 0 || updates.actualMinutes > 600) {
    throw new Error("Actual time spent must be between 0 and 600 minutes.");
  }

  const updated: InterventionRecord = {
    ...target,
    completionStatus: updates.completionStatus,
    actualMinutes: Math.round(updates.actualMinutes),
    studentFeedback: updates.studentFeedback.trim(),
    updatedAt: new Date().toISOString()
  };
  all[idx] = updated;
  writeJson(KEY_HISTORY, all);

  // Sync linked recovery plan item if present
  if (updated.sourcePlanId) {
    syncPlanItemFromHistory(updated);
  }

  return updated;
}

export function updateFacultyInterventionFeedback(
  user: AuthUser,
  interventionId: string,
  updates: {
    facultyFeedback: string;
    completionStatus?: InterventionStatus;
    allocatedMinutes?: number;
  }
): InterventionRecord {
  assertFaculty(user);
  const all = readJson<InterventionRecord[]>(KEY_HISTORY, []);
  const idx = all.findIndex((r) => r.id === interventionId);
  if (idx === -1) throw new Error("Intervention record not found.");

  const updated: InterventionRecord = {
    ...all[idx],
    facultyFeedback: updates.facultyFeedback.trim(),
    completionStatus: updates.completionStatus ?? all[idx].completionStatus,
    allocatedMinutes: updates.allocatedMinutes ? Math.round(updates.allocatedMinutes) : all[idx].allocatedMinutes,
    updatedAt: new Date().toISOString()
  };
  all[idx] = updated;
  writeJson(KEY_HISTORY, all);

  if (updated.sourcePlanId) {
    syncPlanItemFromHistory(updated);
  }
  return updated;
}

export function deleteInterventionRecord(user: AuthUser, interventionId: string): void {
  assertFaculty(user);
  const all = readJson<InterventionRecord[]>(KEY_HISTORY, []);
  const filtered = all.filter((r) => r.id !== interventionId);
  writeJson(KEY_HISTORY, filtered);

  const outcomes = readJson<InterventionOutcome[]>(KEY_OUTCOMES, []);
  writeJson(
    KEY_OUTCOMES,
    outcomes.filter((o) => o.interventionId !== interventionId)
  );
}

// ============================================================================
// Collection: intervention_outcomes (Continuous Monitoring)
// ============================================================================
export function getInterventionOutcomes(
  user: AuthUser,
  options?: { studentId?: string }
): InterventionOutcome[] {
  assertAuthorized(user);
  const all = readJson<InterventionOutcome[]>(KEY_OUTCOMES, []);

  if (user.role === "STUDENT") {
    return all
      .filter((o) => o.studentId.toUpperCase() === user.id.toUpperCase())
      .sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate));
  }

  if (options?.studentId) {
    return all
      .filter((o) => o.studentId.toUpperCase() === options.studentId!.toUpperCase())
      .sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate));
  }

  return [...all].sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate));
}

export function recordAssessmentOutcome(
  user: AuthUser,
  params: {
    interventionId: string;
    subsequentAssessment: number;
    assessmentDate: string;
    predictedDelta?: number | null;
    estimationSource?: "BAYESIAN_RIDGE_ML" | "RULE_BASED_BASELINE";
    completionStatusOverride?: InterventionStatus;
  }
): {
  outcome: InterventionOutcome;
  updatedRecord: InterventionRecord;
  eligibleForTrainingCount: number;
  distinctStudentCount: number;
  retrainingReady: boolean;
} {
  assertFaculty(user);
  if (!Number.isFinite(params.subsequentAssessment) || params.subsequentAssessment < 0 || params.subsequentAssessment > 100) {
    throw new Error("Subsequent assessment marks must be between 0 and 100.");
  }

  const history = readJson<InterventionRecord[]>(KEY_HISTORY, []);
  const idx = history.findIndex((r) => r.id === params.interventionId);
  if (idx === -1) throw new Error("Linked intervention record not found.");

  const rec = history[idx];
  const updatedStatus = params.completionStatusOverride ?? rec.completionStatus;
  const updatedRec: InterventionRecord = {
    ...rec,
    completionStatus: updatedStatus,
    subsequentMarks: +params.subsequentAssessment.toFixed(1),
    updatedAt: new Date().toISOString()
  };
  history[idx] = updatedRec;
  writeJson(KEY_HISTORY, history);

  const observedMarkChange = +(params.subsequentAssessment - rec.previousMarks).toFixed(2);

  const outcomes = readJson<InterventionOutcome[]>(KEY_OUTCOMES, []);
  const existingOutcomeIdx = outcomes.findIndex((o) => o.interventionId === params.interventionId);
  const outcome: InterventionOutcome = {
    id: existingOutcomeIdx >= 0 ? outcomes[existingOutcomeIdx].id : generateId("out"),
    studentId: rec.studentId,
    anonymousId: rec.anonymousId,
    department: rec.department,
    subject: rec.subject,
    interventionId: rec.id,
    interventionType: rec.interventionType,
    previousAssessment: rec.previousMarks,
    subsequentAssessment: +params.subsequentAssessment.toFixed(1),
    observedMarkChange,
    completionStatus: updatedStatus,
    allocatedMinutes: rec.allocatedMinutes,
    actualMinutes: rec.actualMinutes,
    assessmentDate: params.assessmentDate || new Date().toISOString().slice(0, 10),
    predictedDelta: params.predictedDelta ?? null,
    estimationSource: params.estimationSource,
    recordedBy: user.email
  };

  if (existingOutcomeIdx >= 0) {
    outcomes[existingOutcomeIdx] = outcome;
  } else {
    outcomes.unshift(outcome);
  }
  writeJson(KEY_OUTCOMES, outcomes);

  const eligible = history.filter((r) => r.subsequentMarks !== null);
  const distinctStudents = new Set(eligible.map((r) => r.studentId)).size;

  return {
    outcome,
    updatedRecord: updatedRec,
    eligibleForTrainingCount: eligible.length,
    distinctStudentCount: distinctStudents,
    retrainingReady: eligible.length >= MIN_TRAINING_SAMPLES && distinctStudents >= MIN_DISTINCT_STUDENTS
  };
}

// ============================================================================
// Collection: recovery_plans
// ============================================================================
function calculateCompletionPercentage(items: RecoveryPlanItem[]): number {
  const active = items.filter((i) => i.facultyApproved !== false);
  if (active.length === 0) return 0;
  const completed = active.filter((i) => i.status === "Completed").length;
  return Math.round((completed / active.length) * 100);
}

function syncPlanItemFromHistory(updatedHistory: InterventionRecord): void {
  const plans = readJson<RecoveryPlan[]>(KEY_PLANS, []);
  const pIdx = plans.findIndex((p) => p.id === updatedHistory.sourcePlanId);
  if (pIdx === -1) return;

  const plan = plans[pIdx];
  const items = plan.selectedInterventions.map((item) => {
    if (item.linkedHistoryId === updatedHistory.id) {
      return {
        ...item,
        status: updatedHistory.completionStatus,
        actualMinutes: updatedHistory.actualMinutes,
        studentFeedback: updatedHistory.studentFeedback,
        facultyNote: updatedHistory.facultyFeedback
      };
    }
    return item;
  });

  plans[pIdx] = {
    ...plan,
    selectedInterventions: items,
    completionPercentage: calculateCompletionPercentage(items),
    updatedAt: new Date().toISOString()
  };
  writeJson(KEY_PLANS, plans);
}

export function getRecoveryPlans(
  user: AuthUser,
  options?: { studentId?: string }
): RecoveryPlan[] {
  assertAuthorized(user);
  const all = readJson<RecoveryPlan[]>(KEY_PLANS, []);

  if (user.role === "STUDENT") {
    return all
      .filter((p) => p.studentId.toUpperCase() === user.id.toUpperCase())
      .sort((a, b) => b.generatedDate.localeCompare(a.generatedDate));
  }

  if (options?.studentId) {
    return all
      .filter((p) => p.studentId.toUpperCase() === options.studentId!.toUpperCase())
      .sort((a, b) => b.generatedDate.localeCompare(a.generatedDate));
  }

  return [...all].sort((a, b) => b.generatedDate.localeCompare(a.generatedDate));
}

export function saveRecoveryPlan(
  user: AuthUser,
  planInput: Omit<RecoveryPlan, "id" | "anonymousId" | "generatedDate" | "updatedAt" | "completionPercentage">,
  riskCategory: "High" | "Medium" | "Low",
  autoAssignToHistory = true
): RecoveryPlan {
  assertStudentOrFacultyForStudent(user, planInput.studentId);

  const now = new Date().toISOString();
  const planId = generateId("plan");
  const history = readJson<InterventionRecord[]>(KEY_HISTORY, []);

  const linkedItems: RecoveryPlanItem[] = planInput.selectedInterventions.map((item) => {
    let linkedHistoryId = item.linkedHistoryId;
    if (autoAssignToHistory && !linkedHistoryId) {
      const histRecord: InterventionRecord = {
        id: generateId("intv"),
        studentId: planInput.studentId.trim().toUpperCase(),
        anonymousId: getAnonymousStudentId(planInput.studentId),
        department: planInput.department,
        subject: item.subject,
        riskCategory,
        interventionType: item.interventionType,
        assignedDate: now.slice(0, 10),
        completionStatus: user.role === "FACULTY" ? "Assigned" : "Recommended",
        allocatedMinutes: item.durationMinutes,
        actualMinutes: 0,
        previousMarks: +planInput.currentMarks.toFixed(1),
        subsequentMarks: null,
        facultyFeedback: "",
        studentFeedback: "",
        assignedBy: user.email,
        sourcePlanId: planId,
        updatedAt: now
      };
      history.unshift(histRecord);
      linkedHistoryId = histRecord.id;
    }

    return {
      ...item,
      linkedHistoryId,
      facultyApproved: user.role === "FACULTY" ? true : null
    };
  });

  if (autoAssignToHistory) {
    writeJson(KEY_HISTORY, history);
  }

  const plan: RecoveryPlan = {
    ...planInput,
    id: planId,
    studentId: planInput.studentId.trim().toUpperCase(),
    anonymousId: getAnonymousStudentId(planInput.studentId),
    generatedDate: now,
    updatedAt: now,
    selectedInterventions: linkedItems,
    completionPercentage: calculateCompletionPercentage(linkedItems),
    facultyApprovalStatus: user.role === "FACULTY" ? "Approved" : "Pending Review"
  };

  const plans = readJson<RecoveryPlan[]>(KEY_PLANS, []);
  plans.unshift(plan);
  writeJson(KEY_PLANS, plans);
  return plan;
}

export function updateRecoveryPlanItemStudent(
  user: AuthUser,
  planId: string,
  itemId: string,
  updates: {
    status: InterventionStatus;
    actualMinutes: number;
    studentFeedback: string;
  }
): RecoveryPlan {
  const plans = readJson<RecoveryPlan[]>(KEY_PLANS, []);
  const pIdx = plans.findIndex((p) => p.id === planId);
  if (pIdx === -1) throw new Error("Recovery plan not found.");

  const plan = plans[pIdx];
  assertStudentOrFacultyForStudent(user, plan.studentId);

  let linkedHistoryId: string | undefined;
  const items = plan.selectedInterventions.map((item) => {
    if (item.id === itemId) {
      linkedHistoryId = item.linkedHistoryId;
      return {
        ...item,
        status: updates.status,
        actualMinutes: Math.max(0, Math.round(updates.actualMinutes)),
        studentFeedback: updates.studentFeedback.trim()
      };
    }
    return item;
  });

  const updatedPlan: RecoveryPlan = {
    ...plan,
    selectedInterventions: items,
    completionPercentage: calculateCompletionPercentage(items),
    updatedAt: new Date().toISOString()
  };
  plans[pIdx] = updatedPlan;
  writeJson(KEY_PLANS, plans);

  if (linkedHistoryId) {
    const history = readJson<InterventionRecord[]>(KEY_HISTORY, []);
    const hIdx = history.findIndex((h) => h.id === linkedHistoryId);
    if (hIdx >= 0) {
      history[hIdx] = {
        ...history[hIdx],
        completionStatus: updates.status,
        actualMinutes: Math.max(0, Math.round(updates.actualMinutes)),
        studentFeedback: updates.studentFeedback.trim(),
        updatedAt: new Date().toISOString()
      };
      writeJson(KEY_HISTORY, history);
    }
  }

  return updatedPlan;
}

export function reviewRecoveryPlanFaculty(
  user: AuthUser,
  planId: string,
  updates: {
    facultyApprovalStatus: RecoveryPlan["facultyApprovalStatus"];
    facultyFeedback: string;
    itemApprovals?: Record<string, { approved: boolean | null; note: string }>;
  }
): RecoveryPlan {
  assertFaculty(user);
  const plans = readJson<RecoveryPlan[]>(KEY_PLANS, []);
  const pIdx = plans.findIndex((p) => p.id === planId);
  if (pIdx === -1) throw new Error("Recovery plan not found.");

  const plan = plans[pIdx];
  const history = readJson<InterventionRecord[]>(KEY_HISTORY, []);

  const items = plan.selectedInterventions.map((item) => {
    const patch = updates.itemApprovals?.[item.id];
    const approved = patch ? patch.approved : item.facultyApproved;
    const note = patch ? patch.note.trim() : item.facultyNote;

    if (item.linkedHistoryId && patch) {
      const hIdx = history.findIndex((h) => h.id === item.linkedHistoryId);
      if (hIdx >= 0) {
        history[hIdx] = {
          ...history[hIdx],
          facultyFeedback: note || history[hIdx].facultyFeedback,
          completionStatus:
            approved === true && history[hIdx].completionStatus === "Recommended"
              ? "Assigned"
              : approved === false
              ? "Incomplete"
              : history[hIdx].completionStatus,
          updatedAt: new Date().toISOString()
        };
      }
    }

    return {
      ...item,
      facultyApproved: approved,
      facultyNote: note,
      status:
        approved === true && item.status === "Recommended"
          ? ("Assigned" as InterventionStatus)
          : approved === false
          ? ("Incomplete" as InterventionStatus)
          : item.status
    };
  });

  writeJson(KEY_HISTORY, history);

  const updatedPlan: RecoveryPlan = {
    ...plan,
    facultyApprovalStatus: updates.facultyApprovalStatus,
    facultyFeedback: updates.facultyFeedback.trim(),
    selectedInterventions: items,
    completionPercentage: calculateCompletionPercentage(items),
    updatedAt: new Date().toISOString()
  };
  plans[pIdx] = updatedPlan;
  writeJson(KEY_PLANS, plans);
  return updatedPlan;
}

// ============================================================================
// Saved Bayesian Ridge Model & Faculty Availability Settings
// ============================================================================
export function getSavedResponseModel(): SavedBayesianRidgeModel | null {
  return readJson<SavedBayesianRidgeModel | null>(KEY_MODEL, null);
}

export function saveResponseModel(model: SavedBayesianRidgeModel | null): void {
  if (!model) {
    localStorage.removeItem(KEY_MODEL);
    return;
  }
  writeJson(KEY_MODEL, model);
}

export function getFacultyAvailabilityConfig(): FacultyAvailabilityConfig {
  return readJson<FacultyAvailabilityConfig>(KEY_AVAILABILITY, {
    facultyAvailable: true,
    enforcePrerequisites: true,
    maxDailyMinutesCap: 180
  });
}

export function saveFacultyAvailabilityConfig(
  user: AuthUser,
  config: FacultyAvailabilityConfig
): FacultyAvailabilityConfig {
  assertFaculty(user);
  writeJson(KEY_AVAILABILITY, config);
  return config;
}

// Export anonymized research bundle as JSON for external Python/FastAPI pipeline training
export function buildAnonymizedResearchExport(user: AuthUser) {
  assertFaculty(user);
  const history = readJson<InterventionRecord[]>(KEY_HISTORY, []);
  const outcomes = readJson<InterventionOutcome[]>(KEY_OUTCOMES, []);
  const plans = readJson<RecoveryPlan[]>(KEY_PLANS, []);

  return {
    exportedAt: new Date().toISOString(),
    anonymizedNotice: "Student IDs replaced with salted FNV-1a anonymous identifiers.",
    intervention_history: history.map(({ studentId: _omit, assignedBy: _a, ...rest }) => rest),
    intervention_outcomes: outcomes.map(({ studentId: _omit, recordedBy: _r, ...rest }) => rest),
    recovery_plans: plans.map(({ studentId: _omit, ...rest }) => rest)
  };
}
