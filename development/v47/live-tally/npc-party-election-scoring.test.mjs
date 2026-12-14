import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {NPC_PARTY_MODEL, ISSUE_AXES, PARTY_SIGNALS, npcElectionPolicyWire, prepareNpcPartyScorer} from './npc-party-election-scoring.mjs';

const scope='fictional-npc-only', digest=x=>createHash('sha256').update(x).digest('hex');
const ids={serious:'party-00000000-0000-4000-8000-000000000001',satire:'party-00000000-0000-4000-8000-000000000002',show:'party-00000000-0000-4000-8000-000000000003'};
const record=(valueBp,key,observedWorldMs=800)=>valueBp===null?null:{valueBp,observedWorldMs,evidenceDigest:digest('fixture:'+key+':'+valueBp)};
const signals=(key,values)=>Object.fromEntries(PARTY_SIGNALS.map((name,i)=>[name,record(values[i],key+':'+name)]));
const party=(id,partyId,label,values,effects)=>({id,partyId,label,kind:'party-list',registeredWorldMs:750,signals:signals(id,values),effects});
const approvedLabel=kind=>({kind,approvalDigest:digest('owner-fixture:'+kind),evidenceDigest:digest('questionnaire-fixture:'+kind),
 observedWorldMs:900,expiresWorldMs:2000});
const fixtures={
 serious:party('serious',ids.serious,'星湾公共服务联盟',[2800,6500,6500,7000,9300],
    [{axis:'green',change:2},{axis:'transport',change:2},{axis:'tax',change:1}]),
 satire:{...party('satire',ids.satire,'打扑克党',[10000,5200,400,500,null],[]),classification:approvedLabel('satire')},
 show:{...party('show',ids.show,'光幕娱乐联盟',[9800,5700,1600,2600,null],[]),classification:approvedLabel('entertainment')},
 matured:{...party('satire',ids.satire,'打扑克党',[10000,7400,9000,8700,9000],
    [{axis:'green',change:2},{axis:'transport',change:2},{axis:'tax',change:1}]),classification:approvedLabel('satire')},
 independent:{id:'independent',kind:'independent',signals:signals('independent',[2700,7400,5500,3700,8800]),
  effects:[{axis:'transport',change:-1},{axis:'tax',change:-2},{axis:'expression',change:2}]}
};
const policy=(choices,overrides={})=>({model:NPC_PARTY_MODEL,scope,contestId:'simulation-fixture-1',
 kind:'parliamentary',frozenWorldMs:1000,contestSeed:digest('only-fixture-randomness'),choices,...overrides});
async function trusted(p){
 const data=npcElectionPolicyWire(p), root=digest(data);
 return prepareNpcPartyScorer({policy:p,verifyFrozenPolicy:async ctx=>ctx.contestId===p.contestId&&root===digest(ctx.wire)});
}
const profile=(flags={})=>({scope,turnoutBaseBp:6000,
 stance:Object.fromEntries(ISSUE_AXES.map(a=>[a,0])),
 salience:Object.fromEntries(ISSUE_AXES.map(a=>[a,5000])),...flags});
function cohort(ordinal){
 const p=profile({civicInterestBp:3000+(ordinal*197)%6001,governanceWeightBp:3500+(ordinal*541)%6501,
  cultureAffinityBp:(ordinal*1877)%10001});
 p.stance.transport=((ordinal*251)%15001)-5000;p.stance.green=((ordinal*511)%15001)-5000;
 p.stance.tax=((ordinal*311)%16001)-9000;p.stance.expression=((ordinal*419)%14001)-4500;
 p.salience.tax=1000+(ordinal*491)%9001;
 p.rememberedParties={[ids.serious]:(ordinal*127)%5001-2500};
 p.rememberedCandidates={independent:(ordinal*191)%6001-3000};
 return p;
}
const before=policy([fixtures.serious,fixtures.satire,fixtures.show,fixtures.independent]);
const after=policy([fixtures.serious,fixtures.matured,fixtures.show,fixtures.independent]);
const a=await trusted(before), b=await trusted(after);
const n=6000, count_a={},count_b={}, distribution=(s,p)=>s.inspect(p).map(x=>[x.id,x.score]);
for(let i=1;i<=n;i++){
 const p=cohort(i), picked_a=a.pick(p,i), picked_b=b.pick(p,i);
 count_a[picked_a.choiceId]=(count_a[picked_a.choiceId]??0)+1;
 count_b[picked_b.choiceId]=(count_b[picked_b.choiceId]??0)+1;
 assert.deepEqual(a.pick(p,i),picked_a);
 assert.ok(picked_a.turnoutBp>=100&&picked_a.turnoutBp<=9900);
 if(picked_a.choiceId==='independent')assert.deepEqual(picked_a.ballot,{independentNominationId:'independent'});
 else assert.deepEqual(picked_a.ballot,{partySlateId:picked_a.choiceId});
}
assert.ok(count_a.serious>2*count_a.satire,'maximum attention should not substitute for verified formal readiness');
assert.ok(count_a.serious>2*count_a.show,'high entertainment attention should not substitute for verified capacity');
assert.ok(count_b.satire>2*count_a.satire,'the same party with relevant verified evidence can become viable');
assert.ok(Object.values(count_a).every(v=>v>0&&v<n),'no imposed winners or zero-vote exclusions');
assert.equal(npcElectionPolicyWire(before),npcElectionPolicyWire(policy([...before.choices].reverse().map(c=>({...c,label:'完全不同的名字'})))));
const altered=await trusted(policy([...before.choices].reverse().map(c=>({...c,label:'完全不同的名字'}))));
assert.deepEqual(altered.pick(cohort(42),42),a.pick(cohort(42),42));
const unexposed=await trusted(policy(before.choices.map(c=>c.id==='satire'?{...c,signals:{...c.signals,culturalPopularity:record(0,'attention')}}:c)));
const neutral=profile(),score=(s,p,key)=>distribution(s,p).find(([id])=>id===key)[1];
assert.ok(score(a,neutral,'satire')-score(unexposed,neutral,'satire')<.15,'attention is not vote intent');
assert.equal(a.inspect(neutral).find(x=>x.id==='satire').unmeasured.includes('programEvidence'),true);
assert.ok(a.inspect(neutral).find(x=>x.id==='satire').weights.provisionalCredibility<0);
assert.equal(b.inspect(neutral).find(x=>x.id==='satire').weights.provisionalCredibility,0);
const afterExpiry=await trusted(policy(before.choices,{frozenWorldMs:2001}));
assert.equal(afterExpiry.inspect(neutral).find(x=>x.id==='satire').weights.provisionalCredibility,0);
assert.throws(()=>npcElectionPolicyWire(policy([{...fixtures.satire,classification:{...approvedLabel('satire'),approvalDigest:'unapproved'}},fixtures.show])),/classification/);
assert.ok(score(a,profile({rememberedParties:{[ids.satire]:9500}}),'satire')>score(a,neutral,'satire'),'individual memories remain influential');
const committed=profile();committed.stance.transport=10000;committed.stance.green=10000;
const opposed=profile();opposed.stance.transport=-10000;opposed.stance.green=-10000;opposed.stance.tax=-9500;
assert.ok(score(a,committed,'serious')>score(a,opposed,'serious'));
assert.ok(score(a,opposed,'independent')>score(a,committed,'independent'));
const otherSeed=await trusted(policy(before.choices,{contestSeed:digest('alternative definitely distinct seed')}));
assert.ok(Array.from({length:150},(_,j)=>j+1).some(i=>a.pick(cohort(i),i).choiceId!==otherSeed.pick(cohort(i),i).choiceId));
assert.throws(()=>npcElectionPolicyWire(policy([{...fixtures.serious,registeredWorldMs:1000},fixtures.show])),/freeze/);
assert.throws(()=>npcElectionPolicyWire(policy([{...fixtures.serious,signals:{...fixtures.serious.signals,programEvidence:null}},fixtures.show])),/program-missing-evidence/);
assert.throws(()=>npcElectionPolicyWire(policy([{...fixtures.serious,signals:{...fixtures.serious.signals,publicTrust:record(9900,'future',1001)}},fixtures.show])),/future/);
assert.throws(()=>npcElectionPolicyWire(policy([{...fixtures.serious,signals:{...fixtures.serious.signals,namePopularity:record(9000,'fabricated')}},fixtures.show])),/signal/);
await assert.rejects(prepareNpcPartyScorer({policy:before,verifyFrozenPolicy:async()=>false}),/unverified/);
assert.throws(()=>a.pick({...profile(),scope:'player'},1),/npc-profile/);
const president=policy([fixtures.serious,fixtures.independent].map(c=>({...c,kind:'presidential-candidate'})),{kind:'presidential'});
const pres=await trusted(president);const ballot=pres.pick(neutral,99);
assert.deepEqual(ballot.ballot,{candidateId:ballot.choiceId});
console.log('Synthetic 6000 fictional NPCs (choice draws, not turnout or live votes):', {before:count_a,after:count_b});
console.log('PASS: party evidence, policy alignment, culture separation, candidate memories, seed determinism, independent and presidential lanes, signed freeze');
