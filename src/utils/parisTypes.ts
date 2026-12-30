// Type definitions for PARIS:
// Personalized Academic Recovery and Intervention Optimization System
// Schema mirrors Firebase Firestore collections:
// - intervention_history
// - intervention_outcomes
// - recovery_plans

export const INTERVENTION_CATEGORIES = [
  "Concept revision",
  "Practice tests",
  "Extra classes",
  "Doubt-clearing sessions",
  "Assignment improvement",
  "Video-based learning",
  "Faculty mentoring",
  "Mock examinations"
] as const;

export type InterventionCategory = (typeof INTERVENTION_CATEGORIES)[number];

export type InterventionStatus =
  | "Recommended"
  | "Assigned"
  | "Accepted"
  | "In Progress"
  | "Completed"
  | "Incomplete";

export type FacultyApprovalStatus =
  | "Pending Review"
  | "Approved"
  | "Revision Requested"
  | "Rejected";

export type EstimationSource = "BAYESIAN_RIDGE_ML" | "RULE_BASED_BASELINE";

export interface InterventionLibraryItem {
  type: InterventionCategory;
  durationMinutes: number;
  requiresFaculty: boolean;
  prerequisite?: InterventionCategory;
  conflictsWith?: InterventionCategory[];
  basePriority: number; // Lower = higher static rule priority
  description: string;
  targetWeaknessTags: Array<"attendance" | "internals" | "assignments" | "exam" | "gpa" | "study_hours">;
}

export const INTERVENTION_LIBRARY: InterventionLibraryItem[] = [
  {
    type: "Concept revision",
    durationMinutes: 30,
    requiresFaculty: false,
    basePriority: 1,
    description: "Focused revision of core theoretical concepts and high-weightage syllabus units.",
    targetWeaknessTags: ["internals", "exam", "gpa"]
  },
  {
    type: "Practice tests",
    durationMinutes: 30,
    requiresFaculty: false,
    prerequisite: "Concept revision",
    basePriority: 2,
    description: "Timed problem-solving drill covering recent internal and unit topics.",
    targetWeaknessTags: ["internals", "exam"]
  },
  {
    type: "Doubt-clearing sessions",
    durationMinutes: 30,
    requiresFaculty: true,
    basePriority: 3,
    description: "Interactive session with subject faculty to resolve specific conceptual bottlenecks.",
    targetWeaknessTags: ["internals", "assignments", "gpa"]
  },
  {
    type: "Video-based learning",
    durationMinutes: 30,
    requiresFaculty: false,
    basePriority: 4,
    description: "Structured visual lecture walkthroughs for challenging foundational modules.",
    targetWeaknessTags: ["internals", "exam", "study_hours"]
  },
  {
    type: "Assignment improvement",
    durationMinutes: 45,
    requiresFaculty: false,
    basePriority: 5,
    description: "Error analysis and structured rework on pending or low-scoring coursework.",
    targetWeaknessTags: ["assignments"]
  },
  {
    type: "Faculty mentoring",
    durationMinutes: 30,
    requiresFaculty: true,
    basePriority: 6,
    description: "One-on-one academic planning, attendance accountability, and study cadence review.",
    targetWeaknessTags: ["attendance", "gpa", "study_hours"]
  },
  {
    type: "Extra classes",
    durationMinutes: 60,
    requiresFaculty: true,
    conflictsWith: ["Mock examinations"],
    basePriority: 7,
    description: "Scheduled remedial instruction led by faculty to reinforce missed fundamentals.",
    targetWeaknessTags: ["attendance", "internals", "exam"]
  },
  {
    type: "Mock examinations",
    durationMinutes: 60,
    requiresFaculty: false,
    prerequisite: "Concept revision",
    conflictsWith: ["Extra classes"],
    basePriority: 8,
    description: "Full-format simulated examination to build pacing, accuracy, and recall stamina.",
    targetWeaknessTags: ["exam", "gpa"]
  }
];

export const SUBJECT_LIST_BY_DEPT: Record<string, string[]> = {
  "CSE-DS": [
    "Data Structures & Algorithms",
    "Probability & Statistics",
    "Machine Learning Foundations",
    "Database Management Systems",
    "Python for Data Science"
  ],
  CSE: [
    "Data Structures & Algorithms",
    "Operating Systems",
    "Database Management Systems",
    "Computer Networks",
    "Discrete Mathematics"
  ],
  "AI&ML": [
    "Linear Algebra & Optimization",
    "Machine Learning Foundations",
    "Design & Analysis of Algorithms",
    "Neural Networks Basics",
    "Database Management Systems"
  ],
  ECE: [
    "Signals & Systems",
    "Electronic Devices & Circuits",
    "Digital Signal Processing",
    "Communication Systems",
    "Microprocessors & Microcontrollers"
  ],
  IT: [
    "Web Technologies",
    "Data Structures & Algorithms",
    "Database Management Systems",
    "Computer Networks",
    "Software Engineering"
  ],
  MECH: [
    "Engineering Thermodynamics",
    "Strength of Materials",
    "Fluid Mechanics",
    "Manufacturing Processes",
    "Engineering Mathematics"
  ]
};

export function getSubjectsForDepartment(department: string): string[] {
  return (
    SUBJECT_LIST_BY_DEPT[department] || [
      "Core Engineering Mathematics",
      "Applied Sciences",
      "Core Departmental Subject",
      "Laboratory & Practicals",
      "Programming Fundamentals"
    ]
  );
}

// Collection: intervention_history
export interface InterventionRecord {
  id: string;
  studentId: string;
  anonymousId: string;
  department: string;
  subject: string;
  riskCategory: "High" | "Medium" | "Low";
  interventionType: InterventionCategory;
  assignedDate: string; // ISO date string
  completionStatus: InterventionStatus;
  allocatedMinutes: number;
  actualMinutes: number;
  previousMarks: number; // 0-100 scale
  subsequentMarks: number | null; // null until subsequent assessment is recorded
  facultyFeedback: string;
  studentFeedback: string;
  assignedBy: string; // Faculty email or "PARIS Planner"
  sourcePlanId?: string;
  updatedAt: string;
}

// Collection: intervention_outcomes
export interface InterventionOutcome {
  id: string;
  studentId: string;
  anonymousId: string;
  department: string;
  subject: string;
  interventionId: string;
  interventionType: InterventionCategory;
  previousAssessment: number; // 0-100
  subsequentAssessment: number; // 0-100
  observedMarkChange: number; // subsequent - previous
  completionStatus: InterventionStatus;
  allocatedMinutes: number;
  actualMinutes: number;
  assessmentDate: string;
  predictedDelta?: number | null;
  estimationSource?: EstimationSource;
  recordedBy: string;
}

export interface RecoveryPlanItem {
  id: string;
  subject: string;
  interventionType: InterventionCategory;
  durationMinutes: number;
  priority: "High" | "Medium" | "Low";
  estimatedBenefit: number; // Expected associational mark change (+pts on 0-100 scale)
  uncertaintyStd: number | null; // Null when baseline heuristic
  estimationSource: EstimationSource;
  requiresFaculty: boolean;
  prerequisite?: InterventionCategory;
  selectionReason: string;
  status: InterventionStatus;
  facultyApproved: boolean | null; // null = pending, true = approved, false = rejected
  actualMinutes: number;
  studentFeedback: string;
  facultyNote: string;
  linkedHistoryId?: string;
}

// Collection: recovery_plans
export interface RecoveryPlan {
  id: string;
  studentId: string;
  anonymousId: string;
  department: string;
  generatedDate: string;
  currentMarks: number; // 0-100 scale
  predictedMarks: number; // 0-100 scale (from existing mlEngine)
  targetMarks: number; // 0-100 scale
  targetGap: number; // targetMarks - currentMarks
  availableStudyMinutes: number;
  totalAllocatedMinutes: number;
  weakAreas: string[];
  selectedInterventions: RecoveryPlanItem[];
  estimatedBenefit: number; // Sum of estimated benefits (associational, not guaranteed)
  estimationSource: EstimationSource;
  facultyApprovalStatus: FacultyApprovalStatus;
  facultyFeedback: string;
  completionPercentage: number;
  optimizationStrategy: "knapsack" | "greedy" | "static";
  updatedAt: string;
}

export interface ResponsePrediction {
  interventionType: InterventionCategory;
  subject: string;
  estimatedDelta: number; // Estimated ΔM on 0-100 scale
  lowerBound95: number | null;
  upperBound95: number | null;
  uncertaintyStd: number | null;
  source: EstimationSource;
  explanation: string;
  sampleCountUsed: number;
}

export interface SavedModelMetrics {
  mae: number;
  rmse: number;
  r2: number;
  picp95: number; // 95% Prediction Interval Coverage Probability (0-1)
  sampleCount: number;
  validationMethod: string;
}

export interface SavedBayesianRidgeModel {
  trainedAt: string;
  trainingSampleCount: number;
  distinctStudentCount: number;
  featureNames: string[];
  means: number[];
  stds: number[];
  weights: number[];
  bias: number;
  alpha: number;
  beta: number;
  sigma: number[][]; // Posterior covariance matrix
  cvMetrics: SavedModelMetrics;
  comparison: {
    bayesianRidge: SavedModelMetrics;
    linearRegression: SavedModelMetrics;
    randomForest: SavedModelMetrics;
  };
  dataHash: string;
}

export interface CandidateIntervention {
  key: string; // subject::interventionType
  subject: string;
  interventionType: InterventionCategory;
  durationMinutes: number;
  requiresFaculty: boolean;
  prerequisite?: InterventionCategory;
  conflictsWith?: InterventionCategory[];
  basePriority: number;
  estimatedBenefit: number;
  uncertaintyStd: number | null;
  estimationSource: EstimationSource;
  priority: "High" | "Medium" | "Low";
  weaknessAlignmentScore: number;
  benefitPerMinute: number;
  rationale: string;
  alreadyCompletedPrerequisite: boolean;
}

export interface ExcludedCandidateInfo {
  subject: string;
  interventionType: InterventionCategory;
  durationMinutes: number;
  estimatedBenefit: number;
  reason: string;
}

export interface StrategySelectionResult {
  strategyName: "Static Rule-Based" | "Highest-Benefit-First (Greedy)" | "0/1 Knapsack Optimization";
  strategyKey: "static" | "greedy" | "knapsack";
  selected: CandidateIntervention[];
  excluded: ExcludedCandidateInfo[];
  totalMinutes: number;
  budgetMinutes: number;
  remainingMinutes: number;
  utilizationPct: number;
  totalEstimatedBenefit: number;
  violatesBudget: boolean;
  notes: string;
}

export interface OptimizationComparisonResult {
  budgetMinutes: number;
  enforcePrerequisites: boolean;
  facultyAvailable: boolean;
  estimationSource: EstimationSource;
  candidatesEvaluated: number;
  knapsack: StrategySelectionResult;
  greedy: StrategySelectionResult;
  staticRule: StrategySelectionResult;
  benefitGainVsStatic: number;
  benefitGainVsGreedy: number;
}

export interface AcademicModelEvalRow {
  modelName: string;
  mae: number;
  rmse: number;
  r2: number;
  precision: number;
  recall: number;
  f1Score: number;
  validationType: string;
  sampleCount: number;
}

export interface Experiment1Summary {
  sampleCount: number;
  folds: number;
  validationNote: string;
  targetDescription: string;
  rows: AcademicModelEvalRow[];
}

export interface Experiment3Summary {
  cohortSize: number;
  budgetMinutes: number;
  strategies: Array<{
    strategy: string;
    key: "static" | "greedy" | "knapsack";
    avgEstimatedBenefit: number;
    avgMinutesUsed: number;
    avgUtilizationPct: number;
    timeBudgetViolationRate: number;
    recommendationCompletionRate: number | null;
    targetAchievementRate: number | null;
  }>;
  plansEvaluated: number;
  note: string;
}

export interface FacultyAvailabilityConfig {
  facultyAvailable: boolean;
  enforcePrerequisites: boolean;
  maxDailyMinutesCap: number;
}

export const MIN_TRAINING_SAMPLES = 12;
export const MIN_DISTINCT_STUDENTS = 3;
