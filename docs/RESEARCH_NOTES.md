# Research notes

The master prompt supplied nine candidate sources on LLM fingerprinting and tamper detection. No method from those sources is claimed as implemented in the current code until each source has been opened and checked.

## Verification status

| # | Supplied source | Current status |
|---|---|---|
| 1 | Instructional Fingerprinting of Large Language Models (2024) | Bibliographic and method review pending |
| 2 | RoFL: Robust Fingerprinting of Language Models (2025) | Bibliographic and method review pending |
| 3 | ESF: Efficient Sensitive Fingerprinting for Black-Box Tamper Detection of Large Language Models (2025) | Bibliographic and method review pending |
| 4 | Fingerprinting LLMs via Prompt Injection — LLM-Print (2026) | Bibliographic and method review pending |
| 5 | The Challenge of Identifying the Origin of Black-Box Large Language Models (2026) | Bibliographic and method review pending |
| 6 | FLIPS: Instance-Fingerprinting for LLMs via Pseudo-random Sequences (2026) | Bibliographic and method review pending |
| 7 | Fingerprinting Inference Systems of Large Language Models (2026) | Bibliographic and method review pending |
| 8 | Targeted Counterfactual Fingerprinting for Black-Box LLM Ownership Verification (2026) | Bibliographic and method review pending |
| 9 | Implicit Identity Technologies for LLMs (2026) | Bibliographic and method review pending |

## Adoption rule

For each source, record:

- verified title, authors, year, and venue;
- whether it requires white-box access, training-time watermarking, model-owner cooperation, or only black-box API access;
- which assumptions fail for hosted third-party APIs;
- whether the method can be evaluated on held-out known endpoints;
- the exact limitation that must be shown in ModelMirage reports.

Until that review exists, ModelMirage uses only generic observational signals already present in the codebase: structured-output success, expected markers, self-identification text, returned model metadata, usage, finish reason, latency, and repeated-answer consistency.

## Explicit non-claims

- Black-box text alone does not prove exact weights or version.
- A training-time watermark cannot identify an arbitrary commercial model that does not contain that watermark.
- Style is weak evidence and must never be the sole basis for an identity claim.
- Inference-infrastructure headers do not identify model weights.
