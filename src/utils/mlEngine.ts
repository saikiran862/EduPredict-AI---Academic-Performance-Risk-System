import { StudentAcademicRecord } from "../data/studentsDataset";

export interface MLModelEvaluation {
  modelName: string;
  sampleCount: number;
  trainCount: number;
  testCount: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusionMatrix: {
    labels: string[];
    matrix: number[][]; // [actual][predicted] on held-out test set
  };
  featureImportances: { feature: string; importance: number }[];
  excludedFeatures: string[];
  validationMethod: string;
  isPrototype: boolean;
  notes: string;
}

export interface RiskFactor {
  id: string;
  title: string;
  description: string;
  severity: "high" | "medium";
  currentValue: string;
  threshold: string;
}

export interface RequiredImprovementItem {
  metric: string;
  currentValue: string;
  currentNumeric: number;
  requiredTarget: string;
  targetNumeric: number;
  improvementNeeded: string;
  isAchieved: boolean;
}

export interface PredictionResult {
  currentGpa: number;
  targetGpa: number;
  gpaGap: number;
  currentMarks100: number;
  withoutInterventionGpa: number;
  withoutInterventionPct: number;
  withImprovementGpa: number;
  withImprovementPct: number;
  predictedRiskLevel: "High" | "Medium" | "Low";
  datasetRiskLevel: "High" | "Medium" | "Low";
  riskProbabilities: {
    High: number;
    Medium: number;
    Low: number;
  };
  isSeparateFutureTargetAvailable: boolean;
  projectionNote: string;
}

export interface RecommendationSummary {
  studyHoursCurrent: number;
  studyHoursRecommended: number;
  studyHoursAdditional: number;
  focusAreas: string[];
  recommendations: string[];
  expectedOutcome: string;
}

// STRICTLY NON-LEAKING INPUT FEATURES from student_academic_dataset_with_risk_levels.xlsx:
// [Assignment_Marks_100, Internal_Marks_100, Academic_Marks_100, Attendance_Percentage, Study_Hours_Per_Day]
// EXCLUDED: Student_ID, Name, Recommended_Study_Hours_Per_Day (rule-derived), Academic_Risk_Level (target label)
export function extractFeatures(record: Partial<StudentAcademicRecord>): number[] {
  return [
    record.Assignment_Marks_100 ?? (record.Assignment_Marks_20 !== undefined ? record.Assignment_Marks_20 * 5 : 65),
    record.Internal_Marks_100 ?? (record.Internal_Marks_20 !== undefined ? record.Internal_Marks_20 * 5 : 65),
    record.Academic_Marks_100 ?? record.Semester_Exam_Marks_100 ?? 65,
    record.Attendance_Percentage ?? 75,
    record.Study_Hours_Per_Day ?? 2.5
  ];
}

export const ML_FEATURE_NAMES = [
  "Assignment Marks (/100)",
  "Internal Marks (/100)",
  "Academic Marks (/100)",
  "Attendance (%)",
  "Current Study Hours/Day"
];

export const ML_EXCLUDED_FEATURES = [
  "Student Roll No",
  "Student Name",
  "Recommended Study Hours/Day",
  "Academic Risk Level"
];

// Deterministic PRNG for reproducible train/test split & forest training
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface TreeNode {
  isLeaf: boolean;
  prediction?: string;
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

// Lightweight Random Forest Classifier with Gini impurity and feature importance tracking
class RandomForestClassifier {
  trees: TreeNode[] = [];
  classes = ["High", "Medium", "Low"];
  splitCounts: number[] = [];

  train(X: number[][], y: string[], numTrees = 31, maxDepth = 5, seed = 2026) {
    this.trees = [];
    const rng = createRng(seed);
    const nSamples = X.length;
    const nFeatures = X[0].length;
    this.splitCounts = new Array(nFeatures).fill(0);
    const subFeatureCount = Math.max(2, Math.floor(Math.sqrt(nFeatures)) + 1);

    for (let t = 0; t < numTrees; t++) {
      const sampleIndices: number[] = [];
      for (let i = 0; i < nSamples; i++) {
        sampleIndices.push(Math.floor(rng() * nSamples));
      }
      const tree = this.buildTree(X, y, sampleIndices, 0, maxDepth, subFeatureCount, rng);
      this.trees.push(tree);
    }
  }

  private buildTree(
    X: number[][],
    y: string[],
    indices: number[],
    depth: number,
    maxDepth: number,
    subFeatureCount: number,
    rng: () => number
  ): TreeNode {
    const counts: Record<string, number> = {};
    for (const i of indices) {
      counts[y[i]] = (counts[y[i]] || 0) + 1;
    }

    const majorityClass = Object.keys(counts).reduce((a, b) => (counts[a] >= counts[b] ? a : b), "Low");
    if (depth >= maxDepth || Object.keys(counts).length <= 1 || indices.length < 4) {
      return { isLeaf: true, prediction: majorityClass };
    }

    const allFeatures = Array.from({ length: X[0].length }, (_, i) => i);
    const selectedFeatures: number[] = [];
    while (selectedFeatures.length < subFeatureCount && allFeatures.length > 0) {
      const idx = Math.floor(rng() * allFeatures.length);
      selectedFeatures.push(allFeatures.splice(idx, 1)[0]);
    }

    let bestGini = Infinity;
    let bestFeature = -1;
    let bestThreshold = 0;
    let bestLeft: number[] = [];
    let bestRight: number[] = [];

    for (const f of selectedFeatures) {
      const sorted = [...new Set(indices.map((i) => X[i][f]))].sort((a, b) => a - b);
      for (let s = 0; s < sorted.length - 1; s++) {
        const threshold = (sorted[s] + sorted[s + 1]) / 2;
        const left: number[] = [];
        const right: number[] = [];
        for (const i of indices) {
          if (X[i][f] <= threshold) left.push(i);
          else right.push(i);
        }
        if (left.length === 0 || right.length === 0) continue;

        const wGini =
          (left.length / indices.length) * this.gini(y, left) +
          (right.length / indices.length) * this.gini(y, right);
        if (wGini < bestGini) {
          bestGini = wGini;
          bestFeature = f;
          bestThreshold = threshold;
          bestLeft = left;
          bestRight = right;
        }
      }
    }

    if (bestFeature === -1) return { isLeaf: true, prediction: majorityClass };
    this.splitCounts[bestFeature] += 1;

    return {
      isLeaf: false,
      featureIndex: bestFeature,
      threshold: bestThreshold,
      left: this.buildTree(X, y, bestLeft, depth + 1, maxDepth, subFeatureCount, rng),
      right: this.buildTree(X, y, bestRight, depth + 1, maxDepth, subFeatureCount, rng)
    };
  }

  private gini(y: string[], indices: number[]): number {
    const counts: Record<string, number> = {};
    for (const i of indices) counts[y[i]] = (counts[y[i]] || 0) + 1;
    let imp = 1;
    for (const c of Object.values(counts)) {
      const p = c / indices.length;
      imp -= p * p;
    }
    return imp;
  }

  private predictTree(node: TreeNode, x: number[]): string {
    if (node.isLeaf || node.featureIndex === undefined || node.threshold === undefined) {
      return node.prediction || "Low";
    }
    return x[node.featureIndex] <= node.threshold
      ? this.predictTree(node.left!, x)
      : this.predictTree(node.right!, x);
  }

  predict(x: number[]): {
    prediction: "High" | "Medium" | "Low";
    probabilities: { High: number; Medium: number; Low: number };
  } {
    const votes: Record<string, number> = { High: 0, Medium: 0, Low: 0 };
    for (const tree of this.trees) {
      const p = this.predictTree(tree, x);
      votes[p] = (votes[p] || 0) + 1;
    }
    const total = this.trees.length || 1;
    const probs = {
      High: +(votes.High / total).toFixed(2),
      Medium: +(votes.Medium / total).toFixed(2),
      Low: +(votes.Low / total).toFixed(2)
    };

    let best: "High" | "Medium" | "Low" = "Low";
    let maxV = -1;
    for (const k of ["High", "Medium", "Low"] as const) {
      if (probs[k] > maxV) {
        maxV = probs[k];
        best = k;
      }
    }
    return { prediction: best, probabilities: probs };
  }
}

// Cache keyed by dataset signature so retraining triggers automatically on dataset replacement/upload
let cachedSignature = "";
let trainedRF: RandomForestClassifier | null = null;
let modelEvaluation: MLModelEvaluation | null = null;

function computeDatasetSignature(dataset: StudentAcademicRecord[]): string {
  if (dataset.length === 0) return "empty";
  const first = dataset[0];
  const last = dataset[dataset.length - 1];
  return `${dataset.length}|${first.Student_ID}:${first.Academic_Marks_100}:${first.Academic_Risk_Level}|${last.Student_ID}:${last.Academic_Marks_100}:${last.Academic_Risk_Level}`;
}

export function getTrainedModel(dataset: StudentAcademicRecord[]): {
  rf: RandomForestClassifier;
  evalInfo: MLModelEvaluation;
} {
  const sig = computeDatasetSignature(dataset);
  if (trainedRF && modelEvaluation && cachedSignature === sig) {
    return { rf: trainedRF, evalInfo: modelEvaluation };
  }

  // Stratified 70% train / 30% held-out test split (reproducible, zero leakage)
  const rng = createRng(42);
  const byClass: Record<string, StudentAcademicRecord[]> = { High: [], Medium: [], Low: [] };
  dataset.forEach((d) => {
    const k = d.Academic_Risk_Level === "High" ? "High" : d.Academic_Risk_Level === "Medium" ? "Medium" : "Low";
    byClass[k].push(d);
  });

  const trainRecords: StudentAcademicRecord[] = [];
  const testRecords: StudentAcademicRecord[] = [];
  for (const k of ["High", "Medium", "Low"] as const) {
    const shuffled = [...byClass[k]].sort(() => rng() - 0.5);
    const splitIdx = Math.max(1, Math.floor(shuffled.length * 0.7));
    trainRecords.push(...shuffled.slice(0, splitIdx));
    testRecords.push(...shuffled.slice(splitIdx));
  }

  const Xtrain = trainRecords.map((d) => extractFeatures(d));
  const ytrain = trainRecords.map((d) => d.Academic_Risk_Level);
  const evalRF = new RandomForestClassifier();
  evalRF.train(Xtrain, ytrain, 31, 5, 2026);

  // Honest evaluation on UNSEEN held-out test records
  const labels = ["High", "Medium", "Low"];
  const matrix: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0]
  ];
  let correct = 0;
  for (const rec of testRecords) {
    const actual = rec.Academic_Risk_Level;
    const pred = evalRF.predict(extractFeatures(rec)).prediction;
    const ai = labels.indexOf(actual);
    const pi = labels.indexOf(pred);
    if (ai !== -1 && pi !== -1) matrix[ai][pi]++;
    if (actual === pred) correct++;
  }

  const accuracy = testRecords.length > 0 ? +(correct / testRecords.length).toFixed(3) : 0;

  let sumP = 0;
  let sumR = 0;
  let sumF1 = 0;
  let active = 0;
  for (let i = 0; i < 3; i++) {
    const tp = matrix[i][i];
    const actualSum = matrix[i][0] + matrix[i][1] + matrix[i][2];
    const predSum = matrix[0][i] + matrix[1][i] + matrix[2][i];
    if (actualSum === 0 && predSum === 0) continue;
    active++;
    const p = predSum > 0 ? tp / predSum : 0;
    const r = actualSum > 0 ? tp / actualSum : 0;
    const f1 = p + r > 0 ? (2 * p * r) / (p + r) : 0;
    sumP += p;
    sumR += r;
    sumF1 += f1;
  }

  const totalSplits = evalRF.splitCounts.reduce((a, b) => a + b, 0) || 1;
  const featureImportances = ML_FEATURE_NAMES.map((feature, idx) => ({
    feature,
    importance: +(evalRF.splitCounts[idx] / totalSplits).toFixed(3)
  })).sort((a, b) => b.importance - a.importance);

  // Use out-of-sample model (evalRF) so displayed student risk predictions are NOT simply memorized training labels
  trainedRF = evalRF;
  cachedSignature = sig;
  modelEvaluation = {
    modelName: "Random Forest Risk Classifier",
    sampleCount: dataset.length,
    trainCount: trainRecords.length,
    testCount: testRecords.length,
    accuracy,
    precision: +(sumP / (active || 1)).toFixed(3),
    recall: +(sumR / (active || 1)).toFixed(3),
    f1Score: +(sumF1 / (active || 1)).toFixed(3),
    confusionMatrix: { labels, matrix },
    featureImportances,
    excludedFeatures: ML_EXCLUDED_FEATURES,
    validationMethod: "Stratified 70/30 Train-Test Split",
    isPrototype: true,
    notes:
      "Trained on 5 non-leaking features (Assignment, Internal, Academic Marks, Attendance %, Current Study Hours/Day). Student Roll No, Name, Recommended Study Hours/Day, and Academic Risk Level are excluded from inputs. Metrics reflect unseen held-out test records."
  };

  return { rf: trainedRF, evalInfo: modelEvaluation };
}

// Predict student risk independently using the trained Random Forest model
export function predictRiskIndependently(
  record: StudentAcademicRecord,
  allStudents: StudentAcademicRecord[]
) {
  const { rf } = getTrainedModel(allStudents);
  return rf.predict(extractFeatures(record));
}

// Future performance indicator projection
// NOTE: The uploaded dataset does NOT contain a separate next-semester target mark column.
// Projections below are clearly marked as transparent indicator-based estimates.
export function predictFuturePerformance(
  record: StudentAcademicRecord,
  allStudents: StudentAcademicRecord[]
): PredictionResult {
  const academicMarks = record.Academic_Marks_100;
  const internalMarks = record.Internal_Marks_100;
  const assignMarks = record.Assignment_Marks_100;
  const attPct = record.Attendance_Percentage;
  const studyHours = record.Study_Hours_Per_Day;
  const recHours = record.Recommended_Study_Hours_Per_Day;

  const currentGpa = +(academicMarks / 10).toFixed(2);
  const targetGpa = 7.5; // 75/100 benchmark target
  const gpaGap = +Math.max(0, targetGpa - currentGpa).toFixed(2);

  // Transparent composite academic index (no future-target leakage)
  const currentIndex =
    academicMarks * 0.40 +
    internalMarks * 0.25 +
    assignMarks * 0.15 +
    attPct * 0.12 +
    Math.min(100, studyHours * 20) * 0.08;

  const withoutInterventionPct = +Math.min(100, Math.max(0, academicMarks + (currentIndex - academicMarks) * 0.25)).toFixed(1);
  const withoutInterventionGpa = +(withoutInterventionPct / 10).toFixed(2);

  // Projected with recommended study hours and target thresholds
  const hoursDelta = Math.max(0, recHours - studyHours);
  const targetAtt = Math.max(attPct, 75);
  const targetInt = Math.max(internalMarks, 65);
  const targetAssign = Math.max(assignMarks, 70);
  const improvedLift =
    (targetInt - internalMarks) * 0.18 +
    (targetAssign - assignMarks) * 0.10 +
    (targetAtt - attPct) * 0.12 +
    hoursDelta * 2.2;

  const withImprovementPct = +Math.min(98, Math.max(withoutInterventionPct, academicMarks + improvedLift)).toFixed(1);
  const withImprovementGpa = +(withImprovementPct / 10).toFixed(2);

  const riskPred = predictRiskIndependently(record, allStudents);

  return {
    currentGpa,
    targetGpa,
    gpaGap,
    currentMarks100: academicMarks,
    withoutInterventionGpa,
    withoutInterventionPct,
    withImprovementGpa,
    withImprovementPct,
    predictedRiskLevel: riskPred.prediction,
    datasetRiskLevel: record.Academic_Risk_Level,
    riskProbabilities: riskPred.probabilities,
    isSeparateFutureTargetAvailable: false,
    projectionNote:
      "The uploaded dataset has no separate next-semester exam mark column. These scores are transparent current-indicator estimates, not future-target ML predictions."
  };
}

// Identified Risk Factors strictly derived from the new /100 dataset columns
export function identifyRiskFactors(record: StudentAcademicRecord): RiskFactor[] {
  const factors: RiskFactor[] = [];

  if (record.Attendance_Percentage < 75) {
    factors.push({
      id: "risk_attendance",
      title: "Low Attendance",
      description: `Attendance is ${record.Attendance_Percentage.toFixed(1)}%, below the 75% institutional threshold.`,
      severity: record.Attendance_Percentage < 60 ? "high" : "medium",
      currentValue: `${record.Attendance_Percentage.toFixed(1)}%`,
      threshold: "75%"
    });
  }

  if (record.Internal_Marks_100 < 60) {
    factors.push({
      id: "risk_internals",
      title: "Low Internal Marks",
      description: `Internal marks are ${record.Internal_Marks_100.toFixed(1)}/100, below the 60/100 benchmark.`,
      severity: record.Internal_Marks_100 < 45 ? "high" : "medium",
      currentValue: `${record.Internal_Marks_100.toFixed(1)} / 100`,
      threshold: "60 / 100"
    });
  }

  if (record.Assignment_Marks_100 < 60) {
    factors.push({
      id: "risk_assignments",
      title: "Low Assignment Marks",
      description: `Assignment marks are ${record.Assignment_Marks_100.toFixed(1)}/100, below the 60/100 benchmark.`,
      severity: record.Assignment_Marks_100 < 45 ? "high" : "medium",
      currentValue: `${record.Assignment_Marks_100.toFixed(1)} / 100`,
      threshold: "60 / 100"
    });
  }

  if (record.Academic_Marks_100 < 60) {
    factors.push({
      id: "risk_academic_marks",
      title: "Low Academic Marks",
      description: `Academic marks are ${record.Academic_Marks_100.toFixed(1)}/100, requiring targeted revision and mock testing.`,
      severity: record.Academic_Marks_100 < 50 ? "high" : "medium",
      currentValue: `${record.Academic_Marks_100.toFixed(1)} / 100`,
      threshold: "60 / 100"
    });
  }

  if (record.Recommended_Study_Hours_Per_Day > record.Study_Hours_Per_Day) {
    const gap = +(record.Recommended_Study_Hours_Per_Day - record.Study_Hours_Per_Day).toFixed(1);
    factors.push({
      id: "risk_study_hours",
      title: "Study Hours Below Recommended Pace",
      description: `Current study time is ${record.Study_Hours_Per_Day.toFixed(1)} hrs/day vs recommended ${record.Recommended_Study_Hours_Per_Day.toFixed(1)} hrs/day (+${gap} hrs/day gap).`,
      severity: gap >= 2.0 ? "high" : "medium",
      currentValue: `${record.Study_Hours_Per_Day.toFixed(1)} hrs/day`,
      threshold: `${record.Recommended_Study_Hours_Per_Day.toFixed(1)} hrs/day`
    });
  }

  return factors;
}

// Required Improvement Table using the new dataset's /100 scale
export function calculateRequiredImprovement(record: StudentAcademicRecord): RequiredImprovementItem[] {
  const attDiff = +(75 - record.Attendance_Percentage).toFixed(1);
  const intDiff = +(65 - record.Internal_Marks_100).toFixed(1);
  const assignDiff = +(70 - record.Assignment_Marks_100).toFixed(1);
  const acadDiff = +(75 - record.Academic_Marks_100).toFixed(1);
  const studyDiff = +(record.Recommended_Study_Hours_Per_Day - record.Study_Hours_Per_Day).toFixed(1);

  return [
    {
      metric: "Attendance (%)",
      currentValue: `${record.Attendance_Percentage.toFixed(1)}%`,
      currentNumeric: record.Attendance_Percentage,
      requiredTarget: "75%",
      targetNumeric: 75,
      improvementNeeded: attDiff > 0 ? `+${attDiff}%` : "Target Achieved",
      isAchieved: attDiff <= 0
    },
    {
      metric: "Assignment Marks (/100)",
      currentValue: `${record.Assignment_Marks_100.toFixed(1)} / 100`,
      currentNumeric: record.Assignment_Marks_100,
      requiredTarget: "70 / 100",
      targetNumeric: 70,
      improvementNeeded: assignDiff > 0 ? `+${assignDiff} marks` : "Target Achieved",
      isAchieved: assignDiff <= 0
    },
    {
      metric: "Internal Marks (/100)",
      currentValue: `${record.Internal_Marks_100.toFixed(1)} / 100`,
      currentNumeric: record.Internal_Marks_100,
      requiredTarget: "65 / 100",
      targetNumeric: 65,
      improvementNeeded: intDiff > 0 ? `+${intDiff} marks` : "Target Achieved",
      isAchieved: intDiff <= 0
    },
    {
      metric: "Academic Marks (/100)",
      currentValue: `${record.Academic_Marks_100.toFixed(1)} / 100`,
      currentNumeric: record.Academic_Marks_100,
      requiredTarget: "75 / 100",
      targetNumeric: 75,
      improvementNeeded: acadDiff > 0 ? `+${acadDiff} marks` : "Target Achieved",
      isAchieved: acadDiff <= 0
    },
    {
      metric: "Daily Study Hours",
      currentValue: `${record.Study_Hours_Per_Day.toFixed(1)} hrs/day`,
      currentNumeric: record.Study_Hours_Per_Day,
      requiredTarget: `${record.Recommended_Study_Hours_Per_Day.toFixed(1)} hrs/day`,
      targetNumeric: record.Recommended_Study_Hours_Per_Day,
      improvementNeeded: studyDiff > 0 ? `+${studyDiff} hrs/day` : "On Track",
      isAchieved: studyDiff <= 0
    }
  ];
}

// Personalized Recommendations driven by Current vs Recommended Study Hours and /100 metrics
export function generateRecommendations(record: StudentAcademicRecord): RecommendationSummary {
  const recommendations: string[] = [];
  const focusAreas: string[] = [];

  const currentHours = record.Study_Hours_Per_Day;
  const recommendedHours = record.Recommended_Study_Hours_Per_Day;
  const additionalHours = +Math.max(0, recommendedHours - currentHours).toFixed(1);

  if (additionalHours > 0) {
    recommendations.push(
      `Increase daily study time by +${additionalHours} hrs/day (from ${currentHours.toFixed(1)} to ${recommendedHours.toFixed(1)} hrs/day).`
    );
    focusAreas.push(`Study schedule (+${additionalHours} hrs/day)`);
  } else {
    recommendations.push(
      `Maintain current study cadence of ${currentHours.toFixed(1)} hrs/day (meets recommended ${recommendedHours.toFixed(1)} hrs/day).`
    );
  }

  if (record.Attendance_Percentage < 75) {
    recommendations.push(
      `Improve attendance from ${record.Attendance_Percentage.toFixed(1)}% to at least 75% by attending all scheduled lectures and labs.`
    );
    focusAreas.push("Attendance improvement");
  }

  if (record.Assignment_Marks_100 < 70) {
    recommendations.push(
      `Complete assignments early and review rubric feedback to raise Assignment Marks from ${record.Assignment_Marks_100.toFixed(1)}/100 toward 70+/100.`
    );
    focusAreas.push("Assignment completion & quality");
  }

  if (record.Internal_Marks_100 < 65) {
    recommendations.push(
      `Prioritize internal exam preparation with focused concept revision and faculty doubt-clearing (current: ${record.Internal_Marks_100.toFixed(1)}/100).`
    );
    focusAreas.push("Internal exam preparation");
  }

  if (record.Academic_Marks_100 < 70) {
    recommendations.push(
      `Schedule weekly timed practice tests and topic revision blocks to lift Academic Marks from ${record.Academic_Marks_100.toFixed(1)}/100.`
    );
    focusAreas.push("Concept revision & practice tests");
  }

  if (focusAreas.length === 0) {
    focusAreas.push("Consistent performance maintenance");
    recommendations.push("Continue structured revision and attempt challenging practice problems to stay Low Risk.");
  }

  const expectedOutcome = `Student ${record.Name} (${record.Student_ID}) currently records ${record.Academic_Marks_100.toFixed(1)}/100 Academic Marks, ${record.Attendance_Percentage.toFixed(1)}% attendance, and ${currentHours.toFixed(1)} hrs/day study time (recommended: ${recommendedHours.toFixed(1)} hrs/day). Following these targeted actions may support gradual academic improvement; outcomes are not guaranteed.`;

  return {
    studyHoursCurrent: currentHours,
    studyHoursRecommended: recommendedHours,
    studyHoursAdditional: additionalHours,
    focusAreas,
    recommendations,
    expectedOutcome
  };
}

// What-If Simulation Engine using the new dataset scale
export function simulateWhatIfPerformance(
  record: StudentAcademicRecord,
  whatIf: {
    currentGpa?: number;
    attendance: number;
    internalMarks: number; // out of 20 (slider compatibility)
    assignmentMarks: number; // out of 20 (slider compatibility)
    assignmentSubmission?: number;
    semesterExamMarks: number; // out of 100
    studyHours: number;
  },
  allStudents: StudentAcademicRecord[]
) {
  const newAssign100 = +(whatIf.assignmentMarks * 5).toFixed(1);
  const newInternal100 = +(whatIf.internalMarks * 5).toFixed(1);
  const newAcademic100 = +whatIf.semesterExamMarks.toFixed(1);

  const dInternal = newInternal100 - record.Internal_Marks_100;
  const dAssign = newAssign100 - record.Assignment_Marks_100;
  const dExam = newAcademic100 - record.Academic_Marks_100;
  const dAtt = whatIf.attendance - record.Attendance_Percentage;
  const dHours = whatIf.studyHours - record.Study_Hours_Per_Day;

  const deltaGpa = (dExam * 0.45 + dInternal * 0.25 + dAssign * 0.15 + dAtt * 0.10) / 10 + dHours * 0.08;
  const dynamicGpa = +Math.min(10.0, Math.max(0.0, record.GPA_10 + deltaGpa)).toFixed(2);
  const estimatedImprovement = +(dynamicGpa - record.GPA_10).toFixed(2);

  const simulatedRecord: StudentAcademicRecord = {
    ...record,
    Assignment_Marks_100: newAssign100,
    Internal_Marks_100: newInternal100,
    Academic_Marks_100: newAcademic100,
    GPA_10: dynamicGpa,
    Attendance_Percentage: whatIf.attendance,
    Internal_Marks_20: whatIf.internalMarks,
    Assignment_Marks_20: whatIf.assignmentMarks,
    Semester_Exam_Marks_100: newAcademic100,
    Study_Hours_Per_Day: whatIf.studyHours
  };

  const { rf } = getTrainedModel(allStudents);
  const simRisk = rf.predict(extractFeatures(simulatedRecord));

  return {
    baselineGpa: record.GPA_10,
    simulatedGpa: dynamicGpa,
    estimatedImprovement,
    simulatedRiskLevel: simRisk.prediction,
    simulatedProbabilities: simRisk.probabilities,
    leverContributions: {
      examContribution: +((dExam * 0.45) / 10).toFixed(2),
      internalContribution: +((dInternal * 0.25) / 10).toFixed(2),
      assignmentContribution: +((dAssign * 0.15) / 10).toFixed(2),
      attendanceContribution: +((dAtt * 0.10) / 10).toFixed(2),
      studyHoursContribution: +(dHours * 0.08).toFixed(2)
    },
    simulatedRecord
  };
}
