import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {exposeExistingPreboardGround,createCrosstownPreboardStaticVerifier} from './static-verifier.mjs';
const manifest=JSON.parse(fs.readFileSync(new URL('./r894-asset-manifest.json',import.meta.url),'utf8'));
const expected=manifest.assets,roots=(process.env.R894_ASSET_ROOTS??'site').split(':').filter(Boolean);
const sha=s=>createHash('sha256').update(s).digest('hex');
let embedded=null;
if(process.env.R894_WORKER_MAIN){
 const main=fs.readFileSync(process.env.R894_WORKER_MAIN,'utf8');assert.equal(sha(main),manifest.workerMainSHA);
 embedded=new Map([...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(q=>[q[1].replace(/^\//,''),q[2]]));
}
const ctx=vm.createContext({console,performance,process:{env:{CITY_NATIONAL:'1'}},TextEncoder,TextDecoder,URL,structuredClone,setTimeout,clearTimeout,atob,btoa,crypto,
 fetch:()=>{throw Error('isolated test has no network')}});
const loaded=new Map,used=new Map;
function get(name){name=name.split('?')[0].replace(/^\.\//,'');if(loaded.has(name))return loaded.get(name);
 const h=expected[name];assert(h,'unmanifested '+name);let source;
 if(embedded?.has(name))source=gunzipSync(Buffer.from(embedded.get(name),'base64')).toString('utf8');
 if(source===undefined){for(const root of roots)try{const raw=fs.readFileSync(root+'/'+name,'utf8');if(sha(raw)===h){source=raw;break}}catch{}}
 assert(source!==undefined,'missing exact active asset '+name);assert.equal(sha(source),h,'asset hash '+name);used.set(name,h);
 if(name==='city2d-crosstown.js')source=exposeExistingPreboardGround(source);
 const m=new vm.SourceTextModule(source,{context:ctx,identifier:name,initializeImportMeta:(meta)=>{meta.url='file:///'+name}});loaded.set(name,m);return m
}
async function load(name){const m=get(name);if(m.status==='unlinked')await m.link((spec)=>get(spec));if(m.status==='linked')await m.evaluate();assert.equal(m.status,'evaluated');return m.namespace}
const mapApi=await load('city2d-roam.js'),regionApi=await load('city2d-region.js'),crossApi=await load('city2d-crosstown.js'),federal=await load('city2d-federal-bus.js'),campus=await load('city2d-campus-federal-bus.js'),through=await load('city2d-through-service.js');
function cityBusBook(groups){
 const list=[],byKey=new Map(),numbers=new Map(),count=new Map(),hubs=new Set();
 for(const group of groups){
  const runs=group.runs??[group],city=runs[0].stops[0].city??0;
  const number=(count.get(city)??0)+1,hub=runs[0].stops[0].name;
  count.set(city,number);
  const stops=[{city,name:hub}],legs=[];
  for(const run of runs){
   const [a,b]=run.stops;
   legs.push({key:run.key,from:a.name,to:b.name});
   if(!run.corridor)legs.push({key:run.key,from:b.name,to:a.name});
   stops.push({city,name:b.name});
   if(runs.length>1&&!run.corridor)stops.push({city,name:hub});
  }
  if(runs[0].corridor){
   for(const leg of legs.slice().reverse())legs.push({key:runs.find(r=>r.key===leg.key)?.reverseKey??leg.key,from:leg.to,to:leg.from})
  }
  const entry={city,number,name:number+' 路',hub,stops,legs,query:runs[0].name};
  list.push(entry);numbers.set(city+'|'+number,entry);
  if(runs.length>1)hubs.add(hub);
  for(const leg of legs)byKey.set(leg.key,entry);
 }
 return {list,byKey,numbers,hubs}
}

const old=cityBusBook([federal.federalAvenueBus,campus.campusFederalBus]),stations=new Map();
// Existing project test names this actual survey route; it is not an
// assertion of a production account or actual current trip.
old.list.push({city:2,number:6,name:'6路',hub:'鹿鸣田园站'});
const cross=crossApi.crosstown(old,stations),map=mapApi.expand(regionApi.region(regionApi.simulate(0)),0,()=>{},false,cross.fringe,()=>null);
const line=cross.book.numbers.get('0|2'),foreign=cross.book.numbers.get('2|6'),id='R894-ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b';
const original=line.legs.find(x=>x.from==='大学路东·东里东行');
assert.equal(original.key,'ct329/0|2/1/14');assert.equal(original.to,'大学路东·东苑东行');
const points=cross.point(stations.get(original.from));assert.equal(points.x,7888570);assert.equal(points.y,8368274);
let current={id,groundRevision:map.busGroundRevision(),closureRevision:0,closures:[]};
const verify=createCrosstownPreboardStaticVerifier({cross,world:map,sameRun:through.sameRun,readTopology:()=>current});
const pack=(legs)=>({topologyId:id,groundRevision:map.busGroundRevision(),itinerary:'synthetic-approved-static-plan',legs:legs.map(l=>({route:l.key,from:l.from,to:l.to}))});
const good=line.legs.slice(0,2),plan=pack(good);let n=0,p=verify(plan);
assert(p&&p.legs.length===2&&p.positionVerified===false&&p.fareVerified===false&&p.arrivalVerified===false);assert.equal(p.legs[0].route,good[0].key);n++;
assert(verify(pack([good[0]])));n++;
assert.equal(verify(pack([original])),null);n++;
const all=line.legs.map(l=>({key:l.key,verified:!!verify(pack([l]))}));const accepted=all.filter(x=>x.verified),rejected=all.filter(x=>!x.verified);
assert.equal(accepted.length,38);n++;
assert.equal(verify({...plan,legs:[{...plan.legs[0],from:plan.legs[0].to,to:plan.legs[0].from}]}),null);n++;
assert.equal(verify({...plan,legs:[{...plan.legs[0],route:'ct329/0|2/1/NOPE'}]}),null);n++;
assert.equal(verify(pack([good[0],good[0]])),null);n++;
assert.equal(verify(pack(good.slice().reverse())),null);n++;
assert.equal(verify(pack([good[0],line.legs[2]])),null);n++;
const reverse=line.legs.find(l=>l.key.includes('/-1/'));assert.equal(verify(pack([good[0],reverse])),null);n++;
assert.equal(verify({...plan,topologyId:'old-topology'}),null);n++;
assert.equal(verify({...plan,groundRevision:1}),null);n++;
assert.equal(verify({...plan,legs:[{...plan.legs[0],x:1,y:2,vehicleId:'fake'}]}),null);n++;
const validForeign=foreign.legs.find(l=>verify(pack([l])));assert(validForeign);assert.equal(verify(pack([good[0],validForeign])),null);n++;
current={...current,closures:null};assert.equal(verify(plan),null);n++;
current={...current,closures:[],closureRevision:1};p=verify(plan);assert(p&&p.closureRevision===1);n++;
const first=p.legs[0],mid=(first.fromPoint.x+first.toPoint.x)/2,y=first.fromPoint.y-154*first.direction;
current={...current,closures:[{l:mid-15,r:mid+15,t:y-10,b:y+10}],closureRevision:2};assert.equal(verify(plan),null);n++;
current={...current,closures:[{l:mid-15,r:mid+15,t:y+500,b:y+520}],closureRevision:3};assert(verify(plan));n++;
current={...current,closures:[{l:5,r:1,t:0,b:1}],closureRevision:4};assert.equal(verify(plan),null);n++;
current={...current,closures:[],closureRevision:5};
let calls=0;const changing=createCrosstownPreboardStaticVerifier({cross,world:map,sameRun:through.sameRun,readTopology:()=>({...current,closureRevision:current.closureRevision+calls++})});
assert.equal(changing(plan),null);n++;
assert.equal(verify({...plan,legs:[]}),null);assert.equal(verify({...plan,legs:Array(193).fill(plan.legs[0])}),null);n++;
const opposite=line.legs.filter(l=>l.key.includes('/-1/')).find(l=>verify(pack([l])));assert(opposite);n++;
console.log(JSON.stringify({pass:n,totalSegments:all.length,accepted:accepted.length,rejected,foreignAccepted:validForeign.key,reverseAccepted:opposite.key,firstPlan:plan,assetModules:used.size,targetStop:points,targetSegment:original.key}));