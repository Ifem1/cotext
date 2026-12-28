import {NativeStore} from '../lib/v2/store.mjs';import {WorkflowV2} from '../lib/v2/workflow.mjs';import {fixtureLabels,getCase,authoredPolicies,nextCareer} from '../lib/v2/fixtures.mjs';import {isUuid} from '../lib/v2/domain.mjs';
const fail=(res,code,error)=>res.status(code).json({status:'UNRESOLVED',error});
function allowed(req){
 if(process.env.VERCEL_ENV!=='preview')return false;
 if(!process.env.MEKO_V2_DATAPACK_ID||process.env.MEKO_V2_DATAPACK_ID===process.env.MEKO_DATAPACK_ID)return false;
 try{return !!req.headers.origin&&new URL(req.headers.origin).host===req.headers.host}catch{return false}
}
async function connect(){return NativeStore.connect({token:process.env.MEKO_MCP_TOKEN,datapack:process.env.MEKO_V2_DATAPACK_ID},{readAttempts:4,readDelay:450})}
export default async function(req,res){
 res.setHeader('Cache-Control','no-store');if(req.method!=='POST')return fail(res,405,'POST required');
 if(!allowed(req))return fail(res,403,'Protected isolated Cotext V2 preview required');
 let b=req.body;try{if(typeof b==='string')b=JSON.parse(b)}catch{return fail(res,400,'Invalid request')};
 if(!b||JSON.stringify(b).length>40000)return fail(res,400,'Invalid bounded request');
 if(!['inspect','run','recover','impact','seed','revise','prepare','complete','audit','search','reconsider'].includes(b.action))return fail(res,400,'Unsupported action');
 try{
 const store=await connect(),w=new WorkflowV2(store);
 if(b.action==='inspect'){const r=await w.inspect();return res.json({status:'complete',fixtures:fixtureLabels,evidence:{...r,impacts:[],metrics:{}}})}
 if(b.action==='run'){if(!isUuid(b.requestId))return fail(res,400,'Invalid request reference');const input=getCase(b.fixtureId);
  const orig=await w.prepare(input,{requestId:b.requestId,fresh:true});if(!orig.confirmed)return res.status(202).json(orig);
  const ver=await w.complete(b.requestId,{fresh:true});if(!ver.confirmed)return res.status(202).json(ver);
  const a=await w.audit(b.requestId,{fresh:true});return res.status(a.confirmed?200:202).json({...a,status:a.confirmed?'complete':'UNRESOLVED'});
 }
 if(b.action==='recover'){if(!isUuid(b.requestId))return fail(res,400,'Invalid request reference');const r=await w.recover(b.requestId);return res.status(r.confirmed?200:202).json({...r,status:r.causalIntegrity?'complete':r.confirmed?'PARTIAL':'UNRESOLVED'})}
 if(b.action==='impact'){const reg=await store.registry(),p=reg.current.find(x=>x.id===b.ruleId);if(!p||p.version<2)return fail(res,409,'No later policy revision exists');const r=await w.impact(p.id,Number.isInteger(b.oldVersion)?b.oldVersion:p.version-1,{record:false});return res.json({status:'complete',impact:r})}
 // Dedicated, protected synthetic experiment controls. No arbitrary agent or Meko tool input.
 if(b.action==='seed'){if(b.consent!==true||!isUuid(b.requestId))return fail(res,400,'Confirm authored synthetic policy promotion');const p=authoredPolicies.find(x=>x.id===b.ruleId);if(!p)return fail(res,400,'Unknown policy fixture');const r=await store.approve(p,{expectedVersion:0,requestId:b.requestId,fresh:true});return res.json({status:r.confirmed||r.replayed?'complete':'UNRESOLVED',...r})}
 if(b.action==='revise'){if(b.consent!==true||!isUuid(b.requestId))return fail(res,400,'Confirm synthetic policy revision');const reg=await store.registry(),p=reg.current.find(x=>x.id===authoredPolicies[0].id);if(!p)return fail(res,409,'Missing career rule');const r=await store.approve(nextCareer(p),{expectedVersion:1,requestId:b.requestId,fresh:true});return res.json({status:r.confirmed?'complete':'UNRESOLVED',...r})}
 if(b.action==='reconsider'){if(b.consent!==true||!isUuid(b.requestId)||!isUuid(b.priorRequestId))return fail(res,400,'Confirm explicit synthetic reconsideration');const old=await w.audit(b.priorRequestId,{fresh:false});if(!old.confirmed||old.id!=='H01')return fail(res,409,'Original H01 audit required');const r=await w.prepare(getCase('R01'),{requestId:b.requestId,priorRequestId:b.priorRequestId,fresh:true});return res.status(r.confirmed?200:202).json(r)}
 if(b.action==='prepare'){if(b.fixtureId==='R01')return fail(res,400,'Reconsideration requires an original reference');if(b.consent!==true||!isUuid(b.requestId))return fail(res,400,'Confirm fresh synthetic case');const input=getCase(b.fixtureId);const r=await w.prepare(b.fixtureId==='P01'?{...input,id:'P01-'+b.requestId}:input,{requestId:b.requestId,fresh:true});return res.status(r.confirmed?200:202).json(r)}
 if(b.action==='complete'){if(b.consent!==true||!isUuid(b.requestId))return fail(res,400,'Confirm explicit verification stage');
  const r=await w.complete(b.requestId,{model:b.model,rawProposal:b.rawProposal,usage:b.usage,elapsedMs:b.elapsedMs,fresh:true,execution:'LOCAL_MODEL_REPORTED'});return res.status(r.confirmed?200:202).json(r)}
 if(b.action==='audit'){if(b.consent!==true||!isUuid(b.requestId))return fail(res,400,'Confirm explicit audit stage');const r=await w.audit(b.requestId,{fresh:true});return res.status(r.confirmed?200:202).json(r)}
 if(b.action==='search'){const c=await store.session('impact','search-gap');const r=await store.meko.tool('context_search',{...c,query:'What is the approved guidance on a professional document turning a savings target into realized savings? COTEXT-V2-CAREER',limit:8});
  const serialized=JSON.stringify(r);return res.json({status:'complete',matchQuality:r.match_quality??null,agentHint:r.agent_hint??null,ruleMarkerPresent:serialized.includes('COTEXT-V2-CAREER'),artifactPresent:serialized.includes(authoredPolicies[0].hash),buckets:Object.keys(r),raw:r})}
 }catch(e){return fail(res,502,'Operation not confirmed: '+String(e.message||'provider error').slice(0,160))}
}
