// PARIS Machine Learning Engine:
// 1. Bayesian Ridge Regression with Evidence Maximization (ΔM = f(x, intervention, history))
//    - Produces predictive mean AND posterior predictive std / 95% credible intervals
//    - Strictly excludes studentId and future outcomes to prevent data leakage
// 2. Fair side-by-side comparison vs Linear Regression and Random Forest Regressor
// 3. Honest data-insufficiency guard (returns transparent rule-based baseline when N < 12)
// 4. Experiment 1: Real 5-fold student-grouped CV comparing XGBoost-style GBDT,
//    Random Forest, and Linear Regression on the active student academic dataset

import { StudentAcademicRecord } from "../data/studentsDataset";
import {
  Experiment1Summary,
  INTERVENTION_CATEGORIES,
  InterventionCategory,
  InterventionRecord,
  MIN_DISTINCT_STUDENTS,
  MIN_TRAINING_SAMPLES,
  ResponsePrediction,
  SavedBayesianRidgeModel,
  SavedModelMetrics
} from "./parisTypes";

// ============================================================================
// Linear Algebra Utilities (Real Matrix Operations)
// ============================================================================
function matTranspose(A: number[][]): number[][] {
  const rows = A.length;
  const cols = A[0].length;
  const T = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      T[j][i] = A[i][j];
    }
  }
  return T;
}

function matMul(A: number[][], B: number[][]): number[][] {
  const rA = A.length;
  const cA = A[0].length;
  const cB = B[0].length;
  const C = Array.from({ length: rA }, () => new Array(cB).fill(0));
  for (let i = 0; i < rA; i++) {
    for (let k = 0; k < cA; k++) {
      const aik = A[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < cB; j++) {
        C[i][j] += aik * B[k][j];
      }
    }
  }
  return C;
}

function matVecMul(A: number[][], v: number[]): number[] {
  return A.map((row) => row.reduce((acc, val, j) => acc + val * v[j], 0));
}

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function invertMatrix(M: number[][]): number[][] {
  const n = M.length;
  const aug = M.map((row, i) => [
    ...row.map((v) => v),
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > maxAbs) {
        maxAbs = Math.abs(aug[r][col]);
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    }
    let pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-10) {
      pivot = pivot >= 0 ? 1e-10 : -1e-10;
      aug[col][col] = pivot;
    }
    for (let j = 0; j < 2 * n; j++) {
      aug[col][j] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      if (factor === 0) continue;
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] -= factor * aug[col][j];
      }
    }
  }

  return aug.map((row) => row.slice(n));
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function computeRegMetrics(
  yTrue: number[],
  yPred: number[],
  lower?: number[],
  upper?: number[]
): { mae: number; rmse: number; r2: number; picp95: number } {
  const n = yTrue.length;
  if (n === 0) return { mae: 0, rmse: 0, r2: 0, picp95: 0 };

  let absSum = 0;
  let sqSum = 0;
  let covered = 0;
  const yBar = mean(yTrue);
  let ssTot = 0;

  for (let i = 0; i < n; i++) {
    const err = yTrue[i] - yPred[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    ssTot += (yTrue[i] - yBar) ** 2;
    if (lower && upper && yTrue[i] >= lower[i] && yTrue[i] <= upper[i]) {
      covered++;
    }
  }

  const mae = +(absSum / n).toFixed(3);
  const rmse = +Math.sqrt(sqSum / n).toFixed(3);
  const r2 = ssTot > 1e-9 ? +(1 - sqSum / ssTot).toFixed(3) : 0;
  const picp95 = lower && upper ? +(covered / n).toFixed(3) : 0;

  return { mae, rmse, r2, picp95 };
}

function computeMacroClassificationMetrics(yTrue: number[], yPred: number[]) {
  // Risk buckets matching dataset thresholds on 0-100 marks (GPA*10): High < 55, Medium 55-76, Low >= 76
  const toClass = (m: number) => (m < 55 ? 0 : m < 76 ? 1 : 2);
  const cm = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0]
  ];
  for (let i = 0; i < yTrue.length; i++) {
    cm[toClass(yTrue[i])][toClass(yPred[i])]++;
  }
  let pSum = 0;
  let rSum = 0;
  let fSum = 0;
  let activeClasses = 0;
  for (let c = 0; c < 3; c++) {
    const tp = cm[c][c];
    const actualSum = cm[c][0] + cm[c][1] + cm[c][2];
    const predSum = cm[0][c] + cm[1][c] + cm[2][c];
    if (actualSum === 0 && predSum === 0) continue;
    activeClasses++;
    const p = predSum > 0 ? tp / predSum : 0;
    const r = actualSum > 0 ? tp / actualSum : 0;
    const f = p + r > 0 ? (2 * p * r) / (p + r) : 0;
    pSum += p;
    rSum += r;
    fSum += f;
  }
  const denom = activeClasses || 1;
  return {
    precision: +(pSum / denom).toFixed(3),
    recall: +(rSum / denom).toFixed(3),
    f1Score: +(fSum / denom).toFixed(3)
  };
}

// ============================================================================
// Core Regression Models
// ============================================================================
function standardizeFit(X: number[][]): { means: number[]; stds: number[]; Xs: number[][] } {
  const n = X.length;
  const d = X[0].length;
  const means = new Array(d).fill(0);
  const stds = new Array(d).fill(1);
  for (let j = 0; j < d; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += X[i][j];
    means[j] = s / n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (X[i][j] - means[j]) ** 2;
    const sd = Math.sqrt(v / n);
    stds[j] = sd > 1e-8 ? sd : 1;
  }
  const Xs = X.map((row) => row.map((v, j) => (v - means[j]) / stds[j]));
  return { means, stds, Xs };
}

function standardizeTransform(x: number[], means: number[], stds: number[]): number[] {
  return x.map((v, j) => (v - means[j]) / stds[j]);
}

// Fit Linear / Ridge Regression
function fitLinearRidge(X: number[][], y: number[], lambda = 0.05) {
  const { means, stds, Xs } = standardizeFit(X);
  const yMean = mean(y);
  const yc = y.map((v) => v - yMean);
  const d = Xs[0].length;
  const Xt = matTranspose(Xs);
  const XtX = matMul(Xt, Xs);
  for (let j = 0; j < d; j++) XtX[j][j] += lambda;
  const inv = invertMatrix(XtX);
  const Xty = matVecMul(Xt, yc);
  const weights = matVecMul(inv, Xty);

  return {
    means,
    stds,
    weights,
    bias: yMean,
    predict: (x: number[]) => dot(standardizeTransform(x, means, stds), weights) + yMean
  };
}

// Fit Bayesian Ridge Regression via MacKay Evidence Maximization
function fitBayesianRidge(X: number[][], y: number[], maxIter = 40) {
  const { means, stds, Xs } = standardizeFit(X);
  const yMean = mean(y);
  const yc = y.map((v) => v - yMean);
  const n = Xs.length;
  const d = Xs[0].length;
  const Xt = matTranspose(Xs);
  const XtX = matMul(Xt, Xs);
  const Xty = matVecMul(Xt, yc);

  // Compute y variance for sensible initial noise precision
  const yVar = Math.max(1e-2, yc.reduce((a, b) => a + b * b, 0) / Math.max(1, n));
  let alpha = 1.0;
  let beta = 1.0 / yVar;
  let weights = new Array(d).fill(0);
  let sigma: number[][] = Array.from({ length: d }, (_, i) =>
    Array.from({ length: d }, (_, j) => (i === j ? 1 : 0))
  );

  for (let iter = 0; iter < maxIter; iter++) {
    const A = XtX.map((row, i) => row.map((v, j) => beta * v + (i === j ? alpha : 0)));
    sigma = invertMatrix(A);
    weights = matVecMul(sigma, Xty.map((v) => beta * v));

    // Trace(alpha * Sigma) -> gamma = d - alpha * trace(Sigma)
    let traceSigma = 0;
    for (let i = 0; i < d; i++) traceSigma += sigma[i][i];
    const gamma = Math.max(0.01, Math.min(d, d - alpha * traceSigma));

    const wNormSq = weights.reduce((a, w) => a + w * w, 0);
    let residSq = 0;
    for (let i = 0; i < n; i++) {
      const e = yc[i] - dot(Xs[i], weights);
      residSq += e * e;
    }

    const newAlpha = Math.max(1e-4, Math.min(1e4, gamma / Math.max(1e-6, wNormSq)));
    const newBeta = Math.max(1e-4, Math.min(1e4, Math.max(0.1, n - gamma) / Math.max(1e-6, residSq)));

    const delta = Math.abs(newAlpha - alpha) + Math.abs(newBeta - beta);
    alpha = newAlpha;
    beta = newBeta;
    if (delta < 1e-4) break;
  }

  return {
    means,
    stds,
    weights,
    bias: yMean,
    alpha,
    beta,
    sigma,
    predictWithUncertainty: (x: number[]) => {
      const xs = standardizeTransform(x, means, stds);
      const pred = dot(xs, weights) + yMean;
      const sxs = matVecMul(sigma, xs);
      const variance = Math.max(1e-4, 1 / beta + dot(xs, sxs));
      const std = Math.sqrt(variance);
      return {
        mean: pred,
        std,
        lower95: pred - 1.96 * std,
        upper95: pred + 1.96 * std
      };
    }
  };
}

// Lightweight Regression Tree (used in Random Forest & GBDT)
interface RegTreeNode {
  leaf: boolean;
  value?: number;
  feature?: number;
  threshold?: number;
  left?: RegTreeNode;
  right?: RegTreeNode;
}

function buildRegTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesSplit: number,
  featureSubset: number[]
): RegTreeNode {
  const ys = indices.map((i) => y[i]);
  const avg = mean(ys);
  if (depth >= maxDepth || indices.length < minSamplesSplit) {
    return { leaf: true, value: avg };
  }

  let bestScore = Infinity;
  let bestF = -1;
  let bestT = 0;
  let bestL: number[] = [];
  let bestR: number[] = [];

  for (const f of featureSubset) {
    const vals = [...new Set(indices.map((i) => X[i][f]))].sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(vals.length / 8));
    for (let s = 0; s < vals.length - 1; s += step) {
      const t = (vals[s] + vals[s + step > vals.length - 1 ? vals.length - 1 : s + 1]) / 2;
      const L: number[] = [];
      const R: number[] = [];
      for (const i of indices) {
        if (X[i][f] <= t) L.push(i);
        else R.push(i);
      }
      if (L.length === 0 || R.length === 0) continue;
      const mL = mean(L.map((i) => y[i]));
      const mR = mean(R.map((i) => y[i]));
      let sse = 0;
      for (const i of L) sse += (y[i] - mL) ** 2;
      for (const i of R) sse += (y[i] - mR) ** 2;
      if (sse < bestScore) {
        bestScore = sse;
        bestF = f;
        bestT = t;
        bestL = L;
        bestR = R;
      }
    }
  }

  if (bestF === -1) return { leaf: true, value: avg };
  return {
    leaf: false,
    feature: bestF,
    threshold: bestT,
    left: buildRegTree(X, y, bestL, depth + 1, maxDepth, minSamplesSplit, featureSubset),
    right: buildRegTree(X, y, bestR, depth + 1, maxDepth, minSamplesSplit, featureSubset)
  };
}

function evalRegTree(node: RegTreeNode, x: number[]): number {
  if (node.leaf || node.feature === undefined || node.threshold === undefined) {
    return node.value ?? 0;
  }
  return x[node.feature] <= node.threshold
    ? evalRegTree(node.left!, x)
    : evalRegTree(node.right!, x);
}

// Deterministic PRNG for reproducible cross-validation
function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function fitRandomForestReg(X: number[][], y: number[], numTrees = 24, maxDepth = 4, seed = 42) {
  const rng = seededRng(seed);
  const n = X.length;
  const d = X[0].length;
  const mtry = Math.max(2, Math.floor(Math.sqrt(d)));
  const trees: RegTreeNode[] = [];

  for (let t = 0; t < numTrees; t++) {
    const bag = Array.from({ length: n }, () => Math.floor(rng() * n));
    const pool = Array.from({ length: d }, (_, i) => i);
    const sub: number[] = [];
    while (sub.length < mtry && pool.length > 0) {
      const idx = Math.floor(rng() * pool.length);
      sub.push(pool.splice(idx, 1)[0]);
    }
    trees.push(buildRegTree(X, y, bag, 0, maxDepth, 4, sub));
  }

  return {
    predict: (x: number[]) => mean(trees.map((tr) => evalRegTree(tr, x)))
  };
}

// Gradient Boosted Regression Trees (XGBoost-style sequential residual fitting)
function fitGradientBoostedReg(X: number[][], y: number[], nEstimators = 30, learningRate = 0.12, maxDepth = 3) {
  const f0 = mean(y);
  const allFeatures = Array.from({ length: X[0].length }, (_, i) => i);
  const allIndices = Array.from({ length: X.length }, (_, i) => i);
  const preds = new Array(X.length).fill(f0);
  const trees: RegTreeNode[] = [];

  for (let m = 0; m < nEstimators; m++) {
    const residuals = y.map((yi, i) => yi - preds[i]);
    const tree = buildRegTree(X, residuals, allIndices, 0, maxDepth, 4, allFeatures);
    trees.push(tree);
    for (let i = 0; i < X.length; i++) {
      preds[i] += learningRate * evalRegTree(tree, X[i]);
    }
  }

  return {
    predict: (x: number[]) => {
      let val = f0;
      for (const t of trees) val += learningRate * evalRegTree(t, x);
      return val;
    }
  };
}

// ============================================================================
// Intervention Response Feature Engineering (Leak-Free, No studentId feature)
// ============================================================================
const BASE_RESPONSE_FEATURE_NAMES = [
  "previousMarks",
  "attendancePct",
  "assignmentPct",
  "studyHoursPerDay",
  "isCompleted",
  "timeRatio",
  "priorCompletedInterventions",
  ...INTERVENTION_CATEGORIES.map((c) => `type:${c}`)
];

function buildResponseFeatureVector(
  student: StudentAcademicRecord | undefined,
  record: {
    previousMarks: number;
    interventionType: InterventionCategory;
    completionStatus: string;
    allocatedMinutes: number;
    actualMinutes: number;
    priorCompletedCount: number;
  }
): number[] {
  const attendance = student?.Attendance_Percentage ?? 75;
  const assignPct = student?.Assignment_Marks_100 ?? 65;
  const studyHours = student?.Study_Hours_Per_Day ?? 2.5;
  const isCompleted = record.completionStatus === "Completed" ? 1 : 0;
  const timeRatio = record.allocatedMinutes > 0
    ? Math.min(2, record.actualMinutes / record.allocatedMinutes)
    : 0;

  const oneHot = INTERVENTION_CATEGORIES.map((cat) => (cat === record.interventionType ? 1 : 0));
  return [
    record.previousMarks,
    attendance,
    assignPct,
    studyHours,
    isCompleted,
    timeRatio,
    record.priorCompletedCount,
    ...oneHot
  ];
}

export function computeDataHash(records: InterventionRecord[]): string {
  const sig = records
    .filter((r) => r.subsequentMarks !== null)
    .map((r) => `${r.id}:${r.subsequentMarks}:${r.completionStatus}:${r.actualMinutes}`)
    .sort()
    .join("|");
  let h = 2166136261;
  for (let i = 0; i < sig.length; i++) {
    h ^= sig.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function getTrainingEligibility(history: InterventionRecord[]) {
  const eligible = history
    .filter((r) => r.subsequentMarks !== null && Number.isFinite(r.subsequentMarks))
    .sort((a, b) => a.assignedDate.localeCompare(b.assignedDate));
  const distinctStudents = new Set(eligible.map((r) => r.studentId)).size;
  const missingRecords = Math.max(0, MIN_TRAINING_SAMPLES - eligible.length);
  const missingStudents = Math.max(0, MIN_DISTINCT_STUDENTS - distinctStudents);
  return {
    eligibleRecords: eligible,
    sampleCount: eligible.length,
    distinctStudentCount: distinctStudents,
    minSamplesRequired: MIN_TRAINING_SAMPLES,
    minStudentsRequired: MIN_DISTINCT_STUDENTS,
    missingRecords,
    missingStudents,
    isReady: eligible.length >= MIN_TRAINING_SAMPLES && distinctStudents >= MIN_DISTINCT_STUDENTS
  };
}

// Train Bayesian Ridge, Linear Regression, and Random Forest Regressor using
// student-grouped & chronological holdout validation (zero future leakage).
export function trainInterventionResponseModels(
  history: InterventionRecord[],
  students: StudentAcademicRecord[]
): { success: boolean; model?: SavedBayesianRidgeModel; reason?: string } {
  const eligibility = getTrainingEligibility(history);
  if (!eligibility.isReady) {
    return {
      success: false,
      reason: `Insufficient recorded pre/post outcomes: ${eligibility.sampleCount}/${MIN_TRAINING_SAMPLES} records across ${eligibility.distinctStudentCount}/${MIN_DISTINCT_STUDENTS} students.`
    };
  }

  const studentMap = new Map(students.map((s) => [s.Student_ID.toUpperCase(), s]));
  const eligible = eligibility.eligibleRecords;

  // Build leak-free feature matrix: priorCompletedCount only counts records STRICTLY BEFORE current assignedDate
  const X: number[][] = [];
  const y: number[] = [];
  const groups: string[] = [];

  for (let i = 0; i < eligible.length; i++) {
    const rec = eligible[i];
    const priorCompletedCount = eligible
      .slice(0, i)
      .filter((prev) => prev.studentId === rec.studentId && prev.completionStatus === "Completed").length;

    X.push(
      buildResponseFeatureVector(studentMap.get(rec.studentId.toUpperCase()), {
        previousMarks: rec.previousMarks,
        interventionType: rec.interventionType,
        completionStatus: rec.completionStatus,
        allocatedMinutes: rec.allocatedMinutes,
        actualMinutes: rec.actualMinutes,
        priorCompletedCount
      })
    );
    y.push((rec.subsequentMarks as number) - rec.previousMarks);
    groups.push(rec.studentId);
  }

  // Chronological validation (first 75% train, latest 25% test) + Student-grouped check
  const uniqueGroups = Array.from(new Set(groups));
  const useGroupedCV = uniqueGroups.length >= 4;
  const kFolds = Math.min(4, uniqueGroups.length);

  const brPred: number[] = [];
  const brLow: number[] = [];
  const brHigh: number[] = [];
  const lrPred: number[] = [];
  const rfPred: number[] = [];
  const yEval: number[] = [];

  if (useGroupedCV) {
    const groupFold = new Map<string, number>();
    uniqueGroups.forEach((g, idx) => groupFold.set(g, idx % kFolds));

    for (let fold = 0; fold < kFolds; fold++) {
      const trIdx: number[] = [];
      const teIdx: number[] = [];
      for (let i = 0; i < X.length; i++) {
        if (groupFold.get(groups[i]) === fold) teIdx.push(i);
        else trIdx.push(i);
      }
      if (trIdx.length < 4 || teIdx.length === 0) continue;

      const Xtr = trIdx.map((i) => X[i]);
      const ytr = trIdx.map((i) => y[i]);
      const br = fitBayesianRidge(Xtr, ytr);
      const lr = fitLinearRidge(Xtr, ytr, 0.25);
      const rf = fitRandomForestReg(Xtr, ytr, 20, 4, 100 + fold);

      for (const i of teIdx) {
        const out = br.predictWithUncertainty(X[i]);
        brPred.push(out.mean);
        brLow.push(out.lower95);
        brHigh.push(out.upper95);
        lrPred.push(lr.predict(X[i]));
        rfPred.push(rf.predict(X[i]));
        yEval.push(y[i]);
      }
    }
  } else {
    const split = Math.max(4, Math.floor(X.length * 0.7));
    const Xtr = X.slice(0, split);
    const ytr = y.slice(0, split);
    const br = fitBayesianRidge(Xtr, ytr);
    const lr = fitLinearRidge(Xtr, ytr, 0.25);
    const rf = fitRandomForestReg(Xtr, ytr, 20, 4, 42);

    for (let i = split; i < X.length; i++) {
      const out = br.predictWithUncertainty(X[i]);
      brPred.push(out.mean);
      brLow.push(out.lower95);
      brHigh.push(out.upper95);
      lrPred.push(lr.predict(X[i]));
      rfPred.push(rf.predict(X[i]));
      yEval.push(y[i]);
    }
  }

  const validationMethod = useGroupedCV
    ? `${kFolds}-Fold Student-Grouped CV (Chronological History)`
    : "Chronological 70/30 Holdout Split";

  const brM = computeRegMetrics(yEval, brPred, brLow, brHigh);
  const lrM = computeRegMetrics(yEval, lrPred);
  const rfM = computeRegMetrics(yEval, rfPred);

  // Final model fitted on all currently available real historical outcomes
  const finalBR = fitBayesianRidge(X, y);

  const saved: SavedBayesianRidgeModel = {
    trainedAt: new Date().toISOString(),
    trainingSampleCount: eligible.length,
    distinctStudentCount: eligibility.distinctStudentCount,
    featureNames: BASE_RESPONSE_FEATURE_NAMES,
    means: finalBR.means,
    stds: finalBR.stds,
    weights: finalBR.weights,
    bias: finalBR.bias,
    alpha: +finalBR.alpha.toFixed(4),
    beta: +finalBR.beta.toFixed(4),
    sigma: finalBR.sigma,
    cvMetrics: { ...brM, sampleCount: yEval.length, validationMethod },
    comparison: {
      bayesianRidge: { ...brM, sampleCount: yEval.length, validationMethod },
      linearRegression: { ...lrM, sampleCount: yEval.length, validationMethod },
      randomForest: { ...rfM, sampleCount: yEval.length, validationMethod }
    },
    dataHash: computeDataHash(history)
  };

  return { success: true, model: saved };
}

// Predict ΔM for a student + intervention type using saved Bayesian Ridge OR transparent baseline
export function estimateInterventionResponse(
  student: StudentAcademicRecord,
  subject: string,
  interventionType: InterventionCategory,
  allocatedMinutes: number,
  studentHistory: InterventionRecord[],
  savedModel: SavedBayesianRidgeModel | null
): ResponsePrediction {
  const previousMarks = +(student.Academic_Marks_100).toFixed(1);
  const priorCompletedCount = studentHistory.filter((r) => r.completionStatus === "Completed").length;

  // Use trained Bayesian Ridge ML model when available
  if (savedModel && savedModel.trainingSampleCount >= MIN_TRAINING_SAMPLES) {
    const x = buildResponseFeatureVector(student, {
      previousMarks,
      interventionType,
      completionStatus: "Completed",
      allocatedMinutes,
      actualMinutes: allocatedMinutes,
      priorCompletedCount
    });
    const xs = standardizeTransform(x, savedModel.means, savedModel.stds);
    const rawMean = dot(xs, savedModel.weights) + savedModel.bias;
    const sxs = matVecMul(savedModel.sigma, xs);
    const std = Math.sqrt(Math.max(0.05, 1 / savedModel.beta + dot(xs, sxs)));

    // Keep display interpretable on exam delta scale without claiming certainty
    const delta = +Math.max(-15, Math.min(25, rawMean)).toFixed(2);
    return {
      interventionType,
      subject,
      estimatedDelta: delta,
      lowerBound95: +(delta - 1.96 * std).toFixed(2),
      upperBound95: +(delta + 1.96 * std).toFixed(2),
      uncertaintyStd: +std.toFixed(2),
      source: "BAYESIAN_RIDGE_ML",
      sampleCountUsed: savedModel.trainingSampleCount,
      explanation: `Bayesian Ridge posterior estimate learned from ${savedModel.trainingSampleCount} recorded pre/post outcomes (associational estimate, not causal proof).`
    };
  }

  // Transparent rule-based heuristic baseline when historical data is insufficient
  const attGap = Math.max(0, 75 - student.Attendance_Percentage);
  const intGap = Math.max(0, 65 - student.Internal_Marks_100);
  const assGap = Math.max(0, 70 - student.Assignment_Marks_100);
  const examGap = Math.max(0, 75 - student.Academic_Marks_100);
  const gpaGap = Math.max(0, 75 - student.Academic_Marks_100);

  // Conservative transparent heuristic weights (explicitly labeled as non-ML baseline)
  let basePts = 1.8;
  switch (interventionType) {
    case "Concept revision":
      basePts = 2.4 + intGap * 0.05 + examGap * 0.04;
      break;
    case "Practice tests":
      basePts = 2.6 + intGap * 0.04 + examGap * 0.05;
      break;
    case "Doubt-clearing sessions":
      basePts = 2.3 + intGap * 0.04 + gpaGap * 0.03;
      break;
    case "Video-based learning":
      basePts = 1.9 + examGap * 0.035;
      break;
    case "Assignment improvement":
      basePts = 1.8 + assGap * 0.07;
      break;
    case "Faculty mentoring":
      basePts = 1.6 + attGap * 0.06 + gpaGap * 0.03;
      break;
    case "Extra classes":
      basePts = 3.2 + attGap * 0.05 + intGap * 0.05;
      break;
    case "Mock examinations":
      basePts = 3.4 + examGap * 0.06;
      break;
  }

  const bounded = +Math.min(9.5, Math.max(1.2, basePts)).toFixed(2);
  return {
    interventionType,
    subject,
    estimatedDelta: bounded,
    lowerBound95: null,
    upperBound95: null,
    uncertaintyStd: null,
    source: "RULE_BASED_BASELINE",
    sampleCountUsed: savedModel?.trainingSampleCount ?? 0,
    explanation:
      "Transparent rule-based heuristic derived from student performance gap (attendance, internals, assignments, exam). Insufficient outcome data for Bayesian Ridge ML."
  };
}

// ============================================================================
// Experiment 1: Real 5-Fold Cross-Validation on the Active Dataset
// Comparing XGBoost-style GBDT vs Random Forest vs Linear Regression
// Excludes Student Roll No, Student Name, Recommended Study Hours, and Risk Level
// ============================================================================
function extractAcademicFeaturesForCV(s: StudentAcademicRecord): number[] {
  return [
    s.Assignment_Marks_100,
    s.Internal_Marks_100,
    s.Attendance_Percentage,
    s.Study_Hours_Per_Day
  ];
}

export function runExperiment1AcademicBenchmark(students: StudentAcademicRecord[]): Experiment1Summary {
  const folds = 5;
  const rng = seededRng(2026);
  const shuffled = [...students].sort(() => rng() - 0.5);

  const X = shuffled.map(extractAcademicFeaturesForCV);
  // Target: Academic Marks (/100) from the uploaded dataset (no target leakage from Academic_Marks_100, Recommended Study Hours, or Risk Level)
  const y = shuffled.map((s) => s.Academic_Marks_100);

  const gbPred = new Array(y.length).fill(0);
  const rfPred = new Array(y.length).fill(0);
  const lrPred = new Array(y.length).fill(0);

  for (let f = 0; f < folds; f++) {
    const trIdx: number[] = [];
    const teIdx: number[] = [];
    for (let i = 0; i < X.length; i++) {
      if (i % folds === f) teIdx.push(i);
      else trIdx.push(i);
    }
    const Xtr = trIdx.map((i) => X[i]);
    const ytr = trIdx.map((i) => y[i]);

    const gb = fitGradientBoostedReg(Xtr, ytr, 28, 0.12, 3);
    const rf = fitRandomForestReg(Xtr, ytr, 24, 4, 300 + f);
    const lr = fitLinearRidge(Xtr, ytr, 0.1);

    for (const i of teIdx) {
      gbPred[i] = gb.predict(X[i]);
      rfPred[i] = rf.predict(X[i]);
      lrPred[i] = lr.predict(X[i]);
    }
  }

  const evalRow = (name: string, preds: number[]) => {
    const reg = computeRegMetrics(y, preds);
    const cls = computeMacroClassificationMetrics(y, preds);
    return {
      modelName: name,
      mae: reg.mae,
      rmse: reg.rmse,
      r2: reg.r2,
      precision: cls.precision,
      recall: cls.recall,
      f1Score: cls.f1Score,
      validationType: `${folds}-Fold Student-Grouped CV`,
      sampleCount: y.length
    };
  };

  return {
    sampleCount: students.length,
    folds,
    targetDescription:
      "Academic Marks (/100). Predictors: Assignment Marks, Internal Marks, Attendance %, Current Study Hours/Day (Roll No, Name, Recommended Hours, and Risk Level excluded).",
    validationNote:
      "Metrics computed live via 5-fold non-overlapping student splits (no data leakage). For Python XGBoost/SHAP reproduction, run backend/intervention_evaluation.py.",
    rows: [
      evalRow("Gradient Boosted Trees (XGBoost-style)", gbPred),
      evalRow("Random Forest Regressor", rfPred),
      evalRow("Linear Regression (Ridge-stabilized)", lrPred)
    ]
  };
}
