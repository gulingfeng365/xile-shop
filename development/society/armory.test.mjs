import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,advance,create,view} from './model.mjs';
import {models,market,seconds} from '../../site/city2d-armory.js';
import {detention,detentionRoom} from '../../site/city2d-law.js';
import {sidearmVolume} from '../../site/city2d-armory-art.js';

const place={...market,alias:'north'};
const command=(s,player,op,fields={},spot=place,peers=[])=>
 act(s,player,{type:'armory',op,model:'comet',...fields},null,spot,peers);
const legal=(s,player,a,spot=place,peers=[])=>
 act(s,player,{type:'legal',...a},null,spot,peers);
const clock=3600000;

test('Ten distinct solid original models remain obtainable and switchable',()=>{
 const s=create(clock);
 const entries=Object.entries(models).filter(([id])=>['comet','flare','shuttle','osprey','owl','meteor','rivet','elm','copper','ferry'].includes(id));
 assert.equal(entries.length,10);
 assert.deepEqual(entries.reduce((groups,[,m])=>({...groups,[m.family]:(groups[m.family]||0)+1}),{}),{制式:6,土制:4});
 const silhouettes=new Set();
 for(const [model,spec] of entries){
  assert.equal(command(s,'a','buy',{model}),-spec.cost);
  command(s,'a','equip',{model});
  assert.equal(view(s,'a').me.armory.selected,model);
  const volume=sidearmVolume({model,finish:0,trim:false});
  assert.ok(volume.faces.length>20);
  assert.ok(volume.faces[0].points[0][2]<0&&volume.faces[1].points[0][2]>0);
  silhouettes.add(JSON.stringify(volume.faces[0].points));
 }
 assert.equal(silhouettes.size,10);
 assert.ok(Object.keys(models).length>10);
});

test('Confirmed player damage is private-by-alias and escalates to criminal custody and court',()=>{
 const s=create(clock),peers=[{actor:'private-target',alias:'public-target',x:161,y:243}];
 command(s,'owner','buy');
 command(s,'owner','equip');
 command(s,'owner','fire',{dx:2,dy:63},place,peers);
 assert.equal(s.people['private-target'].health,75);
 assert.equal(s.people['private-target'].vitals.natural,0);
 assert.equal(s.armorySignals.at(-1).impact.id,'public-target');
 assert.equal(JSON.stringify(s.armorySignals).includes('private-target'),false);
 assert.equal(s.people.owner.armory.case.offences.at(-1).classification,'犯罪');
 assert.throws(()=>command(s,'owner','fire',{dx:2,dy:63},place,peers),/发射动作/);
 const file=s.people.owner.armory.case;
 advance(s,file.arrival+seconds*4);
 command(s,'owner','surrender');
 assert.equal(file.stage,'criminalHold');
 assert.deepEqual(file.seized,['comet']);
 assert.deepEqual(s.people.owner.armory.items,{});
 assert.throws(()=>act(s,'owner',{type:'rest'}),/拘留/);
 assert.throws(()=>command(s,'owner','release'),/尚未结束/);
 const desk={room:detentionRoom(file.city)+':1',x:detention.desk[0],y:detention.desk[1]};
 command(s,'owner','statement',{},desk);
 const hearing=file.hearing;
 advance(s,hearing);
 assert.equal(file.stage,'sentence');
 assert.ok(file.judgment.charged.includes('持枪伤人'));
 command(s,'owner','appeal',{},desk);
 assert.ok(file.appealed);
 advance(s,file.until);
 command(s,'owner','release',{},desk);
 assert.equal(s.people.owner.armory.case,undefined);
 assert.equal(s.people.owner.armory.convictions,1);
});

test('Cover stops a shot and a hit on a tracked prop moves the same object',()=>{
 const s=create(clock);
 command(s,'a','buy');command(s,'a','equip');
 const peer={actor:'indoor',alias:'blocked',x:161,y:155};
 command(s,'a','fire',{dx:0,dy:-80,hit:false},place,[peer]);
 assert.equal(s.armorySignals.at(-1).impact.kind,'stone');
 assert.equal(s.people.indoor,undefined);
 advance(s,s.now+seconds);
 const object={number:1,room:'street',x:176,y:239,firm:5,ticket:14,until:s.tick+1};
 s.lostObjects=[object];
 command(s,'a','fire',{dx:25,dy:63});
 const strike=s.armorySignals.at(-1).impact;
 assert.equal(strike.kind,'paper');
 assert.equal(strike.id,'parcel:1');
 assert.ok(object.y>239);
 assert.equal(object.ticket,14);
});

test('Repealing theft blocks reports and dispatch for both cabinet and armory theft',()=>{
 const s=create(clock);
 act(s,'mayor',{type:'counter',choice:'borrow',firm:0});
 Object.assign(s.people.mayor,{role:4,firm:0});
 const enact=(id,statute,enabled,revision)=>legal(s,id,{op:'enact',statute,enabled,revision});
 assert.throws(()=>enact('unqualified','theft',false,0),/市长/);
 enact('mayor','theft',false,0);
 command(s,'thief','steal');
 assert.ok(s.people.thief.armory.items.comet);
 assert.equal(s.people.thief.armory.case,undefined);
 assert.ok(!s.armorySignals?.some(e=>e.kind==='theft'));
 let observed=s.legalEvents.at(-1);
 assert.throws(()=>legal(s,'witness',{op:'report',number:observed.number},{...place,alias:'watcher'}),/不予受理/);

 act(s,'borrower',{type:'counter',choice:'take',firm:5},null,place);
 assert.equal(s.people.borrower.carried.missing,false);
 assert.equal(s.firms[5].onShelf,3);
 assert.equal(s.firms[5].lossReports,undefined);
 assert.throws(()=>enact('mayor','theft',true,0),/请刷新/);
 enact('mayor','theft',true,1);
 assert.throws(()=>legal(s,'witness',{op:'report',number:observed.number},{...place,alias:'watcher'}),/不予受理/);
 command(s,'other','steal');
 assert.ok(s.people.other.armory.case);
});

test('A report under the live anti-discrimination rule dispatches police exactly once',()=>{
 const s=create(clock),listener={actor:'guest',alias:'guest-nearby',x:174,y:220};
 const report=(number)=>legal(s,'witness',{op:'report',number},{...place,alias:'witness-nearby'});
 legal(s,'speaker',{op:'verbal',target:listener.alias},place,[listener]);
 assert.throws(()=>report(s.legalEvents.at(-1).number),/不予受理/);
 Object.assign(s.people.speaker,{role:4,firm:0});
 legal(s,'speaker',{op:'enact',statute:'discrimination',enabled:true,revision:0});
 advance(s,s.now+6*seconds);
 legal(s,'speaker',{op:'verbal',target:listener.alias},place,[listener]);
 const event=s.legalEvents.at(-1);
 report(event.number);
 assert.equal(s.people.speaker.armory.case.stage,'dispatch');
 assert.equal(s.people.speaker.armory.case.offences.at(-1).law,'discrimination');
 assert.throws(()=>report(event.number),/已受理/);
});

test('Different contraband grades trade with balanced prices and enter criminal records',()=>{
 const s=create(clock);
 command(s,'buyer','contact');
 assert.equal(command(s,'buyer','illicitBuy',{goods:'b',quality:2}),-203);
 assert.equal(s.people.buyer.armory.goods.b[2],1);
 assert.equal(command(s,'buyer','illicitSell',{goods:'b',quality:2}),140);
 assert.equal(s.people.buyer.armory.goods.b[2],0);
 command(s,'buyer','illicitMaterials');
 s.people.buyer.energy=100;
 command(s,'buyer','illicitMake',{goods:'a',quality:0});
 assert.equal(s.people.buyer.armory.materials,0);
 assert.equal(s.people.buyer.armory.case.offences.every(e=>e.classification==='犯罪'),true);
 assert.equal(s.people.buyer.armory.case.offences.at(-1).evidence.goods,'a');
 assert.throws(()=>command(s,'buyer','illicitMake',{goods:'a',quality:0}),/材料/);
});

test('NPCs can take a real dropped object and be reported under the same theft rule',()=>{
 const s=create(clock);
 s.npcs[32].trust=10;s.npcs[32].energy=90;
 const point={room:'street',x:220,y:201,alias:'owner-alias'};
 act(s,'reader',{type:'counter',firm:5,choice:'borrow'});
 act(s,'reader',{type:'setDown',firm:5,ticket:1},null,point);
 advance(s,clock+23*seconds);
 const owner=s.npcs.find(citizen=>citizen.foundProperty?.ticket===1);
 assert.ok(owner);
 assert.equal(s.lostObjects.length,0);
 const e=s.legalEvents?.at(-1);
 if(e){
  legal(s,'witness',{op:'report',number:e.number},{...point,alias:'other-alias'});
  assert.equal(owner.armory.case.offences.at(-1).law,'theft');
  advance(s,s.now+10*seconds);
  assert.equal(owner.armory.case.stage,'custody');
 }
 advance(s,clock+180*seconds);
 assert.equal(owner.foundProperty,undefined);
 assert.equal(s.firms[5].onShelf,4);
});

test('The actual phone API rejects a report after repeal and never dispatches for it',async()=>{
 const {sandbox,guest}=await import('./preview.mjs');
 const {default:worker}=await import('./worker.mjs');
 const env=sandbox();
 const mayor=await guest(env.db),walker=await guest(env.db),witness=await guest(env.db);
 const s=create(clock);
 act(s,mayor.id,{type:'counter',choice:'borrow',firm:0});
 Object.assign(s.people[mayor.id],{role:4,firm:0});
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 const url='https://city.test';
 const request=(actor,path,body)=>{
  const headers={origin:url,cookie:'trial_id='+actor.token,'content-type':'application/json'};
  return worker.fetch(new Request(url+path,body?{method:'POST',headers,body:JSON.stringify(body)}:{headers}),env);
 };
 const write=(actor,command)=>request(actor,'/api/world/society',{...command,request:crypto.randomUUID()});
 const ordinance=await write(mayor,{type:'legal',op:'enact',statute:'theft',revision:0,enabled:false});
 assert.equal(ordinance.status,200);
 await request(walker,'/api/world/society/presence',place);
 await request(witness,'/api/world/society/presence',{...place,x:place.x+12});
 const took=await write(walker,{type:'armory',op:'steal',model:'rivet'});
 assert.equal(took.status,200);
 assert.equal((await took.json()).me.armory.case,undefined);
 const feed=await (await request(witness,'/api/world/society?feed=police')).json();
 assert.equal(feed.reports.length,1);
 const report=await write(witness,{type:'legal',op:'report',number:feed.reports[0].number});
 assert.equal(report.status,409);
 assert.match((await report.json()).error,/不予受理/);
 assert.equal((await (await request(walker,'/api/world/society')).json()).me.armory.case,undefined);
});

test('A severe virtual hit floors HP, knocks the character down, and never deletes the role',()=>{
 const s=create(clock);
 command(s,'owner','buy');
 command(s,'owner','equip');
 command(s,'target','buy');
 s.people.target.health=8;
 s.people.target.vitals={natural:0};
 command(s,'owner','fire',{dx:1,dy:72},place,[{actor:'target',alias:'target-view',x:161,y:247}]);
 const p=s.people.target;
 assert.equal(p.health,1);
 assert.equal(p.incident,undefined);
 assert.ok(s.armorySignals.at(-1).impact.down);
 assert.equal(s.people.owner.armory.case.offences.at(-1).label,'持枪致人重伤倒地');
 assert.equal(p.cid,s.people.target.cid);
 assert.ok(p.armory.items.comet);
 assert.ok(p.combatKnockdown);
});

test('A failed escape adds a sentence consequence without returning seized items',()=>{
 const s=create(clock);
 command(s,'prisoner','buy');
 command(s,'prisoner','equip');
 command(s,'prisoner','fire',{dx:1,dy:72},place,[{actor:'victim',alias:'victim',x:161,y:247}]);
 const p=s.people.prisoner;
 advance(s,p.armory.case.arrival+4*seconds);
 command(s,'prisoner','surrender');
 advance(s,p.armory.case.hearing);
 p.health=24;p.fitness=10;p.energy=20;
 const file=p.armory.case,initial=file.until;
 const gate={room:detentionRoom(file.city)+':1',x:detention.gate[0],y:detention.gate[1]};
 assert.throws(()=>command(s,'prisoner','escape',{},place),/羁押场景/);
 command(s,'prisoner','escape',{},gate);
 assert.equal(file.stage,'sentence');
 assert.equal(file.until,initial+12*seconds);
 assert.deepEqual(p.armory.items,{});
 assert.ok(p.armory.records.some(row=>row.label==='企图越狱被制止'));
});

test('An r72 pursuit upgrades to a criminal case without breaking its old map position',()=>{
 const s=create(clock);
 command(s,'a','buy');
 command(s,'a','equip');
 s.people.a.armory.case={stage:'pursuit',arrival:s.now,level:2,room:'street',
  origin:{x:80,y:200},target:{x:160,y:200}};
 command(s,'a','fire',{dx:1,dy:72},place,[{actor:'victim',alias:'v',x:161,y:247}]);
 const file=s.people.a.armory.case;
 assert.equal(file.city,0);
 assert.ok(file.criminal);
 advance(s,s.now+4*seconds);
 command(s,'a','surrender');
 assert.equal(file.stage,'criminalHold');
 assert.ok(file.station.name.endsWith('警察局'));
});
