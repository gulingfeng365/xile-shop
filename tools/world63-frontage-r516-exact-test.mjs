import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {sandbox,guest} from '../development/society/preview.mjs';
import {openTrialSite} from './xl32-g09-opening.mjs';
import {workplaceDoorApproach} from '../development/society/world63-workplace-door.mjs';
import {workplaceSpace,workplaceRoute} from '../development/society/world63-workplace-space.mjs';
import {resumeWorkplace} from '../development/society/world63-workplace-resume.mjs';
import {originalMap} from './xl32-g09-frontage.mjs';
import {composeFrontage} from './world63-frontage-r516-compose.mjs';
const [basePath,candidatePath]=process.argv.slice(2).map(x=>resolve(x));
const prior=readFileSync(basePath,'utf8'),candidate=readFileSync(candidatePath,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(readFileSync(candidatePath.replace(/\.mjs$/,'.manifest.json'),'utf8'));
assert.equal(sha(prior),manifest.prior);assert.equal(sha(candidate),manifest.main);
const built=composeFrontage(prior,manifest.prior);assert.equal(built.main,candidate);
const changed=Object.keys(manifest.changed);
const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const old=assets(prior),next=assets(candidate);
assert.ok([...old.keys()].every(k=>old.get(k)===next.get(k)||changed.includes(k)));
const folder=mkdtempSync(join(tmpdir(),'frontage-proof-'));
let gets=0;
try{
 for(const [name,packed]of next)writeFileSync(join(folder,name.slice(1)),gunzipSync(Buffer.from(packed,'base64')));
 const module=async name=>import(pathToFileURL(resolve(folder,name)));
 const {expand}=await module('city2d-roam.js'),{region,simulate,width,originY}=await module('city2d-region.js'),
  {blocker}=await module('city2d-geometry.js'),{pedestrianRoadPlace}=await module('city2d-streets.js'),
  {districtSites,byDoor,builds}=await module('city2d-development.js');
 const {default:app}=await import(pathToFileURL(candidatePath));
 const make=()=>expand(region(simulate(0)),0,()=>{});
 const results=[];
 const {expand:oldExpand}=await originalMap();
 for(const kind of [1,2]){
  // Select an actual corrected building; its exact original problematic stop
  // is verified separately by the 299-door full-suite map regression.
  let q;
  for(const slot of [2,3]){
   const records=Object.fromEntries(districtSites.filter(q=>q.slot===slot).map(q=>[q.id,{phase:'open',kind}]));
   const discover=make(),original=oldExpand(region(simulate(0)),0,()=>{});
   discover.syncSites(records);original.syncSites(records);
   q=districtSites.filter(q=>q.slot===slot).find(q=>{
    const access=workplaceDoorApproach(discover,q.id);return access?.facing==='S'&&access.distance===0&&!workplaceDoorApproach(original,q.id);
   });
   if(q)break;
  }
  assert.ok(q);
  const id=q.id,env=sandbox(),visitor=await guest(env.db,100),map=make();
  try{
   const result=await openTrialSite({app,env,visitor,map,id,kind});
   assert.equal(result.phase,'open');assert.equal(result.id,id);assert.equal(result.kind,kind);
   const access=workplaceDoorApproach(map,id);assert.ok(access);assert.equal(access.facing,'S');
   const end=access.point,approach=access.approach,walkable=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
   const distance=Math.hypot(end[0]-approach[0],end[1]-approach[1]);assert.ok(distance>=18&&distance<=24);
   const N=Math.ceil(distance);
   for(let i=0;i<=N;i++){const p=end.map((v,k)=>v+(approach[k]-v)*i/N);assert.ok(walkable(...p))}
   const v=workplaceSpace(map,id);assert.ok(v);assert.equal(v.name,builds[kind].name);assert.equal(v.floor,1);
   const at=v.stations.find(s=>s.roles.length);assert.ok(at);
   const route=workplaceRoute(map,{plotId:id,floor:1,from:{position:v.landing,room:v.room},target:at.id,others:[]});assert.ok(route?.distance>0);
   const base='https://frontage-proof.invalid',api='/api/world/world63/society',
    fetch=(path,payload)=>app.fetch(new Request(base+path,{headers:{origin:base,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+visitor.token},...(payload?{method:'POST',body:JSON.stringify(payload)}:{})}),env);
   // Synthetic presence reports use the actual audited map foot and indoor
   // station. The server does not grant a new role or change participant money.
   for(const [room,p] of [['street',approach],['street',end],[v.room,v.landing],[v.room,at.position],[v.room,v.landing],['street',end]]){
    const r=await fetch(api+'/presence',{room,x:Math.round(p[0]),y:Math.round(p[1])});assert.equal(r.status,200,await r.text());
   }
   const state=await fetch(api);assert.equal(state.status,200);const data=await state.json();
   assert.equal(data.development[id].phase,'open');assert.equal(data.development[id].kind,kind);assert.equal(data.account.deposit,100);
   const saved={version:2,mode:'national-63',scene:'indoor',locationId:id,floor:1,x:v.landing[0],y:v.landing[1],streetX:end[0],streetY:end[1]};
   const options={map,national:true,owner:true,schools:[],post:()=>null,width,originY,blocker,walkable,byDoor,builds,development:data.development,pedestrianRoadPlace,workplaceDoorApproach};
   assert.equal(resumeWorkplace(saved,options),map.venues.get(id));assert.equal(resumeWorkplace({...saved,streetY:saved.streetY+100},options),null);
   const reload=make();reload.syncSites(data.development);const recovered=workplaceDoorApproach(reload,id);
   assert.deepEqual(recovered,access);
   const page=await fetch('/open-world');gets++;assert.equal(page.status,200);assert.match(await page.text(),/xl32frontage581-/);
   for(const n of changed.filter(n=>n!=='/open-world.html')){
    const r=await fetch('/world63-assets'+n);gets++;assert.equal(r.status,200);assert.equal(sha(await r.text()),manifest.changed[n]);
   }
   results.push({id,kind,paidBySponsor:result.paid,door:access.facing,safeSurveyMeters:distance/24,presencePosts:6,restored:true,visitorBalance:100})
  }finally{env.db.close()}
 }
 console.log(JSON.stringify({main:manifest.main,gets,results,serverUnchanged:true,browserExecuted:false}));
}finally{rmSync(folder,{recursive:true,force:true})}
