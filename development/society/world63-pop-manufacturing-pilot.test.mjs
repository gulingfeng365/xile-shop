import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {scope,operator,inspector,manufacturingOwner,seedAuthority} from './world63-pop-manufacturing-pilot.mjs';
import {initializeManufacturing,manufacturingCareer} from './world63-pop-manufacturing-bootstrap.mjs';
import {protectedManufacturing,manufacturingPath} from './world63-pop-manufacturing-gateway.mjs';
function d1(sqlite){const stmt=(q,p=[])=>{const s=sqlite.prepare(q),a=/\?\d+/.test(q)?[Object.fromEntries(p.map((v,i)=>[String(i+1),v]))]:p,all=()=>({success:true,results:s.all(...a)}),run=()=>({success:true,meta:{changes:Number(s.run(...a).changes)}});return {bind:(...p)=>stmt(q,p),all,first:()=>s.get(...a)??null,run,apply:()=>s.columns().length?all():run()};};return {prepare:q=>stmt(q),batch:async b=>{sqlite.exec('BEGIN IMMEDIATE');try{const r=b.map(s=>s.apply());sqlite.exec('COMMIT');return r;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};}
test('durable plant: real local residents hired, commute through both doors, check in, mill, inspect & fulfill a funded order only once',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mfg-')),file=join(dir,'db');let s=new DatabaseSync(file);let db=d1(s);t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true});});
 s.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)');s.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);
 for(const name of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-pop-manufacturing-schema.sql'])s.exec(readFileSync(new URL('./'+name,import.meta.url),'utf8'));
 const gateway=protectedManufacturing({authorize:r=>r.headers.get('x-fixture-auth')}),origin='https://isolated.test';
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MFG_ID:scope.pilotId,WORLD63_POP_MFG_EPOCH:scope.epoch,WORLD63_POP_MFG_ACTIVE:scope.mode,WORLD63_POP_MFG_UID:'fixture',POP_MFG_PILOT_DB:db,XILE_DB:{prepare(){throw Error('unexpected formal access')}}};
 const api=(method='GET',data=null,overrides={},headers={})=>gateway(new Request(origin+manufacturingPath,{method,headers:{'X-Xile-Map-Mode':'national-63','x-fixture-auth':'fixture','Content-Type':'application/json',Origin:origin,...headers},body:data?JSON.stringify(data):undefined}),{...env,POP_MFG_PILOT_DB:db,...overrides});
 assert.equal((await api('GET',null,{XILE_DB:db})).status,404);assert.equal((await api('GET',null,{}, {'x-fixture-auth':'not-allowed'})).status,404);assert.equal((await api('POST',{},{},{Origin:'https://elsewhere.test'})).status,403);
 assert.equal((await api('POST',{action:'mill',requestId:'unauthorizedfields00',selection:operator,pay:999})).status,400);
 const pass=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r;};pass(await initializeManufacturing(db,seedAuthority));let svc=manufacturingOwner(db),career=manufacturingCareer(db),seq=0;
 const call=(step,actor,batchId='lot-a',id)=>svc.perform({step,selection:actor,requestId:id??'mfg-test-'+ ++seq,batchId});
 assert.equal((await call('receive',operator)).ok,false);
 for(const who of [operator,inspector])pass(await career.seek({selection:who,requestId:'hire-'+ ++seq}));
 const commutes=[];for(const who of [operator,inspector]){
  const action=operation=>career.scene[operation]({selection:who,requestId:'walk-'+ ++seq});let r=pass(await action('startCommute')),n=0;
  for(;n<130&&r.scene.phase!=='arrived';n++)r=pass(await action('advanceCommute'));assert.equal(r.scene.phase,'arrived');assert.equal(r.scene.crossedDoors,2);commutes.push({steps:n,metres:r.scene.walkedMetres});
  r=pass(await career.scene.view(who));n=0;while(r.scene.waitingForShift&&n++<20){pass(await career.scene.waitForShift({selection:who,requestId:'wait-'+ ++seq}));r=pass(await career.scene.view(who));}pass(await career.scene.checkIn({selection:who,requestId:'checkin-'+ ++seq}));if(who===operator)pass(await call('receive',operator));}
 assert.equal((await call('inspect',inspector)).ok,false);pass(await call('mill',operator));assert.equal((await call('inspect',operator)).ok,false);assert.equal((await call('ship',operator)).ok,false);
 const q=(await svc.view()).unit;assert.deepEqual([q.raw,q.pending,q.flour,q.cost,q.revenue],[0,2,0,32,0]);
 pass(await call('inspect',inspector));assert.equal((await call('inspect',inspector)).ok,false);pass(await call('ship',operator,'lot-a','ship-1'));
 s.close();s=new DatabaseSync(file);db=d1(s);svc=manufacturingOwner(db);assert.equal((await call('ship',operator,'lot-a','ship-1')).replayed,true);assert.equal((await call('ship',operator,'lot-b','ship-1')).ok,false);
 const u=(await svc.view()).unit;assert.deepEqual([u.supplier_stock,u.supplier_cash,u.factory_cash,u.fees,u.buyer_cash,u.buyer_flour,u.order_remaining,u.flour,u.cost,u.revenue,u.rev],[1,30,62,4,0,1,0,1,32,30,4]);
 pass(await call('receive',operator,'lot-b'));pass(await call('mill',operator,'lot-b'));pass(await call('inspect',inspector,'lot-b'));assert.equal((await call('ship',operator,'lot-b')).ok,false);assert.equal((await call('receive',operator,'lot-c')).ok,false);
 const time=s.prepare('SELECT world_ms FROM pop_pilot_duty_head').get().world_ms;s.prepare('UPDATE pop_pilot_duty_head SET world_ms=?').run(time+5*3600000);assert.equal((await call('mill',operator,'lot-c')).reason,'off-shift');
 const econ=JSON.parse(s.prepare('SELECT body FROM pop_pilot_economy_head').get().body);assert.equal(econ.wallets.reduce((n,w)=>n+w.balance,0),0);assert.equal(econ.shifts.length,0);assert.equal(s.prepare('SELECT count(*) n FROM pop_pilot_mfg_receipt').get().n,7);const delivered=await (await api()).json();assert.equal(delivered.pilot.unit.rev,7);assert.equal(delivered.pilot.workers.length,2);assert.equal(delivered.pilot.paidWages,0);
 const wrong=await (await api('POST',{action:'mill',requestId:'rejected_oper_0001',selection:inspector})).json();assert.equal(wrong.pilot.ok,false);
 s.exec('CREATE TABLE users(id INTEGER)');assert.equal((await svc.view()).ok,false);
 console.log(JSON.stringify({commutes,verifiedWorkReceipts:7,sold:1,income:30,firstLotCost:32,wages:0,persistentDatabaseReopened:true}));
});
