import assert from 'node:assert/strict';
import test from 'node:test';
import {armoryUI} from '../site/city2d-armory-ui.js';

function fixture(t){
 const nodes=new Map(),listeners=new Map(),windowEvents=new Map(),timers=new Map();
 for(const id of ['armory','armoryOpen','useItem','orderStatus','armoryControls','armoryCases','hitNotice',
   'armoryFilters','throwMode','game','surrender']){
  nodes.set(id,{dataset:{},hidden:true,textContent:'',addEventListener(){},querySelectorAll(){return []}});
 }
 const adapter={hidden:false,getElementById:id=>nodes.get(id),addEventListener:(event,fn)=>listeners.set(event,fn)};
 const original={document:globalThis.document,addEventListener:globalThis.addEventListener,
  setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 let next=0,room='street',alias='own-fixture';
 Object.assign(globalThis,{document:adapter,addEventListener:(event,fn)=>windowEvents.set(event,fn),
  setTimeout:(fn,delay)=>{const id=++next;timers.set(id,{fn,delay});return id},
  clearTimeout:id=>timers.delete(id)});
 t.after(()=>{for(const [key,value] of Object.entries(original))if(value===undefined)delete globalThis[key];else globalThis[key]=value});
 const armory=armoryUI({position:()=>({room}),refreshWorld(){},
  submit:()=>assert.fail('a HUD notice must not write a gameplay command')});
 const clock=(worldMs,options={})=>({worldMs,rate:1.5,paused:false,...options});
 const paint=(events,frameAt,worldMs,options={})=>armory.frameEffects(events,frameAt,worldMs,alias,clock(worldMs,options));
 const hit=(key,at,{id=alias,where=room,value=3}={})=>({key,at,room:where,kind:'shot',impact:{id,damage:value}});
 const note=nodes.get('hitNotice');
 const hidden=()=>{assert.equal(note.hidden,true);assert.equal(note.textContent,'')};
 const visible=value=>{assert.equal(note.hidden,false);assert.equal(note.textContent,'受到击中 · 生命 −'+value)};
 const visibility=value=>{adapter.hidden=value;listeners.get('visibilitychange')()};
 return {paint,hit,hidden,visible,visibility,timers,move:next=>{room=next},actAs:next=>{alias=next},leave:()=>windowEvents.get('pagehide')()};
}

test('a delayed first delivery does not become a new own notice; the existing scene impact is unchanged',t=>{
 const f=fixture(t);
 f.paint([],1000,100_000);
 const late=f.hit('late',101_000);
 const frame=f.paint([late],5000,106_000);
 f.hidden();
 assert.equal(frame.hits.get('own-fixture').damage,3);
 assert.equal(frame.hits.get('own-fixture').age,0);
 f.paint([f.hit('fresh',106_250)],5200,106_450);
 f.visible(3);
 assert.equal(f.timers.size,1);
 assert.ok([...f.timers.values()][0].delay<1900,'remaining lifetime uses the accepted clock, not time since delivery');
 f.paint([late],7200,109_450);
 f.hidden();
});

test('background hides immediately and returning never announces a cached or hidden-period notice',t=>{
 const f=fixture(t);
 f.paint([],1000,100_000);
 const justShown=f.hit('shown',100_100),hiddenEvent=f.hit('hidden',100_200,{value:5});
 f.paint([justShown],1110,100_150);f.visible(3);
 f.visibility(true);f.hidden();assert.equal(f.timers.size,0);
 f.paint([hiddenEvent],1200,100_220);f.hidden();
 f.visibility(false);
 f.paint([justShown,hiddenEvent],1400,100_450);f.hidden();
 f.paint([hiddenEvent,f.hit('after-return',100_480,{value:2})],1450,100_520);f.visible(2);
 f.leave();f.hidden();assert.equal(f.timers.size,0);
 f.paint([hiddenEvent],1800,101_000);f.hidden();
});

test('changing scene or avatar removes old notices and requires a new matching own event',t=>{
 const f=fixture(t);
 f.paint([],1000,100_000);
 const street=f.hit('street',100_100);
 f.paint([street],1110,100_150);f.visible(3);
 f.move('building:1');
 f.paint([street,f.hit('old-new-room',100_180)],1150,100_230);f.hidden();
 f.paint([f.hit('wrong-room',100_250,{where:'street'}),f.hit('wrong-avatar',100_260,{id:'other'})],1190,100_270);f.hidden();
 const inRoom=f.hit('fresh-new-room',100_310,{value:4});
 f.paint([inRoom],1260,100_390);f.visible(4);
 f.actAs('second-avatar');
 f.paint([inRoom],1300,100_440);f.hidden();
 f.paint([f.hit('old-avatar',100_470,{id:'own-fixture'}),f.hit('new-avatar',100_480,{value:8})],1390,100_540);f.visible(8);
});

test('newest notice wins, identical replays cannot refresh its lifetime, and no paint is necessary to hide it',t=>{
 const f=fixture(t);
 f.paint([],1000,100_000);
 const first=f.hit('first',100_110,{value:1}),later=f.hit('later',100_155,{value:2});
 f.paint([later,first,later],1120,100_180);f.visible(2);
 const [id,timer]=[...f.timers][0];
 f.paint([later,first],1190,100_290);f.visible(2);
 assert.equal(f.timers.size,1);assert.equal(f.timers.get(id),timer);
 timer.fn();f.hidden();
 f.paint([first,later],3020,103_080);f.hidden();
});

test('unavailable or paused authority fails closed, and resuming does not replay old data',t=>{
 const f=fixture(t);
 f.paint([],1000,100_000);
 const verdict=f.hit('first',100_200);
 f.paint([verdict],1200,100_300);f.visible(3);
 f.paint([verdict],1300,100_300,{paused:true});f.hidden();
 f.paint([f.hit('future',100_800)],1350,100_350,{rate:99});f.hidden();
 f.paint([verdict],1400,100_400);f.hidden();
 f.paint([verdict,f.hit('future-again',100_800)],1500,100_450);f.hidden();
 f.paint([f.hit('current',100_480)],1550,100_525);f.visible(3);
});
