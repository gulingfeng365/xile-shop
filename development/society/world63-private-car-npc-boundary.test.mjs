import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,view} from './model.mjs';
import {fixedWorkers,resident} from '../../site/city2d-jobs.js';
import {fleet,quoteCar,permitted} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

test('ordinary NPC roster cannot inherit a nearby title or overbook an existing marked bay',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));expand(world,0,()=>{});
 const s=create(1700000000000),npc=resident(8,0);
 assert.equal(s.npcs.length,fixedWorkers);
 assert.ok(s.npcs.every(p=>!Object.hasOwn(p,'caravan')),'found a new legitimate NPC ownership source; audit instead of assuming everyone owns a car');
 assert.ok(!Object.hasOwn(s.people,npc.id));
 const model=fleet.findIndex(x=>x[4]==='sedan'),ids=['isolation-licensed-a','isolation-licensed-b'];
 const title=id=>{
  const v=view(s,id);
  return activeDepotTitle(v,index=>permitted(index,v.me,v.firms[v.me.firm]),model);
 };
 for(const id of ids)act(s,id,{type:'rentCar',city:0,model,price:quoteCar(model).daily});
 assert.equal(title(npc.id),null);
 const owned=ids.map(title);
 assert.notEqual(owned[0].key,owned[1].key);
 assert.notEqual(owned[0].plate,owned[1].plate);
 const a=chooseRegisteredDepotBay(world,owned[0]);
 const b=chooseRegisteredDepotBay(world,owned[1]);
 assert.ok(a.ok&&b.ok);
 assert.equal(a.pickup.key,b.pickup.key,'this actual centre has a shared competing marked apron');
 const reserved=[a.reservedFootprint];
 const after=chooseRegisteredDepotBay(world,owned[1],{reserved});
 assert.deepEqual(after,{ok:false,reason:'no-verified-bay'});
 assert.equal(title(npc.id),null);
 assert.ok(!Object.hasOwn(s.people,npc.id),'read-only parking discovery cannot create an identity or title');
});
