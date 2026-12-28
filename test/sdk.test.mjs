import {test} from 'node:test';import assert from 'node:assert/strict';import {CotextClient,localModel} from '../lib/cotext.mjs';import {hashOf,safeCase} from '../lib/governance.mjs';
const caseData={agent:'cotext:annotator-1',project:'CIVIC',relation:'nationality',category:'explicit-current',passage:'The registry lists Ara as a citizen of Peru.'};
const req='10101010-1010-4010-8010-101010101010',policy={version:1,hash:'hash1',status:'approved',project:'CIVIC',relation:'nationality',exceptions:['pending-naturalization'],rule:'Require explicit citizenship.'};
function fake({active=policy,eventFails=false,readDelay=false}={}){let report=null,writes=0,reads=0;return {get writes(){return writes},set policy(v){active=v},async session(agent,title,session){return {agent_id:agent,conversation_id:'f'.repeat(32)}},async registry(){return {active}},async event(c,input,r){writes++;if(eventFails)throw Error('network');report=r},async tool(){reads++;return {messages:report&&(!readDelay||reads>3)?[{output:report}]:[]}}}}
test('SDK authorizes and reconciles only once',async()=>{const m=fake(),c=new CotextClient(m,{readDelay:0});let r=await c.authorize(caseData,{requestId:req});assert.equal(r.decision,'USE_GUIDANCE');assert.equal(r.confirmed,true);await c.authorize(caseData,{requestId:req});assert.equal(m.writes,1)});
test('same request cannot apply to different case',async()=>{const m=fake(),c=new CotextClient(m,{readDelay:0});await c.authorize(caseData,{requestId:req});await assert.rejects(c.authorize({...caseData,passage:'A different case'},{requestId:req}));assert.equal(m.writes,1)});
test('an ambiguous write stays unresolved, no automatic retry',async()=>{const m=fake({eventFails:true}),c=new CotextClient(m,{readDelay:0});const r=await c.authorize(caseData,{requestId:req});assert.equal(r.decision,'UNRESOLVED');assert.equal(m.writes,1)});
test('readback polling recovers a delayed write',async()=>{const m=fake({readDelay:true}),c=new CotextClient(m,{readDelay:0});assert.equal((await c.authorize(caseData,{requestId:req})).confirmed,true);assert.equal(m.writes,1)});
test('HOLD never calls the model',async()=>{const m=fake({active:{...policy,status:'revoked'}}),c=new CotextClient(m,{readDelay:0});let called=0,r=await c.annotate(caseData,{requestId:req,target:'Peru',model:async()=>{called++;return {label:'YES'}}});assert.equal(r.label,'HOLD');assert.equal(called,0)});
test('current rule is provided to model callback and result checked',async()=>{const m=fake(),c=new CotextClient(m,{readDelay:0});const r=await c.annotate(caseData,{requestId:req,target:'Peru',model:async({rule})=>{assert.equal(rule,policy.rule);return {label:'YES'}}});assert.equal(r.label,'YES');assert.equal(m.writes,1)});
test('revocation during inference invalidates proposed result',async()=>{const m=fake(),c=new CotextClient(m,{readDelay:0});const r=await c.annotate(caseData,{requestId:req,target:'Peru',model:async()=>{m.policy={...policy,status:'revoked',hash:'hash2',version:2};return {label:'YES'}}});assert.equal(r.label,'HOLD')});
test('local adapter refuses non-loopback service',()=>assert.throws(()=>localModel({url:'https://unknown.example/v1/chat/completions'})));

test('separate model audit does not overwrite source authorization',async()=>{const records=new Map(),m={async session(agent,title,id){return {agent_id:agent,conversation_id:agent==='cotext:auditor'?'a'.repeat(32):'b'.repeat(32)}},async registry(){return {active:policy}},async event(c,input,report){records.set(c.conversation_id,[{output:report}]);},async tool(name,c){return {messages:records.get(c.conversation_id)||[]}}};const client=new CotextClient(m,{readDelay:0});const result=await client.annotate(caseData,{requestId:req,target:'Peru',model:async()=>({label:'YES'})});const audit=await client.recordResult(result,{caseId:'fixture'});assert.equal(audit.confirmed,true);assert.equal(audit.label,'YES');assert.equal(records.get('b'.repeat(32))[0].output.kind,'context authorization, not model label');assert.equal(records.get('a'.repeat(32))[0].output.sourceTrace,'b'.repeat(32));});
function auditFake({loseAudit=false,tamper}={}){
 const sessions=new Map(),events=new Map();let count=0,active=policy;
 return {events,get writes(){return count},set policy(v){active=v},
 async session(agent,title,id){if(!sessions.has(id))sessions.set(id,(sessions.size+1).toString(16).padStart(32,'0'));return{agent_id:agent,conversation_id:sessions.get(id)}},
 async registry(){return{active}},
 async event(c,input,r){count++;events.set(c.conversation_id,[{output:r}]);if(loseAudit&&c.agent_id==='cotext:auditor')throw Error('lost response')},
 async tool(name,c){const messages=events.get(c.conversation_id)||[];return {messages:messages.map(m=>({output:c.agent_id==='cotext:auditor'&&tamper?tamper(m.output):m.output}))}}
 };
}
test('same authorization, different target and distinct immutable evaluation records',async()=>{
 const m=auditFake(),sdk=new CotextClient(m,{readDelay:0});
 const model=async({target})=>({label:target==='Peru'?'YES':'NO'}),modelIdentity={id:'controlled-test',version:'1'};
 const peru=await sdk.annotate(caseData,{requestId:req,target:' Peru ',model,modelIdentity});
 const ghana=await sdk.annotate(caseData,{requestId:req,target:'Ghana',model,modelIdentity});
 assert.equal(peru.authorization.trace,ghana.authorization.trace);
 assert.equal(peru.authorization.inputHash,ghana.authorization.inputHash);
 assert.notEqual(peru.evaluation.evaluationId,ghana.evaluation.evaluationId);
 const a=await sdk.recordResult(peru),b=await sdk.recordResult(ghana);
 assert.ok(a.confirmed&&b.confirmed);assert.notEqual(a.trace,b.trace);assert.notEqual(a.evaluationHash,b.evaluationHash);
 assert.equal(a.record.target,'Peru');assert.equal(b.record.target,'Ghana');
 assert.equal(a.record.label,'YES');assert.equal(b.record.label,'NO');
 assert.equal(a.record.input.passage,caseData.passage);assert.match(a.record.question,/Peru/);
 assert.deepEqual(a.record.model,{...modelIdentity,identityVerified:false});
 assert.equal(a.record.providerAttestation,'CALLBACK_ONLY');assert.equal(a.modelOutcomeVerified,false);
 assert.equal(a.record.disposition,'MODEL_PROPOSAL_ONLY');assert.equal(m.writes,3);
 assert.equal((await sdk.recordResult(peru)).trace,a.trace);assert.equal(m.writes,3);
});
test('audit write response lost: same exact persisted reference recovers read-only in new SDK',async()=>{
 const m=auditFake({loseAudit:true}),sdk=new CotextClient(m,{readDelay:0});
 const result=await sdk.annotate(caseData,{requestId:req,target:'Peru',model:async()=>({label:'YES'})});
 let ref;const unresolved=await sdk.recordResult(result,{onPrepared:r=>{ref=r}});
 assert.equal(unresolved.confirmed,false);assert.equal(unresolved.trace,ref.trace);assert.equal(m.writes,2);
 const recovered=await new CotextClient(m,{readDelay:0}).recoverResult(ref);
 assert.equal(recovered.confirmed,true);assert.equal(recovered.record.target,'Peru');assert.equal(m.writes,2);
 assert.equal((await sdk.recordResult(result)).confirmed,false);assert.equal(m.writes,2);
});
test('audit readback rejects altered target, model identity, source, proposal and usage',async()=>{
 for(const patch of [{target:'Ghana'},{model:{id:'other',version:'2'}},{input:{...caseData,passage:'Different'}},{label:'NO'},{proposal:'NO'},{usage:{total_tokens:1}}]){
  const m=auditFake({tamper:r=>({...r,...patch})}),sdk=new CotextClient(m,{readDelay:0});
  const r=await sdk.annotate(caseData,{requestId:req,target:'Peru',model:async()=>({label:'YES'})});
  const audit=await sdk.recordResult(r);assert.equal(audit.confirmed,false);assert.equal(audit.label,'HOLD');
 }
});
test('historical evaluation remains inspectable after policy withdrawal, but cannot release proposal',async()=>{
 const m=auditFake(),sdk=new CotextClient(m,{readDelay:0});
 const r=await sdk.annotate(caseData,{requestId:req,target:'Peru',model:async()=>({label:'YES'})});
 const audit=await sdk.recordResult(r);assert.equal(audit.label,'YES');
 m.policy={...policy,status:'revoked',version:2,hash:'hash2'};
 const recovered=await sdk.recoverResult(audit);
 assert.ok(recovered.confirmed&&recovered.superseded);assert.equal(recovered.record.label,'YES');assert.equal(recovered.label,'HOLD');
 assert.equal(m.writes,2);
});
test('caller labels or altered results cannot be promoted as recorded model proposals',async()=>{
 const m=auditFake(),sdk=new CotextClient(m,{readDelay:0});
 const auth=await sdk.authorize(caseData,{requestId:req});
 await assert.rejects(sdk.recordResult({authorization:auth,label:'YES'}),/annotate call/);
 const r=await sdk.annotate(caseData,{requestId:req,target:'Peru',model:async()=>({label:'YES'})});
 await assert.rejects(sdk.recordResult({...r}),/annotate call/);
 r.label='NO';await assert.rejects(sdk.recordResult(r),/unmodified/);assert.equal(m.writes,1);
});
