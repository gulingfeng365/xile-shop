import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {readCleanerWorkStatus} from './world63-cleaner-work-status.mjs';
import {address,cleanerFirm,cleanerRole,cleanerLobbyRoom,jobAt,shiftMs} from '../../site/city2d-jobs.js';

const uid='cleaner-fixture',other='other-fixture',wall=10000,worldMs=3600000;
const authority={ok:true,uid,clock:{worldMs,paused:false},world:{version:7,processedMs:worldMs}};
const on={formal:true,serverNowMs:wall};
const firm={city:0,sector:9,name:address(0,9).name,open:true,cash:120,staff:[uid]};
const worker={firm:cleanerFirm,role:cleanerRole,energy:30};
const sqls=['schema','migrations/youdan-bank','migrations/city2d-society'];
function fixture(t){
 const raw=new DatabaseSync(':memory:');t.after(()=>raw.close());
 for(const name of sqls)raw.exec(readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8'));
 for(const actor of [uid,other])raw.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(actor,actor);
 raw.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({format:2,now:worldMs}));
 const entity=raw.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)');
 const setWorker=(p,revision=7)=>entity.run('people',uid,revision,JSON.stringify(p));
 const setFirm=f=>entity.run('firms',String(cleanerFirm),7,JSON.stringify(f));
 const loc=raw.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)');
 const place=({room=cleanerLobbyRoom,x=420,y=490,vehicle=0,seen=wall,actor=uid}={})=>
  loc.run(actor,actor,room,x,y,vehicle,seen);
 setWorker(worker);setFirm(firm);
 const db={prepare:sql=>({bind:(...args)=>({first:async()=>raw.prepare(sql).get(...args)})})};
 return {setWorker,setFirm,place,read:async(a=authority,options=on)=>{
  raw.exec('PRAGMA query_only=ON');
  try{return await readCleanerWorkStatus(db,a,options)}
  finally{raw.exec('PRAGMA query_only=OFF')}
 },raw};
}
test('read-only authority resolves only this hired cleaner and the existing lobby work point',async t=>{
 const f=fixture(t);
 assert.equal((await f.read()).status,'location-unconfirmed');
 f.place({actor:other});
 assert.equal((await f.read()).status,'location-unconfirmed','another actor cannot supply presence');
 f.place({seen:wall-5000});
 assert.equal((await f.read()).status,'location-unconfirmed');
 f.place({seen:wall+1});
 assert.equal((await f.read()).status,'location-unconfirmed');
 f.place({vehicle:1});
 assert.equal((await f.read()).status,'walk-to-lobby');
 f.place({x:493});
 assert.equal((await f.read()).status,'walk-to-lobby');
 f.place();
 const entry=await f.read();
 assert.equal(entry.status,'lobby-shift-entry');
 assert.equal(entry.entry.room,cleanerLobbyRoom);
 assert.equal(entry.entry.targetKind,'existing-lobby');
 assert.ok(!('amount' in entry));
 f.setWorker({...worker,work:{elapsed:0,done:false}});
 assert.equal((await f.read()).status,'lobby-task-entry');
 f.setFirm({...firm,staff:[]});
 assert.equal((await f.read()).code,'staff-unconfirmed');
 f.setFirm(firm);
 f.setWorker({energy:30});
 assert.equal((await f.read()).status,'employment-required');
 f.setWorker({...worker,firm:7,role:0});
 assert.equal((await f.read()).status,'different-employment');
 assert.equal((await f.read(authority,{...on,formal:false})).code,'authority-unavailable');
 assert.equal((await f.read({...authority,uid:other})).code,'snapshot-unavailable');
});
test('time, wage hold and completion remain separate from settlement or an invented object task',async t=>{
 const f=fixture(t);f.place();
 assert.equal((await f.read({...authority,clock:{worldMs,paused:true}})).status,'world-paused');
 f.setWorker({...worker,work:{elapsed:1,done:false}});
 f.setFirm({...firm,cash:0});
 assert.equal((await f.read()).status,'reserve-unavailable');
 f.setFirm(firm);
 const wage=jobAt(firm,cleanerRole).pay;
 f.setWorker({...worker,work:{elapsed:shiftMs-1,done:true,escrow:wage}});
 const waiting=await f.read();
 assert.equal(waiting.status,'attendance-in-progress');
 assert.equal(waiting.wageState,'retained-not-paid');
 f.setWorker({...worker,work:{elapsed:shiftMs,done:true,escrow:wage}});
 const ready=await f.read();
 assert.equal(ready.status,'settlement-review');
 assert.equal(ready.wageState,'retained-not-paid');
 assert.ok(!('receiptId' in ready)&&!('completedWorkOrder' in ready)&&!('amount' in ready));
 f.setWorker({...worker,work:{elapsed:shiftMs,done:true,escrow:0}});
 assert.equal((await f.read()).code,'reserve-unconfirmed');
 assert.equal(f.raw.prepare('SELECT count(*) AS n FROM society_receipts').get().n,0);
 assert.equal(f.raw.prepare('SELECT count(*) AS n FROM bank_accounts').get().n,0);
});
