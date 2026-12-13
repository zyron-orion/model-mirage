export type ProviderProtocol = "openai-compatible" | "anthropic" | "gemini";

export interface ProviderConfig {
  id: string;
  label: string;
  baseUrl: string;
  /** Model identifier sent to the endpoint. */
  model: string;
  /** Optional model identity claimed by the provider/user. Defaults to `model`. */
  claimedModel?: string;
  /** Optional provider identity claimed by the provider/user. */
  claimedProvider?: string;
  apiKey?: string;
  protocol?: ProviderProtocol;
  blind?: boolean;
  headers?: Record<string, string>;
  temperature?: number;
  topP?: number;
}

export type ProbeCategory =
  | "identity"
  | "reasoning"
  | "math"
  | "json"
  | "coding"
  | "instruction"
  | "multilingual"
  | "knowledge"
  | "function_calling"
  | "long_context";

export interface Probe {
  id: string;
  category: ProbeCategory;
  prompt: string;
  maxTokens: number;
  /**
   * Markers that must all be present. Matching is boundary-aware: a numeric
   * marker only matches a standalone number (so "19" does not match "1990")
   * and a word marker only matches a standalone word (so "no" does not match
   * "nothing"). Persian/Arabic-Indic digits and thousands separators are
   * normalized before comparing.
   */
  expectedContains?: string[];
  /** Exact normalized answer (whitespace-collapsed, case-insensitive). Takes precedence over `expectedContains`. */
  expectedExact?: string;
  /** Regex source the whole answer must match (case-insensitive). Takes precedence over `expectedContains`. */
  expectedPattern?: string;
  /** Markers that must not appear; their presence fails the probe. */
  forbiddenContains?: string[];
  /** Human-readable probe name, distinct from the stable id. */
  name?: string;
  /** What behavior this probe is designed to measure. */
  description?: string;
  /** How the observed answer is judged (markers, pattern, exactness, human review). */
  evaluation?: string;
  /** Provider capabilities this probe needs (for example "tool_calling" or "long_context"). */
  requiredCapabilities?: string[];
  /** Known limits of interpreting this probe's result. */
  limitations?: string[];
  temperature?: number;
  topP?: number;
}

export type ErrorKind =
  | "quota"
  | "rate_limit"
  | "billing"
  | "auth"
  | "server"
  | "timeout"
  | "network"
  | "bad_request"
  | "bad_response"
  | "aborted"
  | "unknown";

export interface ProbeError {
  kind: ErrorKind;
  message: string;
  status?: number;
}

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ProbeExecution {
  probeId: string;
  category: ProbeCategory;
  providerId: string;
  ok: boolean;
  content: string;
  reasoningContent?: string;
  responseId?: string;
  latencyMs: number;
  rawModel?: string;
  finishReason?: string;
  usage?: TokenUsage;
  metadata?: Record<string, string>;
  expectedContains?: string[];
  expectedExact?: string;
  expectedPattern?: string;
  forbiddenContains?: string[];
  round?: number;
  temperature?: number;
  topP?: number;
  error?: ProbeError;
}

export type FamilyId =
  | "openai"
  | "anthropic"
  | "google"
  | "alibaba-qwen"
  | "deepseek"
  | "moonshot-kimi"
  | "zhipu-glm"
  | "meta-llama"
  | "meta-muse"
  | "mistral"
  | "cohere"
  | "xai"
  | "amazon-nova"
  | "baidu-ernie"
  | "bytedance-doubao"
  | "tencent-hunyuan"
  | "unknown";

export interface FamilyAssessment {
  family: FamilyId;
  /**
   * Uncalibrated similarity share derived from heuristic evidence scores.
   * It is not a calibrated probability that the claim is true.
   */
  probability: number;
  similarityScore: number;
  score: number;
  evidence: string[];
}

export type Verdict = "consistent" | "mixed" | "inconsistent" | "inconclusive";

export type VerificationStatus =
  | "strong-match"
  | "likely-match"
  | "partial-match"
  | "mismatch-detected"
  | "unknown-model"
  | "inconclusive";

export interface ScoreBreakdown {
  familyMatch: number;
  exactModelMatch: number | null;
  providerMatch: number | null;
  versionMatch: number | null;
  /** Null when no successful probe ran; never a fabricated zero. */
  behavioralSimilarity: number | null;
  /** Null when no probe with an expected marker ran. */
  capabilitySimilarity: number | null;
  /** Null when the endpoint returned no model metadata at all. */
  metadataConsistency: number | null;
  infrastructureSimilarity: number | null;
  evidenceQuality: number;
}

export type ObservationCategory =
  | "behavioral"
  | "capability"
  | "statistical"
  | "metadata"
  | "infrastructure";

export type Reliability = "low" | "medium" | "high";

export interface EvidenceObservation {
  id: string;
  category: ObservationCategory;
  probeId?: string;
  title: string;
  detail: string;
  reliability: Reliability;
}

export type AntiSpoofClassification =
  | "metadata-mismatch"
  | "strong-behavioral-mismatch"
  | "possible-model-substitution"
  | "possible-proxy-interference"
  | "metadata-inconsistency";

export interface AntiSpoofFinding {
  id: string;
  classification: AntiSpoofClassification;
  severity: Reliability;
  detail: string;
  probeId?: string;
}

/**
 * Phase 4: versioned behavioral DNA extracted from one fingerprint run.
 * A DNA profile is a descriptive feature record, not a cryptographic
 * identity and not proof of model lineage.
 */
export interface DnaDistribution {
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

export interface ModelDnaFeatures {
  probeCount: number;
  successfulProbes: number;
  successRate: number | null;
  categoryPassRates: Partial<Record<ProbeCategory, number | null>>;
  jsonValidityRate: number | null;
  instructionExactnessRate: number | null;
  selfIdentifiedFamilies: FamilyId[];
  responseLengthChars: DnaDistribution;
  latencyMs: DnaDistribution;
  averageTotalTokens: number | null;
  tokenUsageSamples: number;
  repeatedProbeGroups: number;
  identicalRepeatRatio: number | null;
  rawModelValues: string[];
  rawModelConsistency: number | null;
  finishReasons: string[];
}

export interface ModelDna {
  dnaId: string;
  dnaVersion: string;
  claimedModel: string;
  claimedFamily: FamilyId;
  providerId: string;
  providerLabel: string;
  baseUrlHost: string;
  protocol: ProviderProtocol;
  testedAt: string;
  testConfig: {
    probeIds: string[];
    rounds: number;
    temperatures: number[];
  };
  probeSuiteVersion: string;
  referenceDatasetVersion: string;
  features: ModelDnaFeatures;
  dataQuality: "none" | "low" | "medium" | "high";
  limitations: string[];
}

export interface DnaFeatureDifference {
  feature: string;
  first: number;
  second: number;
  delta: number;
}

export interface DnaComparison {
  firstDnaId: string;
  secondDnaId: string;
  /** Descriptive behavioral distance in [0, 1] over comparable features. Not an identity probability. */
  behavioralDistance: number | null;
  /** `1 - distance`, also in [0, 1]. Not a percentage and not a probability. */
  behavioralSimilarity: number | null;
  comparableFeatures: number;
  classification: "very-close" | "close" | "moderate" | "different" | "insufficient-evidence";
  differences: DnaFeatureDifference[];
  note: string;
}

export interface LineageEdge {
  firstDnaId: string;
  secondDnaId: string;
  behavioralDistance: number | null;
  behavioralSimilarity: number | null;
  comparableFeatures: number;
  evidence: string[];
  confidence: "experimental-descriptive";
  note: string;
}

export interface LineageGraph {
  dnaIds: string[];
  edges: LineageEdge[];
  clusters: string[][];
  note: string;
}

export type EngineStance = "support" | "oppose" | "neutral";

export interface EngineVerdict {
  engine: string;
  stance: EngineStance;
  detail: string;
  evidenceRefs: string[];
  /** Relative influence weight (1-3), derived from data coverage. Not a probability. */
  weight: number;
  weightReason: string;
}

export interface ConsensusResult {
  engines: EngineVerdict[];
  supportingWeight: number;
  opposingWeight: number;
  agreement: "strong-agreement" | "agreement" | "mixed" | "conflict" | "insufficient-evidence";
  stance: "supports-claim" | "contradicts-claim" | "inconclusive";
  conflicts: string[];
  correlatedAdjustments: string[];
  summary: string;
}

export type RoutingClassification =
  | "consistent-behavior"
  | "behavioral-variation"
  | "possible-routing-change"
  | "possible-model-substitution"
  | "insufficient-evidence";

export interface RoutingFinding {
  kind: string;
  detail: string;
  severity: Reliability;
}

export interface RoutingAnalysis {
  classification: RoutingClassification;
  findings: RoutingFinding[];
  successfulProbes: number;
  note: string;
}

export interface InfluentialProbe {
  probeId: string;
  mentions: number;
}

export interface VerificationExplanation {
  supportingEvidence: string[];
  opposingEvidence: string[];
  influentialProbes: InfluentialProbe[];
  failedProbes: string[];
  missingData: string[];
  configSensitiveFactors: string[];
  evidenceQuality: number;
  cannotProve: string[];
}

export interface DifferentialProbeComparison {
  baseProbeId: string;
  okFirst: boolean;
  okSecond: boolean;
  expectedFirst: boolean | null;
  expectedSecond: boolean | null;
  contentSimilarity: number | null;
  temperatureFirst: number | null;
  temperatureSecond: number | null;
  settingsDiffer: boolean;
}

export interface DifferentialComparison {
  firstVerificationId: string;
  secondVerificationId: string;
  sharedProbes: number;
  sameOutcomeRate: number | null;
  averageContentSimilarity: number | null;
  probes: DifferentialProbeComparison[];
  configDifferences: string[];
  unexplainedDifferences: string[];
  note: string;
}

export interface OpenSetResult {
  isUnknown: boolean;
  reason: string;
  nearestFamilies: Array<{
    family: FamilyId;
    similarityScore: number;
    supportingEvidence: number;
    opposingEvidence: number;
  }>;
  candidateGroupLabel: null;
  manualReviewRequired: boolean;
  registryCandidate: {
    status: "pending-manual-review";
    signals: string[];
  } | null;
  note: string;
}

export interface ProviderAssessment {
  verificationId: string;
  providerId: string;
  providerLabel: string;
  claimedModel: string;
  claimedFamily: FamilyId;
  verdict: Verdict;
  status: VerificationStatus;
  /** Legacy field retained for compatibility. Prefer `scores.evidenceQuality`. */
  confidence: number;
  /** Null until a labeled reference dataset supports a calibrated classifier. */
  classifierConfidence: number | null;
  /** Null until calibration on held-out labeled data is available. */
  calibratedProbability: number | null;
  scores: ScoreBreakdown;
  families: FamilyAssessment[];
  observations: EvidenceObservation[];
  antiSpoofing: AntiSpoofFinding[];
  referenceDatasetVersion: string;
  calibration: "uncalibrated-experimental";
  executions: ProbeExecution[];
  /** Phase 4 engines. Optional so older serialized assessments remain readable. */
  dna?: ModelDna;
  consensus?: ConsensusResult;
  routing?: RoutingAnalysis;
  explanation?: VerificationExplanation;
  openSet?: OpenSetResult;
}

export interface FallbackAttempt {
  providerId: string;
  execution: ProbeExecution;
}

export interface FallbackResult {
  execution?: ProbeExecution;
  providerUsed?: ProviderConfig;
  attempts: FallbackAttempt[];
}
