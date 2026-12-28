# Cotext focused upgrade — isolated development
Base public release: 1e0ed7d45e2632c422b0e89b2c8a71d398720a91. Public judge and private prior evidence are not changed. User authorized focused upgrade, including precise model identity, independent scopes, historical correction-impact analysis, stronger actual multi-agent evidence, same-model fair baseline and a revised demo only after verification. Do not submit or replace main before passing validation; use isolated branch and protected disposable Meko datapack, zero spend.

## Development checkpoint (Dec 28)
- Existing authorization SDK now binds exact model question/target, configured identity and result to separately hashed evaluation record; tests catch changed questions and forged caller results. Native new-schema audit remains to be tested.
- New v2 domain: independently versioned scoped policy catalog, lineage/hash validation, classification from source rather than caller's category, conservative source signals, model claim-vs-source verification, explicit uncertainty, recovery, impact candidate list without erasing past decisions.
- New v2 store: native adapter uses Meko promoted memory, artifact integrity and separate logical source/verify/audit/impact conversation stages. Strong local file comparator uses same domain rules, exact canonical records and atomic record creation. No new native claims yet.
- 32 frozen authored fictional cases (D01-D04 development, H01-H28 holdout). Results must not be pre-labeled model inputs; actual transcripts only, failures preserved. See V2_DATASET.md.
- New public/private /v2 product UI. Existing public judge route unchanged. Public v2 does not write to private Meko; unavailable evidence is labeled. Private v2 needs protected API. UI not yet browser-verified.
- Local npm test 59/59 (includes 13 v2 and 5 legacy identity tests). No real additional model run or Meko results yet. Browser runner via GitHub Actions.

## Next gates
1. Create new disposable synthetic Meko datapack and protected preview separate from existing lab. Keep free-tier quota and account tokens private. Use the existing authorized Vercel preview-only token or a securely scoped new token as appropriate; no paid plan.
2. Implement bounded API /api/workflow (inspect/run/recover/impact), native staged experiment runner, direct local Qwen (same model/identities and inputs for file and Meko comparator). Verify one native source/verify/audit case then use bounded batches, at least 20 meaningful end-to-end cases; failed/missing calls remain in denominator. Verify token usage telemetry if native supported, otherwise record actual local usage only.
3. Test simultaneous policies, revision impact, exact affected IDs and unchanged original records, interrupted workflow recovery, fair operational benchmark using durable file comparator. Native search-gap repair/replay experiment with measured result, preserve failure if no improvement.
4. Full cross-browser/local and hosted privacy-safe UI tests on isolated preview; inspect actual screenshots. Merge only after all achievable gates verified; no alteration of existing judge records. Demo recut after final public UX and real traces.
