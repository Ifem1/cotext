# Cotext

**Correct once. Carry it forward.** Cotext governs shared guidance for AI annotation workflows. A reviewer promotes a scoped correction; independent logical agents retrieve the current immutable policy, respect exceptions and version revocation, and record the reason for each authorization through Meko Cloud backed by YugabyteDB.

This is a [private development preview](https://cotext-validation-ngkmc6y99-ifem1s-projects.vercel.app/), not a submitted entry. The latest hosted desktop flow has verified approval, version revocation, scope/exception hold, native trace reconciliation and refresh recovery. 15 unit tests pass. Native results: 14/14 scoped governance fixtures, zero unsafe applications, four revocation checks, independent checkpoint readback. A simple version-aware rule file matched the accuracy; the benefit is durable cross-agent audit and recovery. In a separate 48-run local-model holdout, fixed rubric 12/16 (3 false approvals), versioned file and Meko's historical verified v2 guidance 13/16 each (0 false approvals). [Methods and limitations](docs/VALIDATION.md). [Continuation](docs/CONTINUATION.md).

## Run

Node 22+, `npm test`. Configure a disposable isolated Meko datapack and `MEKO_MCP_TOKEN` in server-only environment variables. Deploy a protected Vercel preview; never expose public unrestricted access to the token-bearing lab. Review desk, agent handoff, evidence ledger. `COTEXT_LAB_ENABLED` is for explicitly protected private environments only. The public release must have a bounded read-only/replay path.

Native traces reproduce context authorization, not final annotation accuracy or real adoption. Rule scope and exception category are provided as explicit inputs. The model benchmark is separate and uses synthetic examples. No user or employer data used.
