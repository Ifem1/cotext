import fs from 'node:fs/promises';import path from 'node:path';
import {canonical,digest,registryOf,validatePolicy} from './domain.mjs';
import {envelope} from './store.mjs';
/** Strong comparator with shared durable directory, immutable revision history, and strict readback.
 * Equal logic and model; no artificial stale file or missing audit history.
 */
export class FileStore{
 constructor(root){this.root=root}
 async dirs(){await fs.mkdir(path.join(this.root,'records'),{recursive:true});await fs.mkdir(path.join(this.root,'policies'),{recursive:true})}
 async lookup(kind,id){await this.dirs();let trace=kind+'-'+id;try{const row=JSON.parse(await fs.readFile(path.join(this.root,'records',trace+'.json'),'utf8'));if(row.kind!==kind||row.requestId!==id||digest(row.body)!==row.bodyHash)throw Error('Tampered file record');return {trace,agent:'file:'+kind,envelope:row,messageCount:1}}catch(e){if(e.code!=='ENOENT')throw e;return {trace,agent:'file:'+kind,envelope:null}}}
 async append(kind,id,body,{fresh=false}={}){
  const existing=await this.lookup(kind,id),record=envelope(kind,id,body);if(existing.envelope){if(existing.envelope.bodyHash!==record.bodyHash)throw Error('Conflicting file record');return existing}if(!fresh)return {...existing,pending:true};
  const name=path.join(this.root,'records',existing.trace+'.json');
  // write to temp and link atomically; duplicate IDs read and compare winner.
  const temp=name+'.'+process.pid+'.'+Math.random().toString(16).slice(2)+'.tmp';
  try{await fs.writeFile(temp,canonical(record),{flag:'wx'});try{await fs.link(temp,name)}catch(e){if(e.code!=='EEXIST')throw e}}finally{await fs.unlink(temp).catch(()=>{})}
  const found=await this.lookup(kind,id);if(found.envelope?.bodyHash!==record.bodyHash)throw Error('Conflicting file record');return found;
 }
 async registry(){await this.dirs();const files=await fs.readdir(path.join(this.root,'policies'));let rows=[];for(const name of files.filter(x=>x.endsWith('.json'))){const p=JSON.parse(await fs.readFile(path.join(this.root,'policies',name),'utf8'));rows.push(validatePolicy(p,name.slice(0,-5)))}return registryOf(rows)}
 async approve(raw,{expectedVersion,fresh=false,requestId}={}){
  const p=validatePolicy(raw),prior=(await this.registry()).current.find(x=>x.id===p.id);
  if(prior?.hash===p.hash)return {policy:p,replayed:true};
  if(!fresh||(prior?.version??0)!==expectedVersion||p.version!==expectedVersion+1||p.previousHash!==(prior?.hash??null)||prior&&(prior.project!==p.project||prior.workflow!==p.workflow))throw Error('Invalid policy approval');
  const {hash,...rawPolicy}=p;const f=path.join(this.root,'policies',hash+'.json');try{await fs.writeFile(f,canonical(rawPolicy),{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  const next=await this.registry();if(!next.policies.some(x=>x.hash===hash))throw Error('Policy unverified');
  const r=await this.append('review',requestId,{policy:p,authoredFixture:true,confirmedPromotion:true},{fresh:true});return {policy:p,trace:r.trace,confirmed:true};
 }
 async listAuditRecords(){await this.dirs();const files=await fs.readdir(path.join(this.root,'records'));let decisions=[];for(const name of files.filter(x=>x.startsWith('audit-')&&x.endsWith('.json'))){const requestId=name.slice(6,-5),r=await this.lookup('audit',requestId);if(!r.envelope)throw Error('Missing audit record');decisions.push({...r.envelope.body,trace:{...r.envelope.body.trace,audit:r.trace}})}return {decisions,complete:true,examinedConversations:files.length}}
}
