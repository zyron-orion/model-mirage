import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkForUpdates,
  compareVersions,
  isValidGitHubRepository,
  resolveConfiguredRepository,
  selectReleaseAsset,
} from "../src/updates/github.js";

describe("compareVersions", () => {
  it("compares stable releases", () => {
    assert.ok(compareVersions("1.2.0", "1.1.9") > 0);
    assert.ok(compareVersions("v0.9.0", "1.0.0") < 0);
    assert.equal(compareVersions("1.0.0", "v1.0.0"), 0);
  });

  it("treats prereleases as older than stable", () => {
    assert.ok(compareVersions("1.0.0", "1.0.0-beta.1") > 0);
    assert.ok(compareVersions("1.0.0-beta.2", "1.0.0-beta.1") > 0);
  });
});

describe("repository validation and asset selection", () => {
  it("falls back when a saved override is empty", () => {
    assert.equal(resolveConfiguredRepository("", undefined, "owner/model-mirage"), "owner/model-mirage");
    assert.equal(resolveConfiguredRepository("   ", "env-owner/model-mirage", "owner/model-mirage"), "env-owner/model-mirage");
    assert.equal(resolveConfiguredRepository("custom/model-mirage", "env-owner/model-mirage", "owner/model-mirage"), "custom/model-mirage");
  });

  it("accepts owner/repository values", () => {
    assert.equal(isValidGitHubRepository("octocat/model-mirage"), true);
    assert.equal(isValidGitHubRepository("https://github.com/octocat/model-mirage"), false);
    assert.equal(isValidGitHubRepository("model-mirage"), false);
  });

  it("prefers a Windows installer on Windows", () => {
    const selected = selectReleaseAsset(
      [
        { name: "ModelMirage-mac.dmg", browserDownloadUrl: "https://example.test/mac" },
        { name: "ModelMirage-windows-setup.exe", browserDownloadUrl: "https://example.test/win" },
      ],
      "Windows",
    );
    assert.equal(selected?.browserDownloadUrl, "https://example.test/win");
  });
});

describe("checkForUpdates", () => {
  it("detects a newer GitHub release", async () => {
    const info = await checkForUpdates(
      "octocat/model-mirage",
      "0.1.0",
      async () =>
        new Response(
          JSON.stringify({
            tag_name: "v0.2.0",
            name: "ModelMirage 0.2.0",
            html_url: "https://github.com/octocat/model-mirage/releases/tag/v0.2.0",
            published_at: "2026-12-10T00:00:00Z",
            assets: [
              {
                name: "ModelMirage-windows-setup.exe",
                browser_download_url: "https://example.test/download",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      "Windows",
    );

    assert.equal(info.updateAvailable, true);
    assert.equal(info.latestVersion, "0.2.0");
    assert.equal(info.downloadUrl, "https://example.test/download");
  });

  it("reports up-to-date when versions match", async () => {
    const info = await checkForUpdates(
      "octocat/model-mirage",
      "0.2.0",
      async () =>
        new Response(
          JSON.stringify({
            tag_name: "v0.2.0",
            html_url: "https://github.com/octocat/model-mirage/releases/tag/v0.2.0",
            assets: [],
          }),
          { status: 200 },
        ),
    );
    assert.equal(info.updateAvailable, false);
    assert.equal(info.downloadUrl, info.releaseUrl);
  });
});
