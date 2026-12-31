import assert from 'node:assert/strict';import {createHash} from 'node:crypto';

import {test} from 'node:test';import {pathToFileURL} from 'node:url';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {createCurrentAnonymousSceneSummary,currentActivitySceneReadAuthority as A,CURRENT_PHASE_MANIFEST_HASH as M,CURRENT_PHASE_OPENING as O} from './world63-current-anonymous-scene-readout.mjs';
test('original narrow seal format compatibility with real roster, synthetic activity and memory R2',{skip:!process.env.XILE_CURRENT_PHASE_SEAL_MODULE},async()=>{const {createCurrentPhaseSealer}=await import(pathToFileURL(process.env.XILE_CURRENT_PHASE_SEAL_MODULE).href);
const objects=new Map();const archive={async get(k){const r=objects.get(k);return r?{size:r.b.length,etag:r.etag,arrayBuffer:async()=>r.b.buffer.slice(r.b.byteOffset,r.b.byteOffset+r.b.byteLength)}:null},async put(k,v,{onlyIf}={}){const old=objects.get(k);if(onlyIf?.etagDoesNotMatch==='*'&&old||onlyIf?.etagMatches&&old?.etag!==onlyIf.etag)return null;const b=new Uint8Array(v),etag=createHash('sha256').update(b).digest('hex');objects.set(k,{b,etag});return {etag}}};
try{
 const roster=populationIndexInfo().districts.map(d=>({district:d.district,population:d.population})),index=new Map(roster.map(d=>[d.district,d.population])),target=O.worldMs+3600000;
 const sealer=createCurrentPhaseSealer({archive,manifestHash:M,openingWorldMs:O.worldMs,districts:roster,enabled:()=>true,inspect:async({district,first})=>{const count=Math.min(16384,index.get(district)-first);return {sequence:1,through:target,count,digest:createHash('sha256').update(district+':'+first).digest('hex'),counts:[count-1,1,0,0,0,0,0,0,0,0,0,0]}}});
 const scope={epochId:O.epochId,epochAt:O.epochAt,worldMs:target+1000,worldVersion:6642,district:roster[0].district};
 let reads=0;const readOnly={get:async k=>{reads++;return archive.get(k)}};const reader=createCurrentAnonymousSceneSummary({archive:readOnly,layout:'narrow-v3',enabled:()=>true});
 const pending=await reader.read(scope,A);assert.equal(pending.reason,'national-current-model-not-yet-sealed');
 const receipts=[];for(const d of roster)receipts.push(await sealer.district({district:d.district,target}));
 assert.equal((await reader.read(scope,A)).available,false);
 const sealed=await sealer.national({target,expectedSequence:0,receipts});assert.equal(sealed.ok,true);const before=reads,read=await reader.read(scope,A);assert.equal(read.available,true,JSON.stringify(read));assert.equal(read.national.population,25000000);assert.equal(read.districtActivity.population,roster[0].population);assert.equal(reads-before,4);
 console.log('ACTUAL ORIGINAL NARROW SEAL CODE / ISOLATED MEMORY R2-FORMAT / 296 REAL ROSTER COUNTS WITH SYNTHETIC ACTIVITY / READ ONLY 4 GET PASS');
}finally{}
});
