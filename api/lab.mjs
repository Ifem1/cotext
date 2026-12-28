import {randomUUID} from 'node:crypto';import {Meko} from '../lib/meko.mjs';import {RULE_ID,safeCase,gate,agents,exceptions} from '../lib/governance.mjs';
const REVIEWER='cotext:reviewer'; const AUDITOR='cotext:auditor';
const allowed=new Set(['inspect','approve','revoke','run','trace']);
const fail=(res,code,msg)=>res.status(code).json({error:msg});
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return fail(res,405,'POST required');
 if(process.env.VERCEL_ENV!=='preview'&&process.env.COTEXT_LAB_ENABLED!=='true')return fail(res,403,'Private live lab is disabled. View the historical evidence instead.');
 const origin=req.headers.origin;let good=false;try{good=!!origin&&new URL(origin).host===req.headers.host;}catch{}if(!good)return fail(res,403,'Same-origin requests only');
 let b=req.body;try{if(typeof b==='string')b=JSON.parse(b)}catch{return fail(res,400,'Invalid request')}
 if(!b||!allowed.has(b.action)||JSON.stringify(b).length>5000)return fail(res,400,'Invalid request');
 if(b.action!=='inspect'&&b.consent!==true)return fail(res,400,'Confirm synthetic/public data only');
 try{
 const m=await new Meko().connect();let traceId;
 if(b.action==='inspect'){const c=await m.session(AUDITOR,'Registry inspection','cotext-lab-inspector');return res.json(await m.registry(c));}
 if(b.action==='approve'||b.action==='revoke'){
  const c=await m.session(REVIEWER,'Review policy update','cotext-review-'+randomUUID());
  const existing=await m.registry(c);if((existing.active?.version||0)!==b.expectedVersion)return fail(res,409,'Rule changed. Refresh before reviewing again.');
  let policy;if(b.action==='revoke'){if(!existing.active||existing.active.status==='revoked')return fail(res,409,'No active guidance to revoke');let {id,version,project,relation,hash}=existing.active;policy={id,version:version+1,project,relation,status:'revoked',exceptions:[],rule:'Withdraw reviewed guidance; do not apply until replaced.',previous_hash:hash};}
  else {const d=b.policy;if(!d||!['CIVIC','ARCHIVE','TRAVEL'].includes(d.project)||!['nationality','birthplace','employer'].includes(d.relation)||typeof d.rule!=='string'||d.rule.trim().length<5||d.rule.length>600||!Array.isArray(d.exceptions)||d.exceptions.some(x=>!exceptions.includes(x)))return fail(res,400,'Review the required scope, rule text and exceptions');policy={id:RULE_ID,version:(existing.active?.version||0)+1,project:d.project,relation:d.relation,status:'approved',exceptions:[...new Set(d.exceptions)],rule:d.rule.trim(),previous_hash:existing.active?.hash||null};}
  const registry=await m.approve(c,policy);await m.event(c,'Explicit reviewer action: '+b.action,{version:registry.active.version,hash:registry.active.hash,status:registry.active.status},'Reviewer action created append-only immutable policy version.');return res.json({...registry,trace:c.conversation_id});
 }
 if(b.action==='run'){
  let input;try{input=safeCase(b.case)}catch{return fail(res,400,'Invalid case fields')};const c=await m.session(input.agent,'Annotation context check','cotext-run-'+randomUUID());const registry=await m.registry(c);const result=gate(registry.active,input);
  let report={...result,agent:input.agent,project:input.project,relation:input.relation,category:input.category,rule:result.applied?registry.active.rule:null,version:registry.active?.version||null,artifact:registry.active?.hash||null,trace:c.conversation_id,kind:'context authorization, not model label'};
  await m.event(c,input.passage,report,report.reason);
  let v=await m.tool('conversation_get',{...c,include_messages:true,limit:10});if(!JSON.stringify(v).includes(report.trace)||!JSON.stringify(v).includes(report.decision))throw Error('Decision trace not confirmed');
  return res.json({...report,confirmed:true});
 }
 if(b.action==='trace'){if(!agents.includes(b.agent)||typeof b.trace!=='string'||!/^[0-9a-f]{32}$/.test(b.trace))return fail(res,400,'Invalid trace reference');let v=await m.tool('conversation_get',{agent_id:b.agent,conversation_id:b.trace,include_messages:true,limit:10});const messages=v.messages||v.conversation?.messages||[];let report=null;for(const msg of messages){try{let d=typeof msg.output==='string'?JSON.parse(msg.output):msg.output;if(d?.trace===b.trace&&d.kind==='context authorization, not model label')report=d}catch{}}if(!report)return fail(res,404,'No confirmed Cotext case found');return res.json({...report,confirmed:true});}
 }catch(e){return fail(res,502,'Meko could not verify the operation. Do not repeat a review action until refreshing the registry.');}
}
