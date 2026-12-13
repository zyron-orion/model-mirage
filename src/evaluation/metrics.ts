/**
 * Scientific evaluation helpers (Phase 4, section 4).
 *
 * These are pure functions over caller-supplied labeled samples. They do
 * not ship or fabricate any dataset: until a labeled, representative
 * dataset is collected and held out properly, ModelMirage reports no
 * accuracy/calibration numbers for itself. The split-guard exists so a
 * future dataset cannot silently leak one sample into train/calibration/
 * test at the same time.
 */

export interface BinaryConfusion {
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  falsePositiveRate: number | null;
  falseNegativeRate: number | null;
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

export function binaryConfusionMetrics(yTrue: boolean[], yPred: boolean[]): BinaryConfusion {
  if (yTrue.length !== yPred.length) throw new Error("yTrue and yPred must have the same length.");
  let truePositives = 0;
  let trueNegatives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  for (let i = 0; i < yTrue.length; i++) {
    const actual = yTrue[i]!;
    const predicted = yPred[i]!;
    if (actual && predicted) truePositives += 1;
    else if (!actual && !predicted) trueNegatives += 1;
    else if (!actual && predicted) falsePositives += 1;
    else falseNegatives += 1;
  }
  const precision = ratio(truePositives, truePositives + falsePositives);
  const recall = ratio(truePositives, truePositives + falseNegatives);
  return {
    truePositives,
    trueNegatives,
    falsePositives,
    falseNegatives,
    accuracy: ratio(truePositives + trueNegatives, yTrue.length),
    precision,
    recall,
    f1:
      precision === null || recall === null || precision + recall === 0
        ? null
        : (2 * precision * recall) / (precision + recall),
    falsePositiveRate: ratio(falsePositives, falsePositives + trueNegatives),
    falseNegativeRate: ratio(falseNegatives, falseNegatives + truePositives),
  };
}

export function brierScore(probabilities: number[], outcomes: boolean[]): number | null {
  if (probabilities.length !== outcomes.length) throw new Error("probabilities and outcomes must have the same length.");
  if (probabilities.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < probabilities.length; i++) {
    const p = probabilities[i]!;
    if (!(p >= 0 && p <= 1)) throw new Error("Probabilities must be within [0, 1].");
    const y = outcomes[i] ? 1 : 0;
    sum += (p - y) ** 2;
  }
  return sum / probabilities.length;
}

/** Expected calibration error over equal-width bins on [0, 1]. */
export function expectedCalibrationError(
  probabilities: number[],
  outcomes: boolean[],
  bins = 10,
): number | null {
  if (probabilities.length !== outcomes.length) throw new Error("probabilities and outcomes must have the same length.");
  if (probabilities.length === 0) return null;
  if (!Number.isInteger(bins) || bins < 1) throw new Error("bins must be a positive integer.");
  const buckets: Array<{ count: number; probSum: number; outcomeSum: number }> = Array.from({ length: bins }, () => ({
    count: 0,
    probSum: 0,
    outcomeSum: 0,
  }));
  for (let i = 0; i < probabilities.length; i++) {
    const p = probabilities[i]!;
    if (!(p >= 0 && p <= 1)) throw new Error("Probabilities must be within [0, 1].");
    const index = Math.min(bins - 1, Math.floor(p * bins));
    const bucket = buckets[index]!;
    bucket.count += 1;
    bucket.probSum += p;
    bucket.outcomeSum += outcomes[i] ? 1 : 0;
  }
  let error = 0;
  for (const bucket of buckets) {
    if (bucket.count === 0) continue;
    error += (bucket.count / probabilities.length) * Math.abs(bucket.probSum / bucket.count - bucket.outcomeSum / bucket.count);
  }
  return error;
}

/** ROC-AUC via the Mann-Whitney rank statistic, ties count one half. */
export function rocAuc(scores: number[], labels: boolean[]): number | null {
  if (scores.length !== labels.length) throw new Error("scores and labels must have the same length.");
  const positives = scores.filter((_, i) => labels[i]);
  const negatives = scores.filter((_, i) => !labels[i]);
  if (!positives.length || !negatives.length) return null;
  let wins = 0;
  for (const positive of positives) {
    for (const negative of negatives) {
      if (positive > negative) wins += 1;
      else if (positive === negative) wins += 0.5;
    }
  }
  return wins / (positives.length * negatives.length);
}

export function unknownRejectionRate(isUnknown: boolean[], predictedUnknown: boolean[]): number | null {
  if (isUnknown.length !== predictedUnknown.length) throw new Error("isUnknown and predictedUnknown must have the same length.");
  const total = isUnknown.filter(Boolean).length;
  if (total === 0) return null;
  const rejected = isUnknown.filter((value, i) => value && predictedUnknown[i]).length;
  return rejected / total;
}

/**
 * Throws when any sample id appears in more than one split. Callers must
 * split by endpoint/session, not by probe, to avoid leakage between
 * correlated observations of the same endpoint.
 */
export function assertDisjointSplits(splits: Record<string, string[]>): void {
  const seen = new Map<string, string>();
  for (const [name, ids] of Object.entries(splits)) {
    for (const id of ids) {
      const previous = seen.get(id);
      if (previous && previous !== name) {
        throw new Error(`Sample "${id}" appears in both "${previous}" and "${name}" splits (data leakage).`);
      }
      seen.set(id, name);
    }
  }
}

export function accuracyOf<T>(yTrue: T[], yPred: T[]): number | null {
  if (yTrue.length !== yPred.length) throw new Error("yTrue and yPred must have the same length.");
  if (yTrue.length === 0) return null;
  const correct = yTrue.filter((value, i) => value === yPred[i]).length;
  return correct / yTrue.length;
}
