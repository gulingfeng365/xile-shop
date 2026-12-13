import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildNpcPoliticalProfile,scoreNpcPolicy,ISSUE_AXES} from './npc-political-profile.mjs';
const pin={scope:'fictional-npc-only',identityRoot:'a'.repeat(64),snapshotRoot:'b'.repeat(64),frozenWorldMs:1798103607942};
const affinity=Object.fromEntries(ISSUE_AXES.map(k=>[k,k==='tax'?-6000:0]));
const person={scope:pin.scope,identityRoot:pin.identityRoot,snapshotRoot:pin.snapshotRoot,cid:'PN012345678',occupation:'教育',
 incomeBand:2,educationLevel:4,age:29,trustBp:4800,serviceBp:5300,participationBp:4200,
 party:{scope:'fictional-party',affinity,identificationBp:6000},
 values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}};
const make=(c=person,memory)=>buildNpcPoliticalProfile({character:c,pin,memory});
const yes=(p,k,change=1)=>scoreNpcPolicy(p,[{axis:k,change,verified:true}]).yesBp;
test('stable fictional identity has 16 reproducible and individually distinct axes',()=>{
 const a=make(),b=make();assert.deepEqual(a,b);assert.equal(Object.keys(a.stance).length,16);
 assert.notDeepEqual(a.stance,make({...person,cid:'PN012345679'}).stance);
});
test('trusted job, income, party and world memories have bounded and distinguishable effects',()=>{
 const a=make();const b=make({...person,occupation:'制造'});
 assert.deepEqual(a.stance,b.stance);assert.ok(a.salience.education>b.salience.education);
 assert.ok(make({...person,incomeBand:0}).stance.redistribution>a.stance.redistribution);
 assert.ok(make({...person,party:{...person.party,identificationBp:0}}).stance.tax>a.stance.tax);
 assert.ok(yes(make(person,{housing:1000}),'housing')>yes(a,'housing'));
 assert.equal(make(person,{housing:1000}).stance.health,a.stance.health);
});
test('opposing proposals invert the preference, not the turnout probability',()=>{
 const a=make();
 assert.equal(yes(a,'privacy',1)+yes(a,'privacy',-1),10000);
 assert.equal(scoreNpcPolicy(a,[{axis:'privacy',change:1,verified:true}]).turnoutBp,scoreNpcPolicy(a,[{axis:'privacy',change:-1,verified:true}]).turnoutBp);
});
test('unknown text, missing provenance, real-person inputs, and out-of-range deltas fail closed',()=>{
 assert.throws(()=>make({...person,email:'fixture@example.invalid'}),/real-person-input/);
 assert.throws(()=>make({...person,snapshotRoot:'c'.repeat(64)}),/unverified/);
 assert.throws(()=>make(person,{privacy:3001}),/invalid-memory-delta/);
 assert.throws(()=>scoreNpcPolicy(make(),[{axis:'justice',change:1,verified:false}]),/unknown-policy-effect/);
});
