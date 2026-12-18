import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {cityNames} from '../../site/city2d-cities.js';
import {national} from '../../site/city2d-grid.js';
import {originY,width,region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {shiftMs,towns} from '../../site/city2d-jobs.js';
import {homeLeaseTiming,homeLeaseTimingText} from '../../site/city2d-world-calendar.js';
import {civicDestination} from '../../site/city2d-destination-search.js';

const source=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const start=source.indexOf('   const homeTiming=world63OwnerPlay?homeLeaseTiming(data):null;');
const end=source.indexOf("   action(row,'医院护理 12'",start);
assert.ok(start>=0&&end>start);
const render=new Function('ctx','const {world63OwnerPlay,homeLeaseTiming,homeLeaseTimingText,data,me,card,el,cityNames,city,button,sync,wards,towns,apartment,travel,dialog,action,work,row}=ctx;\n'+source.slice(start,end));
function ui(data){
 let seed,closed=0;const writes=[],controls=[];
 const el=(parent,tag,label)=>{
  const x={tag,label,parent,options:[],value:'',setAttribute(k,v){this[k]=v},replaceChildren(){this.options=[];this.value=''}};
  if(tag==='option'){
   let value;
   Object.defineProperty(x,'value',{set(v){value=String(v);if(parent.options.length===1)parent.value=value},get(){return value}});
   parent.options.push(x)
  }
  controls.push(x);return x
 };
 const button=(parent,label,click)=>{const x=el(parent,'button',label);x.click=click;return x};
 const card=(label,detail)=>el({},'card',label);
 render({data,me:data.me,el,card,button,apartment,wards,towns,city:0,cityNames,world63OwnerPlay:true,
  homeLeaseTiming,homeLeaseTimingText,sync:c=>writes.push(c),travel:t=>{seed=t},
  dialog:{close(){closed++}},action(){},work:false,row:{}});
 return {controls,writes,get seed(){return seed},get closed(){return closed}};
}

(national?test:test.skip)('a real lease keeps its rights and wallet while previewing a different exact, vacant apartment entrance',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const now=shiftMs*120,account=await guest(env.db,1530),actors=create(now);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:now,motionMs:0,revision:11,rate:1.5,paused:false})}});
 const held=wards.findIndex(w=>w.city===0);
 // Existing lease fixture from the same model as the normal rent transaction.
 act(actors,account.id,{type:'lease',unit:held});
 Object.assign(actors.people[account.id],{cid:'isolated-existing-tenant',generation:1});
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(actors));
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,now),...writeState(env.XILE_DB,actors,2)]);
 const app=world63OwnerEntry({}),origin='https://housing-view-fixture.invalid';
 const read=async path=>{
  const response=await app.fetch(new Request(origin+path,{headers:{'X-Xile-Map-Mode':'national-63',
   Cookie:'__Host-xile_session='+account.token}}),env);
  const json=await response.json();assert.equal(response.status,200,JSON.stringify(json));return json
 };
 const pack=()=>JSON.stringify(Object.fromEntries(['society_world','society_entities','society_receipts','bank_accounts','bank_events','orders','order_items','wallet_ledger']
  .map(table=>[table,env.db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()])));
 const before=pack(),data=await read('/api/world/world63/society');
 assert.equal(homeLeaseTiming(data)?.active,true);
 const prior=await read('/api/world/world63/home-build');
 assert.equal(prior.unit,apartment(held).id+':1');
 const world=region(simulate(0));expand(world,0,()=>{});
 const opt={lookup:(i,j)=>world.at(i*width,originY(j)),walkable:(x,y)=>!blocker('street',x,y,world,true),
  streetPlace:(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y),approximate:true};
 const view=ui(data);
 const look=view.controls.find(c=>c.label==='查看公寓门口'),list=view.controls.find(c=>c['aria-label']==='可租住房');
 assert.ok(look&&list);assert.ok(!view.controls.some(c=>c.label==='租住七天'));
 assert.ok(view.controls.some(c=>c.label==='回公寓'));
 const selected=list.options.map(o=>Number(o.value)).find(apartmentUnit=>civicDestination({...apartment(apartmentUnit),kind:'apartment-preview',apartmentUnit},opt));
 assert.ok(Number.isSafeInteger(selected)&&selected!==held,'require an actual, safely approachable apartment');
 list.value=String(selected);list.onchange();
 assert.equal(look.disabled,false);
 const race=ui({...data,occupied:[...data.occupied]});
 const raceList=race.controls.find(c=>c['aria-label']==='可租住房');
 raceList.value=String(selected);raceList.onchange();
 // A blank selection cannot accidentally resolve to valid ward zero.
 raceList.value='';race.controls.find(c=>c.label==='查看公寓门口').click();assert.equal(race.seed,undefined);
 look.click();assert.equal(view.closed,1);assert.equal(view.writes.length,0);
 const chosen=view.seed,p=civicDestination(chosen,opt);
 assert.equal(p.id,apartment(selected).id);assert.equal(p.approximate,undefined);
 for(const bad of [{...chosen,id:apartment(held).id},{...chosen,door:apartment(held).id},
  {...chosen,i:chosen.i+1},{...chosen,apartmentUnit:held}])assert.equal(civicDestination(bad,opt),null);
 assert.equal(civicDestination(chosen,{...opt,walkable:()=>false}),null);
 const again=await read('/api/world/world63/society'),current=await read('/api/world/world63/home-build');
 assert.deepEqual(again.me.lease,data.me.lease);
 assert.equal(again.account.deposit,data.account.deposit);
 assert.deepEqual(current,prior);assert.equal(pack(),before);
});

test('the official rental list retains its original rent action and rejects a stale viewing selection',()=>{
 const data={me:{},occupied:[],tick:0,paused:false};
 const view=ui(data),list=view.controls.find(c=>c['aria-label']==='可租住房');
 const look=view.controls.find(c=>c.label==='查看公寓门口'),originalRent=view.controls.find(c=>c.label==='租住七天');
 assert.ok(look&&originalRent);assert.equal(look.disabled,false);
 data.occupied.push(Number(list.value));
 look.click();assert.equal(view.seed,undefined);assert.equal(view.closed,0);assert.deepEqual(view.writes,[]);
});
