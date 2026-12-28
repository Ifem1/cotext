import {randomUUID} from 'node:crypto';import {Meko} from './meko.mjs';import {safeCase,gate,hashOf,reportFrom,agents,RULE_ID} from './governance.mjs';
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const pending=(trace,agent,reason)=>({decision:'UNRESOLVED',confirmed:false,trace,agent,reason,kind:'context authorization, not model label'});
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=value=>hashOf(canonical(value));
const copy=value=>JSON.parse(JSON.stringify(value));
const normalized=value=>value.trim().normalize('NFC').replace(/\s+/gu,' ');
const bounded=(value,fallback)=>typeof value==='string'&&value.trim()&&value.length<=160?normalized(value):fallback;
function readOutput(msg){let value=msg?.output;for(let i=0;i<2&&typeof value==='string';i++){try{value=JSON.parse(value)}catch{return null}}return value;}
function safeUsage(usage){if(!usage||typeof usage!=='object')return null;return Object.fromEntries(['prompt_tokens','completion_tokens','total_tokens'].filter(k=>Number.isSafeInteger(usage[k])&&usage[k]>=0).map(k=>[k,usage[k]]));}
const auditKind='cotext model outcome';
function validRecord(r){if(!r||r.kind!==auditKind||r.schemaVersion!==2)return false;const {evaluationHash,...payload}=r;const {attemptId,sourceTrace,agent,input,inputHash,target,question,policyId,policyVersion,policyHash,model}=r;return validId(attemptId)&&typeof evaluationHash==='string'&&evaluationHash===digest(payload)&&r.evaluationId===digest({attemptId,sourceTrace,agent,input,inputHash,target,question,policyId,policyVersion,policyHash,model});}
function authorizationMatches(a,b){return ['trace','inputHash','agent','project','relation','category','artifact','version','rule','decision','applied'].every(k=>a[k]===b[k]);}
/**
 * Reusable context authorization gateway. An agent is a logical identifier, not an access-control boundary.
 * A caller persists requestId before sending. Writes are never retried automatically.
 */
export class CotextClient {
 #evaluations=new WeakMap();
 #auditAttempts=new Map();
 constructor(meko, {readAttempts=4,readDelay=500}={}){this.meko=meko;this.readAttempts=readAttempts;this.readDelay=readDelay;}
 static async connect(config,options){return new CotextClient(await new Meko(config).connect(),options);}
 async read(c,attempts=this.readAttempts,{requireReadable=false}={}){let readable=false;for(let i=0;i<attempts;i++){try{let v=await this.meko.tool('conversation_get',{...c,include_messages:true,limit:10});if(!Array.isArray(v.messages)&&!Array.isArray(v.conversation?.messages)&&v.message_count!==0&&v.conversation?.message_count!==0)throw Error('Trace response malformed');readable=true;const report=reportFrom(v,c.conversation_id);if(report)return report;}catch{}if(i+1<attempts)await new Promise(r=>setTimeout(r,this.readDelay*(i+1)));}if(requireReadable&&!readable)throw Error('Trace read unavailable');return null;}
 async authorize(raw,{requestId,freshRequest=requestId===undefined}={}){
  requestId??=randomUUID();if(!validId(requestId))throw Error('requestId must be a UUID');const input=safeCase(raw), inputHash=hashOf(Buffer.from(JSON.stringify(input)));const c=await this.meko.session(input.agent,'Annotation context check','cotext-run-'+requestId);
  let existing;try{existing=await this.read(c,1,{requireReadable:true});}catch{if(!(freshRequest===true&&this.meko.seedIdempotent===true))return pending(c.conversation_id,input.agent,'The original trace cannot be read; recover before submitting.');
   // Meko may not expose an empty newly-created conversation yet. For an explicitly
   // fresh caller request only, use the native deterministic seed once. A caller
   // recovering an uncertain request MUST use recoverRequest, never freshRequest.
   // Meko's seed deduplication prevents a repeated native event with the same ID.
  }if(existing){if(existing.inputHash!==inputHash||['agent','project','relation','category'].some(k=>existing[k]!==input[k]))throw Error('Request ID belongs to another case');return this.currentStatus(existing,c);}
  const registry=await this.meko.registry(c);const result=gate(registry.active,input);const report={...result,agent:input.agent,project:input.project,relation:input.relation,category:input.category,rule:result.applied?registry.active.rule:null,version:registry.active?.version||null,artifact:registry.active?.hash||null,trace:c.conversation_id,kind:'context authorization, not model label',inputHash};
  try{await this.meko.event(c,input.passage,report,report.reason,requestId)}catch{return pending(c.conversation_id,input.agent,'Write outcome unknown; read trace without resubmitting.');}
  const verified=await this.read(c);if(!verified)return pending(c.conversation_id,input.agent,'Accepted but not yet readable; restore the trace.');
  if(verified.inputHash!==inputHash||['agent','project','relation','category'].some(k=>verified[k]!==input[k]))throw Error('Native trace belongs to another case');
  return this.currentStatus(verified,c);
 }
 async currentStatus(report,c){
  let current=null;try{current=(await this.meko.registry(c)).active}catch{}
  const base={...report,confirmed:true,currentVersion:current?.version||null,currentStatus:current?.status||'unverified',superseded:!current||current.hash!==report.artifact};
  if(report.agent!==c.agent_id)return pending(c.conversation_id,c.agent_id,'Recorded agent does not match the trace.');
  // A matching artifact hash alone is insufficient: compare the report against the verified policy.
  // A historical report stays inspectable but cannot authorize a new model call.
  if(current&&!base.superseded){
   const expected=gate(current,report);
   if(report.version!==current.version||report.decision!==expected.decision||report.applied!==expected.applied||report.rule!==(expected.applied?current.rule:null))
    return pending(c.conversation_id,c.agent_id,'Native report conflicts with the verified policy. Human review required.');
  }
  return base;
 }
 async recoverRequest(agent,requestId){
  if(!agents.includes(agent)||!validId(requestId))throw Error('Invalid pending request reference');
  const c=await this.meko.session(agent,'Annotation context check','cotext-run-'+requestId);
  const r=await this.restore(c.conversation_id,agent);
  // A missing source report remains unresolved, never write or rerun inference here.
  return {...r,recoveryRequestId:requestId};
 }
 async restore(trace,agent){if(!agents.includes(agent)||!/^[0-9a-f]{32}$/.test(trace))throw Error('Invalid trace reference');const c={agent_id:agent,conversation_id:trace};const report=await this.read(c);if(!report)return pending(trace,agent,'Original trace not confirmed. Restore later.');return {...await this.currentStatus(report,c),historical:true};}
 /**
  * Record an annotation outcome in a new, linked auditor conversation. Source authorization
  * remains unchanged. Caller can reconcile the returned audit trace after interruption.
  */
 async recordResult(result,{caseId='standalone',onPrepared}={}){
  // Only results produced by this client's annotate invocation can enter its audit
  // writer. A JSON object supplied by a caller is not a model-run attestation.
  const saved=this.#evaluations.get(result);
  if(!saved||digest(result)!==saved.resultHash)throw Error('Use an unmodified result from this client’s annotate call');
  const {evaluation}=saved;
  const a=saved.authorization;
  if(!a.confirmed||!a.trace||!agents.includes(a.agent))throw Error('No confirmed authorization to record');
  const existing=this.#auditAttempts.get(evaluation.evaluationId);
  if(existing)return existing;
  const operation=this.#writeResult(evaluation,a,String(caseId).slice(0,60),onPrepared);
  this.#auditAttempts.set(evaluation.evaluationId,operation);
  return operation;
 }
 async #writeResult(evaluation,a,caseId,onPrepared){
  const current=await this.restore(a.trace,a.agent);
  if(!current.confirmed||!authorizationMatches(a,current))throw Error('Source trace not confirmed or differs from the evaluated context');
  const modelAllowed=current.decision==='USE_GUIDANCE'&&!current.superseded;
  const effectiveLabel=modelAllowed?evaluation.label:'HOLD';
  const c=await this.meko.session('cotext:auditor','Annotation model outcome','cotext-model-audit-'+evaluation.evaluationId);
  const payload={kind:auditKind,schemaVersion:2,caseId,sourceTrace:a.trace,sourceAgent:a.agent,artifact:a.artifact,version:a.version,
   ...evaluation,label:effectiveLabel,disposition:effectiveLabel==='HOLD'?'HUMAN_REVIEW_REQUIRED':'MODEL_PROPOSAL_ONLY',
   reason:!modelAllowed?'Rule withheld or superseded; proposal not released':evaluation.reason};
  const output={...payload,evaluationHash:digest(payload)};
  const reference={trace:c.conversation_id,evaluationId:output.evaluationId,evaluationHash:output.evaluationHash};
  // Persist this exact reference before the only write; recover it after a lost response.
  if(onPrepared!==undefined){if(typeof onPrepared!=='function')throw Error('Invalid audit preparation callback');await onPrepared(copy(reference));}
  try{await this.meko.event(c,'Record separate model outcome linked to authorization',output,output.reason,evaluation.attemptId)}catch{return {...reference,confirmed:false,label:'HOLD',reason:'Audit write outcome unresolved. Do not retry blindly.'};}
  return this.recoverResult(reference);
 }
 /** Read-only reconciliation. Keep the returned reference outside Meko to compare
  * against the originally expected digest. This never repeats inference or writes.
  */
 async recoverResult({trace,evaluationId,evaluationHash}){
  if(!/^[0-9a-f]{32}$/.test(trace)||!/^([0-9a-f]{64})$/.test(evaluationId)||!/^([0-9a-f]{64})$/.test(evaluationHash))throw Error('Invalid evaluation recovery reference');
  const c={agent_id:'cotext:auditor',conversation_id:trace};
  const reference={trace,evaluationId,evaluationHash};
  const unresolved=reason=>({...reference,confirmed:false,label:'HOLD',reason});
  for(let i=0;i<this.readAttempts;i++){
   try{
    const v=await this.meko.tool('conversation_get',{...c,include_messages:true,limit:10});
    const rows=(v.messages||v.conversation?.messages||[]).map(readOutput).filter(r=>r?.kind===auditKind&&r.evaluationId===evaluationId);
    if(rows.length>0){
     if(rows.length!==1||!validRecord(rows[0])||rows[0].evaluationHash!==evaluationHash)return unresolved('Audit record conflicts with the expected evaluation digest.');
     const record=rows[0],auth=await this.restore(record.sourceTrace,record.sourceAgent);
     if(!auth.confirmed||auth.inputHash!==record.inputHash||auth.artifact!==record.artifact||auth.version!==record.version)return unresolved('Linked source authorization could not be confirmed.');
     const originalInput=safeCase(record.input);
     if(hashOf(Buffer.from(JSON.stringify(originalInput)))!==record.inputHash||record.policyId!==RULE_ID||record.policyHash!==record.artifact||record.policyVersion!==record.version||record.agent!==record.sourceAgent||originalInput.agent!==auth.agent||['project','relation','category'].some(k=>originalInput[k]!==auth[k]))return unresolved('Evaluation identity does not match its source input.');
     return {...reference,confirmed:true,label:auth.superseded?'HOLD':record.label,record,historical:true,superseded:auth.superseded,modelOutcomeVerified:false};
    }
   }catch{}
   if(i+1<this.readAttempts)await new Promise(r=>setTimeout(r,this.readDelay*(i+1)));
  }
  return unresolved('Audit not yet readable; original authorization preserved.');
 }
 /**
  * Context authorization can be reused for different questions about the same input.
  * Every inference attempt has a distinct evaluation identity and immutable audit.
  * Callback responses are proposals, not independent provider attestations or human reviews.
  */
 async annotate(raw,{requestId,target,model,modelIdentity,freshRequest=requestId===undefined}){
  if(typeof model!=='function'||typeof target!=='string'||!target.trim()||target.length>100)throw Error('Provide a bounded target and local model callback');
  const input=safeCase(raw), normalizedTarget=normalized(target);
  const identity=modelIdentity||model.identity||{};
  const modelInfo={id:bounded(identity.id,'unidentified-callback'),version:bounded(identity.version,'unverified'),identityVerified:false};
  const question=input.relation==='nationality'?'Does the source establish current citizenship of '+normalizedTarget+'?':'Does the source establish '+input.relation+' = '+normalizedTarget+'?';
  const auth=await this.authorize(raw,{requestId,freshRequest});
  const finish=(label,reason,{modelCalled=false,proposal=null,usage=null,current=auth}={})=>{
   const attemptId=randomUUID();
   const base={attemptId,sourceTrace:auth.trace,agent:input.agent,input,inputHash:hashOf(Buffer.from(JSON.stringify(input))),target:normalizedTarget,question,policyId:RULE_ID,policyVersion:auth.version??null,policyHash:auth.artifact??null,model:modelInfo};
   const evaluationId=digest(base);
   const evaluation={...base,evaluationId,modelCalled,proposal,label,usage,reason,reviewStatus:'NOT_HUMAN_REVIEWED',providerAttestation:'CALLBACK_ONLY'};
   const result={authorization:current,label,proposedBy:modelCalled?'configured model callback':null,usage,reason,evaluation:copy(evaluation)};
   this.#evaluations.set(result,{authorization:copy(auth),evaluation:copy(evaluation),resultHash:digest(result)});
   return result;
  };
  if(!auth.confirmed||auth.decision!=='USE_GUIDANCE'||auth.superseded)return finish('HOLD','Current context was not authorized; model was not invoked.');
  let result;try{result=await model({passage:input.passage,target:normalizedTarget,question,rule:auth.rule,project:input.project,relation:input.relation,category:input.category});}catch{return finish('HOLD','Model unavailable or unsupported relation; human review required.',{modelCalled:true});}
  const rawLabel=typeof result?.label==='string'?result.label:null;
  const returned=rawLabel!==null?rawLabel.trim().toUpperCase():null;
  const label=['YES','NO'].includes(returned)?returned:'HOLD';
  const current=await this.restore(auth.trace,input.agent);
  const details={modelCalled:true,proposal:rawLabel===null?null:rawLabel.length<=160?rawLabel:'[oversized proposal withheld; SHA256 '+hashOf(rawLabel)+']',usage:safeUsage(result?.usage)};
  if(!current.confirmed||current.superseded||!authorizationMatches(auth,current))return finish('HOLD','Policy changed or could not be verified during model inference; discard proposed label.',{...details,current});
  return finish(label,label==='HOLD'?'Malformed output; human review required.':'Evidence-based model proposal, not reviewer-approved ground truth.',details);
 }
}
export function localModel({url='http://127.0.0.1:7789/v1/chat/completions',timeout=60000,modelId='llama.cpp-local',modelVersion='unverified'}={}){const u=new URL(url);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.protocol!=='http:')throw Error('Only loopback local inference allowed in this adapter');const callback=async ({passage,target,rule,relation='nationality'})=>{if(relation!=='nationality')throw Error('The reference model only supports nationality; use a relation-specific callback.');const prompt='Decide whether the passage supports the person\'s current citizenship of the target country. Answer only YES or NO. Do not infer from facts not in the passage.\nApproved policy: '+rule+'\nPassage: '+passage+'\nTarget: '+target;const res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:'You are an evidence-based annotation reviewer.'},{role:'user',content:prompt}],temperature:0,seed:123,max_tokens:5}),signal:AbortSignal.timeout(timeout)});if(!res.ok)throw Error('Local model unavailable');const data=await res.json();return {label:data.choices?.[0]?.message?.content?.trim().toUpperCase().replace(/[. ]+$/,''),usage:data.usage};};Object.defineProperty(callback,'identity',{value:Object.freeze({id:modelId,version:modelVersion})});return callback;}
