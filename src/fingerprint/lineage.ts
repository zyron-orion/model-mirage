import type { FamilyId, LineageGraph, ModelDna } from "../types.js";
import { compareDna } from "./dna.js";

const NOTE =
  "Behavioral proximity is not lineage. These edges and clusters describe similar observed behavior only; they do not prove derivation, fine-tuning, shared weights, or distillation.";

/**
 * Builds a descriptive relationship graph over DNA profiles.
 * An edge connects two profiles whose behavioral distance is at or below
 * the threshold over at least three comparable features. Clusters are the
 * connected components of that graph.
 */
export function buildLineageGraph(dnas: ModelDna[], options: { maxDistance?: number } = {}): LineageGraph {
  const maxDistance = options.maxDistance ?? 0.25;
  const edges: LineageGraph["edges"] = [];

  for (let i = 0; i < dnas.length; i++) {
    for (let j = i + 1; j < dnas.length; j++) {
      const first = dnas[i]!;
      const second = dnas[j]!;
      const comparison = compareDna(first, second);
      if (comparison.behavioralDistance === null || comparison.behavioralDistance > maxDistance) continue;
      edges.push({
        firstDnaId: first.dnaId,
        secondDnaId: second.dnaId,
        behavioralDistance: comparison.behavioralDistance,
        behavioralSimilarity: comparison.behavioralSimilarity,
        comparableFeatures: comparison.comparableFeatures,
        evidence: [
          `Behavioral distance ${comparison.behavioralDistance} over ${comparison.comparableFeatures} comparable feature(s) (${comparison.classification}).`,
          `Smallest differences: ${comparison.differences
            .slice(-3)
            .map((item) => `${item.feature} ${item.first} vs ${item.second}`)
            .join("; ")}.`,
        ],
        confidence: "experimental-descriptive",
        note: NOTE,
      });
    }
  }

  // Connected components (union-find) over DNA ids.
  const parent = new Map<string, string>(dnas.map((dna) => [dna.dnaId, dna.dnaId]));
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    return root;
  };
  for (const edge of edges) {
    const a = find(edge.firstDnaId);
    const b = find(edge.secondDnaId);
    if (a !== b) parent.set(a, b);
  }
  const groups = new Map<string, string[]>();
  for (const dna of dnas) {
    const root = find(dna.dnaId);
    groups.set(root, [...(groups.get(root) ?? []), dna.dnaId]);
  }

  return {
    dnaIds: dnas.map((dna) => dna.dnaId),
    edges,
    clusters: [...groups.values()].filter((group) => group.length > 1),
    note: NOTE,
  };
}

export interface NearestFamilyCandidate {
  family: FamilyId;
  dna: ModelDna;
}

/**
 * Ranks reference-family DNA profiles by descriptive distance to a target
 * DNA. Used for unknown-model discovery; results never invent a new name.
 */
export function nearestBehavioralFamilies(
  target: ModelDna,
  candidates: NearestFamilyCandidate[],
): Array<{ family: FamilyId; behavioralDistance: number | null; behavioralSimilarity: number | null }> {
  return candidates
    .map((candidate) => {
      const comparison = compareDna(target, candidate.dna);
      return {
        family: candidate.family,
        behavioralDistance: comparison.behavioralDistance,
        behavioralSimilarity: comparison.behavioralSimilarity,
      };
    })
    .sort((a, b) => {
      if (a.behavioralDistance === null) return 1;
      if (b.behavioralDistance === null) return -1;
      return a.behavioralDistance - b.behavioralDistance;
    });
}
