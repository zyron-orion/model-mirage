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
  | "knowledge";

export interface Probe {
  id: string;
  category: ProbeCategory;
  prompt: string;
  maxTokens: number;
  expectedContains?: string[];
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
  behavioralSimilarity: number;
  capabilitySimilarity: number;
  metadataConsistency: number;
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
