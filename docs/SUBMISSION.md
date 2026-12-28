# Cotext — ContextCon | Best Auditability

## Pitch
One annotation correction should not be relearned by every agent, or silently leak into the wrong project. Cotext turns human-reviewed corrections into versioned, scoped guidance, checks explicit exceptions and revocation before inference, and links decisions to recoverable Meko trace and artifact evidence.

## How it works
A reviewer approves a correction for a project and relation. Cotext uses Meko Cloud (powered by YugabyteDB) to store and recover approved guidance, version history and artifacts. An agent checks scope, exception tags, current version and approval status. Relevant guidance can be passed to the model; irrelevant, revoked or exception cases are held. A separate auditor retrieves the native trace and records the actual model result without altering the original source trace.

## Evidence and judging
- 14/14 native authored governance fixtures matched expectation, zero unsafe applications; the scope/version-aware file control also passed 14/14.
- 14/14 checkpointed rows read back from an independent process; four revoked cases held.
- Four fresh native SDK/model integration cases verified: YES, NO, HOLD (wrong project), HOLD (exception); two actual local model calls and two correctly skipped calls.
- Two concurrent clients submitted the same identifier; one native trace and one stored authorization were confirmed.
- 48 real model evaluations: fixed rubric 12/16 correct, 3 false approvals; strong version-aware file and verified Meko guidance both 13/16 correct, zero false approvals. This demonstrates the auditability/governed transfer proposition, not superior classification accuracy.
- 41 unit tests passed, including a 378-case governance invariant. Chromium, Firefox and WebKit browser journeys at 360, 390, 768 and 1280 pixels passed, including hosted Chromium and simulated browser recovery. In genuine post-fix Meko testing two fresh decisions were restored after browser refresh, one interrupted before response; each had exactly one stored native message. Two pre-fix unresolved attempts are recorded honestly in the final stress audit.
- Public judge workspace: https://cotext-judge.vercel.app/
- Public source: https://github.com/Ifem1/cotext
- CI: https://github.com/Ifem1/cotext/actions/runs/52272190981

## Limits
The published viewer replays genuine private-datapack evidence and provides a clearly labeled local simulation. It is not a live shared public Meko mutation endpoint. The private SDK lab uses genuine Meko Cloud; judges can reproduce with their own free datapack and private API key. Native traces are not public third-party attestations. Synthetic authored cases and local model evaluations are not adoption claims; no human-team pilot or sustained production load is claimed. A strong ordinary version-aware file can match the accuracy; Meko provides recoverable context, artifacts, traces and shared history.

## Demo
Final video link to be provided by the owner after review and upload.

## Focused upgrade draft (not yet submitted)
The new story is factual correction governance for AI-generated professional documents. The example is fictional: a model overstates savings, a correction is approved and shared, an audit identifies affected earlier decisions, and the newer confirmed amount is reconsidered without deleting the first decision. The 32 captured native histories (4 development + 27 holdout + 1 supplemental reconsideration) are inspectable; a separate 28-case strong durable-file benchmark matched all 27 paired outcomes. One unknown source was retained. No human pilot or model superiority is claimed. Use the actual verified release and revised demo links at submission, not prior draft artifacts.
