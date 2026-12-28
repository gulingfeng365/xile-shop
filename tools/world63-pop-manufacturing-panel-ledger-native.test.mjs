// Test-only synthetic authorized fixture. Execute the exact original
// manufacturing SQL and panel against a real disposable SQLite database.
// No real map/duty/identity grant or production route is implemented here.
import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {runInNewContext} from 'node:vm';import {createHash} from 'node:crypto';
const source=readFileSync(new URL('../site/city2d-pop-manufacturing-pilot.js',import.meta.url),'utf8');
const schema=readFileSync(new URL('../development/society/world63-pop-manufacturing-schema.sql',import.meta.url),'utf8');
const gitBlob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const key='xile:private-mfg:request:v1',operator='local-10633-10690-0',inspector='local-10631-10691-0';
const tick=()=>new Promise(r=>setImmediate(r));
test('actual original manufacturing SQLite shipment committed with lost HTTP response; deliberate same-ID retry after reload neither ships nor bills twice',async t=>{
 assert.equal(gitBlob(source),'43d7fbd0237461a252c78342689fbf8aad82c388');assert.equal(gitBlob(schema),'daf9e19864d313e96bfa5c4bddad47aab3be9482');
 const dir=mkdtempSync(join(tmpdir(),'isolated-mfg-panel-ledger-')),dbPath=join(dir,'mfg.db');let db=new DatabaseSync(dbPath);t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true})});
 db.exec('CREATE TABLE pop_pilot_scene_state(pilot_id TEXT,epoch TEXT,local_id TEXT,cid TEXT,generation INTEGER,seq INTEGER,body TEXT);CREATE TABLE pop_pilot_duty_head(epoch_id TEXT,world_version INTEGER,scene_rev INTEGER,world_ms INTEGER,motion_ms INTEGER);'+schema);
 db.exec('INSERT INTO pop_pilot_mfg_unit(id,supplier_stock,supplier_cash,factory_cash,buyer_cash,order_remaining) VALUES(1,2,0,64,32,1)');
 const receipt=(request,step,worker,cid,rev)=>db.prepare('INSERT INTO pop_pilot_mfg_receipt VALUES(?,?,?,?,?,?,?,?,?,?,NULL)').run(request,step,worker,cid,1,rev,1000,0,'fixture-attendance','lot-a');
 // Exact original trigger establishes stocked, milled and inspected batch.
 // The test's identities/attendance are synthetic placeholders; old original
 // #1140 owner evidence separately covers lawful physical station authorization.
 receipt('fixture-receive','receive',operator,'synthetic-worker',0);receipt('fixture-mill','mill',operator,'synthetic-worker',1);receipt('fixture-inspect','inspect',inspector,'synthetic-inspector',2);
 const projection=()=>({ok:true,formal:false,currency:'联邦币',paidWages:0,shiftCompleted:false,unit:db.prepare('SELECT * FROM pop_pilot_mfg_unit').get(),workers:[{selection:operator,role:'磨粉工',appointed:true,scene:{phase:'arrived',confirmedOnDuty:true,walkedMetres:100,crossedDoors:2}},{selection:inspector,role:'质检员',appointed:true,scene:{phase:'arrived',confirmedOnDuty:true,walkedMetres:110,crossedDoors:2}}]});
 let drop=true,posts=[],storage=new Map();
 const fetcher=async(url,init)=>{
  assert.equal(url,'/api/world/world63/pop-manufacturing-pilot');assert.equal(init.credentials,'same-origin');assert.equal(init.cache,'no-store');
  if(init.method!=='POST')return Response.json({pilot:projection()});
  const q=JSON.parse(init.body);posts.push(q);assert.equal(q.action,'ship');assert.equal(q.selection,operator);
  const old=db.prepare('SELECT * FROM pop_pilot_mfg_receipt WHERE request=?').get(q.requestId);
  if(old){assert.equal(old.step,'ship');assert.equal(old.worker,operator);assert.equal(old.batch_id,'lot-a');return Response.json({pilot:{...projection(),replayed:true}})}
  const unit=projection().unit;receipt(q.requestId,'ship',operator,'synthetic-worker',unit.rev);
  if(drop){drop=false;throw Error('fixture transport lost AFTER commit')}
  throw Error('unexpected duplicate debit');
 };
 function mount(){
  const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),hidden:false,getElementById:()=>null});
  doc.createElement=tag=>({tag,ownerDocument:doc,dataset:{},children:[],textContent:'',setAttribute(){},append(...xs){this.children.push(...xs);for(const x of xs)x.remove=()=>{this.children=this.children.filter(v=>v!==x)}},replaceChildren(...xs){this.children=[];this.append(...xs)}});
  const root=doc.createElement('main'),ctx={document:doc,window:doc.defaultView,AbortController,crypto,fetch:fetcher,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}};
  const m=runInNewContext(source.replace('export function mountManufacturingPanel','function mountManufacturingPanel')+'\nmountManufacturingPanel',ctx),api=m(root);
  const all=n=>[n,...n.children.flatMap(all)];return {api,button:a=>all(root).find(n=>n.dataset.action===a),text:()=>all(root).map(n=>n.textContent).join(' ')};
 }
 const a=mount();await tick();const ship=a.button('ship');assert(ship&&!ship.disabled);await ship.onclick();const original=posts[0];assert.deepEqual(JSON.parse(storage.get(key)),original);assert.match(a.text(),/操作结果未知/);
 assert.equal(projection().unit.rev,4);assert.equal(projection().unit.buyer_cash,0);assert.equal(projection().unit.buyer_flour,1);assert.equal(projection().unit.revenue,30);assert.equal(projection().unit.factory_cash,62);
 const committed=projection().unit;a.api.remove();db.close();db=new DatabaseSync(dbPath);
 const b=mount();await tick();assert.equal(posts.length,1,'mount GET does not resend');assert(b.button('retry')&&!b.button('retry').disabled);
 await b.button('retry').onclick();assert.deepEqual(posts,[original,original]);assert.equal(storage.has(key),false);assert.match(b.text(),/不重复/);assert.deepEqual(projection().unit,committed);assert.equal(db.prepare("SELECT count(*) n FROM pop_pilot_mfg_receipt WHERE step='ship'").get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM pop_pilot_mfg_receipt').get().n,4);
 b.api.remove();console.log(JSON.stringify({nativeSQLite:true,originalSchema:true,shipmentCommitted:1,posts:2,exactRequestReplayed:true,receiptCount:4,rev:committed.rev,buyerCash:committed.buyer_cash,buyerFlour:committed.buyer_flour,factoryCash:committed.factory_cash,revenue:committed.revenue,formal:false}));
});
