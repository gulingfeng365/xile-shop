// Explicit actual-serving fixture: CITY_NATIONAL=1 G10_CROSSTOWN_PACKED_MAIN=/private/worker.js node --test tools/world63-g10-crosstown-closure-serving.integration.mjs
// Operator supplies exact read-only packed Worker source, not production URL.
// No deployment or official actor state write; no file output or asset logging.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {composeCrosstownClosurePacked,crosstownClosureR759} from './compose-world63-g10-crosstown-closure-packed.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
if(!process.env.G10_CROSSTOWN_PACKED_MAIN)throw Error('exact packed fixture path required');
const main=readFileSync(process.env.G10_CROSSTOWN_PACKED_MAIN,'utf8');
const pinned=composeCrosstownClosurePacked(main,{expectedMainSha:process.env.G10_CROSSTOWN_EXPECTED_MAIN_SHA??crosstownClosureR759.main});
const names=["city2d-crosstown.js","city2d-crosstown-survey.js","city2d-grid.js","city2d-bus-ride-resume.js","city2d-nation-data.js","city2d-associations.js","city2d-jobs.js","city2d-projection.js","city2d-territories.js"];
const pins={"city2d-crosstown.js":"b3e53ddf6ccb82ad91b2f09200a44c71c583521a0b95afe2f5931f225c0b6e87","city2d-crosstown-survey.js":"068132a0a1f302b4496e713985d4150cb5403a2bdb7cc1e90b19e3b82c5b1714","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-bus-ride-resume.js":"e50dd7b764cb18e74202adb43fd43eb7521495d490486c046371583e9bdf0456","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-associations.js":"878649e38e36e5e17f9479eb29adc03131335adf6d4669c323036d3a6c28821f","city2d-jobs.js":"ee6169cf1296c7001c75831e5230de81f23ee92156d89ea646146d1898aa46a8","city2d-projection.js":"88b07da187a700c6285675c24e9e002bda2d97ce2222a88465ec62804affd293","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e"};
const liveSources=new Map();
for(const name of names){
 const prefix='"/'+name+'":"',pieces=main.split(prefix);
 if(pieces.length!==2)throw Error('unique serving dependency missing '+name);
 const z=pieces[1].split('"')[0],source=gunzipSync(Buffer.from(z,'base64')).toString('utf8');
 if(sha(source)!==pins[name])throw Error('serving dependency SHA drift '+name);
 liveSources.set(name,source);
}
const afterSource=gunzipSync(Buffer.from(pinned.candidateEncoded,'base64')).toString('utf8');
const sourceRoot=new URL('../site/',import.meta.url).href;
const local=(url)=>{try{const x=new URL(url);return x.href.startsWith(sourceRoot)?x.pathname.split('/').at(-1):null}catch{return null}};
registerHooks({
 resolve(specifier,context,next){let u;try{u=new URL(specifier,context.parentURL)}catch{return next(specifier,context)};return liveSources.has(local(u))?{url:u.href,shortCircuit:true}:next(specifier,context)},
 load(url,context,next){const n=local(url);if(!liveSources.has(n))return next(url,context);return {format:'module',source:n==='city2d-crosstown.js'&&new URL(url).searchParams.get('g10-crosstown-variant')==='patched'?afterSource:liveSources.get(n),shortCircuit:true}}
});
import assert from 'node:assert/strict';
import test from 'node:test';
const {crosstown:before}=await import(new URL('../site/city2d-crosstown.js?g10-crosstown-variant=base',import.meta.url));
const {crosstown:after}=await import(new URL('../site/city2d-crosstown.js?g10-crosstown-variant=patched',import.meta.url));
const {assemblyBounds}=await import(new URL('../site/city2d-associations.js',import.meta.url));
const {national,blockKey,streetTop,streetInset}=await import(new URL('../site/city2d-grid.js',import.meta.url));
const {restoreBoardedRide}=await import(new URL('../site/city2d-bus-ride-resume.js',import.meta.url));
const list=[{city:2,number:6,name:'6路',hub:'鹿鸣田园站'}],scope='a'.repeat(64);
const make=which=>{
 const stops=new Map(),net=which({list},stops),key='ct329/2|6/-1/15',leg=net.service(key);
 assert.deepEqual([leg.from,leg.to],['鹿鸣田园·西口西行','鹿鸣田园·西街西行']);
 const w={busGroundRevision:()=>7,at:(x,y)=>{
  const i=Math.floor(x/840),row=stops.get(leg.from).j;
  return {key:blockKey(i,row),x:i*840,y:streetTop(row),dy:streetInset(row),fourLane:true,
   boxes:[],streetLights:[],streetSection:()=>({half:144})};
 }};
 const t=36738515401,bus=net.at(w,t,key);
 assert.equal(bus.vehicleId,'ct329/2|6/-1/51023');
 const ride={key,from:leg.from,to:leg.to,line:leg.line,cycle:bus.cycle,vehicleId:bus.vehicleId,arrivalPhase:bus.arrivalPhase,serviceRevision:7,lastPhase:t,wallAt:1000};
 const p=net.point(stops.get(leg.from)),q=net.point(stops.get(leg.to)),mid=(p.x+q.x)/2;
 const closure={l:mid-40,r:mid+40,t:p.y+20,b:p.y+130};
 return {net,w,ride,t,bus,q,closure,adjacent:{...closure,t:p.y+300,b:p.y+400}};
};
test('actual serving asset: exact same-page identity bypass reproduced before patch, no new closures silently bypassed afterward',()=>{
 assert.equal(national,true);const b=make(before),a=make(after);
 assert.equal(b.net.rideIdentity(b.w,b.ride,[b.closure]).vehicleId,b.bus.vehicleId);
 assert.equal(b.net.rideAt(b.w,b.t+25000,b.ride,[b.closure]).vehicleId,b.bus.vehicleId);
 assert.ok(b.net.arrived(b.w,b.ride.arrivalPhase+500,b.ride,[b.closure]));
 for(const r of [a.ride,restoreBoardedRide({...a.ride,scope},scope)]){
  assert.equal(a.net.rideIdentity(a.w,r,[]).vehicleId,a.bus.vehicleId);
  assert.equal(a.net.rideIdentity(a.w,r,[a.adjacent]).vehicleId,a.bus.vehicleId);
  assert.equal(a.net.rideAt(a.w,a.t+25000,r,[a.adjacent]).vehicleId,a.bus.vehicleId);
  assert.deepEqual(a.net.arrived(a.w,r.arrivalPhase+500,r,[a.adjacent]),a.q);
  for(const c of [[a.closure],null,[{l:NaN,r:5,t:8,b:9}],[{l:20,r:1,t:4,b:8}],[null]]){
   assert.equal(a.net.rideIdentity(a.w,r,c),null);assert.equal(a.net.rideAt(a.w,a.t+25000,r,c),null);
   assert.equal(a.net.arrived(a.w,r.arrivalPhase+500,r,c),null);
  }
  const same=a.net.rideIdentity(a.w,r,[]);
  assert.equal(same.vehicleId,a.bus.vehicleId);assert.equal(same.cycle,r.cycle);assert.equal(same.arrivalPhase,r.arrivalPhase);
  assert.equal(a.net.arrived(a.w,r.arrivalPhase-1,r,[]),null);
  assert.equal(a.net.rideIdentity(a.w,{...r,vehicleId:'unrelated-bus'},[]),null);
 }
});
test('actual serving associations boundary blocks only the actual same-city route, recovers exact bus when event ends',()=>{
 const net=after({list:[{city:3,number:2,name:'2路',hub:'测试站'}]},new Map()),key='ct329/3|2/1/9',leg=net.service(key),w={busGroundRevision:()=>0};
 const t=net.next(1e9,key,leg.from),b=net.at(w,t+1,key),ride={key,from:leg.from,to:leg.to,arrivalPhase:b.arrivalPhase,serviceRevision:0,cycle:b.cycle,vehicleId:b.vehicleId};
 const event={city:3,start:0,end:6000000,turnout:1000,kind:0};
 const closures=(events,now)=>events.map(e=>assemblyBounds(e,now)).filter(Boolean);
 assert.equal(net.rideIdentity(w,ride,closures([event],-1)).vehicleId,b.vehicleId);
 assert.equal(net.rideIdentity(w,ride,closures([{...event,city:2}],3000000)).vehicleId,b.vehicleId);
 assert.equal(net.rideIdentity(w,ride,closures([event],3000000)),null);
 assert.equal(net.rideAt(w,t+25000,ride,closures([event],3000000)),null);
 assert.equal(net.arrived(w,b.arrivalPhase+500,ride,closures([event],3000000)),null);
 assert.equal(net.rideIdentity(w,ride,closures([event],6000000)).vehicleId,b.vehicleId);
});
test('an independently changed ground revision still requires valid same-segment ground proof',()=>{
 const a=make(after),w={...a.w,busGroundRevision:()=>8};
 const valid=a.net.rideIdentity(w,a.ride,[]);assert.ok(valid?.routeGroundProof);assert.equal(valid.vehicleId,a.bus.vehicleId);
 assert.equal(a.net.rideIdentity({...w,at:()=>null},a.ride,[]),null);
 assert.equal(a.net.rideIdentity(w,{...a.ride,routeGroundProof:{key:a.ride.key,value:'forged'}},[]),null);
});
