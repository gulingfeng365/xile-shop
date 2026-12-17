import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readOfficialInventory} from '../../site/xile-owned-inventory.mjs';
import {officialBicycleSku,readOfficialBicyclePickup,locatePaidOfficialBicycle} from '../../site/xile-owned-bicycle.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,driveSurface} from '../../site/city2d-drive-ground.js';
import {cycleAccessPoint,cycleCanMount,advanceCycle} from '../../site/city2d-two-wheel.js';

test('official paid backpack entitlement permits one mapped bicycle, no fixture bike or account crossover',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const read=path=>readFileSync(new URL('../../database/'+path+'.sql',import.meta.url),'utf8');
 for(const path of ['schema','migrations/youdan-bank','migrations/youdan-debit-checkout','migrations/youdan-credit','migrations/nutrition'])
  db.exec(read(path));
 const D1={prepare(sql){const q=db.prepare(sql);const bind=(...args)=>({first:()=>q.get(...args),all:()=>({results:q.all(...args)})});return {...bind(),bind}}};
 assert.equal(await readOfficialBicyclePickup(D1,'owner'),null,'feature unavailable before title exists');
 db.exec('CREATE TABLE owned_standard_bicycle (user_id TEXT PRIMARY KEY REFERENCES users(id), order_item_id TEXT NOT NULL UNIQUE REFERENCES order_items(id))');
 for(const uid of ['owner','stranger','unpaid','different-owner'])db.prepare("INSERT INTO users VALUES(?,?,'','',125,'')").run(uid,uid);
 const receipt=crypto.randomUUID(),unpaid=crypto.randomUUID();
 for(const [id,uid,item] of [['order-paid','owner',receipt],['order-unpaid','unpaid',unpaid]]){
  db.prepare("INSERT INTO orders VALUES(?,?,?,25,'2001')").run(id,uid,crypto.randomUUID());
  db.prepare("INSERT INTO order_items VALUES(?,?,?,'标准自行车',25,1,25)").run(item,id,officialBicycleSku);
 }
 db.prepare('INSERT INTO owned_standard_bicycle VALUES(?,?)').run('owner',receipt);
 db.prepare('INSERT INTO owned_standard_bicycle VALUES(?,?)').run('unpaid',unpaid);
 db.prepare("INSERT INTO wallet_ledger VALUES(?,?,-25,'purchase','order-paid','','2001')").run('fixture-ledger','owner');
 // These are controlled canonical checkout artifacts, not a live purchase.
 const inventory=await readOfficialInventory(D1,'owner');
 assert.equal(inventory.find(v=>v.id===officialBicycleSku).quantity,1);
 const title=await readOfficialBicyclePickup(D1,'owner');
 assert.deepEqual(title,{kind:'standard-bicycle-v1',sku:officialBicycleSku,id:receipt});
 assert.equal(await readOfficialBicyclePickup(D1,'unpaid'),null);
 assert.equal(await readOfficialBicyclePickup(D1,'stranger'),null);
 const world=expand(region(simulate(0)),0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const surface=(x,y)=>driveSurface(world.at(x,y),x,y);
 const clear=(from,to)=>clearDriveHull(world,[13,4],to.x,to.y,to.heading);
 const geometry={walkable,surface,clear};
 assert.equal(locatePaidOfficialBicycle(title,[],geometry),null);
 assert.equal(locatePaidOfficialBicycle(null,inventory,geometry),null);
 assert.equal(locatePaidOfficialBicycle(title,inventory,{...geometry,clear:()=>false}),null);
 const cycle=locatePaidOfficialBicycle(title,inventory,geometry);
 assert.equal(cycle?.titleId,receipt);
 const [x,y]=cycleAccessPoint(cycle,cycle,{walkable});
 assert.equal(cycleCanMount(cycle,{x:x+90,y:y+90},geometry),false);
 assert.equal(cycleCanMount(cycle,{x,y},geometry),true);
 let moved=cycle;
 for(let i=0;i<12;i++)moved=advanceCycle(moved,{x:1,y:0},.04,geometry);
 assert.ok(moved.x>cycle.x+10);
 assert.equal(moved.titleId,receipt);
 assert.equal(db.prepare("SELECT balance FROM users WHERE id='owner'").get().balance,125);
 assert.equal(db.prepare('SELECT count(*) n FROM wallet_ledger').get().n,1);
 db.prepare("UPDATE owned_standard_bicycle SET user_id='different-owner' WHERE user_id='owner'").run();
 assert.equal(await readOfficialBicyclePickup(D1,'different-owner'),null,'foreign order cannot become another title');
});
