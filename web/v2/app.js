"use strict";
const $=s=>document.querySelector(s);
const mode=document.body.dataset.mode;
const labels={overview:"Overview",decisions:"Document decisions",policies:"Policy library",impact:"Correction impact",reports:"Audit reports",sandbox:"Try a correction",controls:"Controlled experiments"};
let evidence={},supplemental=null,loadState="loading",selected="",query="",project="",statusFilter="",fixtures=[],busy=false,workflowResult=null,simulationVersion=1;
const asArray=x=>Array.isArray(x)?x:[];
const show=x=>x===undefined||x===null||x===""?"Not recorded":typeof x==="object"?JSON.stringify(x,null,2):String(x);
const esc=x=>show(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const policies=()=>asArray(evidence.policies);
const decisions=()=>asArray(evidence.decisions);
const impacts=()=>asArray(evidence.impacts);
const chip=(x)=>{const t=String(x??"Not recorded"),kind=/unsupported|rejected|withdrawn|invalid|failed/i.test(t)?"alert":/hold|pending|review|candidate/i.test(t)?"hold":/approved|active|confirmed|supported|passed|complete/i.test(t)?"good":"";return '<span class="badge '+kind+'">'+esc(t)+'</span>'};
const intro=(number,title,desc)=>'<header class="intro"><span class="eyebrow">'+number+' / CORRECTION WORKSPACE</span><h1>'+title+'</h1><p>'+desc+'</p></header>';
const empty=msg=>'<div class="empty">'+esc(msg)+'</div>';
const field=(label,value)=>'<div class="field"><strong>'+esc(label)+'</strong><p>'+esc(value)+'</p></div>';
const tech=(label,value)=>'<details class="details"><summary>'+esc(label)+'</summary><pre class="technical">'+esc(value)+'</pre></details>';
const cardMetric=(label,n,desc)=>'<div class="card"><span class="eyebrow">'+label+'</span><div class="metric">'+(loadState==="ready"&&n!==undefined?n:"—")+'</div><p>'+desc+'</p></div>';
function pageFromHash(){let raw=location.hash.slice(1);return raw.startsWith("decision/")?"decisions":Object.hasOwn(labels,raw)?raw:"overview"}
function render(){
 const p=pageFromHash();$("#breadcrumb").textContent=labels[p];document.querySelectorAll("nav a").forEach(a=>a.dataset.page===p?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
 if(location.hash.startsWith("#decision/")){try{selected=decodeURIComponent(location.hash.slice(10));query="";project="";statusFilter="";}catch{selected=""}}
 ({overview,decisions:decisionPage,policies:policyPage,impact:impactPage,reports,sandbox,controls:controlsPage})[p]();
}
function controlPanel(){
 if(!supplemental)return empty("Supplemental controlled experiments are unavailable; historical evidence remains available separately.");
 const rows=asArray(supplemental.decisions),actions=asArray(supplemental.reviewActions),affected=asArray(supplemental.impact?.affected);
 return '<div class="section-title"><h2>Controlled change experiments</h2></div><div class="callout"><strong>Separate native evidence · '+rows.length+' histories and '+actions.length+' test actions</strong><p>These records were created and recovered from Meko with deterministic controls, not fresh model inference or real human approvals. The original 32 histories are unchanged.</p><a href="/evidence/supplemental-v3.json" download>Download supplemental evidence ↓</a></div><div class="card"><h3>Impact status</h3><p>'+affected.length+' exact historical references to the old controlled policy. A reference alone is not an incorrect result.</p>'+affected.map(a=>'<p><strong>'+esc(a.decisionId.split('-')[0])+'</strong> · '+esc(a.status.replaceAll('_',' '))+' · '+asArray(a.reconsiderations).map(r=>esc(r.decisionId.split('-')[0])+' '+esc(r.status.replaceAll('_',' '))+(r.reviewActions.length?' (scripted review action recorded)':'')).join('; ')+'</p>').join('')+'</div><div class="list">'+rows.map(d=>{const reviews=actions.filter(a=>a.evaluationId===d.evaluationId);return '<article class="card"><div class="tagline">'+chip(d.disposition)+'</div><h3>'+esc(String(d.id).split('-')[0])+' · '+esc((d.reconsiders?.mode??(d.id.startsWith('X06')?'mixed factual evidence':'original')).replaceAll('_',' '))+'</h3>'+field("Proposed claim",d.claim)+field("Source",d.source)+field("Result",d.reason)+field("Policy version",d.policy?.version)+reviews.map(r=>'<div class="callout"><strong>'+esc(r.action.replaceAll('_',' '))+' · scripted test</strong><p>'+esc(r.reason)+'</p></div>').join('')+tech("Native evidence & lineage",{id:d.id,trace:d.trace,policy:d.policy?.hash,sourceHash:d.sourceHash,verifyHash:d.verifyHash,reconsiders:d.reconsiders??null,reviewActions:reviews})+'</article>'}).join('')+'</div>';
}
function controlsPage(){ $("#page").innerHTML=intro("07","Controlled experiments","See what really changed when one variable changed at a time. Test actions are not independent human approvals.")+controlPanel(); }
function overview(){
 let held=decisions().filter(d=>/unsupported|hold|rejected|pending|review/i.test(String(d.disposition??""))).length;
 $("#page").innerHTML='<section class="hero"><div><span class="eyebrow">AI CORRECTION GOVERNANCE</span><h1>Correct once.<br><em>Carry it forward.</em></h1><p>A resume agent turns a savings target into a result. A cover-letter agent repeats the mistake. Cotext carries approved corrections across document agents, then reveals which prior outputs need review when the facts change.</p><div class="hero-links"><a class="button" href="#decision/H01">Explain a real decision →</a><a class="button secondary" href="#impact">See affected outputs</a><a class="button secondary" href="#controls">Controlled experiments</a></div></div><div class="flow" aria-label="Correction governance workflow"><div class="flow-step"><span class="flow-num">01</span><div><strong>Source evidence</strong><small>Understand the original claim.</small></div></div><div class="flow-step"><span class="flow-num">02</span><div><strong>Reviewed guidance</strong><small>Apply the correct version and scope.</small></div></div><div class="flow-step"><span class="flow-num">03</span><div><strong>Accountable decision</strong><small>Preserve the reason and flag affected outputs.</small></div></div></div></section><div class="section-title"><h2>Workspace at a glance</h2><a href="#reports">View audit report →</a></div><div class="grid">'+cardMetric("Recorded decisions",Array.isArray(evidence.decisions)?decisions().length:undefined,"Rows available in the imported ledger.")+cardMetric("Policy revisions",Array.isArray(evidence.policies)?policies().length:undefined,"Records of versioned guidance.")+cardMetric("Affected outputs",Array.isArray(evidence.impacts)?impacts().reduce((n,x)=>n+asArray(x.affected).length,0):undefined,"Earlier records that need reconsideration.")+'</div><div class="section-title"><h2>Featured document decisions</h2><a href="#decisions">All decisions →</a></div><div class="list">'+(["H01","R01","H02"].map(id=>decisions().find(d=>d.id===id)).filter(Boolean).map(d=>'<article class="card list-entry"><div><div class="tagline">'+chip(d.disposition)+'</div><h3>'+esc(d.claim||d.question||d.id)+'</h3><p class="meta">'+esc(d.project)+' · '+esc(d.workflow)+'</p></div><a class="button secondary" href="#decision/'+encodeURIComponent(String(d.id))+'">View explanation</a></article>').join("")||empty("No decision rows are available from the imported evidence."))+'</div>';
}
function filterOptions(values,chosen,all){return '<option value="">'+all+'</option>'+[...new Set(values.filter(v=>v!=null&&v!=="").map(String))].sort().map(v=>'<option value="'+esc(v)+'"'+(chosen===v?" selected":"")+'>'+esc(v)+'</option>').join("")}
function decisionPage(){
 $("#page").innerHTML=intro("02","Document decisions","Inspect the source, model proposal, recorded disposition and policy version. A guidance authorization is not proof that the factual claim is true.")+'<div class="filters"><label>Find a decision<input id="search" type="search" value="'+(query?esc(query):"")+'" placeholder="Search claim, question, or ID"></label><label>Project<select id="project">'+filterOptions(decisions().map(d=>d.project),project,"All projects")+'</select></label><label>Disposition<select id="disposition">'+filterOptions(decisions().map(d=>d.disposition),statusFilter,"All dispositions")+'</select></label></div><p id="match-count" class="meta"></p><div class="split"><div id="decision-list" class="decision-list" aria-label="Matching decisions"></div><article class="card detail" id="decision-detail" aria-label="Decision explanation"></article></div>';
 $("#search").addEventListener("input",e=>{query=e.target.value;updateDecisionList()});$("#project").addEventListener("change",e=>{project=e.target.value;updateDecisionList()});$("#disposition").addEventListener("change",e=>{statusFilter=e.target.value;updateDecisionList()});updateDecisionList();
}
function updateDecisionList(){
 let rows=decisions().filter(d=>(!project||String(d.project)===project)&&(!statusFilter||String(d.disposition)===statusFilter)&&(!query||[d.id,d.claim,d.question,d.source,d.workflow,d.channel].map(show).join(" ").toLowerCase().includes(query.toLowerCase())));
 $("#match-count").textContent=rows.length+" of "+decisions().length+" recorded decisions";
 if(!rows.some(r=>String(r.id)===selected))selected=rows.length?String(rows[0].id):"";
 $("#decision-list").innerHTML=rows.map(d=>'<button class="decision-button" data-id="'+esc(d.id)+'" aria-pressed="'+(String(d.id)===selected)+'"><small>'+esc(d.id)+' · '+esc(d.channel||d.workflow)+'</small><strong>'+esc(d.claim||d.question||d.id)+'</strong>'+chip(d.disposition)+'</button>').join("")||empty("No matching decisions. Try a different search or filter.");
 document.querySelectorAll(".decision-button").forEach(b=>b.addEventListener("click",()=>{selected=b.dataset.id;document.querySelectorAll(".decision-button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.id===selected)));renderDetail();if(matchMedia("(max-width: 1000px)").matches) $("#decision-detail").scrollIntoView({block:"start",behavior:"auto"})}));renderDetail()
}
function renderDetail(){
 let d=decisions().find(d=>String(d.id)===selected);if(!d){$("#decision-detail").innerHTML=empty("Select a recorded decision to read its explanation.");return}
 let rule=policies().find(p=>p.id===d.policy?.id&&String(p.version)===String(d.policy?.version));
 $("#decision-detail").innerHTML='<div class="tagline">'+chip(d.disposition)+chip(d.status)+'</div><h2>'+esc(d.claim||d.question||d.id)+'</h2><p class="meta">'+esc(d.id)+' · '+esc(d.channel)+' · '+esc(d.project)+' / '+esc(d.workflow)+'</p>'+field("Why this disposition?",d.reason)+'<div class="field"><strong>Source evidence</strong><div class="source">'+esc(d.source)+'</div></div>'+field("Exact question / requested target",d.question)+field("Model proposal (not final approval)",d.proposal)+field("Recorded governance disposition (not human approval)",d.disposition)+field("Applied correction",rule?.rule??d.policy?.rule)+field("What happens next?",d.reviewStatus==="PENDING_HUMAN_REVIEW"?"A reviewer still needs to verify this decision. No final human approval is recorded.":d.reviewStatus)+field("Exact quoted source",d.quote)+tech("Review metadata and test details",{humanReviewStatus:d.reviewStatus,referenceExpectation:d.expected,evaluationSplit:d.split,policyVersion:d.policy?.version,policyScope:rule?`${rule.project} / ${rule.workflow}`:d.project})+(d.reconsiders?'<div class="callout"><p><strong>Linked reconsideration</strong></p><p>New linked proposal. The source, claim, and policy can change independently; this historical example changed several inputs. The original decision is unchanged.</p><a class="button secondary" href="#decision/'+encodeURIComponent(d.reconsiders.decisionId)+'">Inspect original '+esc(d.reconsiders.decisionId)+'</a></div>':"")+tech("Technical evidence & trace identifiers",{policy:d.policy??null,trace:d.trace??null,model:d.model??null,status:d.status??null});
}
function policyPage(){
 $("#page").innerHTML=intro("03","Policy library","Reviewed guidance is versioned and scoped to the relevant project and workflow. Withdrawn or replaced records remain visible.")+'<div class="grid two">'+(policies().map(p=>'<article class="card"><div class="tagline">'+chip(p.status)+'<span class="badge">v'+esc(p.version)+'</span></div><h2>'+esc(p.id)+'</h2><p class="meta">Scope: '+esc(p.project)+' / '+esc(p.workflow)+'</p><div class="source">'+esc(p.rule)+'</div>'+tech("Policy evidence",{id:p.id,version:p.version,hash:p.hash??null})+'</article>').join("")||empty("No policy revisions are present in the imported ledger."))+'</div>';
}
function impactPage(){
 const rows=impacts();
 $("#page").innerHTML=intro("04","Correction impact","When guidance changes, previous decisions remain intact. The affected outputs are candidates for reconsideration, not automatically incorrect or overwritten.")+'<div class="grid">'+cardMetric("Recorded changes",Array.isArray(evidence.impacts)?rows.length:undefined,"Policy change records.")+cardMetric("Affected references",Array.isArray(evidence.impacts)?rows.reduce((n,x)=>n+asArray(x.affected).length,0):undefined,"Candidate references across recorded changes.")+cardMetric("Distinct decisions",Array.isArray(evidence.impacts)?new Set(rows.flatMap(x=>asArray(x.affected).map(a=>a.decisionId))).size:undefined,"Unique recorded impacted decision IDs.")+'</div><div class="section-title"><h2>Affected output queue</h2></div><div class="list">'+(rows.map(i=>'<article class="card"><div class="tagline">'+chip(i.status)+'</div><h2>'+esc(i.ruleId)+'</h2><p>v'+esc(i.oldVersion)+' → v'+esc(i.newVersion)+'</p><div class="queue">'+(asArray(i.affected).map(a=>'<div class="queue-item"><div class="tagline">'+chip(a.status)+'</div>'+(decisions().some(d=>d.id===a.decisionId)?'<a href="#decision/'+encodeURIComponent(String(a.decisionId))+'">'+esc(a.decisionId)+' ↗</a>':'<strong>'+esc(a.decisionId)+'</strong>')+'<p>'+esc(a.reason)+'</p>'+decisions().filter(d=>d.reconsiders?.evaluationId===a.evaluationId).map(d=>'<p><a href="#decision/'+encodeURIComponent(d.id)+'">Linked reconsideration '+esc(d.id)+' ↗</a> · later recorded outcome, not human-resolved</p>').join('')+'</div>').join("")||empty("No affected output references recorded for this change."))+'</div></article>').join("")||empty("No correction impact records are available yet."))+'</div>';
 $("#page").insertAdjacentHTML('beforeend','<div class="callout"><strong>See how source, claim and policy changes affect records separately.</strong><p><a href="#controls">Open the six controlled native experiments →</a></p></div>');
}
function reports(){
 const unknown=asArray(evidence.unresolved);const metrics=Object.entries(evidence.metrics&&typeof evidence.metrics==="object"?evidence.metrics:{});
 $("#page").innerHTML=intro("05","Audit reports","Download the imported evidence with scope, decisions, policies, affected references and recorded metrics. This is an export of the records available to this workspace, not an assertion of complete production history.")+'<div class="grid">'+cardMetric("Decisions",Array.isArray(evidence.decisions)?decisions().length:undefined,"Included records.")+cardMetric("Policies",Array.isArray(evidence.policies)?policies().length:undefined,"Included revisions.")+cardMetric("Impact records",Array.isArray(evidence.impacts)?impacts().length:undefined,"Included changes.")+'</div><div class="section-title"><h2>Recorded evaluation metrics</h2></div><div class="card">'+(metrics.length?'<table class="metric-table"><tbody>'+metrics.map(([k,v])=>'<tr><th scope="row">'+esc(k)+'</th><td>'+esc(v)+'</td></tr>').join("")+'</tbody></table>':empty("No metric values are provided in the imported evidence. Missing measurements are not estimated."))+'</div><div class="section-title"><h2>Unresolved requests</h2></div><div class="card">'+(unknown.length?unknown.map(x=>field(x.id+" · "+x.status,x.note)).join(""):empty("No unresolved references in this imported record."))+'</div><div class="section-title"><h2>Export evidence</h2></div><div class="card"><p>'+esc(evidence.label??"Evidence unavailable")+'</p><button class="button" id="download" '+(loadState!=="ready"?"disabled":"")+'>Download aggregate audit (.json)</button></div>';
 $("#download").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({exportType:"Imported evidence",label:evidence.label,exportedAt:new Date().toISOString(),...evidence,supplementalControls:supplemental},null,2)],{type:"application/json"});const path=URL.createObjectURL(blob),a=document.createElement("a");a.href=path;a.download="cotext-audit.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(path),1000)});
}
function sandbox(){
 $("#page").innerHTML=intro("06",mode==="private"?"Controlled reviewer workspace":"Try a correction","Explore how a versioned correction can change subsequent decisions and identify earlier outputs.")+(mode==="private"?privateLab():"")+'<div class="callout warn"><p><strong>Local illustrative simulation</strong></p><p>Fictional source and fixed deterministic outcomes. No model inference, native Meko operation, network write or actual customer data.</p></div><div class="grid two"><article class="card"><span class="eyebrow">INPUT & REVIEW</span><h2>Targets are not results</h2><div class="source">Participated in a restructuring initiative targeting $50 million in savings.</div>'+field("Draft claim","Delivered $50 million in cost savings.")+field("Question","Does the source establish that $50 million was realized?")+'<button class="button" id="sim-change">'+(simulationVersion===1?"Approve correction v2":"Reset local illustration")+'</button></article><article class="card outcome"><span class="eyebrow">ILLUSTRATIVE OUTPUT</span><h2>'+ (simulationVersion===1?"Pending correction":"Correction applied")+'</h2>'+field("Policy",simulationVersion===1?"v1: No targeted guidance in this illustrative workflow.":"v2: Treat targets as targets unless realized results are confirmed.")+field("Resume draft",simulationVersion===1?"Delivered $50 million in savings.":"Supported a restructuring initiative targeting $50 million in savings.")+field("Cover letter draft",simulationVersion===1?"I saved the organization $50 million.":"Contributed to a cost reduction initiative with a $50 million savings target.")+field("Historical impact",simulationVersion===1?"No policy-change candidate identified.":"Previous drafts using v1 are candidates for human reconsideration; original records remain intact.")+'</article></div>';
 $("#sim-change").addEventListener("click",()=>{simulationVersion=simulationVersion===1?2:1;sandbox();$("#sim-change").focus()});if(mode==="private")bindLab()
}
function pending(){try{return JSON.parse(localStorage.getItem("cotext-v2-pending")||"null")}catch{return null}}
function setPending(value){if(value){localStorage.setItem("cotext-v2-pending",JSON.stringify(value));if(pending()?.requestId!==value.requestId)throw Error("Request reference could not be durably saved")}else localStorage.removeItem("cotext-v2-pending")}
function nextStage(p,r){
 if(!p||!r?.confirmed)return null;
 if(p.action==="prepare"&&(r.stage==="source"||r.schema==="source-stage-v2"))return "complete";
 if(p.action==="complete"&&(r.stage==="verify"||r.schema==="verification-stage-v2"))return "audit";
 return null;
}
function labStatus(p,r){
 if(busy)return "Waiting for server response…";
 if(r?.error)return "Response not confirmed. "+(p?"Recover the saved request. Do not repeat the write.":"Inspect again when available.");
 if(r?.causalIntegrity&&r?.confirmed)return "Audit confirmed. The original request was cleared.";
 if(nextStage(p,r))return "Previous stage confirmed. Explicitly continue to the next stage.";
 if(p)return "Request saved. Recover by its original ID before any further write.";
 if(r?.status==="complete"&&r?.evidence)return "Live native records loaded. Select the bounded synthetic fixture.";
 if(r?.status==="complete"&&r?.impact)return "Impact lookup confirmed.";
 return "Private actions require an authorized session.";
}
function privateLab(){
 const p=pending(),next=nextStage(p,workflowResult);
 return '<article class="card"><div class="tagline">'+chip("Protected private execution")+'</div><h2>Run a bounded review</h2><p>Run real deterministic governance and evidence verification on allowed synthetic fixtures only. This action is not a model inference. Impact is a read-only candidate lookup, not an automatic policy change.</p>'+(p?'<div class="callout warn"><strong>Unresolved request</strong><p>'+esc(p.requestId)+'</p><p>Inspect or explicitly recover this request. The next stage can be sent only after its predecessor is confirmed.</p></div>':"")+'<div class="filters"><label>Allowed fixture<select id="fixture">'+fixtures.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.label||f.id)+'</option>').join("")+'</select></label><label>Policy for impact<select id="rule">'+[...new Set(policies().map(p=>p.id).filter(Boolean))].map(r=>'<option>'+esc(r)+'</option>').join("")+'</select></label></div><div class="hero-links"><button id="inspect" class="button secondary" '+(busy?"disabled":"")+'>Inspect current records</button><button id="run" class="button" '+(busy||p||!fixtures.length?"disabled":"")+'>Run fixture</button><button id="recover" class="button secondary" '+(busy||!p?"disabled":"")+'>Recover request</button><button id="advance" class="button" '+(busy||!next?"disabled":"")+'>'+(next==="audit"?"Record separate audit":"Continue verification")+'</button><button id="lookup" class="button secondary" '+(busy||p||!policies().length?"disabled":"")+'>Lookup impact</button></div><p class="inline-status" id="lab-status" role="status">'+esc(labStatus(p,workflowResult))+'</p>'+(workflowResult?tech("Latest server response",workflowResult):"")+'</article>'
}
function bindLab(){
 [["inspect","inspect"],["run","run"],["recover","recover"],["advance","advance"],["lookup","impact"]].forEach(([id,action])=>$("#"+id)?.addEventListener("click",()=>request(action)))
}
async function request(action,boot=false){
 if(busy)return;
 const existing=pending();
 if(existing&&action!=="recover"&&action!=="inspect"&&action!=="advance")return;
 let req={action};
 if(action==="run"||action==="impact"){req.requestId=crypto.randomUUID();if(action==="run"){req.action="prepare";req.fixtureId=$("#fixture")?.value;req.consent=true}else req.ruleId=$("#rule")?.value;try{setPending(req)}catch{workflowResult={error:"Browser storage unavailable; no operation sent."};render();return}}
 if(action==="advance"){const next=nextStage(existing,workflowResult);if(!next)return;req={action:next,requestId:existing.requestId,consent:true};try{setPending(req)}catch{workflowResult={error:"Browser storage unavailable; no operation sent."};render();return}}
 if(action==="recover"){if(!existing)return;req={...existing,action:"recover"}}
 busy=true;if(pageFromHash()==="sandbox")sandbox();
 try{
 const response=await fetch("/api/workflow",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(req)});
 if(!response.ok)throw Error("Server returned "+response.status);
 const data=await response.json();
 workflowResult=data;
 if(Array.isArray(data.fixtures))fixtures=data.fixtures.filter(f=>f?.id==="P01");
 const candidate=data.evidence??data;
 if(Array.isArray(candidate.decisions)||Array.isArray(candidate.policies)){evidence=candidate;loadState="ready";updateNotice()}
 if(data.causalIntegrity===true&&data.confirmed===true||action==="impact"&&data.status==="complete")setPending(null);
 }catch(e){
 workflowResult={error:String(e.message),requestId:req.requestId??null,notice:"A response was not confirmed. If a request ID exists, use explicit recovery rather than repeating the action."}
 }finally{busy=false;render()}
}
function updateNotice(){
 const n=$("#notice");n.classList.toggle("error",loadState==="error");
 if(loadState==="ready")n.textContent=(!["policies","decisions","impacts"].every(k=>Array.isArray(evidence[k]))?"Partial evidence. Unavailable sections are not estimated. ":"")+(evidence.label?show(evidence.label)+". ":"")+(mode==="public"?"Recorded evidence, read-only. Local illustration is separate; no public native write access.":"Imported records and protected bounded execution are separate.");
 else if(loadState==="error")n.textContent="Recorded evidence could not be loaded. The workspace remains available, but recorded counts and decisions are unavailable.";
}
async function init(){
 try{
 const response=await fetch("/evidence/upgrade-v2.json",{cache:"no-store"});
 if(!response.ok)throw Error("HTTP "+response.status);
 const data=await response.json();
 if(!data||typeof data!=="object"||Array.isArray(data)||!(Array.isArray(data.policies)||Array.isArray(data.decisions)||Array.isArray(data.impacts)))throw Error("Invalid evidence shape");
 evidence=data;loadState="ready";try{const r=await fetch("/evidence/supplemental-v3.json",{cache:"no-store"});if(r.ok){const p=await r.json();if(Array.isArray(p.decisions)&&Array.isArray(p.reviewActions))supplemental=p}}catch{}
 }catch{loadState="error"}updateNotice();render();if(mode==="private"){await request("inspect",true);render()}
}
window.addEventListener("hashchange",()=>{if(!location.hash.startsWith("#decision/")){selected="";query="";project="";statusFilter=""}else{query="";project="";statusFilter=""}render()});
render();init();
