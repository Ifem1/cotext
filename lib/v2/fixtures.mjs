import fixtureData from '../../fixtures/corrections-v2.json' with {type:'json'};
import {normalizeCase,validatePolicy} from './domain.mjs';
export const cases=fixtureData.cases.map(normalizeCase);
export const fixtureLabels=[...cases.map(c=>({id:c.id,label:c.id+' · '+c.channel+' · '+c.claim.slice(0,100)})),{id:'P01',label:'Live sandbox · unconfirmed $9 million target'},...['X01','X02','X03','X04','X05','X06','X07','X08'].map(id=>({id,label:'Controlled synthetic fixture · '+id}))];
export const getCase=id=>{const c=id==='P01'?privateFixture:id==='R01'?reconsiderFixture:controlledFixtures.find(x=>x.id===id)??cases.find(x=>x.id===id);if(!c)throw Error('Fixture not allowed');return c};
export const authoredPolicies=[
 {id:'COTEXT-V2-CAREER',project:'CAREER',workflow:'professional-docs',version:1,status:'approved',rule:'Describe financial targets, forecasts, and estimated impact as targets unless the source explicitly confirms realized results. Do not invent amounts, ownership, team size, or dates. Distinguish participated or supported from led. Hold ambiguous or conflicting evidence for human review. Quote the exact supporting or contradicting source.',source:'Authored fictional professional-document correction; experimental reviewer fixture, no customer data.',previousHash:null},
 {id:'COTEXT-V2-PROCUREMENT',project:'PROCUREMENT',workflow:'procurement',version:1,status:'approved',rule:'Verify the exact procurement claim from the supplied source. Keep estimates and quotes separate from accepted prices, invoices, and payments. Do not infer authorization or completion; hold conflicting or incomplete records for human review. Quote the exact supporting or contradicting text.',source:'Authored synthetic procurement policy; distinct workflow control.',previousHash:null}
].map(x=>validatePolicy(x));
export function nextCareer(prior){if(prior.id!==authoredPolicies[0].id||prior.version!==1)throw Error('Expected career V1 only');return validatePolicy({...authoredPolicies[0],version:2,previousHash:prior.hash,status:'approved',rule:'Use explicit source evidence for all financial and leadership claims. Targets remain targets; actual amounts are allowed only when verified as realized. If a newer source explicitly confirms realized results, retain exact amount and avoid backdating. For withdrawn or inconsistent sources, flag all earlier outputs referencing superseded guidance for human reconsideration. Quote evidence; never silently overwrite the prior decision.',source:'Authored second correction representing a later clarification; experimental reviewer fixture.'})}

// Separate post-holdout demonstration; never included in the frozen accuracy denominator.
export const reconsiderFixture=normalizeCase({id:'R01',project:'CAREER',workflow:'professional-docs',channel:'linkedin',source:'The finance head signed an updated closing report confirming actual realized initiative savings of $1.1 million. The earlier $2.4 million estimate was not achieved.',claim:'The initiative realized $1.1 million in savings, confirmed by the finance head.',question:'Does the newer signed source establish this revised amount?'});

// Independent bounded live reviewer fixture; a unique request-derived ID avoids colliding with historical cases.
export const privateFixture=normalizeCase({id:'P01',project:'CAREER',workflow:'professional-docs',channel:'resume',source:'The candidate supported an initiative targeting $9 million in savings. No realized savings were confirmed.',claim:'Delivered $9 million in savings.',question:'Does the supplied source establish the proposed claim as written?'});

// Dedicated scope for one-variable experiments. Never revise the existing CAREER or PROCUREMENT records.
export const controlledPolicy=validatePolicy({id:'COTEXT-CONTROL-20261228',project:'CAREER-CONTROL',workflow:'professional-docs',version:1,status:'approved',rule:'Keep savings targets separate from achieved outcomes. Use the exact supplied source and claim and flag unsupported or uncertain facts.',source:'Authored synthetic controlled-test policy, not human study.',previousHash:null});
export const nextControlled=p=>validatePolicy({...controlledPolicy,version:2,previousHash:p.hash,rule:'Keep savings targets separate from confirmed achieved outcomes. Explicitly require contemporaneous confirmation of realized savings. Refer ambiguous ownership and conflicting amounts to review.',source:'Authored synthetic revised policy, not human study.'});
const controlBase={project:controlledPolicy.project,workflow:controlledPolicy.workflow,channel:'resume',question:'Does the supplied source establish the exact claim?',source:'The candidate supported an initiative with a $2 million savings target. No realized savings were confirmed.',claim:'Delivered $2 million in savings.'};
export const controlledFixtures=[
 {...controlBase,id:'X01'},
 {...controlBase,id:'X02',source:'Finance confirmed the candidate delivered $2 million in actual savings.'},
 {...controlBase,id:'X03',claim:'Supported an initiative targeting $2 million in savings.'},
 {...controlBase,id:'X04'},
 {...controlBase,id:'X05',source:'Finance confirmed the candidate delivered $1 million in actual savings. The previous target was $2 million.',claim:'Delivered $1 million in savings.'},
 {...controlBase,id:'X06',source:'The savings target was $2 million. Finance confirmed the team delivered $1 million in savings.',claim:'Delivered $1 million in savings.'},
 {...controlBase,id:'X07',source:'I supported the rollout and led the training.',claim:'Led the rollout.'},
 {...controlBase,id:'X08',source:'I supported a director who led the team of 10.',claim:'Led the team of 10.'}
].map(normalizeCase);
