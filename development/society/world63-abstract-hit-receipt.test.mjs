import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Only the real game's frame-dedup and rendered HUD paths are exercised.
// The room, recipient and event values are inert fixtures; no game action,
// network request, simulation of a weapon, or authentic account is used.
const read=(path,env)=>readFileSync(env&&process.env[env]||new URL(path,import.meta.url),'utf8');
const source=read('../../site/city2d-armory-ui.js','XILE_HUD_SOURCE');
const map=read('../../site/city2d.js','XILE_MAP_SOURCE');
const art=read('../../site/city2d-armory-art.js','XILE_ART_SOURCE');
const backend=read('./armory.mjs');
function slice(s,a,b){
 const at=s.indexOf(a),end=s.indexOf(b,at+a.length);
 assert.ok(at>=0&&end>at,a);return s.slice(at,end);
}
const artRuntime=(slice(art,'export const displayResidueMs=','// Formal maps age')+
 slice(art,'export function displayCueAge(','\nlet motionPreference')).replace(/^export /gm,'');
const receive=Function('data','online','place','now',
 slice(map,' const signals=[...(data?.armorySignals',' const alias=online?.alias();')+'\nreturn events;');
const seconds=50000;
const signal=Function('seconds',slice(backend,'function signal(s,spot,kind,extra={}){','export function armoryAction')+'\nreturn signal;')(seconds);
const alias='fixture-receiver',room='fixture-room';
const rejected=()=>{throw Error('No commands or browser actions permitted in a HUD receipt test')};
function append(state,number,{sameRoom=true,self=true}={}){
 const key=signal(state,{room:sameRoom?room:'another-fixture-room',x:0,y:0},'shot',
   {impact:{id:self?alias:'other-fixture-recipient',damage:number}});
 return state.armorySignals.find(e=>e.key===key);
}

function mount(){
 let note='',refreshes=0;
 const textWrites=[],nodes={};
 const output={hidden:true,get textContent(){return note},set textContent(value){note=value;textWrites.push(value)}};
 const document={getElementById(k){return nodes[k]??=(k==='hitNotice'?output:{querySelectorAll:()=>[],addEventListener(){}})}};
 const ui=Function('document','addEventListener','stand','refresh','seconds',[
  artRuntime,source.replace(/^import[^\n]*\n/gm,'').replace(/^export /gm,''),
  'return armoryUI({refreshWorld:refresh,submit:stand,standalone:false})'
 ].join('\n'))(document,()=>{},rejected,()=>++refreshes,seconds);
 return {
  output,textWrites,
  refreshes:()=>refreshes,
  paint(shared,presence,t,now){
   const events=receive({armorySignals:shared},{signals:()=>presence},room,now);
   return {events,result:ui.frameEffects(events,t,now,alias,{worldMs:now,rate:1.5,paused:false})};
  }
 };
}
const format=n=>'受到击中 · 生命 −'+n;

test('the same authoritative event stays single despite old presence reordering the merged frame',()=>{
 const h=mount(),s={now:5_000_000};
 const a=append(s,2),first=s.armorySignals.slice();
 h.paint(first,first,100,s.now);
 s.now+=27;
 const b=append(s,3),presence=s.armorySignals.slice();
 h.paint(first,presence,116,s.now);

 // The actual global queue can evict a local event due to unrelated events
 // in other rooms; the previous independently read presence batch can remain.
 s.now+=25;
 for(let i=0;i<47;i++)append(s,5,{sameRoom:false,self:false});
 const live=s.armorySignals.slice();
 assert.equal(live.length,48);assert.ok(!live.some(e=>e.key===a.key)&&live.some(e=>e.key===b.key));
 const merged=h.paint(live,presence,132,s.now);
 assert.deepEqual(merged.events.map(e=>e.key),[b.key,a.key]);
 assert.equal(h.output.textContent,format(3));
 assert.equal(merged.result.hits.get(alias).damage,2,'non-HUD per-frame result unchanged');
 h.paint(live,live,148,s.now);
 s.now+=26;
 append(s,4);
 h.paint(s.armorySignals,s.armorySignals,164,s.now);
 assert.deepEqual(h.textWrites,[2,3,4].map(format));
 assert.equal(h.refreshes(),1,'the pre-existing readback scheduling kept its original cadence');
});

test('a legitimate later event is visible and a non-recipient event cannot replace it',()=>{
 const h=mount(),s={now:5_000_000};
 append(s,2);
 h.paint(s.armorySignals,s.armorySignals,100,s.now);
 s.now+=20;
 append(s,8,{self:false});
 h.paint(s.armorySignals,s.armorySignals,120,s.now);
 assert.deepEqual(h.textWrites,[format(2)]);
 s.now+=20;
 append(s,4);
 h.paint(s.armorySignals,s.armorySignals,140,s.now);
 assert.deepEqual(h.textWrites,[format(2),format(4)]);
});

test('a stale source outside the original world-time intake window cannot restart the notice',()=>{
 const h=mount(),s={now:5_000_000};
 append(s,2);
 const held=s.armorySignals.slice();
 h.paint(held,held,100,s.now);
 s.now+=seconds*3+1;
 const f=h.paint(held,held,2010,s.now);
 assert.equal(f.result.hits.size,0);
 assert.equal(h.output.hidden,true);
 assert.deepEqual(h.textWrites,[format(2)]);
});
