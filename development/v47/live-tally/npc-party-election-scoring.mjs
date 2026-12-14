/* Private fictional-election scoring. This is deliberately not a ballot writer,
   identity/proof resolver, or a declaration that a production contest is open. */
export const NPC_PARTY_MODEL='xile-npc-election-party/1';
export const ISSUE_AXES=Object.freeze(['education','transport','health','tax','green','privacy','housing','labor','governance','justice','redistribution','business','cultureAccess','expression','equalRights','heritage']);
export const PARTY_SIGNALS=Object.freeze(['culturalPopularity','publicTrust','governingReadiness','organizationalCapacity','programEvidence']);
const scope='fictional-npc-only', ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/, H=/^[a-f0-9]{64}$/;
const need=(ok,msg)=>{if(!ok)throw Error('npc-election-party:'+msg);};
const int=(v,l,h)=>Number.isSafeInteger(v)&&v>=l&&v<=h;
const bp=v=>int(v,0,10000), nonNegative=v=>int(v,0,Number.MAX_SAFE_INTEGER);
const id=v=>typeof v==='string'&&ID.test(v), hash=v=>typeof v==='string'&&H.test(v);
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const axesIndex=new Map(ISSUE_AXES.map((v,i)=>[v,i]));
const evidence=(v,t)=>{
 if(v===null||v===undefined)return null;
 need(v&&bp(v.valueBp)&&nonNegative(v.observedWorldMs)&&v.observedWorldMs<=t&&hash(v.evidenceDigest),'unverified-or-future-evidence');
 return {valueBp:v.valueBp,observedWorldMs:v.observedWorldMs,evidenceDigest:v.evidenceDigest};
};
const compare=(a,b)=>a<b?-1:a>b?1:0;
const labelKinds=new Set(['serious','satire','entertainment','mixed','unclassified']);
const PRIOR_WINDOW_MS=90*86400000;
function classification(v,t){
 if(v===null||v===undefined)return null;
 // This is the owner-approved frozen questionnaire record, not inference
 // from a name, media popularity, or a self-selected campaign category.
 need(labelKinds.has(v.kind)&&hash(v.approvalDigest)&&hash(v.evidenceDigest)&&
  nonNegative(v.observedWorldMs)&&v.observedWorldMs<=t&&nonNegative(v.expiresWorldMs)&&
  v.expiresWorldMs>v.observedWorldMs&&v.expiresWorldMs-v.observedWorldMs<=PRIOR_WINDOW_MS,'unverified-classification');
 return {kind:v.kind,approvalDigest:v.approvalDigest,evidenceDigest:v.evidenceDigest,
  observedWorldMs:v.observedWorldMs,expiresWorldMs:v.expiresWorldMs};
}

/* Stable order and exact serializable fields for the upstream signed package.
   Display names are deliberately not inputs to any part of the probability. */
export function normalizeNpcElectionPolicy(x){
 need(x?.model===NPC_PARTY_MODEL&&x.scope===scope&&id(x.contestId)&&hash(x.contestSeed)&&
  nonNegative(x.frozenWorldMs)&&['parliamentary','presidential'].includes(x.kind),'bad-frozen-election');
 need(Array.isArray(x.choices)&&x.choices.length>=2&&x.choices.length<=2048,'bad-choice-count');
 const used=new Set(),seenParties=new Set(),choices=[];
 for(const c of x.choices){
  need(id(c?.id)&&!used.has(c.id),'invalid-or-duplicate-choice');used.add(c.id);
  const accepted=x.kind==='parliamentary'?['party-list','independent']:['presidential-candidate'];
  need(accepted.includes(c.kind),'bad-election-lane');
  const partyId=c.partyId??null,party=c.kind==='party-list';
  need(party? id(partyId)&&!seenParties.has(partyId):c.kind==='independent'?partyId===null:partyId===null||id(partyId),'bad-party-affiliation');
  if(party)seenParties.add(partyId);
  if(partyId!==null){
   const founded=c.registeredWorldMs;
   need(nonNegative(founded)&&founded<x.frozenWorldMs,'party-not-registered-before-freeze');
  }else need(c.registeredWorldMs===undefined||c.registeredWorldMs===null,'independent-cannot-claim-party-registration');
  need(c.signals&&typeof c.signals==='object'&&!Array.isArray(c.signals)&&Object.keys(c.signals).every(a=>PARTY_SIGNALS.includes(a)),'invalid-signal');
  const signals=Object.fromEntries(PARTY_SIGNALS.map(k=>[k,evidence(c.signals[k],x.frozenWorldMs)]));
  need(Array.isArray(c.effects)&&c.effects.length<=ISSUE_AXES.length,'bad-program');
  need(!c.effects.length||signals.programEvidence!==null,'program-missing-evidence');
  const seen=new Set(), effects=[];
  for(const e of c.effects){
   need(e&&axesIndex.has(e.axis)&&[-2,-1,1,2].includes(e.change)&&!seen.has(e.axis),'bad-policy-axis');
   seen.add(e.axis);effects.push({axis:e.axis,change:e.change});
  }
  effects.sort((a,b)=>axesIndex.get(a.axis)-axesIndex.get(b.axis));
  choices.push({id:c.id,kind:c.kind,partyId,registeredWorldMs:c.registeredWorldMs??null,classification:classification(c.classification,x.frozenWorldMs),signals,effects});
 }
 choices.sort((a,b)=>compare(a.id,b.id));
 return {model:NPC_PARTY_MODEL,scope,contestId:x.contestId,kind:x.kind,frozenWorldMs:x.frozenWorldMs,contestSeed:x.contestSeed,choices};
}
export function npcElectionPolicyWire(x){return JSON.stringify(normalizeNpcElectionPolicy(x));}

const freezeNormalized=x=>{
 for(const c of x.choices){
  for(const obj of Object.values(c.signals))if(obj)Object.freeze(obj);
  for(const f of c.effects)Object.freeze(f);
  Object.freeze(c.effects);Object.freeze(c.signals);if(c.classification)Object.freeze(c.classification);Object.freeze(c);
 }
 Object.freeze(x.choices);return Object.freeze(x);
};
const num=(x,unknown)=>x?x.valueBp/10000:unknown;
function policyAlignment(profile,program){
 if(!program.length)return {fit:0,attention:0,tension:0};
 let sum=0,net=0,plus=0,minus=0;
 for(const rule of program){
  const weight=.08+.92*profile.salience[rule.axis]/10000;
  const direction=profile.stance[rule.axis]/10000*Math.sign(rule.change)*(Math.abs(rule.change)===2?1:.55);
  sum+=weight;net+=direction*weight;
  if(direction>0)plus+=direction*weight;else minus-=direction*weight;
 }
 return {fit:net/sum,attention:sum/program.length,tension:2*Math.min(plus,minus)/sum};
}
function checkProfile(p){
 need(p?.scope===scope&&bp(p.turnoutBaseBp)&&ISSUE_AXES.every(k=>int(p.stance?.[k],-10000,10000)&&bp(p.salience?.[k])),'unverified-npc-profile');
 // Optional provider-pinned, contest-frozen awareness and remembered track
 // records. Person-specific memories do not change the registry or nominee.
 need(p.civicInterestBp===undefined||bp(p.civicInterestBp),'bad-interest');
 need(p.governanceWeightBp===undefined||bp(p.governanceWeightBp),'bad-governance-weight');
 need(p.cultureAffinityBp===undefined||bp(p.cultureAffinityBp),'bad-culture-affinity');
 for(const v of [p.rememberedParties,p.rememberedCandidates,p.partyAffinity]){
  if(v===undefined)continue;
  need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=2048&&
      Object.entries(v).every(([k,x])=>id(k)&&int(x,-10000,10000)),'bad-pinned-memory');
 }
}
const from=(map,k)=>k!==null&&map&&Object.hasOwn(map,k)?map[k]/10000:0;
function compileChoice(c,worldTime){
 const s=c.signals;
 // Sparse evidence is unknown, not proof of bad faith. New independent
 // nominees may demonstrate readiness/organization through their own team.
 const culture=num(s.culturalPopularity,.25), trust=num(s.publicTrust,.50);
 const readiness=num(s.governingReadiness,.27), organization=num(s.organizationalCapacity,.26);
 const program=num(s.programEvidence,.22);
 const formal=.38*readiness+.31*organization+.31*program;
 const depth=Math.cbrt(readiness*organization*program);
 const trackRecord=(s.programEvidence?.valueBp??0)>=4500||
   ((s.governingReadiness?.valueBp??0)>=5500&&(s.organizationalCapacity?.valueBp??0)>=4200);
 const label=c.classification, applies=!trackRecord&&label&&worldTime<label.expiresWorldMs&&
    (label.kind==='satire'||label.kind==='entertainment');
 const recency=applies?clamp((label.expiresWorldMs-worldTime)/(label.expiresWorldMs-label.observedWorldMs)):0;
 const classificationPrior=applies?(label.kind==='satire'?-.14:-.10)*recency:0;
 return {c,culture,trust,readiness,organization,program,formal,depth,classificationPrior,
  unmeasured:PARTY_SIGNALS.filter(k=>s[k]===null)};
}
function evaluate(compiled,p){
 const {c,culture,trust,program,formal,depth}=compiled;
 const candidate=from(p.rememberedCandidates,c.id), party=from(p.rememberedParties,c.partyId);
 const affinity=from(p.partyAffinity,c.partyId);
 const governing=(p.governanceWeightBp??6500)/10000, cultural=(p.cultureAffinityBp??3500)/10000;
 const g=policyAlignment(p,c.effects);
 const closeness=g.fit*(1-.16*g.tension)*(.68+.32*program);
 // Popularity matters somewhat for attention (below) but provides very
 // little formal advantage on its own. Readiness is smooth: no name-based
 // penalty, fixed vote ceiling, hidden party bonus, or hard exclusion.
 const weights={
  governing:(1.55+.90*governing)*(formal-.48)+.67*(depth-.40),
  policy:2.12*closeness,
  trust:1.08*(trust-.5),
  memory:c.kind==='party-list'?.62*party+.35*candidate:.62*candidate+.23*party,
  affinity:.38*affinity,
  culturalAttention:.22*culture*cultural*(.34+.66*formal),
  provisionalCredibility:compiled.classificationPrior
 };
 const score=Object.values(weights).reduce((n,v)=>n+v,0);
 const interest=.52*g.attention+.26*Math.abs(g.fit)+.12*culture*cultural+.10*Math.min(1,Math.abs(candidate)+Math.abs(party));
 return {id:c.id,kind:c.kind,score,weights,interest,unmeasured:compiled.unmeasured.slice()};
}
const mix=x=>{
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;
};
const hash32=s=>{let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);return mix(x);};
const stableFraction=(salt,ordinal)=>mix(salt^mix(ordinal+0x9e3779b9))/4294967296;
function asBallot(c){
 if(c.kind==='party-list')return {partySlateId:c.id};
 if(c.kind==='independent')return {independentNominationId:c.id};
 return {candidateId:c.id};
}
/* The trusted caller must independently verify signature/custody of exact
   normalized bytes before building the scorer. Never use an HTTP flag or a
   self-reported manifesto as that verification. Do not use for old packages. */
export async function prepareNpcPartyScorer({policy,verifyFrozenPolicy}={}){
 need(typeof verifyFrozenPolicy==='function','missing-policy-verifier');
 const snapshot=freezeNormalized(normalizeNpcElectionPolicy(policy)),wire=JSON.stringify(snapshot);
 const verified=await verifyFrozenPolicy({contestId:snapshot.contestId,frozenWorldMs:snapshot.frozenWorldMs,model:NPC_PARTY_MODEL,wire});
 need(verified===true,'unverified-election-policy');
 const compiled=snapshot.choices.map(c=>compileChoice(c,snapshot.frozenWorldMs));
 const fullSalt=hash32(JSON.stringify([NPC_PARTY_MODEL,'selection',snapshot.contestId,snapshot.contestSeed]));
 function inspect(profile){
  checkProfile(profile);
  return compiled.map(c=>evaluate(c,profile));
 }
 function pick(profile,ordinal){
  need(int(ordinal,1,200000000),'bad-frozen-npc-ordinal');
  const prefs=inspect(profile),maximum=Math.max(...prefs.map(x=>x.score));
  const weights=prefs.map(x=>Math.exp(x.score-maximum));
  let draw=stableFraction(fullSalt,ordinal)*weights.reduce((n,w)=>n+w,0),picked=weights.length-1;
  for(let i=0;i<weights.length;i++){
   if(draw<weights[i]){picked=i;break;}draw-=weights[i];
  }
  const selected=compiled[picked].c;
  const interest=prefs.reduce((max,p)=>Math.max(max,p.interest),0);
  const civic=(profile.civicInterestBp??5000)/10000;
  const turnout=Math.round(clamp(profile.turnoutBaseBp+950*(interest-.39)+300*(civic-.5),100,9900));
  return {choiceId:selected.id,lane:selected.kind,ballot:asBallot(selected),turnoutBp:turnout};
 }
 return Object.freeze({model:NPC_PARTY_MODEL,pick,inspect});
}
