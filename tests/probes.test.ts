import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FULL_PROBES, QUICK_PROBES, getProbeSuite } from "../src/fingerprint/probes.js";

describe("probe suites", () => {
  it("has unique IDs in both suites", () => {
    assert.equal(new Set(QUICK_PROBES.map((probe) => probe.id)).size, QUICK_PROBES.length);
    assert.equal(new Set(FULL_PROBES.map((probe) => probe.id)).size, FULL_PROBES.length);
  });

  it("returns the requested suite", () => {
    assert.equal(getProbeSuite("quick"), QUICK_PROBES);
    assert.equal(getProbeSuite("full"), FULL_PROBES);
    assert.ok(FULL_PROBES.length > QUICK_PROBES.length);
  });
});
