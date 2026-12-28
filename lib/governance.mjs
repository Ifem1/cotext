import {createHash} from 'node:crypto';
export const RULE_ID='COTEXT-CIVIC-NAT';
export const agents=['cotext:annotator-1','cotext:annotator-2','cotext:annotator-3'];
export const exceptions=['pending-naturalization','citizenship-renounced','uncertain-evidence'];
export const hashOf=(b)=>createHash('sha256').update(b).digest('hex');
export function policyFromBytes(bytes,hash){
 if(hashOf(bytes)!==hash)throw new Error('Artifact digest mismatch');
 const p=JSON.parse(bytes.toString('utf8'));
 if(p.id!==RULE_ID||!Number.isInteger(p.version)||p.version<1||!['approved','revoked'].includes(p.status)||!['CIVIC','ARCHIVE','TRAVEL'].includes(p.project)||!['nationality','birthplace','employer'].includes(p.relation)||typeof p.rule!=='string'||p.rule.length<5||p.rule.length>600||!Array.isArray(p.exceptions)||p.exceptions.some(x=>!exceptions.includes(x)))throw new Error('Invalid policy artifact');
 return {...p,hash};
}
export function chooseCurrent(records){
 if(!records.length)return null;
 const sorted=[...records].sort((a,b)=>b.version-a.version);
 if(sorted.some(p=>p.version===sorted[0].version&&p.hash!==sorted[0].hash))throw new Error('Conflicting current policy versions; review required');
 return sorted[0];
}
export function gate(policy,input){
 if(!policy)return {decision:'HOLD',reason:'No reviewer-approved guidance found',applied:false};
 if(policy.status!=='approved')return {decision:'HOLD',reason:'Reviewer revoked this guidance; human review required',applied:false};
 if(policy.project!==input.project||policy.relation!==input.relation)return {decision:'HOLD',reason:'Guidance belongs to a different project or relation',applied:false};
 if(policy.exceptions.includes(input.category))return {decision:'HOLD',reason:'This case matches an explicit exception',applied:false};
 return {decision:'USE_GUIDANCE',reason:'Current reviewed guidance matches project, relation and exception checks',applied:true};
}
export function safeCase(raw){
 if(!raw||typeof raw!=='object')throw new Error('Invalid case');
 const {project,relation,category,passage,agent}=raw;
 if(!['CIVIC','ARCHIVE','TRAVEL'].includes(project)||!['nationality','birthplace','employer'].includes(relation)||!['explicit-current','birthplace-only','completed-naturalization','residence-only',...exceptions].includes(category)||typeof passage!=='string'||passage.trim().length<4||passage.length>900||!agents.includes(agent))throw new Error('Invalid case fields');
 return {project,relation,category,passage:passage.trim(),agent};
}

export function reportFrom(v,trace){for(const msg of v.messages||v.conversation?.messages||[]){let d=msg.output;for(let i=0;i<2&&typeof d==='string';i++){try{d=JSON.parse(d)}catch{break}}if(d?.trace===trace&&d.kind==='context authorization, not model label')return d;}return null;}
