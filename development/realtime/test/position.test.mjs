import test from 'node:test';
import assert from 'node:assert/strict';
import {PositionEvidence} from '../src/position.mjs';
import {member,isolated} from '../fixtures/connection.mjs';
import {world} from '../fixtures/guests.mjs';

function setup(reader){
 const r=isolated(),c=r.join(member());
 const trusted=new WeakSet(),make=()=>{const p={...c.actor,seen:r.now()};trusted.add(p);return p};
 const source=new PositionEvidence({read:()=>reader(make),now:r.now,current:()=>!c.closed,
  verify:(c,p)=>trusted.has(p)});
 return {r,c,make,source};
}
test('one owner lookup for concurrent actions, fresh evidence never waits, expired or forged evidence refused',async()=>{
 let reads=0;const {r,c,source,make}=setup(make=>{reads++;return make()});
 assert.equal(source.remember(c,{...make()},'armory'),false);
 const [a,b]=await Promise.all([source.confirm(c,'armory'),source.confirm(c,'armory')]);
 assert.equal(a,b);assert.equal(reads,1);
 r.advance(2999);assert.equal(await source.confirm(c,'armory'),a);
 r.advance(1);const fresh=await source.confirm(c,'armory');assert.notEqual(fresh,a);assert.equal(reads,2);
 assert.ok(source.good(c,fresh,'armory'));
 for(const patch of [{room:'hall:1'},{owner:2},{life:2},{handle:'device2'},{epoch:'another'},{vehicle:true},{x:100}]){
  const old=c.actor;c.actor={...old,...patch};
  assert.equal(source.good(c,fresh,'armory'),false);c.actor=old;
 }
 assert.equal(await source.confirm(c,'unregistered'),null);
 c.frozen=true;assert.equal(await source.confirm(c,'work'),null);
});
test('a late refresh cannot survive cancellation, changing floors or switching vehicles',async()=>{
 for(const fault of ['clear','room','vehicle','access']){
  let answer;
  const {r,c,source,make}=setup(()=>new Promise(res=>answer=res));
  const p=make(),wait=source.confirm(c,'foot');
  await Promise.resolve();
  if(fault==='clear')source.clear(c);
  if(fault==='room')c.actor.room='home:2';
  if(fault==='vehicle')c.actor.vehicle=true;
  if(fault==='access')r.region.revoke(c.actor.handle);
  answer(p);assert.equal(await wait,null);
 }
});
test('R849 original SQL read for fixture position, leave and role change invalidate the proof, zero additional writes',async t=>{
 const w=world();t.after(w.close);
 const a=await w.add(),actor=member(a.alias,{x:350,y:220,expires:Date.now()+10000});
 const r=isolated(actor),c=r.join(actor),valid=new WeakSet();
 const query=w.db.prepare('SELECT alias,room,x,y,vehicle,seen FROM society_presence WHERE actor=?');
 const source=new PositionEvidence({current:()=>true,verify:(c,p)=>valid.has(p),read(){
  const row=query.get(a.id),proof={...actor,...row,vehicle:!!row.vehicle};
  valid.add(proof);return proof;
 }});
 const n=w.writes();
 const p=await source.confirm(c,'work');assert.ok(p);
 assert.equal(await source.confirm(c,'farm'),p);
 assert.equal(await source.confirm(c,'parking'),null);assert.equal(w.writes(),n);
 await a.enter({leave:true});source.clear(c);
 assert.equal(await source.confirm(c,'armory'),null);
});
