import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {keepOfficialPayEvidence,readOfficialPayEvidence} from './world63-official-pay-evidence.mjs';

const shift=14400000,worldMs=1700000000000,firm=9,role=5;
function evidence(person,command,elapsed,amount,overrides={}){
 keepOfficialPayEvidence(person,{command,amount,worldMs,
  before:{firm,role,done:true,elapsed,escrow:12,...overrides}});
}
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE society_receipts (actor TEXT, request_id TEXT, command TEXT, delta INTEGER, version INTEGER, world_ms INTEGER, PRIMARY KEY(actor,request_id))');
 const write=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 return {put:(actor,command,delta,version,at=worldMs)=>write.run(actor,command.request,JSON.stringify(command),delta,version,at),
  api:{prepare(sql){return {bind(...args){return {all:()=>({results:db.prepare(sql).all({1:args[0],2:args[1],3:args[2]})})}}}}}};
}
const paid=(amountMinor,settlement)=>({kind:'work.paid',firm,role,worldMs,amountMinor,settlement});

test('early cancel, early quit and full quit report the existing receipts; old pay pointer still works',async t=>{
 const f=fixture(t),person={work:null};
 const rows=[
  [{type:'pay',request:'request-pay'},shift,12,'full'],
  [{type:'cancel',request:'request-cancel'},shift/4,3,'early'],
  [{type:'quit',settle:true,request:'request-early'},shift/4,3,'early'],
  [{type:'quit',settle:true,request:'request-full'},shift,12,'full']
 ];
 for(const [i,[command,elapsed,amount]] of rows.entries()){
  evidence(person,command,elapsed,amount);
  f.put('owner',command,amount,i+1);
 }
 assert.deepEqual(await readOfficialPayEvidence(f.api,'owner',person,4),rows.map(([, ,amount,s])=>paid(amount,s)).reverse());
 assert.equal(person.privatePaidShifts.at(-1).type,undefined);
});

test('zero/wrong amount, unfinished work, and bare quit cannot produce wage evidence',()=>{
 const person={work:null};
 evidence(person,{type:'cancel',request:'request-zero'},0,0);
 evidence(person,{type:'quit',request:'request-bare'},shift,12);
 evidence(person,{type:'cancel',request:'request-wrong'},shift/4,12);
 evidence(person,{type:'pay',request:'request-partial'},shift/4,3);
 evidence(person,{type:'pay',request:'request-unfinished'},shift,12,{done:false});
 assert.equal(person.privatePaidShifts,undefined);
});

test('same bank receipt must be committed with same actor, version, amount, time and explicit quit command',async t=>{
 const f=fixture(t),person={work:null};
 const a={type:'quit',settle:true,request:'request-true'},
  b={type:'quit',settle:true,request:'request-wrongtype'},
  c={type:'quit',settle:true,request:'request-other'},
  d={type:'quit',settle:true,request:'request-mismatch'},
  e={type:'quit',settle:true,request:'request-wrongtime'},
  absent={type:'quit',settle:true,request:'request-absent'};
 for(const cmd of [a,b,c,d,e,absent])evidence(person,cmd,shift/4,3);
 f.put('owner',a,3,12);
 f.put('owner',{...b,settle:'true'},3,5);
 f.put('other',c,3,5);
 f.put('owner',d,12,5);
 f.put('owner',e,3,5,worldMs+1);
 assert.deepEqual(await readOfficialPayEvidence(f.api,'owner',person,11),[]);
 assert.deepEqual(await readOfficialPayEvidence(f.api,'owner',person,12),[paid(3,'early')]);
});

test('repeated capture for the same receipt does not duplicate private history or results',async t=>{
 const f=fixture(t),person={work:null},cmd={type:'cancel',request:'request-repeat'};
 evidence(person,cmd,shift/4,3);
 evidence(person,cmd,shift/4,3);
 assert.equal(person.privatePaidShifts.length,1);
 f.put('owner',cmd,3,1);
 assert.deepEqual(await readOfficialPayEvidence(f.api,'owner',person,1),[paid(3,'early')]);
});
