import type { FamilyId } from "../types.js";
import { FAMILY_LABELS } from "../fingerprint/family.js";
import { REFERENCE_PROFILES, type ReferenceProfile } from "./profiles.js";

/**
 * Versioned reference fingerprint database.
 *
 * This is the durable home for behavioral reference profiles. A profile is
 * only as good as its provenance: seed profiles converted from the legacy
 * naming registry carry no behavioral samples and stay `seed-unvalidated`.
 * A profile may only be marked `validated` with collected samples, a
 * source, and at least one measured behavioral feature. Nothing here
 * invents measurements for models nobody has probed.
 */

export type FingerprintValidationStatus = "seed-unvalidated" | "experimental" | "validated";

export interface FingerprintLatencyStats {
  mean: number;
  median: number;
  p25: number;
  p75: number;
  samples: number;
}

export interface FingerprintProfile {
  id: string;
  modelId: string;
  modelName: string;
  provider: string;
  family: FamilyId;
  version?: string;
  aliases: string[];
  collectedAt: string | null;
  fingerprintVersion: string;
  testSettings: {
    probeSuiteVersion: string;
    rounds: number;
    temperatures: number[];
  };
  sampleCount: number;
  /** Measured behavioral rates in [0, 1] keyed by feature name; null = not measured. */
  behavioralFeatures: Record<string, number | null>;
  jsonValidityRate: number | null;
  functionCalling: "supported" | "unsupported" | "untested" | "simulated";
  consistencyScore: number | null;
  latencyMs: FingerprintLatencyStats | null;
  provenance: {
    source: string;
    validator?: string;
    note?: string;
  };
  validationStatus: FingerprintValidationStatus;
  limitations: string[];
}

const STATUSES: FingerprintValidationStatus[] = ["seed-unvalidated", "experimental", "validated"];
const FAMILIES = Object.keys(FAMILY_LABELS) as FamilyId[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function rate(value: unknown, field: string): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new TypeError(`${field} must be a number in [0, 1] or null.`);
  }
  return value;
}

function stringArray(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new TypeError(`${field} must be a string array.`);
  }
  return [...value];
}

export function validateFingerprintProfile(raw: unknown): FingerprintProfile {
  if (!isRecord(raw)) throw new TypeError("Fingerprint profile must be an object.");
  const id = raw.id;
  const modelId = raw.modelId;
  const family = raw.family;
  if (typeof id !== "string" || !id.trim()) throw new TypeError("Profile id is required.");
  if (typeof modelId !== "string" || !modelId.trim()) throw new TypeError(`Profile ${id}: modelId is required.`);
  if (typeof family !== "string" || !FAMILIES.includes(family as FamilyId)) {
    throw new TypeError(`Profile ${id}: unknown family "${String(family)}".`);
  }
  const validationStatus = raw.validationStatus;
  if (typeof validationStatus !== "string" || !STATUSES.includes(validationStatus as FingerprintValidationStatus)) {
    throw new TypeError(`Profile ${id}: validationStatus must be one of ${STATUSES.join(", ")}.`);
  }
  const status = validationStatus as FingerprintValidationStatus;
  const sampleCount = raw.sampleCount;
  if (typeof sampleCount !== "number" || !Number.isInteger(sampleCount) || sampleCount < 0) {
    throw new TypeError(`Profile ${id}: sampleCount must be a non-negative integer.`);
  }
  const collectedAt = raw.collectedAt ?? null;
  if (collectedAt !== null && (typeof collectedAt !== "string" || Number.isNaN(Date.parse(collectedAt)))) {
    throw new TypeError(`Profile ${id}: collectedAt must be an ISO date string or null.`);
  }
  const fingerprintVersion = raw.fingerprintVersion;
  if (typeof fingerprintVersion !== "string" || !fingerprintVersion.trim()) {
    throw new TypeError(`Profile ${id}: fingerprintVersion is required.`);
  }
  const testSettingsRaw = isRecord(raw.testSettings) ? raw.testSettings : {};
  const rounds = testSettingsRaw.rounds;
  if (rounds !== undefined && (typeof rounds !== "number" || !Number.isInteger(rounds) || rounds < 0)) {
    throw new TypeError(`Profile ${id}: testSettings.rounds must be a non-negative integer.`);
  }
  const temperatures = testSettingsRaw.temperatures;
  if (
    temperatures !== undefined &&
    (!Array.isArray(temperatures) || temperatures.some((value) => typeof value !== "number" || !Number.isFinite(value)))
  ) {
    throw new TypeError(`Profile ${id}: testSettings.temperatures must be finite numbers.`);
  }
  const behavioralRaw = isRecord(raw.behavioralFeatures) ? raw.behavioralFeatures : {};
  const behavioralFeatures: Record<string, number | null> = {};
  for (const [key, value] of Object.entries(behavioralRaw)) {
    behavioralFeatures[key] = rate(value, `Profile ${id}: behavioralFeatures.${key}`);
  }
  const provenanceRaw = isRecord(raw.provenance) ? raw.provenance : {};
  const source = typeof provenanceRaw.source === "string" ? provenanceRaw.source : "";
  const functionCalling = raw.functionCalling ?? "untested";
  if (!["supported", "unsupported", "untested", "simulated"].includes(String(functionCalling))) {
    throw new TypeError(`Profile ${id}: functionCalling has an unsupported value.`);
  }
  let latencyMs: FingerprintLatencyStats | null = null;
  if (raw.latencyMs !== undefined && raw.latencyMs !== null) {
    if (!isRecord(raw.latencyMs)) throw new TypeError(`Profile ${id}: latencyMs must be an object or null.`);
    const latencyRecord = raw.latencyMs as Record<string, unknown>;
    const numeric = (field: string): number => {
      const value = latencyRecord[field];
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        throw new TypeError(`Profile ${id}: latencyMs.${field} must be a non-negative finite number.`);
      }
      return value;
    };
    latencyMs = {
      mean: numeric("mean"),
      median: numeric("median"),
      p25: numeric("p25"),
      p75: numeric("p75"),
      samples: numeric("samples"),
    };
  }

  const profile: FingerprintProfile = {
    id: id.trim(),
    modelId: modelId.trim(),
    modelName: typeof raw.modelName === "string" && raw.modelName.trim() ? raw.modelName : modelId.trim(),
    provider: typeof raw.provider === "string" ? raw.provider : "",
    family: family as FamilyId,
    version: typeof raw.version === "string" && raw.version.trim() ? raw.version : undefined,
    aliases: stringArray(raw.aliases, `Profile ${id}: aliases`),
    collectedAt,
    fingerprintVersion: fingerprintVersion.trim(),
    testSettings: {
      probeSuiteVersion:
        typeof testSettingsRaw.probeSuiteVersion === "string" && testSettingsRaw.probeSuiteVersion
          ? testSettingsRaw.probeSuiteVersion
          : "unknown",
      rounds: typeof rounds === "number" ? rounds : 0,
      temperatures: Array.isArray(temperatures) ? [...(temperatures as number[])] : [],
    },
    sampleCount,
    behavioralFeatures,
    jsonValidityRate: rate(raw.jsonValidityRate, `Profile ${id}: jsonValidityRate`),
    functionCalling: functionCalling as FingerprintProfile["functionCalling"],
    consistencyScore: rate(raw.consistencyScore, `Profile ${id}: consistencyScore`),
    latencyMs,
    provenance: {
      source,
      validator: typeof provenanceRaw.validator === "string" ? provenanceRaw.validator : undefined,
      note: typeof provenanceRaw.note === "string" ? provenanceRaw.note : undefined,
    },
    validationStatus: status,
    limitations: stringArray(raw.limitations, `Profile ${id}: limitations`),
  };

  if (status === "validated") {
    const measured = Object.values(profile.behavioralFeatures).filter((value) => value !== null).length;
    if (profile.sampleCount < 1) throw new TypeError(`Profile ${id}: validated profiles need at least one collected sample.`);
    if (!source.trim()) throw new TypeError(`Profile ${id}: validated profiles need provenance.source.`);
    if (!collectedAt) throw new TypeError(`Profile ${id}: validated profiles need collectedAt.`);
    if (measured < 1) throw new TypeError(`Profile ${id}: validated profiles need at least one measured behavioral feature.`);
  }
  return profile;
}

/** Converts the legacy naming-only seed registry without inventing measurements. */
export function seedProfilesFromLegacy(legacy: ReferenceProfile[] = REFERENCE_PROFILES): FingerprintProfile[] {
  return legacy.map((item) =>
    validateFingerprintProfile({
      id: `seed-${item.family}`,
      modelId: item.aliases[0] ?? item.family,
      modelName: item.label,
      provider: item.providerNames[0] ?? "",
      family: item.family,
      aliases: item.aliases,
      collectedAt: null,
      fingerprintVersion: item.datasetVersion,
      testSettings: { probeSuiteVersion: "unmeasured", rounds: 0, temperatures: [] },
      sampleCount: 0,
      behavioralFeatures: {},
      jsonValidityRate: null,
      functionCalling: "untested",
      consistencyScore: null,
      latencyMs: null,
      provenance: { source: "seed registry (src/reference/profiles.ts)" },
      validationStatus: "seed-unvalidated",
      limitations: [...item.documentedLimits, "Seed naming metadata only; no behavioral samples have been collected for this profile."],
    }),
  );
}

export interface FingerprintDatabaseFilter {
  family?: FamilyId;
  validationStatus?: FingerprintValidationStatus;
  provider?: string;
}

export const FINGERPRINT_DATABASE_SCHEMA_VERSION = 1;

export class FingerprintDatabase {
  readonly #profiles = new Map<string, FingerprintProfile>();

  constructor(profiles: Iterable<unknown> = []) {
    for (const raw of profiles) {
      const profile = validateFingerprintProfile(raw);
      if (this.#profiles.has(profile.id)) throw new Error(`Duplicate fingerprint profile id "${profile.id}".`);
      this.#profiles.set(profile.id, profile);
    }
  }

  list(filter: FingerprintDatabaseFilter = {}): FingerprintProfile[] {
    return [...this.#profiles.values()]
      .filter((profile) => !filter.family || profile.family === filter.family)
      .filter((profile) => !filter.validationStatus || profile.validationStatus === filter.validationStatus)
      .filter((profile) => !filter.provider || profile.provider.toLowerCase() === filter.provider.toLowerCase())
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  get(id: string): FingerprintProfile | undefined {
    return this.#profiles.get(id);
  }

  add(raw: unknown): FingerprintProfile {
    const profile = validateFingerprintProfile(raw);
    if (this.#profiles.has(profile.id)) throw new Error(`Fingerprint profile "${profile.id}" already exists.`);
    this.#profiles.set(profile.id, profile);
    return profile;
  }

  update(id: string, patch: Partial<FingerprintProfile>): FingerprintProfile {
    const existing = this.#profiles.get(id);
    if (!existing) throw new Error(`Fingerprint profile "${id}" does not exist.`);
    if (patch.id !== undefined && patch.id !== id) throw new Error("Profile id cannot be changed by an update.");
    const merged: FingerprintProfile = {
      ...existing,
      ...patch,
      id: existing.id,
      testSettings: { ...existing.testSettings, ...(patch.testSettings ?? {}) },
      provenance: { ...existing.provenance, ...(patch.provenance ?? {}) },
      latencyMs: patch.latencyMs === undefined ? existing.latencyMs : patch.latencyMs,
    };
    const validated = validateFingerprintProfile(merged);
    this.#profiles.set(id, validated);
    return validated;
  }

  remove(id: string): boolean {
    return this.#profiles.delete(id);
  }

  summary(): { total: number; byStatus: Record<FingerprintValidationStatus, number>; byFamily: Partial<Record<FamilyId, number>> } {
    const byStatus: Record<FingerprintValidationStatus, number> = {
      "seed-unvalidated": 0,
      experimental: 0,
      validated: 0,
    };
    const byFamily: Partial<Record<FamilyId, number>> = {};
    for (const profile of this.#profiles.values()) {
      byStatus[profile.validationStatus] += 1;
      byFamily[profile.family] = (byFamily[profile.family] ?? 0) + 1;
    }
    return { total: this.#profiles.size, byStatus, byFamily };
  }

  export(): string {
    return `${JSON.stringify(
      {
        schemaVersion: FINGERPRINT_DATABASE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        profiles: this.list(),
      },
      null,
      2,
    )}\n`;
  }

  serialize(): string {
    return this.export();
  }

  static import(data: string | unknown): FingerprintDatabase {
    const parsed = typeof data === "string" ? (JSON.parse(data) as unknown) : data;
    if (Array.isArray(parsed)) {
      // Legacy shapes: a bare array of profiles, or the old seed registry.
      const looksLegacySeed = parsed.some((item) => isRecord(item) && "providerNames" in item);
      if (looksLegacySeed) {
        return new FingerprintDatabase(seedProfilesFromLegacy(parsed as ReferenceProfile[]));
      }
      return new FingerprintDatabase(parsed);
    }
    if (isRecord(parsed) && Array.isArray(parsed.profiles)) {
      if (parsed.schemaVersion !== FINGERPRINT_DATABASE_SCHEMA_VERSION) {
        throw new Error(`Unsupported fingerprint database schemaVersion ${String(parsed.schemaVersion)}.`);
      }
      return new FingerprintDatabase(parsed.profiles);
    }
    throw new TypeError("Fingerprint database import expects {schemaVersion, profiles} or a legacy profile array.");
  }

  static deserialize(text: string): FingerprintDatabase {
    return FingerprintDatabase.import(text);
  }
}

export async function loadFingerprintDatabaseFile(path: string): Promise<FingerprintDatabase> {
  const { readFile } = await import("node:fs/promises");
  return FingerprintDatabase.import(await readFile(path, "utf8"));
}

export async function saveFingerprintDatabaseFile(database: FingerprintDatabase, path: string): Promise<void> {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, database.export(), "utf8");
}
