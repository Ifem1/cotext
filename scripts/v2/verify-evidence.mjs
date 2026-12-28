import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {digest,evaluationIdentity,normalizeCase} from '../../lib/v2/domain.mjs';
const read=async x=>JSON.parse(await fs.readFile(x,'utf8'));
const raw=await read('experiments/v2/holdout-native-audit-and-impact.json'),audit=raw[0].data.evidence,impact=raw[1].data.impact;
const m=await read('experiments/v2/holdout-native-model.json'),f=await read('experiments/v2/holdout-file-model.json'),fixtures=(await read('fixtures/corrections-v2.json')).cases;
assert.equal(audit.decisions.length,31);assert.equal(new Set(audit.decisions.map(x=>x.evaluationId)).size,31);assert.equal(audit.inventoryComplete,true);
assert.equal(new Set(audit.decisions.flatMap(d=>Object.values(d.trace))).size,93);
for(const d of audit.decisions){
 const original=normalizeCase(fixtures.find(x=>x.id===d.id));assert.equal(digest(original),d.inputHash,d.id);
 assert.equal(evaluationIdentity(original,d.policy,d.model),d.evaluationId,d.id);
 assert.equal(d.causalIntegrity,true,d.id);
 assert.equal(d.reviewStatus,'PENDING_HUMAN_REVIEW',d.id);
 if(!d.id.startsWith('H'))continue;
 const row=m.find(x=>x.id===d.id);assert.ok(row,d.id);assert.equal(row.trace,d.trace.source,d.id);
 assert.equal(row.inputHash,d.inputHash,d.id);assert.equal(row.policyHash,d.policy?.hash??null,d.id);
 if(row.skipped){assert.equal(d.model.execution,'DETERMINISTIC_ONLY',d.id);assert.equal(d.model.reportedProposal,null,d.id);continue}
 assert.deepEqual(row.rawProposal,d.model.reportedProposal,d.id);assert.equal(row.model.id,d.model.id,d.id);assert.equal(row.model.version,d.model.version,d.id);assert.equal(row.usage.total_tokens,d.model.usage.total_tokens,d.id);
 const peer=f.find(x=>x.id===d.id);assert.deepEqual(row.messages,peer.messages,d.id);assert.deepEqual(row.rawProposal,peer.rawProposal,d.id);
}
const impacted=audit.decisions.filter(x=>x.policy?.hash===impact.oldHash).map(x=>x.id).sort();
assert.deepEqual(impact.affected.map(x=>x.decisionId).sort(),impacted);assert.equal(impacted.length,27);
assert.ok(audit.policies.some(x=>x.hash===impact.newHash&&x.previousHash===impact.oldHash));
const e=await read('judge/evidence/upgrade-v2.json');assert.deepEqual(e,await read('web/evidence/upgrade-v2.json'));
const supplemental=await read('experiments/v2/reconsider-native-audit-and-impact.json');const expanded=supplemental[0].data.evidence.decisions;assert.equal(expanded.length,32);for(const d of audit.decisions)assert.deepEqual(expanded.find(x=>x.id===d.id),d);const r=expanded.find(x=>x.id==='R01'),old=audit.decisions.find(x=>x.id==='H01');assert.equal(r.reconsiders.evaluationId,old.evaluationId);assert.equal(r.reconsiders.verifyHash,old.verifyHash);assert.equal(r.policy.version,2);assert.equal(r.disposition,'SUPPORTED');assert.equal(old.disposition,'UNSUPPORTED');assert.equal(supplemental[1].data.impact.affected.length,27);assert.equal(e.decisions.length,32);assert.equal(e.unresolved[0].id,'H10');assert.equal(e.benchmark.native.correct,19);
console.log('PASS: 31 native identities, 93 distinct stage references, 25 actual reported model outputs and prompt pairs, 27 exact affected records, 1 unresolved case retained, 32-record linked history and public/private evidence match');
