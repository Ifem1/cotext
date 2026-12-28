# Cotext

**Correct once. Carry it forward.** AI agents can repeat a corrected factual mistake in a resume, cover letter, or LinkedIn profile. Cotext turns a reviewed correction into shared, versioned guidance, records exactly which input and model produced each provisional decision, and identifies earlier decisions that need reconsideration when that guidance changes.

This focused upgrade uses Meko Context Engine on YugabyteDB for authoritative promoted policy artifacts, independent logical source, verification and audit histories, and recoverable decision identities. It is not a general-purpose factual truth engine or a replacement for human approval.

## Judge walkthrough

**[Open the primary correction workspace](https://cotext-judge.vercel.app/v2/)** (no login or API key). Inspect recorded Meko decisions, download a linked audit, and test approval, scope and revocation in a **clearly labeled local simulation**. Public website has no private API or Meko credentials; the actual SDK and protected private lab execute Meko operations.

### Product workspace and independent evidence

[Open the focused correction workspace](https://cotext-judge.vercel.app/v2/) or open `/v2/` from the locally served judge site. It contains 32 authentic native recorded decision histories: four pre-fix calibration cases, 27 confirmed held-out cases, and one linked reconsideration under a later policy. One held-out request stayed unresolved and was never resubmitted. The original annotation workspace and all historical evidence remain available from the sidebar.

- Watch the source, exact question, signed version hash, local model proposal and native audit lineage.
- Change history: 27 older policy references were identified precisely; all 31 original rows remained unchanged after adding the linked reconsideration.
- Compare actual results: 19/28 native strict agreement, 20/28 durable file; 27/27 paired dispositions identical. Both had zero false supported dispositions in the small frozen holdout. This is not proof of superior accuracy or adoption.
- [Reproducible focused results and limits](docs/V2_RESULTS.md), [dataset protocol](docs/V2_DATASET.md), [native evidence export](experiments/v2/reconsider-native-audit-and-impact.json), [source/model/verification script](scripts/v2/verify-evidence.mjs). 

**Supplemental controlled evidence:** [final audit corrections and reproducible results](docs/FINAL_AUDIT_UPGRADE.md). Six additional native Meko histories and four separate scripted reviewer-action records are inspectable alongside the original 32. The classifier no longer automatically rejects a confirmed amount merely because an unrelated target appears. No new model inference or independent human review is claimed. A policy-only experiment preserved the outcome; source-only and claim-only changes were recorded independently.

The protected reviewer lab is deliberately isolated and accepts only authored synthetic scenarios. No public Meko write credentials; the public UI imports captured records and labels the local simulation.

## Run from source

Node 22+ (no Node dependencies required):

```sh
npm test
node scripts/v2/verify-evidence.mjs
python3 -m http.server 8000 --directory judge
```

Open http://127.0.0.1:8000/v2/ (primary correction workspace). The earlier annotation viewer remains at `/history/`.

### Live integration

1. Sign into [Meko Cloud](https://cloud.mekodata.ai) on its free plan. Create a **new disposable datapack** and API key in Settings. Do not use a production or shared datapack, paste keys into public systems, or commit secrets.
2. Export server-only `MEKO_MCP_TOKEN` and `MEKO_DATAPACK_ID` in your shell, or load a private local env file. `npm test` uses no credentials.
3. Run `node scripts/validation/seed-v2.mjs` to persist and approve the initial authored CIVIC policy in your isolated datapack. The validator intentionally writes synthetic test data.
4. Run llama.cpp locally with the official Qwen2.5-1.5B-Instruct Q4_K_M GGUF model on port 7789, as documented below. Run `node examples/agent.mjs`. The SDK refuses a model call for HOLD/UNRESOLVED/superseded context. A fresh model output is a proposal, not approved ground truth. Recheck current policy before consuming it. Persist the request ID printed by the example.
5. For full validation run the separate scripts described in [VALIDATION](docs/VALIDATION.md). Never repeat an uncertain write; restore/reconcile the known trace instead.

```sh
# Download the official Qwen model separately (1.1 GB).
llama-server -m qwen2.5-1.5b-instruct-q4_k_m.gguf --host 127.0.0.1 --port 7789 -c 1024 -t 4 --n-gpu-layers 0
```

[Official model](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) · [llama.cpp](https://github.com/ggml-org/llama.cpp) · [Meko MCP reference](https://docs.mekodata.ai/reference/mcp-server/). Model is not redistributed.

## Architecture

`reviewer → promoted Meko memory → immutable rule artifact → SDK authorization gate → local annotation model → native trace + linked audit`

- Meko conversations: distinct logical agent identities and durable decision history.
- Meko memory/knowledge promotion: a reviewed instruction becomes shared guidance accessible through explicit scope/version checks.
- Meko artifacts: version-specific SHA-256 identity, no silent rewriting.
- Native traces: recovery without repeating uncertain operations; original history remains intact.
- Deterministic gate: explicit project, relation, exception classification and current version. Model proposes the label; does not set governance.

## Verified results and limitations

14/14 native governance fixtures with zero unsafe applications, equal to a strong versioned rule file. First semantic lookup achieved only 7/12 and is retained. Four revoked-rule tests held. One genuine concurrent duplicate test returned the same trace to both clients with only one stored native message. Independent checkpoint readback recovered all 14 rows. In 48 paired local model runs on 16 new authored cases: fixed rubric 12/16 (three false approvals), versioned file and verified Meko historical v2 policy each 13/16 (zero false approvals). Four fresh native SDK cases were linked to two actual local Qwen proposals and two skipped model calls; an independent native Meko audit rechecked and recovered all four. **No accuracy superiority over the strong file baseline or customer adoption claim.**

[Validation methodology](docs/VALIDATION.md) · [Native model integration](evidence/native-model-integration.json) · [Public ledger](judge/evidence/ledger.json) · [Continuation](docs/CONTINUATION.md).

All passages are synthetic test cases; no employer or customer data. Logical identities share one Meko account, not separate human access-control roles. The private lab must remain protected and must not expose unrestricted access to the Meko credential. Public viewer is not a live Meko session. MIT license.
### Judge and submission materials
- [Primary judge workspace](https://cotext-judge.vercel.app/v2/) — recorded native evidence, decision review and separate local sandbox. The earlier annotation validation is historical.
- [Browser regression results](evidence/judge-browser-results.json) · [passing Chromium and unit CI](https://github.com/Ifem1/cotext/actions/runs/52268466859).
- [Focused demo production notes](docs/DEMO_V2.md) · [Original annotation demo notes](docs/DEMO.md) · [Submission draft](docs/SUBMISSION.md).

### Operational safety / recovery
Persist each agent-scoped UUID before dispatch. After an ambiguous response use `CotextClient.recoverRequest(agent, requestId)` or the private lab's recover control instead of submitting again. Unverified or conflicting trace data, model errors and unsupported reference-model relations yield HOLD or UNRESOLVED. The reference local model supports nationality only; other relations require an appropriately tested callback. In the original annotation SDK, exact case categories are caller-supplied. The focused document workflow derives conservative classification signals from original source text; neither establishes factual truth without evidence and review. A conflicting latest policy version fails closed and requires an authorized reviewer to reconcile the datapack.
For a new caller-generated UUID, explicitly set `freshRequest:true` for the first dispatch only (the official Meko deterministic seed supports a newly-created, not-yet-readable conversation). If the outcome is uncertain use `recoverRequest`; do not reuse the fresh flag. The example uses `COTEXT_REQUEST_ID` only for recovery. A normal RPC fault with no explicit fresh seeded request produces UNRESOLVED without writing.

### Final adversarial audit
[Full failures, controls and native recovery evidence](evidence/final-stress-audit.json). 41 unit tests passed (including a 378-combination invariant); Chromium, Firefox and WebKit passed four viewport sizes. Hosted public Chromium smoke and private simulated network/reload tests passed. Two earlier strict-read attempts were unresolved and retained; after the fix, two new native authorizations were recovered from Meko, including an interrupted exception HOLD, each confirmed as exactly one message from the separate portal. [Passing branch audit CI](https://github.com/Ifem1/cotext/actions/runs/52272190981).
