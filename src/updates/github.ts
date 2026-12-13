import { GITHUB_REPOSITORY, GITHUB_REPOSITORY_PLACEHOLDER } from "../version.js";

export interface ReleaseAsset {
  name: string;
  browserDownloadUrl: string;
  size?: number;
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseUrl: string;
  downloadUrl: string;
  publishedAt?: string;
  updateAvailable: boolean;
}

export class UpdateCheckError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "UpdateCheckError";
    this.status = status;
  }
}

function parseVersion(version: string): { core: number[]; prerelease: string[] } {
  const normalized = version.trim().replace(/^v/i, "");
  const [corePart = "", prereleasePart = ""] = normalized.split("-", 2);
  const core = corePart.split(".").map((part) => {
    const value = Number.parseInt(part, 10);
    return Number.isFinite(value) ? value : 0;
  });
  while (core.length < 3) core.push(0);
  return {
    core,
    prerelease: prereleasePart ? prereleasePart.split(".").filter(Boolean) : [],
  };
}

export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  const length = Math.max(left.core.length, right.core.length);

  for (let i = 0; i < length; i++) {
    const diff = (left.core[i] ?? 0) - (right.core[i] ?? 0);
    if (diff !== 0) return diff;
  }

  if (left.prerelease.length === 0 && right.prerelease.length === 0) return 0;
  if (left.prerelease.length === 0) return 1;
  if (right.prerelease.length === 0) return -1;

  const preLength = Math.max(left.prerelease.length, right.prerelease.length);
  for (let i = 0; i < preLength; i++) {
    const l = left.prerelease[i];
    const r = right.prerelease[i];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    const ln = Number(l);
    const rn = Number(r);
    const lNumeric = /^\d+$/.test(l);
    const rNumeric = /^\d+$/.test(r);
    // Semver rule: numeric identifiers always rank below alphanumeric ones.
    if (lNumeric && rNumeric) {
      if (ln !== rn) return ln - rn;
    } else if (lNumeric) {
      return -1;
    } else if (rNumeric) {
      return 1;
    } else if (l !== r) {
      return l < r ? -1 : 1;
    }
  }
  return 0;
}

export function isValidGitHubRepository(value: string): boolean {
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value.trim());
}

/**
 * Placeholder slugs that ship in the source/docs before a real repository
 * exists. They are syntactically valid (`owner/repo`) but must never be sent
 * to the GitHub API: the check is simply not configured until a maintainer
 * replaces `GITHUB_REPOSITORY` in `src/version.ts` (or sets the build env).
 */
const PLACEHOLDER_REPOSITORIES: ReadonlySet<string> = new Set([
  GITHUB_REPOSITORY_PLACEHOLDER.trim().toLowerCase(),
  "owner/model-mirage",
]);

export function isPlaceholderRepository(value: string): boolean {
  return PLACEHOLDER_REPOSITORIES.has(value.trim().toLowerCase());
}

/**
 * Resolves the repository used by the one-click update check.
 * Empty saved overrides (for example, an empty value persisted by an older
 * local build) must fall back to the build-time environment value and then
 * to the repository built into the application.
 */
export function resolveConfiguredRepository(
  override?: string | null,
  envValue?: string | undefined,
  builtIn: string = GITHUB_REPOSITORY,
): string {
  // Placeholder values are skipped so a stale placeholder saved as an
  // override cannot shadow a real env/built-in value; if everything is a
  // placeholder the built-in is returned so callers can show the
  // "not configured" state instead of an empty field.
  for (const candidate of [override, envValue, builtIn]) {
    const value = candidate?.trim();
    if (value && !isPlaceholderRepository(value)) return value;
  }
  return builtIn;
}

export function selectReleaseAsset(assets: ReleaseAsset[], platformHint: string): ReleaseAsset | undefined {
  const hint = platformHint.toLowerCase();
  const nameOf = (asset: ReleaseAsset): string => asset.name.toLowerCase();
  const is64BitHint =
    hint.includes("x86_64") || hint.includes("win64") || hint.includes("x64") || hint.includes("amd64");
  const is32BitHint =
    !is64BitHint && (hint.includes("i686") || hint.includes("win32") || /\bx86\b/.test(hint));
  const archTokens = is64BitHint
    ? ["x64", "amd64", "x86_64"]
    : is32BitHint
      ? ["x86", "i686", "win32"]
      : [];
  const archMatches = (name: string): boolean =>
    archTokens.length === 0 || archTokens.some((token) => name.includes(token));

  if (hint.includes("win")) {
    // Prefer the platform installer over the portable binary and the ZIP:
    // "Download update" should give the user the setup they expect, in
    // their architecture. Asset order in the API response is not stable,
    // so matching by kind + architecture matters more than position.
    const setup = assets.find((asset) => {
      const name = nameOf(asset);
      return name.endsWith(".exe") && name.includes("setup") && archMatches(name);
    });
    if (setup) return setup;
    const portable = assets.find((asset) => {
      const name = nameOf(asset);
      return name.endsWith(".exe") && archMatches(name);
    });
    if (portable) return portable;
    const anySetup = assets.find((asset) => {
      const name = nameOf(asset);
      return name.endsWith(".exe") && name.includes("setup");
    });
    if (anySetup) return anySetup;
  }

  const preferredPlatforms: string[][] = hint.includes("mac") || hint.includes("darwin")
    ? [["mac", "darwin", ".dmg", ".pkg"]]
    : hint.includes("linux")
      ? [["linux", ".deb", ".appimage", ".tar.gz"]]
      : [];

  for (const terms of preferredPlatforms) {
    const found = assets.find((asset) =>
      terms.some((term) => nameOf(asset).includes(term)),
    );
    if (found) return found;
  }
  return assets[0];
}

function detectPlatformHint(): string {
  if (typeof navigator === "undefined") return "";
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return `${nav.userAgentData?.platform ?? ""} ${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
}

export async function checkForUpdates(
  repository: string,
  currentVersion: string,
  fetchFn: typeof fetch = fetch,
  platformHint = detectPlatformHint(),
  timeoutMs = 15_000,
): Promise<UpdateInfo> {
  const repo = repository.trim();
  if (isPlaceholderRepository(repo)) {
    throw new UpdateCheckError(
      "Update check is not configured: replace the placeholder GitHub repository in src/version.ts (GITHUB_REPOSITORY) before publishing.",
    );
  }
  if (!isValidGitHubRepository(repo)) {
    throw new UpdateCheckError("Enter a GitHub repository like owner/model-mirage.");
  }

  let response: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    response = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw new UpdateCheckError(`Update check timed out after ${timeoutMs}ms.`);
    }
    throw new UpdateCheckError(error instanceof Error ? error.message : "Network request failed.");
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 404) {
    throw new UpdateCheckError("No GitHub release was found for this repository.", 404);
  }
  if (response.status === 403) {
    throw new UpdateCheckError("GitHub rate limit reached. Try again later.", 403);
  }
  if (!response.ok) {
    throw new UpdateCheckError(`GitHub request failed with status ${response.status}.`, response.status);
  }

  const data = (await response.json()) as Record<string, unknown>;
  const tagName = typeof data.tag_name === "string" ? data.tag_name : "";
  const releaseUrl = typeof data.html_url === "string" ? data.html_url : `https://github.com/${repo}/releases/latest`;
  const latestVersion = tagName.trim().replace(/^v/i, "");
  if (!latestVersion) throw new UpdateCheckError("The latest GitHub release has no version tag.");

  const rawAssets = Array.isArray(data.assets) ? data.assets : [];
  const assets: ReleaseAsset[] = rawAssets.flatMap((asset) => {
    if (!asset || typeof asset !== "object") return [];
    const item = asset as Record<string, unknown>;
    if (typeof item.name !== "string" || typeof item.browser_download_url !== "string") return [];
    return [
      {
        name: item.name,
        browserDownloadUrl: item.browser_download_url,
        size: typeof item.size === "number" ? item.size : undefined,
      },
    ];
  });

  const selected = selectReleaseAsset(assets, platformHint);
  return {
    currentVersion,
    latestVersion,
    releaseName: typeof data.name === "string" && data.name ? data.name : tagName,
    releaseUrl,
    downloadUrl: selected?.browserDownloadUrl ?? releaseUrl,
    publishedAt: typeof data.published_at === "string" ? data.published_at : undefined,
    updateAvailable: compareVersions(latestVersion, currentVersion) > 0,
  };
}
