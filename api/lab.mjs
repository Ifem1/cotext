import {randomUUID} from 'node:crypto';import {CotextClient} from '../lib/cotext.mjs';import {Meko} from '../lib/meko.mjs';import {RULE_ID,safeCase,gate,agents,exceptions,hashOf,reportFrom} from '../lib/governance.mjs';
const REVIEWER='cotext:reviewer'; const AUDITOR='cotext:auditor';
const allowed=new Set(['inspect','approve','revoke','run','trace','recover']);
const fail=(res,code,msg)=>res.status(code).json({error:msg});
async function readConfirmed(m,c,attempts=4){for(let i=0;i<attempts;i++){try{let v=await m.tool('conversation_get',{...c,include_messages:true,limit:10});let report=reportFrom(v,c.conversation_id);if(report)return report;}catch{}if(i+1<attempts)await new Promise(r=>setTimeout(r,500*(i+1)));}return null;}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return fail(res,405,'POST required');
 if(process.env.VERCEL_ENV!=='preview'&&!(process.env.COTEXT_LAB_ENABLED==='true'&&!process.env.VERCEL_ENV&&/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'')))return fail(res,403,'Private live lab is disabled. View the historical evidence instead.');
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
  let input;try{input=safeCase(b.case)}catch{return fail(res,400,'Invalid case fields')};if(typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.requestId))return fail(res,400,'Missing case request ID');
  const r=await new CotextClient(m).authorize(input,{requestId:b.requestId,freshRequest:true});
  if(r.superseded)return res.json({...r,historical:true});
  return res.status(r.confirmed?200:202).json(r);
 }
 if(b.action==='recover'){if(!agents.includes(b.agent)||typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.requestId))return fail(res,400,'Invalid pending request reference');const r=await new CotextClient(m).recoverRequest(b.agent,b.requestId);return res.status(r.confirmed?200:202).json(r);}
 if(b.action==='trace'){if(!agents.includes(b.agent)||typeof b.trace!=='string'||!/^[0-9a-f]{32}$/.test(b.trace))return fail(res,400,'Invalid trace reference');const r=await new CotextClient(m).restore(b.trace,b.agent);return res.status(r.confirmed?200:202).json(r);}

 }catch(e){return fail(res,502,'Meko could not verify the operation. Do not repeat a review action until refreshing the registry.');}
}
