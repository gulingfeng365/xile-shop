import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vitalsReadCandidateFlags } from './world63-vitals-ordinary-qa-flags.mjs';

const root='/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98-swim-evidence-a5a4920-vitals-read-gate-r139';
const society='/world63-assets/city2d-society.js?v=w63owner2-bridge-walk-1b54df3-federal-market-card-db0e20e-vitals-read-gate-r139';
const sceneCondition={health:{value:81,max:100},shield:{value:22,max:73}};
const me={cid:'fake-test-id',sceneCondition};
const packet={readOnly:true,visualReturnScope:'1'.repeat(64),worldVersion:4,me};
const browser={rootResource:root,societyResource:society,health:{...sceneCondition.health,visible:true},shield:{...sceneCondition.shield,visible:true}};

for(const [name,status,input,observation,expect] of [
 ['matching changed values',200,packet,browser,true],
 ['matching legacy role',200,{...packet,me:{sceneCondition}},browser,true],
 ['missing projection',200,{...packet,me:{cid:me.cid}},browser,false],
 ['null projection',200,{...packet,me:{...me,sceneCondition:null}},browser,false],
 ['empty projection',200,{...packet,me:{...me,sceneCondition:{}}},browser,false],
 ['old root',200,packet,{...browser,rootResource:root.replace(/-vitals-read-gate-r139$/,'')},false],
 ['old child',200,packet,{...browser,societyResource:society.replace(/-vitals-read-gate-r139$/,'')},false],
 ['different value',200,packet,{...browser,health:{...browser.health,value:100}},false],
 ['invisible bar',200,packet,{...browser,shield:{...browser.shield,visible:false}},false],
 ['401',401,packet,browser,false],
 ['invalid metadata',200,{...packet,readOnly:false},browser,false],
 ['max mismatch',200,packet,{...browser,shield:{...browser.shield,max:72}},false],
 ['no browser sample',200,packet,undefined,false]
])test(name,()=>{
 const flags=vitalsReadCandidateFlags(status,input,observation);
 assert.equal(flags.sameResponseVitalsMatch,expect);
 assert.ok(Object.values(flags).every(value=>typeof value==='boolean'));
});
