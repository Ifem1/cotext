# Cotext V2 experimental results, December 28, 2026

The 28 independent authored fictional holdout cases were frozen before evaluation. Four distinct development cases exposed two incorrect provisional supports before fixes; their actual records are preserved and excluded from held-out results. No real employer, customer or personal records were used.

| Measure | Native Meko | Durable shared-file baseline |
|---|---:|---:|
| Prespecified holdout | 28 | 28 |
| Full decision histories recovered | 27 | 28 |
| Strict agreement | 19/28 (67.9%) | 20/28 (71.4%) |
| False supported dispositions | 0 | 0 |
| Gold supported classified UNSUPPORTED | 0 | 0 |
| Gold REVIEW classified UNSUPPORTED | 2 | 2 |
| REVIEW referrals | 9 | 9 |
| Unknown | 1 | 0 |
| Actual local model calls | 25 | 26 |
| Total model tokens | 7143 | 7460 |

Every paired completed disposition matched (27/27). The 25 paired calls received identical prompts and returned identical raw proposals, with the same local Qwen GGUF checkpoint. The guided model skipped the two civic cases without a matching rule; H10 native source stayed unconfirmed. The additional file call explains its extra tokens; there is no evidence of model accuracy, token or latency superiority. The 19/28 figure includes the unresolved case in the denominator. These are synthetic author-labeled results, not reliability or human adoption claims.

## What the sponsor integration actually proves

Meko stores the approved immutable policy artifacts, promoted guidance registry, distinct source/verification/audit conversations, and history recoverable across independently invoked hosted requests. 27 initially submitted source stages, 27 verification stages, and 27 audit stages were confirmed through authoritative read-back. H10's unknown original source was not retried. A separate native inventory query independently matched all 27 completed holdout source and verification hashes. The exact initial semantic-search query had low relevance and did not return the promoted rule; authorization uses the exact scope-aware registry and artifact identity rather than guessing using semantic search.

Two scopes were approved simultaneously: CAREER and PROCUREMENT. A genuine CAREER version 2 promotion then caused a fresh native impact query to identify precisely 27 of the 31 historical decision records. All 31 originals retained their evaluation identities, source/verification hashes and audit trace IDs. Four unrelated cases were excluded. Impact candidates still need human consideration; nothing was silently rewritten or human-approved.

A strong file comparator used the same scoped rule, source, model, workflow methods and immutable local records. It separately executed source, complete, audit and impact in independent processes and completed 28/28. Its career revision identified all 24 career holdout records, and originals were preserved. Native managed cross-session persistence is the integration demonstration, not a proved advantage over every durable alternative. No human usability benchmark was run.

## Reproduction
- Inspect raw `experiments/v2/holdout-native-audit-and-impact.json`, `holdout-native-model.json`, `holdout-file-*.json`, and `holdout-attempts.json`.
- Run `npm test`, `node scripts/v2/verify-evidence.mjs`, `node scripts/v2/evidence-report.mjs`.
- `scripts/v2/model-runner.mjs` uses a locally served Qwen2.5-1.5B-Instruct Q4_K_M (official file hash recorded in source). No paid inference. Authenticated sponsor operations require a separately secured disposable datapack; never use production or customer content. Protected experiment runner allows one to four explicitly submitted synthetic operations; every uncertain write is recovered by original request ID.
- Public `/v2/` displays actual captured records, including calibration failures and unknown. Its simulation is explicitly separate. Protected private workspace has stage controls; it is not unrestricted public live inference.

## Supplemental linked reconsideration (not part of the frozen holdout)
After the exact impact query, Cotext recorded a new synthetic source R01 that clarified verified realized savings of $1.1M. A genuine local Qwen call returned SUPPORTED with an exact source quote, under native CAREER policy v2. The new source/verification/audit traces are recorded in `experiments/v2/reconsider-native-audit-and-impact.json`; the source binds the original H01 evaluation, hash, and audit trace. Both H01 (UNSUPPORTED, v1) and R01 (SUPPORTED, v2) are inspectable. Native inventory after the new record contains 32 decisions: all 31 prior rows are identical as complete JSON objects. Exactly 27 old-policy references remain candidates; the v2 record does not belong to that list. Human approval remains pending; this does not imply automatic resolution or real client evidence.

## Hosted protected reviewer verification
A separate genuine browser smoke used the curated private P01 synthetic fixture with a uniquely derived ID, outside the captured 32-record judge benchmark. On the actual protected workspace, a click created one request; browser reload preserved its exact ID and blocked another run. Explicit read-only recovery confirmed source, then the operator explicitly advanced to deterministic verification and separate audit. An initial audit recovery showed only confirmed verification, leaving advance and duplicate run blocked; a later readback confirmed the full causal audit, clearing pending state. The outcome was UNSUPPORTED; no model inference occurred in this UI smoke. Actual observation and native trace references: `experiments/v2/private-browser-live.json`. The regression suite additionally exercises controlled 202/delayed results; it does not count as native provider evidence.

### Regression status
Branch checkpoint `06dcdd1c8caa917dc9436e06ac0603dcf9d1dc50`: [GitHub Actions run 52311835631](https://github.com/Ifem1/cotext/actions/runs/52311835631) passed the 62 unit tests, evidence verification, three browser engines at four viewport widths, original judge journey, and both controlled browser recovery tests. This does not turn the synthetic evaluation into market validation. The read-only hosted workspace was inspected through Chromium; actual review fixture P01 ran on the protected hosted preview.
