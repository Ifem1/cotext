import {CotextClient,localModel} from '../lib/cotext.mjs';
import {randomUUID} from 'node:crypto';
import {writeFile,readFile} from 'node:fs/promises';
const client=await CotextClient.connect();
if(process.env.COTEXT_AUDIT_REFERENCE){const ref=JSON.parse(await readFile(process.env.COTEXT_AUDIT_REFERENCE,'utf8'));console.log(JSON.stringify(await client.recoverResult(ref),null,2));process.exit(0);}
const requestId=process.env.COTEXT_REQUEST_ID||randomUUID();
// Persist requestId before submitting so an ambiguous response never becomes a new operation.
console.log(JSON.stringify({requestId,source:'synthetic standalone example'}));
if(process.env.COTEXT_REQUEST_ID){console.log(JSON.stringify(await client.recoverRequest('cotext:annotator-1',requestId),null,2));process.exit(0);}
const result=await client.annotate({project:'CIVIC',relation:'nationality',category:'explicit-current',passage:'A current passport confirms Amara holds Kenyan citizenship.',agent:'cotext:annotator-1'},{requestId,freshRequest:true,target:'Kenya',model:localModel({modelId:process.env.COTEXT_MODEL_ID||'llama.cpp-local',modelVersion:process.env.COTEXT_MODEL_VERSION||'unverified'})});
console.log(JSON.stringify(result,null,2));
if(result.authorization?.confirmed){const path='cotext-audit-'+result.evaluation.evaluationId+'.json';const audit=await client.recordResult(result,{caseId:'standalone',onPrepared:async reference=>{await writeFile(path,JSON.stringify(reference,null,2),{flag:'wx',mode:0o600});console.log(JSON.stringify({auditReference:path}));}});console.log(JSON.stringify({audit},null,2));}
