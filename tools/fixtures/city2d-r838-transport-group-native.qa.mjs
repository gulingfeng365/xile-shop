import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {transformR838TransportGroup} from '../city2d-r838-transport-group-compose.mjs';
const here=dirname(fileURLToPath(import.meta.url)),fixture=process.argv[3]??here;
const proof=JSON.parse(readFileSync(resolve(here,'city2d-r838-transport-group-proof.json'),'utf8'));
if(!process.argv[2])throw Error('Usage: node --experimental-vm-modules city2d-r838-transport-group-native.qa.mjs <exact R838 packed main> [fixture-directory containing nine saved PR fixtures]');
const sha=s=>createHash('sha256').update(s).digest('hex'),main=readFileSync(process.argv[2],'utf8');
assert.equal(sha(main),proof.mainBefore);const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];assert.equal(at.length,proof.count);
const raw={},input={};
function get(p,d){const a=at.filter(x=>x[1]===p);assert.equal(a.length,1,p);const t=gunzipSync(Buffer.from(a[0][2],'base64')).toString();assert.equal(sha(t),d,p);return t}
for(const [p,d]of Object.entries(proof.mapPins))raw['/site'+p]=get(p,d);
for(const [p,a]of Object.entries(proof.assets)){input[p]=get(p,a.before);assert.equal(sha(input[p]),a.before)}
const composed=transformR838TransportGroup(input);for(const [p,s]of Object.entries(composed.out)){assert.equal(sha(s),proof.assets[p].after,p);raw['/site'+p]=s}
raw['/site/city2d-traffic-original.js']=input['/city2d-traffic.js'];raw['/site/city2d-npc-street-mobility-original.js']=input['/city2d-npc-street-mobility.js'];
const root='/development/society/',names={
  "r838-bus-passenger-door-native.test.mjs": "city2d-r838-passenger-door-native-case.mjs",
  "r838-parked-contact.test.mjs": "city2d-r838-parked-contact-native-case.mjs",
  "r838-lane-distance.test.mjs": "city2d-r838-lane-distance-native-case.mjs",
  "r838-signal-queue.test.mjs": "city2d-r838-live-queue-signal-native-case.mjs",
  "r838-yield-cue.test.mjs": "city2d-r838-yield-cue-native-case.mjs",
  "r838-ambient-bus-pace.test.mjs": "city2d-r838-ambient-bus-pace-native-case.mjs",
  "r838-contact-episode.test.mjs": "city2d-r838-contact-episode-native-case.mjs"
};
for(const [p,f]of Object.entries(names))raw[root+p]=readFileSync(resolve(fixture,f),'utf8');
const pace=root+'r838-ambient-bus-pace.test.mjs';
if(!raw[pace].includes('existing nominal stop window'))raw[pace]+="\ntest('existing nominal stop window remains stationary and keeps the same physical route',()=>{\n const f=actualRun();\n let stopped=null;\n for(let t=Math.max(0,f.t-3000);t<=f.t+3000;t+=10){\n  const a=flows(f.tile,t,undefined,new Set()).find(v=>v.route===f.car.route&&v.stopped);\n  const b=flows(f.tile,t+100,undefined,new Set()).find(v=>v.route===f.car.route&&v.stopped);\n  if(a&&b){stopped={a,b,t};break}\n }\n assert.ok(stopped,'actual same bus stop');\n const C=createRoadClearance(),O=oldClearance();\n for(const M of [C,O]){\n  const a=M([stopped.a],[],stopped.t,surface,null,world)[0],b=M([stopped.b],[],stopped.t+100,surface,null,world)[0];\n  assert.equal(a.x,b.x);assert.equal(a.y,b.y);assert.equal(a.route,b.route);assert.ok(b.stopped)\n }\n console.log(JSON.stringify({sameRouteDwellStationary:true,route:stopped.a.route}));\n});\n";
const cacheTest='r838-transport-cache.test.mjs';raw[root+cacheTest]="import test from 'node:test';import assert from 'node:assert/strict';\nimport {visibleStreetBusBoarding as oldGate,junctionTraffic as oldQueue} from '../../site/city2d-traffic.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';\nimport {visibleStreetBusBoarding as newGate,junctionTraffic as newQueue} from '../../site/city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r838-transport-group-v1';\nimport {visibleStreetBusBoarding as directGate,junctionTraffic as directQueue} from '../../site/city2d-traffic.js';\ntest('actual old cached traffic import diverges from new gate; shared new references resolve current combined exports',()=>{\n assert.notEqual(oldGate.toString(),newGate.toString());\n assert.notEqual(oldQueue.toString(),newQueue.toString());\n assert.equal(newGate.toString(),directGate.toString());assert.equal(newQueue.toString(),directQueue.toString());\n assert.ok(newGate.toString().includes('streetBusPassengerDoor'));assert.ok(newQueue.toString().includes('resolveRule'));\n console.log(JSON.stringify({oldWarmCacheDistinct:true,newSharedGateAndQueue:true}));\n});";
const before=input['/city2d.js'],after=composed.out['/city2d.js'],pick=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>=0);return s.slice(i,j)};
raw[root+'r838-parked-contact-original.json']=JSON.stringify({localBody:pick(before,'function localRoadBody','function drivenStreetStyle'),contact:pick(before,'function driverBody','function stopOnVehicleContact'),stop:pick(before,'function stopOnVehicleContact','function manualLakeFooting'),candidate:pick(after,'function driverBody','function stopOnVehicleContact')});
const laneStart='      const [dx,dy]=world63OwnerPlay\n       ?driveSurface(road,x,y)===';const laneEnd='      const nx=x+dx,ny=y+dy;';
raw[root+'r838-lane-distance-case.json']=JSON.stringify({newCitySlot:pick(after,laneStart,laneEnd)});
raw[root+'r838-transport-group.test.mjs']=[...Object.keys(names),cacheTest].map(f=>"import './"+f+"';").join('\n');
const tests=[],ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log:console.log,warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,setImmediate,structuredClone,TextEncoder,TextDecoder,crypto:webcrypto,Response,Request,Headers,Blob});const cache=new Map();
function mod(id){if(cache.has(id))return cache.get(id);let m;if(id.startsWith('node:')){
 const exports=id==='node:test'?{default:(name,fn)=>tests.push({name,fn})}:id==='node:assert/strict'?{default:assert}:id==='node:fs'?{readFileSync:u=>raw[new URL(u).pathname]}:null;
 assert.ok(exports,id);m=new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v]of Object.entries(exports))this.setExport(k,v)},{context:ctx,identifier:id});
 }else{const p=new URL(id).pathname;assert.ok(raw[p],'missing actual source '+p);
 // Represent warm-cache old URLs explicitly. New shared traffic refs get
 // the combined source; unchanged consumers can continue to use old pure exports.
 const source=p==='/site/city2d-traffic.js'&&new URL(id).search&&!id.includes('-r838-transport-group-v1')?raw['/site/city2d-traffic-original.js']:raw[p];
 m=new vm.SourceTextModule(source,{context:ctx,identifier:id,initializeImportMeta(meta){meta.url=id}})
 }cache.set(id,m);return m}
const name='https://xile.invalid'+root+'r838-transport-group.test.mjs',m=mod(name);
await m.link((s,p)=>mod(s.startsWith('node:')?s:new URL(s,p.identifier).href));await m.evaluate();
const results=[];for(const t of tests){try{await t.fn();results.push({name:t.name,pass:true})}catch(e){results.push({name:t.name,pass:false,error:String(e.stack||e).slice(0,3000)})}}
const {runBrakeFeedbackRegression}=await import(pathToFileURL(resolve(fixture,'city2d-r838-control-brake-light-native-case.mjs')).href);
const {runWetExitRegression}=await import(pathToFileURL(resolve(fixture,'city2d-r838-wet-exit-ack-native-case.mjs')).href);
const client={cityBefore:before,cityAfter:after,steering:composed.out['/city2d-steering.js'],lights:raw['/site/city2d-vehicle-lights.js']};
const brake=runBrakeFeedbackRegression(client),wet=await runWetExitRegression(client);
console.log(JSON.stringify({results,brake,wet,modules:cache.size,actualMapSources:Object.keys(proof.mapPins).length,productionWrites:0}));
if(results.some(x=>!x.pass))process.exitCode=1;
