import fs from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {FileStore} from '../../lib/v2/file-store.mjs';
import {WorkflowV2} from '../../lib/v2/workflow.mjs';
import {getCase,authoredPolicies,nextCareer} from '../../lib/v2/fixtures.mjs';
import {uuid} from '../../lib/v2/domain.mjs';
const [mode,dir,outPath,inPath]=process.argv.slice(2);
if(!mode||!dir||!outPath)throw Error('Usage: mode store-directory output-json [input-json]');
const store=new FileStore(dir),w=new WorkflowV2(store),start=performance.now(),out=[];
if(mode==='prepare'){
 for(const p of authoredPolicies)await store.approve(p,{expectedVersion:0,requestId:uuid(),fresh:true});
 for(let i=1;i<=28;i++){const id='H'+String(i).padStart(2,'0'),requestId=uuid(),r=await w.prepare(getCase(id),{requestId,fresh:true});out.push({id,requestId,trace:r.trace,inputHash:r.inputHash,policyHash:r.authorization?.policy?.hash??null,confirmed:r.confirmed})}
}else if(mode==='complete'){
 const rows=JSON.parse(await fs.readFile(inPath,'utf8'));for(const row of rows){const a=await w.recover(row.requestId);if(a.stage!=='source'||!a.confirmed)throw Error('Could not recover original baseline source '+row.id);const r=await w.complete(row.requestId,{model:row.model,rawProposal:row.rawProposal,usage:row.usage,elapsedMs:row.elapsedMs,fresh:true});out.push({id:row.id,requestId:row.requestId,trace:r.trace,confirmed:r.confirmed,disposition:r.disposition,proposal:r.proposal})}
}else if(mode==='audit'){
 const rows=JSON.parse(await fs.readFile(inPath,'utf8'));for(const row of rows){const a=await w.recover(row.requestId);if(a.stage!=='verify'||!a.confirmed)throw Error('Could not recover original baseline verification '+row.id);const r=await w.audit(row.requestId,{fresh:true});out.push({...r,requestId:row.requestId})}
}else if(mode==='impact'){
 const before=await w.inspect(),career=before.policies.find(x=>x.id===authoredPolicies[0].id&&x.version===1);
 await store.approve(nextCareer(career),{expectedVersion:1,requestId:uuid(),fresh:true});
 const impact=await w.impact(career.id,1,{record:true,requestId:uuid()});
 const after=await w.inspect();
 out.push({impact,originalUnchanged:before.decisions.every(d=>after.decisions.some(a=>a.evaluationId===d.evaluationId&&a.verifyHash===d.verifyHash&&a.sourceHash===d.sourceHash)),before:before.decisions.length,after:after.decisions.length});
}else throw Error('Unknown mode');
await fs.writeFile(outPath,JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({mode,records:out.length,elapsedMs:Math.round(performance.now()-start),process:process.pid}));
