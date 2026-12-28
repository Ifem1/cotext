# Cotext validation checkpoint — 28 December 2026

## Scope

Cotext is an annotation guidance gateway, not an annotation model. It propagates a reviewed, versioned instruction only to relevant agents and produces a durable explanation of which immutable rule was applied. Meko Cloud is the shared record, native trace and artifact store (YugabyteDB).

All current native cases are **authored fixtures**, using synthetic passages, not client data or human adoption. Each operation ran through the official Meko MCP server on a protected Vercel Hobby preview backed by a dedicated secret. No paid services were used.

## Recorded experiments

| Test | Result | Limitation |
|---|---|---|
| Initial local-model calibration | 24 cases; 72 evaluations; fixed rubric 17/24; all updated 18/24; scoped rules 19/24, 52% fewer input tokens than full | Scope lookup is sufficient; this is not evidence of Meko-specific accuracy |
| Semantic lookup requiring exact active artifact reference | 7/12 correct applicability; five relevant policies were not identified in returned search results; zero inappropriate applications | Failed prespecified coverage. Kept rather than hiding it. |
| Explicit promoted-rule registry with immutable artifact digest, project scope, version and exception guard | 14/14 expected applicability decisions across 3 logical agent identities; 0 unsafe applications, 0 misses; 4 after genuine promotion of revocation v3 | Ordinary version-aware rules file also passed 14/14. Categories are supplied in these authored fixtures; not model accuracy. |
| Independent checkpoint readback | Reopened same conversation from a separate build; independently verified checkpoint digest; another agent retrieved all 14 rows and reconciled case R1 against original native conversation | Same account/role; logical agent identities are not separate human authorization boundaries. |

The competitive claim is auditable shared context, cross-session recovery and provable supersession, not superior accuracy, original escrow, autonomous human adoption, or unique retrieval. Real model-driven inference on independent held-out cases is still outstanding. Avoid public account data, API keys and private trace URLs.

Files under `scripts/validation/` reproduce the separate native experiments, with the user's own isolated Meko datapack and server-side credential. They intentionally write synthetic data. Use a new datapack; execute seed then registry then resume in order. Do not rerun in a populated or shared datapack without reviewing the fixture version history. Native evidence IDs in evidence records correspond to a private validation datapack, not a public verification link. A public judge-safe redacted export and replay path are still needed.

## Next build gate

- Review rule candidate, approve explicitly, use exact immutable version, refuse revoked/out-of-scope rules.
- Public demo must use a bounded, isolated environment and never expose the personal access token or accept arbitrary user-supplied Meko tools.
- Verify against an ordinary version-aware rules baseline using the same model and inputs, not invented customers.
- Preserve all failing cases. Actual full product status: **not yet completed**.

### Second held-out model check

Sixteen additional, authored balanced cases with 48 actual local Qwen2.5 1.5B model evaluations. Fixed rubric: 12/16, 3 false approvals; identical policy from version-aware file: 13/16, 0 false approvals; historical hash-verified Meko v2 policy: 13/16, 0 false approvals. Both guided arms used 1,577 input tokens; fixed used 1,161. No malformed outputs. Model SHA-256 6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e. Fixture source and runner in scripts/model, records in evidence/model-holdout-results.json. Scope policy test passed; this is a same-policy controlled parity check, not proof of Meko's superior model accuracy. The original failing semantic retrieval remains recorded.
