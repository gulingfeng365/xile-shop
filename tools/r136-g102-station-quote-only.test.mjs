import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {connections,terminals} from '../site/city2d-hubs.js';
import {attachRailPurchasePreview} from '../site/city2d-rail-purchase-panel.js';
import {createRailPurchasePreview} from '../development/society/rail-purchase-preview.mjs';
import {createIsolatedRailSale} from '../development/society/rail-sale-isolated.mjs';
import {createIsolatedG102StationRead} from '../development/society/rail-supply-station-isolated.mjs';
import {resolveIsolatedG102Supply,isolatedG102SupplyTag as scope} from '../development/society/rail-sale-supply-isolated.mjs';

const tag='isolated-g102-quote-only',origin='http://127.0.0.1:35521';
const g=connections.find(r=>r.name==='G102'&&r.mode==='高铁'),[from,to]=g.path;
const reg={scope,id:'qa-station-1',revision:'qa-v1',line:g.name,from,to};
const sample={protocol:'world63-dual-phase-v1',worldMs:10_000,motionMs:2000,revision:1,rate:1.5,paused:false};
const records={id:reg.id,connections,sample,schedule:{...reg,departMotion:45_000,arriveMotion:45_000+g.seconds*1000,motionRevision:1,serviceCoach:'qa-coach-1'},
 manifest:{...reg,serviceCoach:'qa-coach-1',seats:['1A']},policy:{...reg,fareRule:'local-revision',fare:31,currency:'联邦币'}};

test('real station drawer gives absent sources no quote; isolated command is quote only, formal 01 unchanged',async t=>{
 let authority=records;
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE rail_demo_wallet(uid TEXT PRIMARY KEY,coins INTEGER);'+
  'CREATE TABLE rail_demo_orders(uid TEXT,cid TEXT,generation INTEGER,departure TEXT,request_key TEXT,quote TEXT,ticket TEXT,seat TEXT,fare INTEGER,line TEXT,origin TEXT,destination TEXT)');
 const preview=createRailPurchasePreview({authorize:()=> 'ephemeral-user',readClock:()=>sample});
 const checkout=createIsolatedRailSale({isolation:'ephemeral-local-only',connections,db,
  authorize:()=>({uid:'qa-id',cid:'qa-role',generation:1}),clock:()=>sample,
  departure:id=>resolveIsolatedG102Supply({...authority,id}).row});
 let calls=0;
 const qa=createIsolatedG102StationRead({testScope:tag,readSupply:()=>authority,checkout:request=>{calls++;return checkout(request)}});
 const endpoint=(handler,source)=> (path,options)=>handler(new Request(source+path,options));
 async function mount(show,where=origin){
  class Node {
   constructor(name){this.tag=name;this.children=[];this.events={};this.style={};this.dataset={};this.ownerDocument=doc;this.textContent='';this.isConnected=true;this.open=true;}
   addEventListener(name,fn){this.events[name]=fn}
   setAttribute(){}
   append(...c){for(const node of c){node.parent=this;this.children.push(node)}}
   remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
   replaceChildren(...c){this.children=[];this.textContent='';this.append(...c)}
   all(){return [this,...this.children.flatMap(x=>x.all())]}
  }
  const doc={location:{origin:where},createElement:name=>new Node(name)};
  const choices=new Node('div'),modal=new Node('dialog'),old=new Node('button');
  old.textContent='01 高铁检票口';choices.append(old);
  const drawer=attachRailPurchasePreview({choices,modal,station:terminals.find(t=>t.name===from&&t.mode==='高铁'),
   rows:[{id:'service',name:old.textContent}],current:()=>true,send:endpoint(preview,where),
   isolated:show?{scope:tag,send:endpoint(qa,where)}:undefined});
  drawer.events.toggle();await new Promise(r=>setImmediate(r));
  assert.equal(choices.children[0],old,'original gate untouched');
  assert.match(drawer.all().map(x=>x.textContent).join(' '),/未开售[\s\S]*现场检票不是购票/);
  return {buttons:()=>drawer.all().filter(x=>x.tag==='button'),text:()=>drawer.all().map(x=>x.textContent).join(' ')};
 }
 assert.equal((await mount(false)).buttons().length,0);
 assert.equal((await mount(true,'https://official.invalid')).buttons().length,0);
 for(const key of ['schedule','manifest','policy']){
  authority={...records,[key]:null};
  const empty=await mount(true);
  assert.match(empty.text(),/测试班次不可报价/);assert.equal(empty.buttons().length,0);
 }
 authority=records;
 const populated=await mount(true);
 assert.equal(populated.buttons().length,1);
 const quote=populated.buttons()[0];assert.match(quote.textContent,/不购票/);
 await quote.events.click();assert.match(populated.text(),/模拟报价：31 联邦币.*未购票或扣费/);assert.equal(calls,1);
 const expired=await mount(true);
 authority={...records,policy:null};
 await expired.buttons()[0].events.click();assert.equal(expired.buttons().length,0);
 assert.match(expired.text(),/来源已变化/);assert.equal(calls,1);
 authority=records;
 const purchase=await endpoint(qa,origin)('/__rail_qa/g102-supply?'+new URLSearchParams({from}),{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'purchase',id:reg.id})});
 assert.equal(purchase.status,405);assert.equal(calls,1);
 for(const table of ['rail_demo_wallet','rail_demo_orders'])assert.equal(db.prepare('SELECT count(*) AS n FROM '+table).get().n,0);
});
