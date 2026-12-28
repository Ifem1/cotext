import {createHash,randomUUID} from 'node:crypto';
/** Canonical JSON for content identity; no caller-controlled digest is trusted. */
export function canonical(value) {
 if(value===null || typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Nonfinite number');return JSON.stringify(value);}
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 throw Error('Unsupported value');
}
export const digest=v=>createHash('sha256').update(canonical(v)).digest('hex');
export const uuid=()=>randomUUID();
export const isUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
export const idSeed=s=>{let h=createHash('sha256').update(s).digest('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32)};
const text=(v,max,min=1)=>{if(typeof v!=='string'||v.trim().length<min||v.length>max)throw Error('Invalid bounded text');return v.normalize('NFC').trim()};
const ident=v=>{let s=text(v,80);if(!/^[A-Za-z0-9_:-]+$/.test(s))throw Error('Invalid identifier');return s};
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const allowedStatuses=new Set(['approved','revoked']);
export function normalizePolicy(raw){
 const p={id:ident(raw.id),project:ident(raw.project),workflow:ident(raw.workflow),version:raw.version,status:raw.status,rule:text(raw.rule,1600,5),source:text(raw.source,1000,5),previousHash:raw.previousHash??null};
 if(!Number.isSafeInteger(p.version)||p.version<1||!allowedStatuses.has(p.status)||(p.version===1?p.previousHash!==null:!hex(p.previousHash)))throw Error('Bad policy revision');
 return p;
}
export function validatePolicy(p,expectedHash){let n=normalizePolicy(p);const hash=digest(n);if(expectedHash&&hash!==expectedHash)throw Error('Policy hash mismatch');return {...n,hash}}
/** Every lineage must retain v1..vN, consistent scope, and verified predecessor digest. */
export function registryOf(rawPolicies){
 const versions=new Map();
 for(const p0 of rawPolicies){const p=validatePolicy(p0,p0.hash);let rows=versions.get(p.id)||[];const same=rows.find(r=>r.version===p.version);
   if(same && same.hash!==p.hash)throw Error('Conflicting revision '+p.id);if(!same)rows.push(p);versions.set(p.id,rows)}
 const all=[],current=[];
 for(const [id,rows] of versions){
  rows.sort((a,b)=>a.version-b.version);for(let i=0;i<rows.length;i++){const P=rows[i],prev=rows[i-1];if(P.version!==i+1||P.previousHash!==(prev?.hash??null)||P.project!==rows[0].project||P.workflow!==rows[0].workflow)throw Error('Invalid policy lineage '+id)}
  all.push(...rows);current.push(rows.at(-1));
 }
 return {policies:all,current};
}
export function applicable(registry,input){
 // Scope is a deliberate, exact route. No category provided by caller can change this.
 const matches=registry.current.filter(p=>p.project===input.project&&p.workflow===input.workflow);
 if(matches.length!==1)return {policy:null,reason:matches.length?'Conflicting policies in scope':'No approved rule in this workflow scope'};
 const p=matches[0];
 if(p.status!=='approved')return {policy:null,reason:'Rule withdrawn; human review required',withdrawn:{id:p.id,version:p.version,hash:p.hash}};
 return {policy:p,reason:'Current reviewed policy exactly matches project and workflow'};
}
export function normalizeCase(raw){
 return {id:ident(raw.id),project:ident(raw.project),workflow:ident(raw.workflow),channel:ident(raw.channel),source:text(raw.source,4000,5),claim:text(raw.claim,1800,3),question:text(raw.question,500,5)};
}
const words=s=>s.toLowerCase().replace(/[’']/g,"'").trim();
const nums=s=>[...s.matchAll(/(?:\$|₦|€|£)?\s?\d+(?:[,.]\d+)*(?:\s?(?:million|billion|thousand|[kmb]|%))?/gi)].map(x=>x[0].replace(/\s/g,'').toLowerCase());
/** Conservative evidence checker. These signals come from original text, not user category.
 * This is not a universal fact-verifier. Unsupported patterns and ambiguity go to REVIEW.
 */
export function classifyEvidence(input){
 const s=words(input.source),c=words(input.claim),q=words(input.question);const sn=nums(s),cn=nums(c);
 const unconfirmedOutcome=/\bno (?:realized|realised|actual) (?:savings|results|outcomes) (?:were|was|are) (?:confirmed|verified|reported)\b|\b(?:realized|realised|actual) (?:savings|results|outcomes) (?:were|was|are) not (?:confirmed|verified|reported)\b/.test(s);
 const targetOnly=/\b(target(?:ed|ing|s)?|project(?:ed|ion)|forecast|aim(?:ed|s)?|goal|anticipated|planned|estimated|budgeted)\b/.test(s)&&(unconfirmedOutcome||!/\b(actual(?:ly)? (?:realized|achieved|saved|delivered)|realized (?:savings|results)|confirmed (?:actual|realized)|achieved|saved|realised)\b/.test(s));
 const outcomeClaim=/\b(delivered|achieved|saved|realized|realised|generated|reduced|increased|secured)\b/.test(c)&&!/\b(target(?:ed|ing|s)?|forecast|projected|aim(?:ed|s)?|goal|estimated|planned)\b/.test(c);
 const uncertain=unconfirmedOutcome||/\b(unconfirmed|unknown|unclear|not verified|not stated|unavailable|conflicting|pending|unresolved|could not confirm|not yet confirmed)\b/.test(s);
 const numberMissing=cn.some(n=>!sn.includes(n));
 const onlySupportedRole=/\b(participated|contributed|supported|assisted|member of|worked (?:with|on))\b/.test(s)&&!/\b(led|managed|directed|oversaw|owned|supervised|headed)\b/.test(s);
 const explicitOtherOwner=/\b(?:director|manager|supervisor|team lead|project lead) (?:remained|was|is) accountable for the team\b/.test(s)&&/\b(?:candidate|employee) (?:coordinated|represented|assisted|supported)\b/.test(s);
 const ownershipClaim=/\b(led|managed|directed|oversaw|owned|supervised|headed|solely)\b/.test(c);
 const signals=[];
 if(targetOnly&&outcomeClaim)signals.push({kind:'target-as-result',severity:'reject',reason:'The source describes a target, not a confirmed realized outcome.'});
 if((onlySupportedRole||explicitOtherOwner)&&ownershipClaim)signals.push({kind:'role-overstatement',severity:'reject',reason:'The source supports participation, not ownership or leadership.'});
 if(numberMissing)signals.push({kind:'number-not-verbatim',severity:'review',reason:'A number in the claim is not an exact source quantity; verify units or supporting evidence.'});
 if(uncertain)signals.push({kind:'uncertain-source',severity:'review',reason:'The source signals uncertainty or incomplete confirmation.'});
 if(!signals.length)signals.push({kind:'needs-model-check',severity:'none',reason:'No supported deterministic contradiction detected; this alone does not establish support.'});
 return {category:signals.find(x=>x.severity==='reject')?.kind||signals.find(x=>x.severity==='review')?.kind||'unclassified',signals,sourceHash:digest(input.source),claimHash:digest(input.claim),questionHash:digest(input.question)};
}
/** Protect the question and target (claim): source and question cannot be swapped while reusing decision identity. */
export function evaluationIdentity(input,policy,model){
 return digest({schema:'cotext-evaluation-v2',input:normalizeCase(input),policy:policy?{id:policy.id,version:policy.version,hash:policy.hash}:null,model:{id:text(model.id,150),version:text(model.version,150)}});
}
export function validateProposal(raw,input){
 const allowed=['SUPPORTED','UNSUPPORTED','REVIEW'];const label=typeof raw?.label==='string'?raw.label.toUpperCase():'REVIEW';
 const quote=typeof raw?.quote==='string'?raw.quote.trim():'';
 const validQuote=quote.length>=4&&quote.length<=600&&input.source.includes(quote);
 const wellFormed=allowed.includes(label)&&typeof raw?.reason==='string'&&raw.reason.trim().length>=4&&raw.reason.length<=900;
 return {label:wellFormed&&validQuote?label:'REVIEW',rawLabel:allowed.includes(label)?label:'INVALID',quote:validQuote?quote:null,reason:wellFormed?raw.reason.trim():'Malformed model response',validQuote,wellFormed};
}
export function disposition(input,classification,authorized,rawProposal){
 if(!authorized.policy)return {proposal:'SKIPPED',disposition:'REVIEW',reason:authorized.reason,quote:null,reviewStatus:'PENDING_HUMAN_REVIEW'};
 const proposal=validateProposal(rawProposal,input);const reject=classification.signals.find(x=>x.severity==='reject');
 if(reject)return {proposal:proposal.rawLabel,disposition:'UNSUPPORTED',reason:reject.reason,quote:proposal.quote,reviewStatus:'PENDING_HUMAN_REVIEW'};
 if(!proposal.wellFormed||!proposal.validQuote)return {proposal:proposal.rawLabel,disposition:'REVIEW',reason:'Proposal did not provide an exact source quotation and valid decision.',quote:proposal.quote,reviewStatus:'PENDING_HUMAN_REVIEW'};
 if(classification.signals.some(x=>x.severity==='review')&&proposal.label==='SUPPORTED')return {proposal:proposal.label,disposition:'REVIEW',reason:'Source uncertainty or quantity mismatch requires review instead of automatic acceptance.',quote:proposal.quote,reviewStatus:'PENDING_HUMAN_REVIEW'};
 return {proposal:proposal.label,disposition:proposal.label,reason:proposal.reason,quote:proposal.quote,reviewStatus:'PENDING_HUMAN_REVIEW'};
}
/** Affected means candidate for review, not retrospectively incorrect. */
export function impactFor(completeDecisions,rule,latest){
 if(rule.id!==latest.id||rule.version>=latest.version)throw Error('Invalid policy transition');
 const affected=[];
 for(const d of completeDecisions){if(d.policy?.id!==rule.id||d.policy?.hash!==rule.hash)continue;affected.push({decisionId:d.id,evaluationId:d.evaluationId,project:d.project,channel:d.channel,reason:'Decision used '+rule.id+' v'+rule.version+'; latest is v'+latest.version+' '+latest.status,status:'PENDING_REVIEW'});}
 return {ruleId:rule.id,oldVersion:rule.version,newVersion:latest.version,oldHash:rule.hash,newHash:latest.hash,examined:completeDecisions.length,affected,status:'REVIEW_CANDIDATES',note:'Historical decisions are not modified or automatically deemed incorrect.'};
}
