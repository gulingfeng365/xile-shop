// Isolated harness for exact R849 receipt/CAS + manufacturing branches.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function verifyOwner(parts,schemas,createFormalManufacturingRecovery){
 const db=new DatabaseSync(':memory:');
 for(const sql of schemas)db.exec(sql);
 const en=['firms','npcs','cases','projects'];
 let conflicts=0,transactions=0;
 const bind=(sql,args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>db.prepare(sql).run(...args)});
 const XILE_DB={prepare(sql){return {...bind(sql,[]),bind:(...args)=>bind(sql,args)}},
  batch(stmts){db.exec('BEGIN IMMEDIATE');try{for(const x of stmts)x.run();db.exec('COMMIT');transactions++}
  catch(e){db.exec('ROLLBACK');if(/society_conflict|UNIQUE constraint/.test(e.message))conflicts++;throw e}}};
 const u2=Symbol('fixture-formal'),now=1804657137952,env={XILE_DB,SOCIETY:'enabled',[u2]:true};
 // Frozen fixture clock, no unrelated world evolution, auth/HTTP routing,
 // life/rail/police/farm/parking views. Manufacturing checks, presence,
 // receipt/CAS and durable entity writes execute the actual extracted R849 code.
 const context={console,crypto:globalThis.crypto,Date,performance,setTimeout,u2,D2:{},
  __g10QaPolice1147:{formalQaPoliceEntry:Symbol()},__g10QaHelmetGate:()=>({formalQaHelmetEntry:Symbol()}),
  d0:class extends Error{},R2:s=>s?.format===2,f2:()=>false,_farm63:{farmAllowed:()=>false,farmAction:()=>false},
  XileFormalMunicipal:{municipalAction:()=>false,municipalView:()=>({})},XileHighway518:{highwayEnabled:()=>false},
  Housing352:{homeMarketView:()=>({})},_xileLifeGrowth597:{beginWorld63LifeCommit:()=>null,finishWorld63LifeCommit:()=>true},
  m2:async()=>({worldMs:now,paused:false,protocol:'world63-dual-phase-v1'}),ic:()=>false,G4:()=>({}),
  k7:(s,id)=>({me:{cid:s.people[id].cid,generation:s.people[id].generation},associations:{groups:[]}}),
  en,U:[null,null,null,null,null,null,{input:7,product:'flour',place:'bakery'},{input:8,product:'product',place:'factory'},{place:'supplier'}],
  e0:(city,sector)=>({id:'district-'+city+'-'+sector}),__g10Rail58Has:()=>false,__g10Rail58Commit:()=>{},s0:f=>f&&f.open&&!f.sealed};
 vm.createContext(context);
 const actual=parts.mfg+'\n'+parts.presence+'\n'+parts.storage+'\n'+parts.helpers+'\n'+
  'function pt(e,t,n,r,o,i,s,a,A,l){let c=e.people[t],f=e.firms[n.firm],u=e.firms[c.firm],m=c.work,p=U[u.sector],h={pay:c.role===2?16:12,duty:"fixture"};let w;switch(n.type){'+parts.duty+'default:throw Error("unrelated command")};return 0;}\n'+parts.j7+'\n;globalThis.run=j7;globalThis.load=d2;globalThis.save=F8;';
 vm.runInContext(actual,context);
 const one='fixture-operator',two='fixture-inspector',outsider='fixture-unassigned';
 const work=()=>({done:false,elapsed:0,last:now,escrow:0,delivered:false});
 const person=(id,role,firm=7)=>({cid:id+'-cid',generation:1,firm,role,work:work(),energy:80,health:100});
 const firm=(sector,city)=>({sector,city,name:'fixture-'+city+'-'+sector,open:true,sealed:0,stock:5,cash:1000,branches:1,reputation:70,orders:0,material:0,tuned:false,staff:[]});
 const firms=Array.from({length:19},(_,i)=>firm(i%12,Math.floor(i/12)));
 firms[7].staff=[one,two];firms[7].contract=8;firms[6].contract=7;firms[18].contract=7;
 const state={format:2,now,tick:100,shipments:0,treasury:300000,firms,npcs:[],cases:[],projects:[],
  people:{[one]:person(one,0),[two]:person(two,2),[outsider]:person(outsider,0,null)}};
 for(const id of [one,two,outsider]){
  db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(id,id);
  db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(id,100,id);
 }
 await XILE_DB.batch(context.save(XILE_DB,state,1));
 const attend=(id,room='district-0-7:1',vehicle=0)=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,id,room,420,250,vehicle,Date.now());
 const snapshot=async()=>JSON.parse(JSON.stringify((await context.load(XILE_DB)).state));
 const receipt=(id,request)=>db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(id,request);
 const raw=async(actor,command,request)=>context.run(env,actor,{...command,request},[0,0]);
 const local=new Map();let serial=0;
 const make=()=>createFormalManufacturingRecovery({storage:()=>({getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)}),digest:async s=>sha(s),uuid:()=> 'fixture-mfg-'+(++serial)});
 const cx=(id,role)=>({scope:sha(id),cid:id+'-cid',generation:1,firm:7,role,snapshot:{},scene:1,traffic:1});
 async function commit(actor,role,command,verify){
  attend(actor);const ctx=cx(actor,role),before=await snapshot();
  const initial=make(),t=await initial.begin(ctx,command,()=>true);assert.ok(t,'client begin');
  const result=command.op==='manufacturing-batch'?await Promise.all([raw(actor,t.command,t.request),raw(actor,t.command,t.request)]):[await raw(actor,t.command,t.request)];
  assert.equal(result.filter(r=>r.replay===false).length,1);if(result.length===2)assert.equal(result.filter(r=>r.replay===true).length,1); // response intentionally dropped
  const after=await snapshot();await verify(before,after);
  const recreated=make();assert.equal(recreated.retry(ctx,()=>true),null);
  await context.run(env,actor,null,[0,0]); // real j7 read, no new mutation
  assert.ok(await recreated.arm(ctx,()=>true));const retry=recreated.retry(ctx,()=>true);
  assert.equal(retry.request,t.request);assert.deepEqual(retry.command,t.command);
  // same original request twice, after dropping first response
  const replay=await Promise.all([raw(actor,retry.command,retry.request),raw(actor,retry.command,retry.request)]);
  assert.equal(replay[0].replay,true);assert.equal(replay[1].replay,true);
  assert.equal(receipt(actor,t.request).command,JSON.stringify({...command,request:t.request}));
  assert.deepEqual(await snapshot(),after);
  assert.ok(recreated.resolve(retry,'confirmed'));assert.equal(recreated.read(ctx).state,'empty');
  return {before,after,t};
 }
 const batch=await commit(one,0,{type:'duty',op:'manufacturing-batch'},(a,b)=>{
  assert.equal(b.firms[7].cash-a.firms[7].cash,-44);assert.equal(b.firms[8].cash-a.firms[8].cash,30);
  assert.equal(b.firms[8].stock-a.firms[8].stock,-1);assert.equal(b.treasury-a.treasury,2);
  assert.equal(b.firms[7].stock,a.firms[7].stock);assert.equal(b.people[one].work.escrow,12);
 });
 const lotId=batch.after.firms[7].formalManufacturingLots[0].id;
 const inspect=await commit(two,2,{type:'duty',op:'manufacturing-inspect',lotId},(a,b)=>{
  assert.equal(b.firms[7].cash-a.firms[7].cash,-16);assert.equal(b.people[two].work.escrow,16);
  assert.equal(b.firms[7].formalManufacturingLots[0].status,'passed');
 });
 await commit(two,2,{type:'duty',op:'manufacturing-freight-offer',lotId,buyerFirm:18},(a,b)=>{
  assert.equal(b.firms[7].cash,a.firms[7].cash);assert.equal(b.firms[7].formalManufacturingLots[0].freightOffer.active,true)});
 await commit(two,2,{type:'duty',op:'manufacturing-freight-cancel',lotId},(a,b)=>{assert.equal(b.firms[7].cash,a.firms[7].cash);assert.equal(b.firms[7].formalManufacturingLots[0].freightOffer,null)});
 await commit(one,0,{type:'deliver',firm:6,op:'manufacturing-ship',lotId},(a,b)=>{
  assert.equal(b.firms[7].cash-a.firms[7].cash,30);assert.equal(b.firms[6].cash-a.firms[6].cash,-32);assert.equal(b.treasury-a.treasury,2);
  assert.equal(b.firms[7].formalManufacturingLots[0].shipped,1);assert.equal(b.firms[7].formalManufacturingLots[0].held,1);
 });
 await commit(two,2,{type:'duty',op:'manufacturing-release',lotId},(a,b)=>{assert.equal(b.firms[7].stock-a.firms[7].stock,1);assert.equal(b.firms[7].formalManufacturingLots[0].held,0);assert.equal(b.firms[7].formalManufacturingLots[0].released,1)});
 const last=await snapshot();
 // Actual request ID conflict rejects even a changed command with same actor.
 await assert.rejects(raw(one,{type:'duty',op:'manufacturing-batch',unexpected:true},batch.t.request),/请求编号已被使用/);
 // Actual owner rejects non-fresh presence before writes; wrong role and stale
 // lot cannot generate receipt even with another UUID.
 attend(one,'street');
 await assert.rejects(raw(one,{type:'duty',op:'manufacturing-batch'},'fixture-deny-batch'));
 assert.equal(receipt(one,'fixture-deny-batch'),undefined);
 attend(two);
 await assert.rejects(raw(two,{type:'duty',op:'manufacturing-inspect',lotId},'fixture-deny-inspect'),/需独立正式质检岗位/);
 assert.equal(receipt(two,'fixture-deny-inspect'),undefined);
 assert.deepEqual(await snapshot(),last);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,6);
 assert.equal(db.prepare('SELECT SUM(deposit) n FROM bank_accounts').get().n,300);
 db.close();
 assert.ok(conflicts>=1,'initial concurrent first-send hits real SQLite revision guard');
 return {operations:6,droppedResponses:6,exactReplayResponses:13,denials:3,receipts:6,bankBalanceTotal:300,transactions,conflicts};
}

// Run with exact R849 worker.js, obtained read-only from official content/v2.
// No production requests or writes are made. Requires Node24 and --experimental-vm-modules.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createFormalManufacturingRecovery} from './compose-world63-g10-formal-manufacturing-recovery.mjs';
import {composeFormalManufacturingR849,precommitManufacturingRejection,r849ManufacturingHost} from './compose-world63-g10-formal-manufacturing-recovery-r849.mjs';
const pins={
  "mfg": "1d6c2aa456f14fed09ad65aa1e91b083992b82cbbbf08ecd8da0218033a30d3e",
  "duty": "d65d99da430288318131d13ae9307f1ce18a9fb33ea1dd8d6db7e4994c54630d",
  "storage": "db873c2b10737dc86dd04f97ef32fa52353d30ecfcf18c8689fb4c09776937d6",
  "presence": "cb2298ad940f82f81aab9cb2e40ed650dbcacd7d8394898e9b6a61f23fd68c0c",
  "j7": "abd86e2e3355c84ce82f627088dc4b9657fd967a0336aa0a29a3a2f833ad8401",
  "helpers": "33dd3a068c632c9c0370411ae5da6cf2858bb105b8872e01f8a44b4a4e594aed",
  "schemas": [
    "f3bb3c52e3f5d424f3b5adeadf86ef6a90d1f53cee388486af60581e4bb191f4",
    "f709fd4a2b1ed448828fd64baa55350475a115d2b7878dd251269a19842ca540",
    "09f373e65337d5d3291567a392d701ca8a3cc06dc771297cc40a904362863879"
  ]
};
const take=(s,a,b,from=0)=>{const i=s.indexOf(a,from),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,'missing exact source anchor '+a);return s.slice(i,j)};
function exactParts(worker){
 assert.equal(sha(worker),'cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518');
 const p={mfg:take(worker,'const _xlFormalMfg=','function pt('),duty:take(worker,'case"duty":','case"handover":',worker.indexOf('function pt(')),
  storage:take(worker,'async function d2(e)','var s9='),presence:take(worker,'const _xlManufacturingPresence=','})();')+'})();',
  j7:take(worker,'async function j7(','var dc={async scheduled')};
 const helpers=[['function t1(','function ih('],['function C7(','function y3('],['function Y(','function nc('],['function Pe(','function Je(']];
 p.helpers=helpers.map(([a,b])=>{const i=worker.lastIndexOf(a,worker.indexOf('function pt('));return take(worker,a,b,i)}).join('\n');
 for(const [k,v] of Object.entries(p))assert.equal(sha(v),pins[k],k+' pin');
 return p;
}
function sourceAndVM(worker) {
 const match=worker.match(/"\/city2d-society\.js":"(H4sI[^"]+)"/);assert.ok(match);
 const host=gunzipSync(Buffer.from(match[1],'base64')).toString();assert.equal(sha(host),r849ManufacturingHost);
 const x=composeFormalManufacturingR849(host);assert.equal(x.after,'cfb0d7011d6a7baa8c0b7c199a9fc6576d870647630d40032a5ef37728ac9416');new vm.SourceTextModule(x.output);
 assert.ok(x.output.includes("if(world63OwnerPlay&&knownManufacturingOperation(command?.op)&&!manufacturingTicket)"));
 const start=x.output.indexOf(' const knownManufacturingOperation='),end=x.output.indexOf(' const incident=incidentDialog',start);
 const data={paused:false,me:{cid:'fixture-cid',firm:7,role:2},firms:Array.from({length:8},(_,i)=>({sector:i===7?7:6}))};
 const root={isConnected:true},scope='a'.repeat(64),nodes=[],sends=[],map=new Map(),ctx={scope,cid:'fixture-cid',generation:2,firm:7,role:2,snapshot:data,scene:1,traffic:1};
 const box={crypto:globalThis.crypto,TextEncoder,sessionStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},
  world63OwnerPlay:true,world63ReadOnly:false,busy:true,pending:null,data,tab:3,dialog:{open:true},document:{hidden:false},sessionRejected:false,
  visualReturnScope:scope,volunteerScope:()=>ctx,volunteerCurrent:t=>t.scope===scope,roleGeneration:()=>2,
  button:(_r,label,fn,disabled)=>{const b={label,fn,disabled};nodes.push(b);return b},el:()=>{},notice:{},sync:async(c,t)=>{sends.push({c,t});return {}},render:()=>{}};
 vm.createContext(box);vm.runInContext(x.output.slice(start,end)+';globalThis.mfgAction=action;',box);
 const malformed=box.mfgAction(root,'坏操作','duty',{op:'manufacturing-inspect',lotId:'x',extra:1});
 assert.equal(malformed.disabled,true);malformed.fn();assert.equal(sends.length,0);
 const valid=box.mfgAction(root,'正式交货','deliver',{firm:6,op:'manufacturing-ship',lotId:'lot:7:1000:1'});
 assert.equal(valid.disabled,false);root.isConnected=false;
 assert.equal(precommitManufacturingRejection('manufacturing-inspect',409,'需独立正式质检岗位、实际到岗及足够托管工资'),true);
 assert.equal(precommitManufacturingRejection('manufacturing-inspect',409,'实际来源、产量或保留库存发生变化，未完成本次交易'),false);
 assert.equal(precommitManufacturingRejection('manufacturing-inspect',503,'需独立正式质检岗位、实际到岗及足够托管工资'),false);
 return Promise.resolve(valid.fn()).then(()=>{assert.equal(sends.length,0);return {before:x.before,predecessor:x.predecessor,after:x.after,narrowInverse:x.narrowInverse,actualSourceVM:true}});
}
if(import.meta.main){
 const input=process.env.XILE_MFG_FORMAL_PACKED;assert.ok(input,'provide exact R849 worker.js read-only bundle');
 const worker=readFileSync(input,'utf8'),parts=exactParts(worker);
 const paths=['../database/schema.sql','../database/migrations/youdan-bank.sql','../database/migrations/city2d-society.sql'];
 const schemas=paths.map((p,i)=>{const s=readFileSync(new URL(p,import.meta.url),'utf8');assert.equal(sha(s),pins.schemas[i]);return s});
 console.log(JSON.stringify({source:await sourceAndVM(worker),owner:await verifyOwner(parts,schemas,createFormalManufacturingRecovery)},null,2));
}
