import {randomUUID} from 'node:crypto';import {Meko} from './meko.mjs';import {safeCase,gate,hashOf,reportFrom,agents} from './governance.mjs';
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const pending=(trace,agent,reason)=>({decision:'UNRESOLVED',confirmed:false,trace,agent,reason,kind:'context authorization, not model label'});
/**
 * Reusable context authorization gateway. An agent is a logical identifier, not an access-control boundary.
 * A caller persists requestId before sending. Writes are never retried automatically.
 */
export class CotextClient {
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
 async recordResult(result,{caseId='standalone'}={}){
  const a=result?.authorization;if(!a?.confirmed||!a.trace||!agents.includes(a.agent)||!['YES','NO','HOLD'].includes(result.label))throw Error('No confirmed authorization to record');
  const current=await this.restore(a.trace,a.agent);if(!current.confirmed)throw Error('Source trace not confirmed');
  const modelAllowed=current.decision==='USE_GUIDANCE'&&!current.superseded;
  const effectiveLabel=modelAllowed?result.label:'HOLD';
  const c=await this.meko.session('cotext:auditor','Annotation model outcome','cotext-model-audit-'+randomUUID());
  const output={kind:'cotext model outcome',caseId:String(caseId).slice(0,60),sourceTrace:a.trace,sourceAgent:a.agent,artifact:current.artifact,version:current.version,label:effectiveLabel,usage:result?.usage||null,reason:!modelAllowed?'Rule withheld or superseded; proposal not released':result.reason||'Model proposal only'};
  try{await this.meko.event(c,'Record separate model outcome linked to authorization',output,output.reason,randomUUID())}catch{return {trace:c.conversation_id,confirmed:false,label:'HOLD',reason:'Audit write outcome unresolved. Do not retry blindly.'};}
  for(let i=0;i<this.readAttempts;i++){try{const v=await this.meko.tool('conversation_get',{...c,include_messages:true,limit:10});if(v.messages?.some(m=>JSON.stringify(m.output).includes('cotext model outcome')&&JSON.stringify(m.output).includes(a.trace)))return {trace:c.conversation_id,confirmed:true,label:effectiveLabel};}catch{}if(i+1<this.readAttempts)await new Promise(r=>setTimeout(r,this.readDelay*(i+1)));}
  return {trace:c.conversation_id,confirmed:false,label:'HOLD',reason:'Audit not yet readable; original authorization preserved.'};
 }
 /**
  * This callback is intentionally provider-independent; the reference adapter uses a local llama.cpp
  * server. Model output is never treated as reviewed guidance. No inference on HOLD/UNRESOLVED/superseded.
  */
 async annotate(raw,{requestId,target,model,freshRequest=requestId===undefined}){
  if(typeof model!=='function'||typeof target!=='string'||!target.trim()||target.length>100)throw Error('Provide a bounded target and local model callback');
  let auth=await this.authorize(raw,{requestId,freshRequest});if(!auth.confirmed||auth.decision!=='USE_GUIDANCE'||auth.superseded)return {authorization:auth,label:'HOLD',reason:'Current context was not authorized; model was not invoked.'};
  const input=safeCase(raw);let result;try{result=await model({passage:input.passage,target:target.trim(),rule:auth.rule,project:input.project,relation:input.relation,category:input.category});}catch{return {authorization:auth,label:'HOLD',reason:'Model unavailable or unsupported relation; human review required.'};}const returned=String(result?.label||'').trim().toUpperCase();const label=['YES','NO'].includes(returned)?returned:'HOLD';
  const current=await this.restore(auth.trace,input.agent);if(!current.confirmed||current.superseded)return {authorization:current,label:'HOLD',reason:'Policy changed or could not be verified during model inference; discard proposed label.'};
  return {authorization:auth,label,proposedBy:'local model',usage:result?.usage||null,reason:label==='HOLD'?'Malformed output; human review required.':'Evidence-based model proposal, not reviewer-approved ground truth.'};
 }
}
export function localModel({url='http://127.0.0.1:7789/v1/chat/completions',timeout=60000}={}){const u=new URL(url);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.protocol!=='http:')throw Error('Only loopback local inference allowed in this adapter');return async ({passage,target,rule,relation='nationality'})=>{if(relation!=='nationality')throw Error('The reference model only supports nationality; use a relation-specific callback.');const prompt='Decide whether the passage supports the person\'s current citizenship of the target country. Answer only YES or NO. Do not infer from facts not in the passage.\nApproved policy: '+rule+'\nPassage: '+passage+'\nTarget: '+target;const res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:'You are an evidence-based annotation reviewer.'},{role:'user',content:prompt}],temperature:0,seed:123,max_tokens:5}),signal:AbortSignal.timeout(timeout)});if(!res.ok)throw Error('Local model unavailable');const data=await res.json();return {label:data.choices?.[0]?.message?.content?.trim().toUpperCase().replace(/[. ]+$/,''),usage:data.usage};};}
