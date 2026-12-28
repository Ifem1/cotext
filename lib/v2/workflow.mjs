import {uuid,isUuid,normalizeCase,classifyEvidence,applicable,evaluationIdentity,disposition,digest,impactFor} from './domain.mjs';
const policySummary=p=>p?{id:p.id,project:p.project,workflow:p.workflow,version:p.version,status:p.status,hash:p.hash,rule:p.rule,source:p.source}:null;
const pending=(requestId,stage,trace)=>({requestId,stage,trace,status:'UNRESOLVED',confirmed:false,reason:'Native stage not confirmed; recover by original request ID, never repeat an uncertain dispatch.'});
const normalizeModel=m=>{if(!m||typeof m.id!=='string'||m.id.length>150||typeof m.version!=='string'||m.version.length>150)throw Error('Missing model identifier/version');return {id:m.id,version:m.version}};
function normalizeUsage(u){if(!u)return null;const input=u.input_tokens??u.prompt_tokens,output=u.output_tokens??u.completion_tokens;if(!Number.isSafeInteger(input)||input<0||!Number.isSafeInteger(output)||output<0)return null;return {input_tokens:input,output_tokens:output,total_tokens:input+output}}
export class WorkflowV2{
 constructor(store){this.store=store}
 async prepare(raw,{requestId=uuid(),fresh=false,priorRequestId=null}={}){
  if(!isUuid(requestId))throw Error('Invalid request ID');
  const input=normalizeCase(raw),classification=classifyEvidence(input);
  const earlier=await this.store.lookup('source',requestId,{attempts:1});
  if(earlier.envelope){
   if(earlier.envelope.body.inputHash!==digest(input)|| (earlier.envelope.body.reconsiders?.requestId??null)!==priorRequestId)throw Error('Request ID belongs to a different question or claim or prior decision');
   return {...earlier.envelope.body,requestId,trace:earlier.trace,confirmed:true,existing:true};
  }
  if(!fresh)return pending(requestId,'source',earlier.trace);
  const registry=await this.store.registry(),auth=applicable(registry,input);
  let reconsidered=null;
  if(priorRequestId!==null){
    if(!isUuid(priorRequestId)||priorRequestId===requestId)throw Error('Invalid prior review reference');
    const prior=await this.audit(priorRequestId,{fresh:false});
    if(!prior.confirmed||!prior.causalIntegrity||!prior.policy||!auth.policy||prior.id===input.id||prior.project!==input.project||prior.workflow!==input.workflow||prior.policy.id!==auth.policy.id||auth.policy.version<=prior.policy.version)throw Error('Reconsideration requires original audited decision in same scope under an older policy');
    reconsidered={requestId:priorRequestId,decisionId:prior.id,evaluationId:prior.evaluationId,policyHash:prior.policy.hash,auditTrace:prior.trace.audit,sourceHash:prior.sourceHash,verifyHash:prior.verifyHash};
  }
  const body={schema:'source-stage-v2',input,inputHash:digest(input),classification,authorization:{policy:policySummary(auth.policy),reason:auth.reason,withdrawn:auth.withdrawn??null},logicalRole:'source evidence agent',...(reconsidered?{reconsiders:reconsidered}:{})};
  const r=await this.store.append('source',requestId,body,{fresh:true});
  if(!r.envelope)return pending(requestId,'source',r.trace);
  return {...r.envelope.body,requestId,trace:r.trace,confirmed:true};
 }
 async complete(requestId,{model,rawProposal,usage,elapsedMs,fresh=false,execution='LOCAL_MODEL_REPORTED'}={}){
  if(!isUuid(requestId))throw Error('Invalid request ID');
  const source=await this.store.lookup('source',requestId);if(!source.envelope)return pending(requestId,'source',source.trace);
  const s=source.envelope.body;
  if(s.inputHash!==digest(s.input))throw Error('Source input digest mismatch');
  const input=normalizeCase(s.input),classification=classifyEvidence(input);
  if(digest(classification)!==digest(s.classification))throw Error('Source classification mismatch');
  const stored=await this.store.lookup('verify',requestId,{attempts:1});if(stored.envelope){
   if(stored.envelope.body.sourceHash!==source.envelope.bodyHash)throw Error('Verification refers to another source');
   if(rawProposal!==undefined&&rawProposal!==null){const m=normalizeModel(model),prev=stored.envelope.body.model;const report={label:typeof rawProposal.label==='string'?rawProposal.label.slice(0,40):null,quote:typeof rawProposal.quote==='string'?rawProposal.quote.slice(0,600):null,reason:typeof rawProposal.reason==='string'?rawProposal.reason.slice(0,900):null};if(m.id!==prev.id||m.version!==prev.version||digest(report)!==digest(prev.reportedProposal))throw Error('Request ID already has a different recorded model proposal');}
   return {...stored.envelope.body,requestId,trace:stored.trace,confirmed:true,existing:true};
  }
  if(!fresh)return pending(requestId,'verify',stored.trace);
  const registry=await this.store.registry(),current=applicable(registry,input);
  const prior=s.authorization.policy;
  const compatible=!!prior&&!!current.policy&&prior.hash===current.policy.hash;
  const hasModel=rawProposal!==undefined&&rawProposal!==null;
  if(hasModel&&!prior)throw Error('Model preparation was not authorized; never consume unrelated guidance');
  const m=hasModel?normalizeModel(model):{id:'none-deterministic-gate',version:'2'};
  const identity=evaluationIdentity(input,prior,m);
  let out;
  if(!compatible)out={proposal:hasModel?'WITHHELD':'SKIPPED',disposition:'REVIEW',reason:prior?'Policy changed during the workflow. Preserve the proposal and request human review.':s.authorization.reason,quote:null,reviewStatus:'PENDING_HUMAN_REVIEW'};
  else if(!hasModel){const reject=classification.signals.find(x=>x.severity==='reject');out={proposal:'SKIPPED',disposition:reject?'UNSUPPORTED':'REVIEW',reason:reject?.reason||'No model inference occurred; reviewer must check source.',quote:null,reviewStatus:'PENDING_HUMAN_REVIEW'}}
  else out=disposition(input,classification,{policy:prior,reason:s.authorization.reason},rawProposal);
  const body={schema:'verification-stage-v2',sourceTrace:source.trace,sourceHash:source.envelope.bodyHash,evaluationId:identity,inputHash:s.inputHash,policy:prior,model:{...m,usage:hasModel?normalizeUsage(usage):null,elapsedMs:Number.isFinite(elapsedMs)&&elapsedMs>=0?Math.round(elapsedMs):null,execution:hasModel?execution:'DETERMINISTIC_ONLY',reportedProposal:hasModel?{label:typeof rawProposal.label==='string'?rawProposal.label.slice(0,40):null,quote:typeof rawProposal.quote==='string'?rawProposal.quote.slice(0,600):null,reason:typeof rawProposal.reason==='string'?rawProposal.reason.slice(0,900):null}:null},...out,logicalRole:'verification agent'};
  const r=await this.store.append('verify',requestId,body,{fresh:true});if(!r.envelope)return pending(requestId,'verify',r.trace);
  return {...r.envelope.body,requestId,trace:r.trace,confirmed:true};
 }
 async audit(requestId,{fresh=false}={}){
  if(!isUuid(requestId))throw Error('Invalid request ID');
  // Separate audit agent reconstructs full decision from the original two records.
  const source=await this.store.lookup('source',requestId),verification=await this.store.lookup('verify',requestId);
  if(!source.envelope)return pending(requestId,'source',source.trace);if(!verification.envelope)return pending(requestId,'verify',verification.trace);
  const s=source.envelope.body,v=verification.envelope.body,input=normalizeCase(s.input);
  if(v.sourceHash!==source.envelope.bodyHash||v.sourceTrace!==source.trace||v.inputHash!==digest(input)||v.evaluationId!==evaluationIdentity(input,v.policy,v.model))throw Error('Causal trace mismatch');
  if(v.policy?.hash!==s.authorization.policy?.hash)throw Error('Recorded policy identity differs');
  const existing=await this.store.lookup('audit',requestId,{attempts:1});
  if(existing.envelope){
    if(existing.envelope.body.verifyHash!==verification.envelope.bodyHash||existing.envelope.body.sourceHash!==source.envelope.bodyHash)throw Error('Existing audit refers to different record');
    return {...existing.envelope.body,requestId,trace:{...existing.envelope.body.trace,audit:existing.trace},confirmed:true};
  }
  if(!fresh)return pending(requestId,'audit',existing.trace);
  const body={...input,schema:'cotext-decision-v2',evaluationId:v.evaluationId,inputHash:v.inputHash,sourceHash:source.envelope.bodyHash,verifyHash:verification.envelope.bodyHash,classification:s.classification,proposal:v.proposal,disposition:v.disposition,reason:v.reason,quote:v.quote,reviewStatus:v.reviewStatus,policy:v.policy,model:v.model,trace:{source:source.trace,verify:verification.trace},status:'RECORDED_PROPOSAL',logicalRoles:['source evidence','verification','audit'],causalIntegrity:true,...(s.reconsiders?{reconsiders:s.reconsiders}:{})};
  const r=await this.store.append('audit',requestId,body,{fresh:true});
  if(!r.envelope)return pending(requestId,'audit',r.trace);
  return {...r.envelope.body,requestId,trace:{...r.envelope.body.trace,audit:r.trace},confirmed:true};
 }
 async recover(requestId){
  if(!isUuid(requestId))throw Error('Invalid request ID');
  const a=await this.store.lookup('audit',requestId,{attempts:2});
  if(a.envelope)return this.audit(requestId,{fresh:false});
  const v=await this.store.lookup('verify',requestId,{attempts:2});
  if(v.envelope)return {requestId,stage:'verify',confirmed:true,record:v.envelope.body,trace:v.trace,next:'audit (explicit next stage)'};
  const s=await this.store.lookup('source',requestId,{attempts:2});
  if(s.envelope)return {requestId,stage:'source',confirmed:true,record:s.envelope.body,trace:s.trace,next:'verify (explicit next stage)'};
  return pending(requestId,'source',s.trace);
 }
 async inspect(){const [registry,inventory]=await Promise.all([this.store.registry(),this.store.listAuditRecords()]);return {label:'Native Cotext V2 workspace; recorded proposals are not human-approved final labels',policies:registry.policies,decisions:inventory.decisions,inventoryComplete:inventory.complete}}
 async impact(ruleId,oldVersion,{requestId=uuid(),record=false}={}){
  const registry=await this.store.registry(),original=registry.policies.find(x=>x.id===ruleId&&x.version===oldVersion),latest=registry.current.find(x=>x.id===ruleId);
  if(!original||!latest||latest.version<=original.version)throw Error('No subsequent revision for selected policy');
  const found=await this.store.listAuditRecords();if(found.complete!==true)throw Error('Audit history incomplete; impact cannot be represented as exhaustive');
  const result=impactFor(found.decisions,original,latest);
  const envelope=record?await this.store.append('impact',requestId,{...result,inventoryComplete:true,source:'native verified audit inventory'},{fresh:true}):null;
  return {...result,trace:envelope?.trace??null,confirmed:record?!!envelope?.envelope:true};
 }
}
