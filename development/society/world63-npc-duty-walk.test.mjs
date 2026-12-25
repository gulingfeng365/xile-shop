import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../../site/city2d-region.js');
const {expand}=await import('../../site/city2d-roam.js');
const {identity,locate,routinePhase,second}=await import('../../site/city2d-routine.js');
const {blocker}=await import('../../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../../site/city2d-streets.js');
const {scope,planDuty,initialDuty,nextDuty,mergeDutyScene,initializeIsolatedDuty}=await import('./world63-npc-duty-walk.mjs');
const map=expand(region(simulate(0)),0,()=>{});
function fixture(city){
 let firm=city*12+1,officerId='civic-'+(firm*5+1),p=identity(officerId),companies=[];
 companies[firm]={city,sector:1,open:true,crew:Array.from({length:5},(_,i)=>({id:'civic-'+(firm*5+i),index:firm*5+i}))};
 let start;for(let i=0;i<1728;i++){const t=i*second;if(routinePhase(p,t).time===100&&routinePhase(p,t).index===1){start=t;break}}
 if(start==null)return null;
 const home=locate(map,p,start,companies);if(!home)return null;
 const checkpoint=locate(map,p,start+80*second+120000,companies);if(!checkpoint?.patrol)return null;
 const plan=planDuty(map,{officerId,companies,worldMs:start,scene:{city,room:'street',at:[checkpoint.x,checkpoint.y]}});
 return {city,officerId,companies,home,checkpoint,start,plan};
}
test('real map — representative existing roster mapped destinations and continuous protected edges',()=>{
 let found=0;for(const city of Array.from({length:63},(_,i)=>i)){
 const f=fixture(city);if(!f?.plan){console.log('no verified route',city);continue}
 found++;assert.equal(f.plan.officerId,f.officerId);assert.deepEqual(f.plan.route[0],f.home.door);
 for(let i=1;i<f.plan.route.length;i++){const a=f.plan.route[i-1],b=f.plan.route[i],n=Math.ceil(Math.hypot(...b.map((x,j)=>x-a[j]))/2);
 for(let j=0;j<=n;j++){const q=a.map((x,k)=>x+(b[k]-x)*j/n),t=map.at(...q);assert.equal(t?.place?.area?.city??t?.place?.city??t?.urbanCity,city);assert.ok(!blocker('street',...q,map,true));assert.notEqual(pedestrianRoadPlace(t,...q),'road')}}
 }console.log('verified mapped cities:',found,'/63');assert.ok(found>=5,'at least five mapped cities');
});
test('SQLite exclusive claim, continuous response, evidence rejection and return',()=>{
 const f=[0,2,3,10,62].map(fixture).find(f=>f?.plan);assert.ok(f);
 const d=mkdtempSync(join(tmpdir(),'duty-isolated-')),p=join(d,'one.sqlite');const a=new DatabaseSync(p),b=new DatabaseSync(p);
 try{const mixed=new DatabaseSync(':memory:');mixed.exec('CREATE TABLE players(id TEXT)');assert.throws(()=>initializeIsolatedDuty(mixed,scope),/dedicated/);mixed.close();assert.throws(()=>initializeIsolatedDuty(a),/scope/);const x=initializeIsolatedDuty(a,scope),y=initializeIsolatedDuty(b,scope);let t=f.start;
 let row=initialDuty(f.plan,'call1','game-epoch',1);assert.ok(x.claim(row));assert.equal(y.claim({...row,callId:'call2'}),false);
 let observe=req=>({request:req,complete:true,clear:true});
 const step=(command,extra={})=>x.step('call1',{command,clock:{epoch:'game-epoch',sceneRevision:1,worldMs:t+=1000},stationEligible:true,observe,...extra});
 assert.equal(step('depart',{observe:req=>({request:req,complete:false,clear:true})}),null);row=step('depart');assert.equal(row.status,'outbound');
 assert.equal(step('step',{clock:{epoch:'game-epoch',sceneRevision:1,worldMs:t+f.plan.estimatedTravelWorldMs+10000}}),null);
 assert.equal(x.get('call1').isolatedArrivalProven,false);
 assert.equal(mergeDutyScene([{id:f.officerId,room:'street'}],[row],'street').filter(q=>q.id===f.officerId).length,1);
 // The denied gap did not alter time; advance exactly one second per confirmed frame.
 while(row.status==='outbound'){row=step('step');assert.ok(row);assert.equal(row.formalArrival,false)}
 assert.equal(row.status,'on_scene');assert.equal(row.isolatedArrivalProven,true);assert.deepEqual(row.position,row.plan.route.at(-1));
 row=step('return');while(row.status==='returning'){row=step('step');assert.ok(row)}
 assert.equal(row.status,'at_station_door');row=step('release');assert.equal(row.status,'released');assert.equal(y.claim({...initialDuty(f.plan,'call2','game-epoch',1)}),true);
 }finally{a.close();b.close();rmSync(d,{recursive:true,force:true})}
})
