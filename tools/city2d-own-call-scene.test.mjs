import assert from 'node:assert/strict';
import test from 'node:test';
import {caseDesk} from '../development/society/legal.mjs';
import {installWorld63Phone,normalizeMapPoliceDesk} from '../site/city2d-pocket.js';

const actor='own-fixture',now=1_800_000,original={room:'game-room:1',x:244,y:-12};
const call={at:now-500,kind:'help',status:'awaiting-review',number:7,location:original};
const clock={worldMs:now,paused:false};
function fixture({location=original,presence=original,hasReceipt=true}={}){
 let current=presence;
 const s={people:{[actor]:hasReceipt?{policeCall:{...call,location}}:{}},firms:[],npcs:[]};
 const db={prepare(sql){
  assert.match(sql,/^SELECT room,x,y,alias FROM society_presence /);
  return {bind(who){assert.equal(who,actor,'only the current caller presence is required');return {first:async()=>current}}}
 }};
 return {
  read:formal=>caseDesk(db,s,actor,clock,formal),
  move:spot=>{current=spot},
  source:s
 };
}
test('the same own receipt distinguishes recent position near its submission, on another floor, and unknown',async()=>{
 const f=fixture(),snapshot=structuredClone(f.source);
 const first=await f.read(true);
 assert.equal(first.call.scene,'near-submission');
 assert.equal(first.call.status,'awaiting-review');
 assert.equal(first.call.locationAttached,true);
 assert.deepEqual(Object.keys(first.call).sort(),['at','locationAttached','reason','scene','status']);
 assert.ok(!JSON.stringify(first.call).includes(original.room));
 assert.ok(!JSON.stringify(first.call).includes(actor));
 f.move({room:'game-room:2',x:244,y:-12});
 assert.equal((await f.read(true)).call.scene,'away-from-submission');
 f.move({room:original.room,x:original.x+196,y:original.y});
 assert.equal((await f.read(true)).call.scene,'away-from-submission');
 f.move(null);
 const unknown=await f.read(true);
 assert.equal(unknown.atScene,false);assert.equal(unknown.call.scene,'unconfirmed');
 assert.equal(unknown.call.at,first.call.at,'moving never changes the original receipt');
 assert.deepEqual(f.source,snapshot,'read and comparison do not write the world');
});

test('no attached position, no own record, and the legacy feed do not invent a scene',async()=>{
 assert.deepEqual((await fixture({location:null}).read(true)).call,
  {at:call.at,reason:'请求协助',status:'awaiting-review',locationAttached:false});
 assert.equal((await fixture({hasReceipt:false}).read(true)).call,undefined);
 assert.equal((await fixture().read(false)).call.scene,undefined);
 const malformed=await fixture({presence:{...original,x:NaN}}).read(true);
 assert.equal(malformed.call.scene,'unconfirmed');
});
test('the phone does not accept unsupported scene labels or disclose extra receipt data',()=>{
 const base={paused:false,revision:0,atScene:false,call:{at:call.at,reason:'请求协助',
  status:'awaiting-review',locationAttached:true,scene:'near-submission',x:244,extra:'unneeded'}};
 const frame=normalizeMapPoliceDesk(base);
 assert.equal(frame.call.scene,'unconfirmed');
 assert.equal(Object.hasOwn(frame.call,'x'),false);
 assert.equal(Object.hasOwn(frame.call,'extra'),false);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,scene:'__proto__'}}).call.scene,undefined);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,locationAttached:false}}).call.scene,undefined);
});

test('the real map phone control follows the same private receipt after moving without sending a new request',async t=>{
 const f=fixture(),nodes=new Map();
 class Element{
  constructor(){this.children=[];this.handlers={};this.open=false}
  setAttribute(name,value){this[name]=value;if(name==='id')nodes.set(value,this)}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  addEventListener(name,fn){this.handlers[name]=fn}
  showModal(){this.open=true}
  close(){this.open=false;this.handlers.close?.()}
 }
 const old=globalThis.document;
 globalThis.document={createElement:()=>new Element()};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old});
 const link=new Element(),dialog=new Element();
 let scope=actor,reads=0;
 const reconcile=installWorld63Phone({link,dialog,scope:()=>scope,
  submit:()=>assert.fail('reading a private receipt must not submit'),
  refreshPosition:()=>assert.fail('reading must not request a position update'),
  fetchDesk:()=>{reads++;return f.read(true)},
  button:(label,onclick)=>Object.assign(new Element(),{textContent:label,onclick})});
 const receipt=nodes.get('world63PoliceReceipt'),refresh=nodes.get('world63PolicePanel').children.at(-1);
 link.handlers.click({preventDefault(){}});
 await new Promise(r=>setImmediate(r));
 assert.equal(receipt.hidden,false);
 assert.match(receipt.textContent,/待核实.*提交时.*仍在提交点附近/);
 f.move({room:'game-room:2',x:244,y:-12});
 assert.equal(await refresh.onclick(),true);
 assert.match(receipt.textContent,/待核实.*提交时.*不在提交点附近/);
 f.move(null);
 assert.equal(await refresh.onclick(),true);
 assert.match(receipt.textContent,/待核实.*提交时.*位置尚未核对/);
 assert.equal(reads,3);
 assert.ok(!receipt.textContent.includes(original.room));
 scope=null;reconcile();
 assert.equal(receipt.hidden,true);assert.equal(receipt.textContent,'');
});
