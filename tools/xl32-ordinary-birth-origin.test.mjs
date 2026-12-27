import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards,apartment} from '../site/city2d-atlas.js';
import {seats} from '../site/city2d-nation-data.js';
import {streetTop,national} from '../site/city2d-grid.js';
import {driveSurface} from '../site/city2d-drive-ground.js';
import {blocker} from '../site/city2d-geometry.js';

import {residentialUnits,residentialCapacity} from '../site/city2d-residential-units.js';
// The existing market lists unit one, not the entire building.
const marketHomes=new Set(wards.map((_,i)=>apartment(i).id));

function* originSites(world,index,seed=0){
 const area=wards[index];
 if(!area||!national)throw Error('出生点需要全国街区');
 for(let k=0;k<144;k++){
  const slot=(seed%144+k*37)%144;
  const i=area.i-6+slot%12,j=area.j-6+Math.floor(slot/12);
  const tile=world.at(i*840+420,streetTop(j)+280);
  if(!tile||tile.lake||tile.water||tile.avenue||tile.place?.area?.city!==area.city||
     tile.place?.area?.n!==area.n||tile.network?.tunnel)continue;
  for(const [door,point] of Object.entries(tile.stops||{})){
   const lot=tile.lots?.find(l=>l.plotId===door);
   if(!residentialCapacity(lot))continue;
   const reserved=marketHomes.has(door)?residentialUnits(lot).next().value?.home:null;
   const [u,v]=point;
   if(!Number.isFinite(u)||!Number.isFinite(v))continue;
   for(const distance of [24,40,56,72])for(const sign of [-1,1]){
    const x=Math.round(u)+sign*distance,y=Math.round(v);
    const safe=(a,b)=>world.at(a,b)===tile&&driveSurface(tile,a,b)==='sidewalk'&&!blocker('street',a,b,world,true);
    if(!safe(x,y)||!safe(x-8,y)||!safe(x+8,y)||!safe(x,y-6)||!safe(x,y+6))continue;
    let clear=true;
    for(let n=0;n<=distance;n+=2){
     const a=x+(u-x)*n/distance,b=y+(v-y)*n/distance;
     if(world.at(a,b)!==tile||blocker('street',a,b,world,true)||driveSurface(tile,a,b)==='paved'){clear=false;break}
    }
    if(clear)for(const unit of residentialUnits(lot,seed)){
     if(unit.home===reserved)continue;
     yield {x,y,city:area.city,ward:index,...unit,homeName:lot.name,i,j}
    }
   }
  }
 }
}

import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState} from '../development/society/storage.mjs';
import {view} from '../development/society/model.mjs';
import {handleBirthTrial,saveBirthSQL} from '../development/society/birth-trial.mjs';
import {ordinaryBirthOriginAuthority,initializeOrdinaryBirthFoot,captureOrdinaryBirthSQL,legalOrdinaryBirthPoint} from '../development/society/world63-ordinary-foot-origin.mjs';
test('actual original fresh birth writer can capture and initialize ordinary authority; disabled/historical/forged never grant',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const older=await guest(env.db,100),fresh=await guest(env.db,100),legacy=await guest(env.db,100),forged=await guest(env.db,100);
 let now=3600000;env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:1000});
 await processWorld(env,older.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 for(const who of [fresh,legacy,forged])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(who.id,JSON.stringify({...newBlankPlayer(),cid:'fixture-'+who.id,generation:1,bornAt:now}));
 for(const name of ['world63-pop-formal-durable-candidate','world63-pop-formal-generated-admission-candidate','world63-c38-formal-allocation-candidate','world63-formal-motion-encounter-candidate'])env.db.exec(readFileSync(new URL('../development/society/'+name+'.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const source=originSites(world,0,0),p=source.next().value;assert.ok(p);assert.ok(legalOrdinaryBirthPoint(world,p));
 const rooms=new Set([Number(p.room)]),offsets=new Set([0]);for(const q of source){if(q.door!==p.door)break;if(q.y!==p.y)throw Error('invalid birth source');rooms.add(Number(q.room));offsets.add(q.x-p.x)}
 assert.ok(rooms.size>=2);
 const addresses=[[0,p.city,Number(p.door.slice(5)),Number(p.room),p.x,p.y]];
 const layout={plans:[[[...rooms],[...offsets]]],index:[0]};
 const call=(who,authority)=>handleBirthTrial(new Request('https://ordinary-birth.invalid/open-world/birth-trial',{method:'POST',headers:{origin:'https://ordinary-birth.invalid','Content-Type':'application/json'},body:'{}'}),env,who.id,addresses,[who.id,''],layout,null,authority);
 // Even the internal authority alone cannot activate the new writer.
 assert.equal(captureOrdinaryBirthSQL(saveBirthSQL,env,ordinaryBirthOriginAuthority),saveBirthSQL);
 assert.equal((await call(legacy,ordinaryBirthOriginAuthority)).status,200);
 assert.equal((await readState(env.XILE_DB)).state.people[legacy.id].ordinaryFootOrigin,undefined);
 env.WORLD63_ORDINARY_BIRTH_FOOT_ORIGIN='owner-approved-fresh-birth-v1';
 const res=await call(fresh,ordinaryBirthOriginAuthority),birth=await res.json();assert.equal(res.status,200,JSON.stringify(birth));assert.ok(birth.home.registration);
 const state=(await readState(env.XILE_DB)).state,stored=state.people[fresh.id];assert.equal(stored.ordinaryFootOrigin.kind,'ordinary-fresh-birth-v1');assert.deepEqual([stored.ordinaryFootOrigin.x,stored.ordinaryFootOrigin.y],[birth.home.x,birth.home.y]);
 const head=env.db.prepare("SELECT x,y,cid,generation,seq,last_request FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").get(fresh.id);
 assert.ok(head,'actual original writer must establish a true head before any map movement');assert.deepEqual([head.x,head.y],[birth.home.x,birth.home.y]);assert.equal(head.cid,stored.cid);assert.equal(head.generation,1);
 const receipt=env.db.prepare("SELECT kind,source_receipt FROM world63_formal_motion_receipts WHERE subject_kind='player' AND subject_key=?").get(fresh.id);assert.equal(receipt.kind,'verified-arrival-anchor');assert.equal(receipt.source_receipt,'birth-registration:'+birth.home.registration);
 // Original legacy birth address and arbitrary raw visual sample cannot seed a head.
 assert.equal((await initializeOrdinaryBirthFoot(env,legacy.id,'historical-address',ordinaryBirthOriginAuthority)).ok,false);
 env.db.prepare("INSERT INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)").run(forged.id,'street',birth.home.x,birth.home.y,0,Date.now(),'fixture');
 assert.equal((await initializeOrdinaryBirthFoot(env,forged.id,birth.home.registration,ordinaryBirthOriginAuthority)).ok,false);
 assert.equal((await initializeOrdinaryBirthFoot(env,fresh.id,birth.home.registration,ordinaryBirthOriginAuthority)).ok,false);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM world63_formal_motion_heads WHERE subject_kind='player'").get().n,1);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM world63_formal_motion_receipts WHERE subject_kind='player'").get().n,1);
 assert.equal(view((await readState(env.XILE_DB)).state,fresh.id,[0]).me.ordinaryFootOrigin,undefined);
 console.log('actual ordinary fresh birth writer',JSON.stringify({position:[head.x,head.y],legalHome:birth.home.home,identity:true,originalWriterAtomicMarker:true,actualMotionReceipt:true,legacyRejected:true,rawRejected:true,replayDenied:true,private:true}));
})
