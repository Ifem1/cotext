const url='https://mcp.mekodata.ai/mcp';let sid;let n=0;const key=process.env.MEKO_MCP_TOKEN;if(!key)throw Error('Missing validation secret');async function rpc(method,params,notice=false){const h={'authorization':'Bearer '+key,'user-agent':'cotext-validation/0.1','content-type':'application/json','accept':'application/json, text/event-stream'};if(sid)h['mcp-session-id']=sid;const body={jsonrpc:'2.0',method,params};if(!notice)body.id=++n;let r=await fetch(url,{method:'POST',headers:h,body:JSON.stringify(body)});sid=r.headers.get('mcp-session-id')||sid; if(!r.ok)throw Error(method+' status '+r.status);if(notice)return null;let s=await r.text();let v=s.startsWith('{')?JSON.parse(s):JSON.parse(s.split('\n').filter(l=>l.startsWith('data: ')).at(-1).slice(6));if(v.error)throw Error(method+' protocol error '+v.error.code);return v.result};let init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'cotext-validation',version:'0.1'}});await rpc('notifications/initialized',{},true);
const dp=process.env.MEKO_DATAPACK_ID;if(!dp)throw Error('Set MEKO_DATAPACK_ID to a disposable datapack');
async function tool(name,args){let r=await rpc('tools/call',{name,arguments:{...args,datapack_id:dp}});if(r.isError)throw Error(name+' tool error');let c=r.content?.filter(x=>x.type==='text').map(x=>{try{return JSON.parse(x.text)}catch{return x.text}});return r.structuredContent|| (c?.length===1?c[0]:c);}

const agent='cotext:reviewer';
const conv=await tool('conversation_create',{agent_id:agent,title:'Cotext synthetic approval v2',session_id:'cotext-review-v2-dec28'});
const common={conversation_id:conv.id,agent_id:agent};
const policy={id:"COTEXT-CIVIC-NAT",version:2,project:"CIVIC",relation:"nationality",status:"approved",exceptions:["pending-naturalization","citizenship-renounced"],rule:"Accept only explicit current citizenship or completed naturalization, not birthplace, residence, pending application or renounced citizenship."};
const bytes=Buffer.from(JSON.stringify(policy));
const artifact=await tool('artifact_put',{...common,filename:"cotext-civic-nat-v2.json",content_base64:bytes.toString('base64'),content_type:"application/json"});
let hash=artifact.content_hash||artifact.hash||artifact.sha256;if(!hash)throw Error('Artifact missing hash; keys='+Object.keys(artifact));
const added=await tool('memory_add',{...common,text:'COTEXT-CIVIC-NAT v2 approved for project CIVIC nationality only. '+policy.rule+' Immutable policy artifact SHA256 '+hash,metadata:JSON.stringify({rule_id:policy.id,version:2,project:policy.project,relation:policy.relation,status:"approved",artifact_hash:hash})});
const list=await tool('memory_get_all',{...common,page_size:30});
const rows=list.memories||list.results||list.items||[];let matched=rows.filter(row=>JSON.stringify(row).includes(hash)&&JSON.stringify(row).includes('COTEXT-CIVIC-NAT'));
console.log('ARTIFACT_HASH',hash,'MEMORY_ADD_KEYS',Object.keys(added),'MATCHED',matched.length,'ROW_FIELDS',Object.keys(matched[0]||{}));
let id=matched.find(row=>row.id)?.id||added.id||added.memory_id;
if(!id)throw Error('No matching memory id; list keys '+Object.keys(list));
let promoted=await tool('memory_promote',{...common,memory_ids:[id]});
let verify=await tool('memory_get_all',{...common,promoted:true,page_size:30});let confirmed=(verify.promoted_memories||[]).filter(row=>JSON.stringify(row).includes(hash));
console.log('NATIVE_APPROVAL',JSON.stringify({artifact_hash:hash,source_memory_id:id,conversation_id:conv.id,promoted_matches:confirmed.length,promote_keys:Object.keys(promoted),promoted_fields:Object.keys(confirmed[0]||{})}));
await tool('conversation_add_message',{...common,input:'Approve CIVIC nationality v2 in authored validation fixture',output:'Promoted approved scoped rule with immutable artifact '+hash+'.',reasoning:'The test rule requires explicit current citizenship and excludes pending or renounced status.'});
const fs=await import('node:fs/promises');await fs.mkdir('public',{recursive:true});await fs.writeFile('public/index.html','<h1>Cotext private approval calibration</h1>');
