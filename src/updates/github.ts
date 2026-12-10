import { GITHUB_REPOSITORY } from "../version.js";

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
    if (Number.isFinite(ln) && Number.isFinite(rn)) {
      if (ln !== rn) return ln - rn;
    } else if (l !== r) {
      return l.localeCompare(r);
    }
  }
  return 0;
}

export function isValidGitHubRepository(value: string): boolean {
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value.trim());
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
  return override?.trim() || envValue?.trim() || builtIn;
}

export function selectReleaseAsset(assets: ReleaseAsset[], platformHint: string): ReleaseAsset | undefined {
  const hint = platformHint.toLowerCase();
  const preferredPlatforms: string[][] =
    hint.includes("win") || hint.includes("windows")
      ? [["win", "windows", ".exe", ".msi"], ["setup", "installer"]]
      : hint.includes("mac") || hint.includes("darwin")
        ? [["mac", "darwin", ".dmg", ".pkg"]]
        : hint.includes("linux")
          ? [["linux", ".deb", ".appimage", ".tar.gz"]]
          : [];

  for (const terms of preferredPlatforms) {
    const found = assets.find((asset) =>
      terms.some((term) => asset.name.toLowerCase().includes(term)),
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
): Promise<UpdateInfo> {
  const repo = repository.trim();
  if (!isValidGitHubRepository(repo)) {
    throw new UpdateCheckError("Enter a GitHub repository like owner/model-mirage.");
  }

  let response: Response;
  try {
    response = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    });
  } catch (error) {
    throw new UpdateCheckError(error instanceof Error ? error.message : "Network request failed.");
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
