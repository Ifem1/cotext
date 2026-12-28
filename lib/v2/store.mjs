import {Meko} from '../meko.mjs';
import {canonical,digest,validatePolicy,registryOf,idSeed} from './domain.mjs';
const agents={source:'cotext-v2:source',verify:'cotext-v2:verifier',audit:'cotext-v2:auditor',review:'cotext-v2:reviewer','decision-review':'cotext-v2:decision-reviewer',impact:'cotext-v2:impact'};
export const AGENTS=Object.freeze(agents);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function decodeOutput(value){
 let v=value;for(let i=0;i<2&&typeof v==='string';i++){try{v=JSON.parse(v)}catch{return null}}
 return v&&typeof v==='object'?v:null;
}
function verifyEnvelope(e,kind,requestId){
 if(!e||e.schema!=='cotext-record-v2'||e.kind!==kind||e.requestId!==requestId||typeof e.bodyHash!=='string'||digest(e.body)!==e.bodyHash)throw Error('Invalid or tampered native record');
 return e;
}
export function envelope(kind,requestId,body){return {schema:'cotext-record-v2',kind,requestId,bodyHash:digest(body),body}}
export class NativeStore {
 constructor(meko,{readAttempts=5,readDelay=500}={}){this.meko=meko;this.readAttempts=readAttempts;this.readDelay=readDelay}
 static async connect(config,options){return new NativeStore(await new Meko(config).connect(),options)}
 async session(kind,requestId){if(!agents[kind])throw Error('Invalid stage');return this.meko.session(agents[kind],'Cotext V2 '+kind,'cotext-v2-'+kind+'-'+requestId)}
 async lookup(kind,requestId,{attempts=this.readAttempts}={}){
  const c=await this.session(kind,requestId);
  for(let n=0;n<attempts;n++){
   try{const v=await this.meko.tool('conversation_get',{...c,include_messages:true,limit:10});
     const msgs=v.messages??v.conversation?.messages??[];if(!Array.isArray(msgs))throw Error('Bad message list');
     const matched=msgs.map(m=>decodeOutput(m.output)).filter(x=>x?.schema==='cotext-record-v2'&&x.kind===kind&&x.requestId===requestId);
     if(matched.length){const rows=matched.map(x=>verifyEnvelope(x,kind,requestId));if(rows.some(x=>x.bodyHash!==rows[0].bodyHash)||rows.length!==1)throw Error('Conflicting native record');return {trace:c.conversation_id,agent:c.agent_id,envelope:rows[0],messageCount:msgs.length};}
   }catch(err){if(/tampered|Conflicting/.test(String(err.message)))throw err;}
   if(n+1<attempts)await sleep(this.readDelay*(n+1));
  }return {trace:c.conversation_id,agent:c.agent_id,envelope:null};
 }
 /** Explicitly first dispatch only; deterministic Meko seed protects the native turn.
  * A caller with an unknown write must use recover/lookup, not this method again.
  */
 async append(kind,requestId,body,{fresh=false}={}){
  const desired=envelope(kind,requestId,body),existing=await this.lookup(kind,requestId,{attempts:1});
  if(existing.envelope){if(existing.envelope.bodyHash!==desired.bodyHash)throw Error('Request ID binds different '+kind+' body');return existing;}
  if(!fresh)return {...existing,pending:true};
  const c={agent_id:existing.agent,conversation_id:existing.trace};
  try{await this.meko.event(c,'Cotext V2 '+kind+' '+requestId,desired,'Explicitly scoped '+kind+' record; '+desired.bodyHash,idSeed('cotext-v2:'+kind+':'+requestId));}
  catch{ // Still attempt a bounded read. Never dispatch a second write.
  }
  const confirmed=await this.lookup(kind,requestId);
  if(!confirmed.envelope)return {...confirmed,pending:true};
  if(confirmed.envelope.bodyHash!==desired.bodyHash)throw Error('Native body does not match submitted record');return confirmed;
 }
 async registry(){
  const c=await this.session('review','registry-read');
  const rows=[];let page=1;
  while(page<=5){const x=await this.meko.tool('memory_get_all',{...c,promoted:true,page,page_size:100});if(!Array.isArray(x.promoted_memories)||!Number.isInteger(x.total_pages))throw Error('Invalid promoted registry page');rows.push(...x.promoted_memories);if(page>=x.total_pages)break;page++;if(page>5)throw Error('Registry too large; incomplete read');}
  const seen=new Set(),policies=[];
  for(const row of rows){const serialized=JSON.stringify(row.data);if(!serialized?.includes('COTEXT-V2-POLICY'))continue;
   const hashes=[...new Set(serialized.match(/[a-f0-9]{64}/g)||[])];for(const h of hashes){if(seen.has(h))continue;seen.add(h);
    const a=await this.meko.tool('artifact_get',{...c,content_hash:h});if(typeof a.content_base64!=='string'||a.content_base64.length>30000)throw Error('Policy artifact unavailable');
    let p=JSON.parse(Buffer.from(a.content_base64,'base64').toString('utf8'));policies.push(validatePolicy(p,h));}}
  return registryOf(policies)
 }
 /** Authored experiment policy approval. The actual UI must obtain explicit authorization
  * before calling this method; the experiment pack is isolated and contains synthetic facts only.
  */
 async approve(raw,{expectedVersion,requestId,fresh=false}){
  const p=validatePolicy(raw),snapshot=await this.registry(),prior=snapshot.current.find(x=>x.id===p.id);
  if(prior?.hash===p.hash)return {policy:p,replayed:true};
  if((prior?.version??0)!==expectedVersion||p.version!==expectedVersion+1||p.previousHash!==(prior?.hash??null))throw Error('Policy changed; refresh before approving');
  if(prior&&(prior.project!==p.project||prior.workflow!==p.workflow))throw Error('Policy scope cannot be modified in a revision');
  if(!fresh)return {pending:true,policy:p};
  const c=await this.session('review',requestId),rawBytes=Buffer.from(canonical(rawPolicy(p)));
  const art=await this.meko.tool('artifact_put',{...c,filename:p.id+'-v'+p.version+'.json',content_base64:rawBytes.toString('base64'),content_type:'application/json'});
  if(art.content_hash!==p.hash)throw Error('Native policy hash mismatch');
  const marker='COTEXT-V2-POLICY '+p.id+' v'+p.version+' '+p.status.toUpperCase()+' Scope '+p.project+' '+p.workflow+' digest '+p.hash+' Rule: '+p.rule;
  await this.meko.tool('memory_add',{...c,text:marker,metadata:JSON.stringify({kind:'cotext-v2-policy',id:p.id,version:p.version,hash:p.hash})});
  const list=await this.meko.tool('memory_get_all',{...c,page:1,page_size:100});const member=(list.memories||[]).find(r=>JSON.stringify(r.data).includes(p.hash)&&JSON.stringify(r.data).includes('COTEXT-V2-POLICY'));
  if(!member?.id)throw Error('Approval candidate not found; investigate before retrying');
  await this.meko.tool('memory_promote',{...c,memory_ids:[member.id]});
  const now=await this.registry();if(!now.policies.some(x=>x.hash===p.hash))throw Error('Policy promotion not verified');
  const result=await this.append('review',requestId,{policy:p,authoredFixture:true,reviewAction:p.status,confirmedPromotion:true},{fresh:true});
  return {policy:p,trace:result.trace,confirmed:!!result.envelope};
 }
 async listAuditRecords(){
  const c=await this.session('impact','inventory-read');let offset=0,rows=[],complete=false;
  while(offset<500){const v=await this.meko.tool('conversation_list',{...c,limit:50,offset});const page=v.conversations??v.results??v.items;if(!Array.isArray(page))throw Error('Conversation inventory format unavailable');
   rows.push(...page);if(page.length<50){complete=true;break}offset+=50;}
  if(!complete)throw Error('Audit inventory exceeds bounded window; do not claim complete impact');
  const candidates=rows.filter(r=>r.agent_id===agents.audit&&String(r.title||'').startsWith('Cotext V2 audit'));
  const decisions=[];
  for(const row of candidates){const trace=row.id??row.conversation_id;if(!trace)throw Error('Missing audit conversation id');const v=await this.meko.tool('conversation_get',{agent_id:agents.audit,conversation_id:trace,include_messages:true,limit:10});const msgs=v.messages??v.conversation?.messages;
    if(!Array.isArray(msgs))throw Error('Audit message inventory unavailable');for(const msg of msgs){const e=decodeOutput(msg.output);if(e?.schema!=='cotext-record-v2'||e.kind!=='audit')continue;verifyEnvelope(e,'audit',e.requestId);decisions.push({...e.body,trace:{...e.body.trace,audit:trace}});}}
  return {decisions,complete,examinedConversations:rows.length};
 }
}
function rawPolicy(p){const {hash,...r}=p;return r}
