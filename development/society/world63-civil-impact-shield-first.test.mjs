import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {createRebuildWorld} from '../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
const impact=await import(process.env.IMPACT_MODULE?pathToFileURL(process.env.IMPACT_MODULE):'../../site/city2d-vehicle-impact.js');
const {applyImpactVitals,impactCaption,recoverImpactActor,createStreetImpactContinuity,streetImpactIdentity}=impact;
const districtId='YD-XL-XLC-YX';
const root=new URL('../map-versioning/rebuild/rail-map/',import.meta.url);
const permitted=new Map([
 ['306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'],
 ['83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee','8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4']
]);
async function fixture(){
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN||new URL('pin.json',root))),bytes=readFileSync(process.env.REBUILD_DISTRICT||new URL('districts/'+districtId+'.json',root));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),permitted.get(pin.manifestDigest));
 const raw=JSON.parse(bytes),dm=openDistrict(raw),legacy=new Set(raw.legacy.map(row=>row[0]));
 const map={pin:()=>pin,view:()=>({manifest:{directory:{digest:pin.manifestDigest}},isLegacy:id=>legacy.has(id)}),district:async id=>{assert.equal(id,districtId);return dm},subscribe(){}};
 const rebuild=createRebuildWorld(map),world=rebuild.install(expand(region(simulate(0)),0,()=>{}),()=>{});
 const centre=[7889016,8451248];await rebuild.ensure(...centre);
 const placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
 let foot;
 for(let dx=-120;dx<=120&&!foot;dx+=6)for(let dy=-120;dy<=120&&!foot;dy+=6){
  const x=centre[0]+dx,y=centre[1]+dy;
  if(placeAt(x,y)==='road'&&placeAt(x-37,y)==='road'&&placeAt(x-23,y)==='road'&&
   !blocker('street',x,y,world)&&world.at(x,y)?.rebuild)foot=[x,y];
 }
 assert.ok(foot,'native signed road point');return {pin,world,foot,placeAt};
}
function immediate(f){
 const [x,y]=f.foot,proof=streetImpactIdentity({player:true,scopeKey:'isolated-owner-test'});
 assert.equal(proof.kind,'player');
 const person={id:'isolated-test-role',identity:proof.kind+':'+proof.key,player:true,x,y};
 const sample=(sampler,at,body,people=[person])=>sampler.sample({scope:f.world,topology:f.pin.manifestDigest,now:at,bodies:body,people,placeAt:f.placeAt});
 const cars=u=>[{route:'existing-civilian-artwork-test',kind:'car',level:'surface',ordinary:true,x:u,y,c:1,s:0,halfLength:20,halfWidth:10}];
 const s=createStreetImpactContinuity();
 assert.deepEqual(sample(s,1000,cars(x-37)),[]);
 const events=sample(s,1100,cars(x-23));assert.equal(events.length,1);
 assert.equal(events[0].personId,person.id);
 assert.deepEqual(sample(s,1200,cars(x-21)),[],'no repeated existing contact');
 const anon={...person,player:false,id:'model',modelOnly:true,formalPresence:false};
 assert.equal(streetImpactIdentity(anon),null);
 const rejected=createStreetImpactContinuity();sample(rejected,1000,cars(x-37),[anon]);assert.deepEqual(sample(rejected,1100,cars(x-23),[anon]),[]);
 return events[0];
}
test('existing accepted game contact consumes natural shield before HP on original signed surface',{skip:process.env.CITY_NATIONAL!=='1',timeout:60000},async()=>{
 const hit=immediate(await fixture()),actor={health:100,vitals:{natural:30},cid:'isolated-owner-test',generation:1};
 const applied=applyImpactVitals(actor,hit.speed,1100);
 assert.equal(applied.applied,true);
 assert.deepEqual([applied.actor.vitals.natural,applied.actor.health],[0,90]);
 assert.deepEqual([applied.hit.shieldLost,applied.hit.healthLost],[30,10]);
 assert.equal(applied.hit.bloodless,true);assert.equal(applied.actor.combatRecoverAt,11100);
 assert.deepEqual([actor.vitals.natural,actor.health],[30,100]);
 assert.equal(recoverImpactActor(applied.actor,11099).applied,false);
 assert.equal(recoverImpactActor(applied.actor,11100).applied,true);
});
test('same contact budget: still-protected, exhausted, earlier-damaged or old-save default actors',()=>{
 const cases=[[100,40,100,0,100],[100,20,100,0,80],[100,0,100,0,60],[80,13,100,0,53],[88,30,60,18,88],[100,0,0,0,100]];
 for(const [health,shield,speed,expectShield,expectHealth] of cases){
  const actor={health,vitals:{natural:shield}},out=applyImpactVitals(actor,speed,0);
  assert.deepEqual([out.actor.vitals.natural,out.actor.health],[expectShield,expectHealth]);
 }
 const legacy=applyImpactVitals({},100,0);
 assert.deepEqual([legacy.actor.vitals.natural,legacy.actor.health],[0,90]);
});
test('the life floor and actual feedback agree; no permanent death or extra HP deduction',()=>{
 const down=applyImpactVitals({health:8,vitals:{natural:0}},60,50);
 assert.equal(down.actor.health,1);assert.equal(down.actor.injury,'requires-care');
 assert.equal(down.hit.injury,'requires-care');assert.equal(down.hit.down,true);
 assert.equal(impactCaption(down.hit),'车辆撞击 · 倒地');
 const heavy=applyImpactVitals({health:100,vitals:{natural:40}},200,50);
 assert.deepEqual([heavy.actor.health,heavy.actor.vitals.natural],[10,0]);
 assert.equal(heavy.actor.combatKnockdown.until,10050);assert.equal(heavy.hit.bloodless,true);
 assert.equal(heavy.hit.shieldLost+heavy.hit.healthLost,130);
});
