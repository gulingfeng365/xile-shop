import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {isolatedFleetConditionDDL,makeIsolatedFleetCondition} from './world63-fleet-contact-condition.mjs';
const mapSource=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const hudMatch=mapSource.match(/    const condition=world63OwnerPlay&&drivingRegistered[^\n]+\n    const label=[^\n]+/);
assert.ok(hudMatch);
const drawHudLabel=new Function('society','world63OwnerPlay','drivingRegistered','speed','reverse',hudMatch[0]+'\nreturn label;');
const readLabel=caravan=>drawHudLabel({tradeSnapshot:()=>({me:{caravan}})},true,true,0,false);
const city=0,plate=fleetPlate(city,41),vehicleId='fixture-registration-11';
const actor={uid:'qa-fixture',cid:'fixture-character-one',generation:4,worldEpoch:'fixture-world-registered'};
let seq=0;
function wrap(db){
 return {prepare(sql){return {bind(...params){const named=Object.fromEntries(params.map((value,i)=>['?'+(i+1),value]));
  return {async first(){return db.prepare(sql).get(named)},
   async run(){return {meta:db.prepare(sql).run(named)}}}
 }}}}
}
function fixture(t){
 const uri='file:isolated-fleet-contact-'+(++seq)+'?mode=memory&cache=shared';
 const db=new DatabaseSync(uri);
 db.exec('PRAGMA foreign_keys=ON;'+isolatedFleetConditionDDL+'CREATE TABLE fixture_wallet(balance INTEGER);INSERT INTO fixture_wallet VALUES (37);');
 db.prepare('INSERT INTO fixture_fleet_title VALUES(?,?,?,?,1,91,5)').run(vehicleId,actor.uid,city,plate);
 db.prepare('INSERT INTO fixture_fleet_actor VALUES(?,?,?,?)').run(actor.uid,actor.cid,actor.generation,actor.worldEpoch);
 db.prepare('INSERT INTO fixture_fleet_motion VALUES(?,?,?,?,?,3,31,11000,?)')
  .run(actor.uid,actor.cid,actor.generation,actor.worldEpoch,vehicleId,'surface');
 const owner=Object.freeze({}),source=new Map();
 const fresh=()=>makeIsolatedFleetCondition({enabled:true,owner,readCommittedContact:async key=>source.get(key)});
 const edge={...actor,episodeId:'first-contact',vehicleId,city,plate,controlRevision:3,frameRevision:31,motionMs:11000,
  level:'surface',drivingLevel:'surface',counterpartId:'solid-fixture-car',counterpartKind:'solid-vehicle',
  counterpartLevel:'surface',motionDisposition:'blocked-solid-contact',episodeStart:true,startedOverlapping:false};
 source.set(edge.episodeId,edge);
 t.after(()=>{if(db.isOpen)db.close()});
 const adapter=wrap(db),svc=fresh();
 return {db,adapter,source,fresh,owner,edge,uri,
  submit:(who=owner,key=edge.episodeId)=>svc.applyContact(adapter,who,key),
  read:(scope=actor)=>svc.readCondition(adapter,scope),
  count:()=>db.prepare('SELECT count(*) AS n FROM fixture_fleet_contact').get().n,
  balance:()=>db.prepare('SELECT balance FROM fixture_wallet').get().balance};
}
test('one original same-layer contact, exact replay under concurrency, closed service reload reads stored condition',async t=>{
 const f=fixture(t);
 assert.match(readLabel(await f.read()),/车况 91%/);
 const results=await Promise.all([f.submit(),f.submit()]);
 assert.equal(results.filter(x=>x.ok&&!x.replay).length,1);
 assert.equal(results.filter(x=>x.ok&&x.replay).length,1);
 assert.equal(f.count(),1);assert.equal(f.balance(),37);
 for(const r of results){
  assert.equal(r.receipt.conditionAfter,90);
  assert.equal(r.receipt.conditionRevision,6);
 }
 // UI reload uses a fresh service and DB connection, not preloaded client condition.
 const reopened=new DatabaseSync(f.uri);t.after(()=>reopened.close());
 f.db.exec('DELETE FROM fixture_fleet_motion');
 f.db.close();
 const newView=f.fresh();
 const saved=await newView.readCondition(wrap(reopened),actor);
 assert.deepEqual(saved,{vehicleId,city,plate,condition:90,revision:6});
 assert.match(readLabel(saved),/车况 90%/);
 assert.doesNotMatch(readLabel(null),/车况/);
 assert.equal(await newView.readCondition(wrap(reopened),{...actor,cid:'other-life'}),null);
});
test('same controls but rendering-only, wrong layer, overlap, stale or fake ownership never change condition',async t=>{
 const f=fixture(t);
 assert.equal((await f.submit({})).code,'authority-unavailable');
 for(const [i,detail] of Object.entries([
  {motionDisposition:'visual-reconciliation'}, {motionDisposition:'tunnel-through'},
  {counterpartLevel:'underpass'}, {startedOverlapping:true}, {episodeStart:false},
  {counterpartKind:'pedestrian'}, {city:1}, {plate:fleetPlate(0,99)},
  {motionMs:10999}, {controlRevision:2}, {frameRevision:30}, {cid:'stale-character'},
  {worldEpoch:'different-world'}, {vehicleId:'another-title'}
 ])){
  const key='invalid-edge-'+i;
  f.source.set(key,{...f.edge,...detail,episodeId:key});
  assert.equal((await f.submit(f.owner,key)).ok,false,key);
 }
 f.db.exec("UPDATE fixture_fleet_actor SET cid='new-life'");
 assert.equal(await f.read(),null);
 assert.equal((await f.submit()).ok,false);
 assert.equal(f.count(),0);assert.equal(f.balance(),37);
 assert.equal((await f.read({...actor,cid:'new-life'})).condition,91);
});
test('one atomic write: failure rolls back receipt and wear; retry applies once, duplicate frame rejected',async t=>{
 const f=fixture(t);
 f.db.exec(`CREATE TRIGGER break_title AFTER UPDATE ON fixture_fleet_title BEGIN SELECT RAISE(ABORT,'fixture write failure'); END;`);
 assert.equal((await f.submit()).code,'contact-commit-failed');
 assert.equal(f.count(),0);assert.equal((await f.read()).condition,91);
 f.db.exec('DROP TRIGGER break_title');
 assert.equal((await f.submit()).receipt.conditionAfter,90);
 const otherEpisode='different-id-same-frame';
 f.source.set(otherEpisode,{...f.edge,episodeId:otherEpisode});
 assert.equal((await f.submit(f.owner,otherEpisode)).code,'contact-stale-or-duplicate-frame');
 assert.deepEqual([f.count(),(await f.read()).condition,f.balance()],[1,90,37]);
});
