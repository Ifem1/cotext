import {hashOf,policyFromBytes,chooseCurrent,RULE_ID} from './governance.mjs';
export class Meko {
 constructor({token=process.env.MEKO_MCP_TOKEN,datapack=process.env.MEKO_DATAPACK_ID}={}){
  if(!token||!datapack)throw Error('Meko connection unavailable');this.token=token;this.datapack=datapack;this.seedIdempotent=true;this.id=0;this.sid=null;
 }
 async rpc(method,params,notice=false){
  const headers={'authorization':'Bearer '+this.token,'user-agent':'cotext/0.1','content-type':'application/json','accept':'application/json, text/event-stream'};
  if(this.sid)headers['mcp-session-id']=this.sid;
  const body={jsonrpc:'2.0',method,params};if(!notice)body.id=++this.id;
  const res=await fetch('https://mcp.mekodata.ai/mcp',{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  this.sid=res.headers.get('mcp-session-id')||this.sid;
  if(!res.ok)throw Error('Meko service returned '+res.status);
  if(notice)return null;
  const text=await res.text();const line=text.split('\n').filter(l=>l.startsWith('data: ')).at(-1);
  const result=JSON.parse(line?line.slice(6):text);if(result.error)throw Error('Meko protocol rejected request');return result.result;
 }
 async connect(){await this.rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'cotext',version:'0.1.0'}});await this.rpc('notifications/initialized',{},true);return this;}
 async tool(name,args){const r=await this.rpc('tools/call',{name,arguments:{...args,datapack_id:this.datapack}});if(r.isError)throw Error('Meko operation rejected');const c=r.content?.filter(x=>x.type==='text').map(x=>{try{return JSON.parse(x.text)}catch{return x.text}});const v=r.structuredContent||(c?.length===1?c[0]:c);if(!v||v.error)throw Error('Meko operation unavailable');return v;}
 async session(agent,title,session_id){const c=await this.tool('conversation_create',{agent_id:agent,title,session_id});if(!c.id)throw Error('Meko conversation missing');return {agent_id:agent,conversation_id:c.id};}
 async readArtifact(hash,c){const a=await this.tool('artifact_get',{...c,content_hash:hash});if(typeof a.content_base64!=='string'||a.content_base64.length>20000)throw Error('Policy artifact unavailable');return policyFromBytes(Buffer.from(a.content_base64,'base64'),hash);}
 async registry(c){let page=1,rows=[];while(page<=5){let p=await this.tool('memory_get_all',{...c,promoted:true,page,page_size:100});rows.push(...(p.promoted_memories||[]));if(page>=p.total_pages)break;page++;if(page>5)throw Error('Registry too large; review required');}
 const unique=new Map();for(const row of rows){const data=JSON.stringify(row.data);if(!data.includes(RULE_ID))continue;for(const hash of new Set(data.match(/[a-f0-9]{64}/g)||[])){if(unique.has(hash))continue;const policy=await this.readArtifact(hash,c);unique.set(hash,{...policy,promotionId:row.id,sourceConversation:row.conversation_id});}}
 const versions=[...unique.values()].sort((a,b)=>b.version-a.version);return {active:chooseCurrent(versions),versions};}
 async approve(c,policy){const raw=Buffer.from(JSON.stringify(policy));const hash=hashOf(raw);const art=await this.tool('artifact_put',{...c,filename:policy.id+'-v'+policy.version+'.json',content_base64:raw.toString('base64'),content_type:'application/json'});if(art.content_hash!==hash)throw Error('Artifact returned mismatched digest');
 await this.tool('memory_add',{...c,text:policy.id+' v'+policy.version+' '+policy.status.toUpperCase()+'. Project '+policy.project+', relation '+policy.relation+'. Immutable artifact SHA256 '+hash,metadata:JSON.stringify({rule_id:policy.id,version:policy.version,status:policy.status,artifact_hash:hash})});
 const list=await this.tool('memory_get_all',{...c,page_size:100});const id=(list.memories||[]).find(r=>JSON.stringify(r.data).includes(hash))?.id;if(!id)throw Error('Approval candidate not found; inspect Meko before retrying');
 await this.tool('memory_promote',{...c,memory_ids:[id]});
 const registry=await this.registry(c);if(registry.active?.hash!==hash)throw Error('New version not confirmed; do not retry blindly');return registry;
 }
 async event(c,input,output,reason,seed){return this.tool('conversation_add_message',{...c,input,output:JSON.stringify(output),reasoning:reason,...(seed?{seed}:{})});}
}
