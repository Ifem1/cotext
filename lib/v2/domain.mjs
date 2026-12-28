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
export function classifyEvidenceLegacy(input){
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
// Revision 3: evaluate the *specific* claimed amount and role, not the mere
// presence of a target or leadership word somewhere in the passage.
const targetCue=/\b(target(?:ed|ing|s)?|project(?:ed|ion)|forecast(?:ed)?|aim(?:ed|s)?|goal|anticipated|planned|estimated|budgeted|ceiling)\b/;
const resultCue=/\b(delivered|achieved|saved|realized|realised|generated|reduced|increased|secured|confirmed|verified|actual)\b/;
const negativeCue=/\b(?:not|never|no|unconfirmed|unverified|without)\b/;
const ownCue=/\b(led|managed|directed|oversaw|owned|supervised|headed|solely)\b/;
const supportCue=/\b(participated|contributed|supported|assisted|represented|member of|worked (?:with|on)|coordinated)\b/;
const otherCue=/\b(?:director|manager|supervisor|team lead|project lead|finance head|colleague|another person)\b/;
const amountPattern=/(?:\b(?:USD|EUR|GBP|NGN)\s*|[$€£₦]\s*)?\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:million|billion|thousand|[kmb]\b|%))?/gi;
function quantities(value){return [...value.matchAll(amountPattern)].map(m=>{const raw=m[0].replace(/,/g,'').trim().toLowerCase();const pieces=raw.match(/^(usd|eur|gbp|ngn|[$€£₦])?\s*(\d+(?:\.\d+)?)\s*(million|billion|thousand|[kmb]|%)?$/);if(!pieces)return raw;let [,currency='',amount,unit='']=pieces;currency=({usd:'$',eur:'€',gbp:'£',ngn:'₦'})[currency]||currency;const factor=({million:1e6,m:1e6,billion:1e9,b:1e9,thousand:1e3,k:1e3})[unit]||1;return currency+String(Number(amount)*factor)+(unit==='%'?'%':'')})}
function clauses(value){return value.split(/(?:[;!?\n]+|\.\s+|\b(?:but|whereas|while)\b|\band\s+(?=(?:actually\s+)?(?:achieved|delivered|realized|realised|saved|reduced|increased|led|managed|directed|oversaw|owned|supervised|headed|targeted|planned|supported|assisted)\b))/i).map(x=>x.trim()).filter(Boolean)}
export const CLASSIFIER_VERSION='clause-evidence-v3';
export function classifyEvidence(input){
 const s=words(input.source),c=words(input.claim),prior=classifyEvidenceLegacy(input),parts=clauses(s),cn=quantities(c);
 const signals=prior.signals.filter(x=>!['target-as-result','role-overstatement','number-not-verbatim','needs-model-check'].includes(x.kind));
 const outcomeClaim=resultCue.test(c)&&!targetCue.test(c);
 if(outcomeClaim&&targetCue.test(s)){
  let rejected=false,ambiguous=false;
  for(const n of cn){
   const exact=parts.filter(part=>quantities(part).includes(n));
   if(!exact.length)continue;
   const targeted=exact.filter(part=>targetCue.test(part)),actual=exact.filter(part=>resultCue.test(part)&&!targetCue.test(part)&&!negativeCue.test(part));
   const mixed=exact.some(part=>targetCue.test(part)&&resultCue.test(part));
   if(targeted.length&&!actual.length&&!mixed)rejected=true;
   else if(mixed||targeted.length&&actual.length)ambiguous=true;
  }
  // If the claim is unquantified, a target-only source can still be contradicted;
  // if any confirmed/mixed outcome exists, avoid an overconfident rejection.
  if(!cn.length&&!parts.some(part=>resultCue.test(part)&&!negativeCue.test(part)))rejected=true;
  if(rejected)signals.push({kind:'target-as-result',severity:'reject',reason:'The exact claimed quantity is stated as a target, estimate or ceiling without confirmed realization.'});
  else if(ambiguous||!cn.length)signals.push({kind:'mixed-outcome-evidence',severity:'review',reason:'Target and outcome evidence overlap; confirm which figure and outcome the claim describes.',requiresReview:true});
 }
 const sourceQuantities=quantities(s);
 if(cn.some(n=>!sourceQuantities.includes(n)))signals.push({kind:'number-not-verbatim',severity:'review',reason:'A quantity or currency in the claim cannot be matched to the source; verify units and supporting evidence.'});
 if(ownCue.test(c)){
  const sourceSupport=parts.filter(part=>supportCue.test(part)),sourceOwnership=parts.filter(part=>ownCue.test(part));
  const otherOwner=parts.some(part=>otherCue.test(part)&&/\b(?:remained|was|is) accountable\b/.test(part))&&sourceSupport.length;
  if(otherOwner||sourceSupport.length&&!sourceOwnership.length)signals.push({kind:'role-overstatement',severity:'reject',reason:'The source supports participation, not the claimed ownership or leadership.'});
  else if(sourceSupport.length&&sourceOwnership.length||sourceOwnership.some(part=>otherCue.test(part)))signals.push({kind:'mixed-role-evidence',severity:'review',reason:'Multiple responsibilities or actors are described; verify who performed the specific claimed action.',requiresReview:true});
 }
 // Contradictory or incomplete figures cannot safely be resolved by a model alone.
 if((signals.some(x=>x.kind==='uncertain-source')&&sourceQuantities.length>1)||/\b(?:another (?:note|record|source) (?:says|shows|reports)|records? (?:disagree|conflict)|neither .{0,100} (?:is|are) available|cannot (?:yet )?be (?:determined|confirmed))\b/.test(s))signals.push({kind:'mixed-uncertain-evidence',severity:'review',reason:'Multiple quantities and uncertainty are present; confirm the specific evidence.',requiresReview:true});
 if(!signals.length)signals.push({kind:'needs-model-check',severity:'none',reason:'No deterministic contradiction was established; this alone does not establish support.'});
 return {...prior,category:signals.find(x=>x.severity==='reject')?.kind||signals.find(x=>x.severity==='review')?.kind||'unclassified',signals};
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
 if(classification.signals.some(x=>x.requiresReview===true))return {proposal:proposal.rawLabel,disposition:'REVIEW',reason:classification.signals.find(x=>x.requiresReview===true).reason,quote:proposal.quote,reviewStatus:'PENDING_HUMAN_REVIEW'};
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

/** Operational impact projection. Historical membership is conservative. Distinguish
 * a later recorded proposal from a reviewer resolution; never mutate old evidence. */
export function impactProgress(candidate,decisions,reviewActions=[]){
 const original=decisions.find(d=>d.evaluationId===candidate.evaluationId);
 if(!original)return {status:'REFERENCE_ONLY',reconsiderations:[]};
 const linked=decisions.filter(d=>d.reconsiders?.evaluationId===original.evaluationId&&d.reconsiders?.decisionId===original.id&&d.reconsiders?.policyHash===original.policy?.hash&&d.reconsiders?.auditTrace===original.trace?.audit&&d.reconsiders?.sourceHash===original.sourceHash&&d.reconsiders?.verifyHash===original.verifyHash&&d.causalIntegrity===true);
 const rows=linked.map(d=>{const status=d.disposition==='REVIEW'?'HUMAN_REVIEW_REQUIRED':d.disposition===original.disposition?'UNCHANGED_RECORDED_OUTCOME':'CHANGED_RECORDED_OUTCOME';const reviews=reviewActions.filter(a=>a.evaluationId===d.evaluationId&&a.originalAuditTrace===d.trace?.audit&&a.originalVerifyHash===d.verifyHash&&a.originalSourceHash===d.sourceHash&&a.confirmed===true);return {decisionId:d.id,evaluationId:d.evaluationId,status,changeMode:d.reconsiders.mode??'MULTIPLE_INPUTS_CHANGED',disposition:d.disposition,reviewActions:reviews.map(a=>({action:a.action,actorKind:a.actorKind,trace:a.trace,independentHumanValidation:false}))}});
 return {status:rows.length?'RECONSIDERATION_RECORDED':'POTENTIALLY_AFFECTED',reconsiderations:rows};
}
