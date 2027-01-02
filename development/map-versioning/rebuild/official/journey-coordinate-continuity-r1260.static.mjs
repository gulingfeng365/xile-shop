// Source-seam checks only. No game, DB, browser, map, server or authority is launched.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(readFileSync(process.argv[2]??new URL('./journey-coordinate-continuity-r1260.json',import.meta.url),'utf8'));
const source=readFileSync(process.argv[3]??new URL('./journey-revision.mjs',import.meta.url),'utf8');
assert.equal(sha(source),manifest.source.newSHA);
assert.equal(source.split(manifest.source.newAnchor).length,2);
assert.equal(sha(source.replace(manifest.source.newAnchor,manifest.source.oldAnchor)),manifest.source.oldSHA);
if(process.argv[4]){
 const packed=readFileSync(process.argv[4],'utf8');
 assert.equal(sha(packed),manifest.official.oldSHA);
 assert.equal(packed.split(manifest.packed.oldAnchor).length,2);
 const transformed=packed.replace(manifest.packed.oldAnchor,manifest.packed.newAnchor);
 assert.equal(sha(transformed),manifest.official.newSHA);
 assert.equal(transformed.replace(manifest.packed.newAnchor,manifest.packed.oldAnchor),packed);
}
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=ok=>{if(!ok)throw Error('unverified')};
const hold=code=>{throw Error(code)};
const native=new AsyncFunction('source','vehicle','transit','view','project','same','check','hold','child','pin',
 'let data=null,moved=false;'+manifest.source.newAnchor+';return {data,moved}');
const wire=new AsyncFunction('Y','m','v','t','A','m0','g4','d','g','r',
 'let w=null,M=false;'+manifest.packed.newAnchor+';return {data:w,moved:M}');
const oldPin={revision:'source-old',manifestDigest:'a'.repeat(64)};
const pin={revision:'source-new',manifestDigest:'b'.repeat(64)};
const point=[102.25,203.875];
const make=()=>({format:'xl-owner-scene-v1',scope:'old',pin:oldPin,guide:'door-a',
 ground:{credit:7,revision:100,pose:{pin:oldPin,scene:'street',point:[...point],district:'A',seq:6,motionMs:100}},
 transit:{pin:oldPin,saved:null,seq:1,anchor:null},link:{pin:oldPin,trip:null,history:'original-only'},
 air:{pin:oldPin,trip:null,log:{lessons:1}},metroMeter:{original:'paid-ledger-proof'}});
const runs=[
 ['same',false,'A',async()=>point,false,false,false],
 ['projected',false,'A',async()=>[111,222],true,false,false],
 ['unavailable',false,'A',async()=>{throw Error('terrain unknown')},true,false,false],
 ['changed-district',false,'B',async()=>{throw Error('not called')},true,false,false],
 ['existing-provenance',false,'A',async()=>point,true,false,false],
 ['vehicle-exact',true,'A',async()=>point,false,false,false],
 ['vehicle-projected',true,'A',async()=>[111,222],false,true,false],
 ['active-link-projected',false,'A',async()=>[111,222],false,true,true],
 ['active-metro-original-anchor',false,'A',async()=>{throw Error('must not run')},false,false,false]
];
for(const [name,vehicle,districtAt,project,provenance,rejected,activeLink] of runs){
 const source=make(), transit={...source.transit,pin};
 if(name==='existing-provenance')source.ground.sourceLocation={pin:oldPin,district:'historical',point:[...point]};
 if(activeLink)source.link={...source.link,trip:{anchor:[...point]}};
 if(name==='active-metro-original-anchor'){transit.saved={stage:'inTrain'};transit.anchor={stationId:'old-gate'};}
 const before=structuredClone(source);
 for(const f of [native,wire]){
  const args=[source,vehicle,transit,{districtAt:()=>districtAt},project,same,check,hold,'new',pin];
  if(rejected){await assert.rejects(f(...args),/unverified-street-clearance/,name);continue;}
  const {data,moved}=await f(...args);
  assert.deepEqual(data.ground.pose.point,point,name);
  assert.equal(data.ground.pose.scene,source.ground.pose.scene,name);
  assert.deepEqual(data.ground.pose.pin,pin,name);
  assert.equal(data.ground.pose.seq,source.ground.pose.seq+1,name);
  assert.equal(data.ground.credit,source.ground.credit,name);
  assert.equal(data.guide,source.guide,name);
  assert.deepEqual(data.transit,transit,name);
  for(const k of ['air','link','metroMeter'])assert.deepEqual(data[k],source[k],name);
  assert.equal(!!data.ground.sourceLocation,provenance,name);
  if(provenance)assert.deepEqual(data.ground.sourceLocation,source.ground.sourceLocation??{pin:oldPin,district:'A',point},name);
  assert.equal(moved,!vehicle&&!activeLink&&!transit.saved,name);
  assert.deepEqual(source,before,name);
 }
}
const indoor=make();Object.assign(indoor.ground.pose,{scene:'indoor',door:'original-room',level:4});
for(const f of [native,wire]){
 const {data,moved}=await f(indoor,false,{...indoor.transit,pin},{districtAt:()=>{throw Error('unused')}},async()=>{throw Error('unused')},same,check,hold,'new',pin);
 assert.equal(moved,false);
 for(const k of ['scene','door','level','point','district'])assert.deepEqual(data.ground.pose[k],indoor.ground.pose[k]);
}
console.log('20 exact source-seam checks passed; no actual owner/geometry/DB/game acceptance');
