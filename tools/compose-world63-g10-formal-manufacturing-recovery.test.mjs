import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {composeFormalManufacturing,createFormalManufacturingRecovery,hostHash} from './compose-world63-g10-formal-manufacturing-recovery.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const scope='a'.repeat(64),ctx={scope,cid:'fixture-old-cid',generation:2,firm:7,role:2,snapshot:{},scene:1,traffic:1};
const shipment={type:'deliver',firm:6,op:'manufacturing-ship',lotId:'lot:7:1000:1'};
const good=()=>true;
function setup(){
 const map=new Map();let id=0,available=true;
 const storage=()=>{if(!available)throw Error('storage unavailable');return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
 const make=(digest=async x=>sha(x))=>createFormalManufacturingRecovery({storage,digest,uuid:()=>`fixture-request-${++id}`});
 return {map,make,storage,disable:()=>{available=false}};
}
test('exact scope, operation allowlist; no stale or parallel initial write',async()=>{
 const {make,map}=setup(),m=make();assert.equal(m.command({...shipment,extra:1}),null);assert.equal(m.command({type:'shop',op:'manufacturing-ship'}),null);
 assert.equal(await m.begin(ctx,shipment,()=>false),null);
 let release;const slow=make(x=>new Promise(r=>{release=()=>r(sha(x))}));
 let current=true;const inFlight=slow.begin(ctx,shipment,()=>current);assert.equal(await slow.begin(ctx,shipment,good),null);current=false;release();assert.equal(await inFlight,null);assert.equal(map.size,0);
 const t=await m.begin(ctx,shipment,good);assert.ok(t);assert.equal(await m.begin(ctx,shipment,good),null);assert.equal(m.retry(ctx,good),null);
 const raw=[...map.values()][0];assert.ok(!raw.includes(ctx.cid));assert.equal(JSON.parse(raw).request,t.request);
 assert.equal(m.resolve(t,'confirmed'),true);assert.equal(m.read(ctx).state,'empty');
});
test('physical SQLite formal actor/request replay fixture after lost response and reload; no duplicate commit',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'mfg-receipt-'));const p=join(dir,'formal.sqlite');
 try{
 const {make}=setup();let m=make();const old=await m.begin(ctx,shipment,good);assert.ok(old);
 let db=new DatabaseSync(p);db.exec("CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));CREATE TABLE effect(n INTEGER);INSERT INTO effect VALUES(0)");
 // Match actual current formal Worker actor/request lookup + exact JSON comparison; this is a disposable receipt fixture, not its entire business owner.
 function send(t){const body=JSON.stringify({...t.command,request:t.request});const prior=db.prepare('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?').get('fixture-actor',t.request);if(prior){assert.equal(prior.command,body);return {replay:true}}
 db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-actor',t.request,body,0,1,1000);db.exec('UPDATE effect SET n=n+1;COMMIT')}catch(e){db.exec('ROLLBACK');throw e}return {replay:false}}
 assert.deepEqual(send(old),{replay:false});db.close();db=new DatabaseSync(p);
 m=make();assert.equal(m.read(ctx).state,'pending');assert.equal(m.retry(ctx,good),null);assert.equal(await m.arm({...ctx,cid:'new-cid'},good),false);assert.equal(await m.arm({...ctx,role:4},good),false);assert.equal(m.read({...ctx,scope:'b'.repeat(64)}).state,'empty');
 assert.equal(await m.arm(ctx,()=>false),false);assert.equal(await m.arm(ctx,good),true);assert.equal(m.ready({...ctx,snapshot:{}}),false);assert.equal(m.ready({...ctx,scene:2}),false);
 const replay=m.retry(ctx,good);assert.deepEqual(replay.command,old.command);assert.equal(replay.request,old.request);assert.equal(m.retry(ctx,good),null);assert.deepEqual(send(replay),{replay:true});
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);assert.equal(db.prepare('SELECT n FROM effect').get().n,1);
 assert.equal(m.resolve(replay,'confirmed'),true);assert.equal(m.read(ctx).state,'empty');db.close();
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('invalid/unavailable storage and old receipt cannot clear current newer request',async()=>{
 const {make,map,disable}=setup(),m=make(),t=await m.begin(ctx,shipment,good);assert.ok(t);
 assert.equal(await m.arm(ctx,good),true);m.revoke();assert.equal(m.retry(ctx,good),null);
 assert.equal(m.resolve(t,'uncertain'),false);assert.equal(m.read(ctx).state,'pending');
 assert.equal(m.resolve(t,'confirmed'),true);const newer=await m.begin(ctx,shipment,good);
 assert.notEqual(newer.request,t.request);assert.equal(m.resolve(t,'confirmed'),false);assert.equal(m.read(ctx).record.request,newer.request);
 map.set([...map.keys()][0],'bad');assert.equal(m.read(ctx).state,'unavailable');assert.equal(await m.begin(ctx,shipment,good),null);
 disable();assert.equal(await m.begin(ctx,shipment,good),null);
});
test('actual R837 host exact unique anchors; same body, no new route or writer; busy render remains actionable',()=>{
 const input=process.env.XILE_MFG_FORMAL_HOST?readFileSync(process.env.XILE_MFG_FORMAL_HOST,'utf8'):null;
 assert.ok(input,'provide actual deployed R837 host');assert.equal(sha(input),hostHash);
 const candidate=composeFormalManufacturing(input);assert.equal(candidate.after,'b6516c228736ef73b4ac27f23d1bace61798b1578be18c67b10f6378ba32e7fe');
 assert.throws(()=>composeFormalManufacturing(input+'\n'));assert.ok(candidate.output.includes("request:manufacturingTicket?manufacturingTicket.request"));
 assert.ok(candidate.output.includes("if(manufacturingTicket&&(busy||pending||"));
 assert.ok(candidate.output.includes("if(manufacturingTicket&&pending?.body===JSON.stringify"));
 assert.ok(!candidate.output.includes('/api/world/world63/pop-manufacturing-pilot'));
 // Evaluate the actual inserted support and existing action entry, not a rewritten mock callback.
 const start=candidate.output.indexOf(' const manufacturingRecovery='),end=candidate.output.indexOf(' const incident=incidentDialog',start);
 const code=candidate.output.slice(start,end);
 const nodes=[],sends=[];const data={paused:false,me:{cid:ctx.cid,firm:ctx.firm,role:ctx.role},firms:Array.from({length:8},(_,i)=>({sector:i===7?7:6}))};
 const root={isConnected:true},ctx2={...ctx,snapshot:data};
 const box={crypto:globalThis.crypto,TextEncoder,sessionStorage:setup().storage(),world63OwnerPlay:true,world63ReadOnly:false,busy:true,pending:null,data,tab:3,dialog:{open:true},document:{hidden:false},sessionRejected:false,visualReturnScope:scope,
 volunteerScope:()=>ctx2,volunteerCurrent:t=>t.scope===scope,roleGeneration:()=>ctx.generation,
 button:(_r,label,fn,disabled)=>{const b={label,fn,disabled};nodes.push(b);return b},el:()=>{},notice:{},sync:async(c,t)=>{sends.push({c,t});return {}},render:()=>{}};
 vm.createContext(box);vm.runInContext(code+';globalThis.mfgAction=action;',box);
 const b=box.mfgAction(root,'正式交货','deliver',{firm:6,op:'manufacturing-ship',lotId:'lot:7:1000:1'});
 assert.equal(b.disabled,false);root.isConnected=false;
 return Promise.resolve(b.fn()).then(()=>assert.equal(sends.length,0));
});
