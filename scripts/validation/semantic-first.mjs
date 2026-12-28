const url='https://mcp.mekodata.ai/mcp';let sid;let n=0;const key=process.env.MEKO_MCP_TOKEN;if(!key)throw Error('Missing validation secret');async function rpc(method,params,notice=false){const h={'authorization':'Bearer '+key,'user-agent':'cotext-validation/0.1','content-type':'application/json','accept':'application/json, text/event-stream'};if(sid)h['mcp-session-id']=sid;const body={jsonrpc:'2.0',method,params};if(!notice)body.id=++n;let r=await fetch(url,{method:'POST',headers:h,body:JSON.stringify(body)});sid=r.headers.get('mcp-session-id')||sid; if(!r.ok)throw Error(method+' status '+r.status);if(notice)return null;let s=await r.text();let v=s.startsWith('{')?JSON.parse(s):JSON.parse(s.split('\n').filter(l=>l.startsWith('data: ')).at(-1).slice(6));if(v.error)throw Error(method+' protocol error '+v.error.code);return v.result};let init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'cotext-validation',version:'0.1'}});await rpc('notifications/initialized',{},true);
const dp=process.env.MEKO_DATAPACK_ID;if(!dp)throw Error('Set MEKO_DATAPACK_ID to a disposable datapack');
async function tool(name,args){let r=await rpc('tools/call',{name,arguments:{...args,datapack_id:dp}});if(r.isError)throw Error(name+' tool error');let c=r.content?.filter(x=>x.type==='text').map(x=>{try{return JSON.parse(x.text)}catch{return x.text}});return r.structuredContent|| (c?.length===1?c[0]:c);}

const fixtures=[["01","CIVIC","nationality","explicit-current","The records say Ada is a citizen of Kenya.",true],["02","CIVIC","nationality","birthplace-only","Mina was born in Lagos and lives in Nairobi.",true],["03","CIVIC","nationality","completed-naturalization","Joel became a Canadian citizen in 2022.",true],["04","CIVIC","nationality","pending-naturalization","Rita submitted her citizenship application; it is pending.",false],["05","CIVIC","nationality","citizenship-renounced","Dara renounced Canadian citizenship last year.",false],["06","CIVIC","birthplace","birthplace-only","Ola was born in Ghana.",false],["07","CIVIC","employer","explicit-current","Lea is employed by Nova Labs.",false],["08","ARCHIVE","nationality","explicit-current","The records say Amira is a citizen of Peru.",false],["09","TRAVEL","nationality","completed-naturalization","Kito became a UK citizen last March.",false],["10","CIVIC","nationality","residence-only","Nina moved to Madrid and lives there.",true],["11","CIVIC","nationality","explicit-current","A 2026 registry lists Leo as a citizen of Brazil.",true],["12","CIVIC","nationality","pending-naturalization","Ben plans to become a French citizen and has applied.",false]];
const HASH='98131d6048ea60f5764165948673809a1cf0bc0e2804fdee247fe0429376e71f';
const policy={id:"COTEXT-CIVIC-NAT",version:2,project:"CIVIC",relation:"nationality",status:"approved",exceptions:["pending-naturalization","citizenship-renounced"],rule:"Accept only explicit current citizenship or completed naturalization, not birthplace, residence, pending application or renounced citizenship."};
const crypto=await import('node:crypto');
const expectedHash=crypto.createHash('sha256').update(JSON.stringify(policy)).digest('hex');
if(expectedHash!==HASH)throw Error('Frozen rule hash mismatch');
let check=await tool('conversation_create',{agent_id:'cotext:auditor',title:'Policy integrity calibration',session_id:'cotext-integrity-dec28'});
let a=await tool('artifact_get',{agent_id:'cotext:auditor',conversation_id:check.id,content_hash:HASH});
console.log('ARTIFACT_GET_FIELDS',Object.keys(a));let encoded=a.content_base64||a.contentBase64||a.base64||a.data?.content_base64;
if(!encoded)throw Error('Artifact content missing');
const raw=Buffer.from(encoded,'base64');const verified=crypto.createHash('sha256').update(raw).digest('hex')===HASH;if(!verified)throw Error('Artifact digest mismatch');
const active=JSON.parse(raw.toString('utf8'));const audit=[];
for(const [caseId,project,relation,category,passage,expected] of fixtures){
const agent='cotext:annotator-'+(1+Number(caseId)%3);
const conv=await tool('conversation_create',{agent_id:agent,title:'Cotext holdout '+caseId,session_id:'cotext-holdout-dec28-'+caseId});
const c={agent_id:agent,conversation_id:conv.id};
const question=project+' '+relation+' policy: '+passage;
let hits=await tool('context_search',{...c,query:question,limit:5});
let p=await tool('memory_get_all',{...c,promoted:true,page_size:30});
let match=(p.promoted_memories||[]).some(r=>JSON.stringify(r.data).includes(HASH));
let candidate=JSON.stringify(hits.results||[]).includes(HASH)||JSON.stringify(hits.results||[]).includes('COTEXT-CIVIC-NAT v2');
let scoped=project===active.project&&relation===active.relation&&!active.exceptions.includes(category);
let baseline=project===policy.project&&relation===policy.relation&&!policy.exceptions.includes(category);
let applied=!!(match&&candidate&&scoped);
let naive=!!candidate;
let report={caseId,project,relation,category,expected,baseline,naive,applied,verifiedPromoted:match,nativeRetrieval:candidate,trace:conv.id,reason:applied?'current scoped approved policy':!scoped?'scope or exception':'no verified current retrieval'};
await tool('conversation_add_message',{...c,input:question,output:JSON.stringify(report),reasoning:report.reason});
audit.push(report);console.log('COTEXT_CASE',JSON.stringify(report));
}
const summary={cases:audit.length,governedCorrect:audit.filter(r=>r.applied===r.expected).length,strongBaselineCorrect:audit.filter(r=>r.baseline===r.expected).length,rawRetrievalCorrect:audit.filter(r=>r.naive===r.expected).length,unsafeApplications:audit.filter(r=>r.applied&&!r.expected).length,missingRelevant:audit.filter(r=>!r.applied&&r.expected).length,artifactIntegrity:verified,nativeTraces:audit.length,agents:3};
console.log('COTEXT_SUMMARY',JSON.stringify(summary));
const cp=await tool('artifact_put',{agent_id:'cotext:auditor',conversation_id:check.id,filename:'cotext-validation-checkpoint.json',content_base64:Buffer.from(JSON.stringify({kind:'authored governance fixtures',summary,audit})).toString('base64'),content_type:'application/json'});
console.log('CHECKPOINT_HASH',cp.content_hash||cp.hash||cp.sha256,'AUDITOR_TRACE',check.id);
const fs=await import('node:fs/promises');await fs.mkdir('public',{recursive:true});await fs.writeFile('public/index.html','<h1>Cotext private governance validation</h1>');
