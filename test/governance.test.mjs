import {test} from 'node:test';import assert from 'node:assert/strict';import {gate,chooseCurrent,policyFromBytes,hashOf,safeCase,RULE_ID,reportFrom} from '../lib/governance.mjs';
const p={id:RULE_ID,version:1,project:'CIVIC',relation:'nationality',status:'approved',exceptions:['pending-naturalization'],rule:'Use explicitly stated citizenship.'};const c={project:'CIVIC',relation:'nationality',category:'explicit-current',passage:'Ria is a citizen of Canada.',agent:'cotext:annotator-1'};
test('matches approved scope',()=>assert.equal(gate(p,c).applied,true));
test('cross-project hold',()=>assert.equal(gate(p,{...c,project:'ARCHIVE'}).applied,false));
test('cross-relation hold',()=>assert.equal(gate(p,{...c,relation:'birthplace'}).applied,false));
test('exception hold',()=>assert.equal(gate(p,{...c,category:'pending-naturalization'}).applied,false));
test('revoked hold',()=>assert.equal(gate({...p,status:'revoked'},c).applied,false));
test('missing hold',()=>assert.equal(gate(null,c).applied,false));
test('highest immutable version',()=>assert.equal(chooseCurrent([{...p,hash:'a'},{...p,hash:'b',version:2}]).version,2));
test('conflict fails closed',()=>assert.throws(()=>chooseCurrent([{...p,hash:'a'},{...p,hash:'b'}])));
test('hash verification',()=>{const raw=Buffer.from(JSON.stringify(p));assert.equal(policyFromBytes(raw,hashOf(raw)).version,1);assert.throws(()=>policyFromBytes(raw,'wrong'));});
test('valid case',()=>assert.deepEqual(safeCase(c),c));
test('unknown agent',()=>assert.throws(()=>safeCase({...c,agent:'arbitrary'})));
test('oversized case',()=>assert.throws(()=>safeCase({...c,passage:'x'.repeat(901)})));

const report={trace:'sample',kind:'context authorization, not model label',decision:'HOLD'};
test('native object output readback',()=>assert.deepEqual(reportFrom({messages:[{output:report}]},'sample'),report));
test('serialized native output readback',()=>assert.deepEqual(reportFrom({messages:[{output:JSON.stringify(report)}]},'sample'),report));
test('unrelated native output remains unresolved',()=>assert.equal(reportFrom({messages:[{output:report}]},'other'),null));
