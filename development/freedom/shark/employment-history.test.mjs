import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readEmploymentHistory} from './employment-history.mjs';

test('employment reads only confirmed own entries, capped across archive and hot without rotation duplicates',async t=>{
 const db=new DatabaseSync(':memory:'); t.after(()=>db.close());
 db.exec(`CREATE TABLE freedom_event_archive(sequence INTEGER PRIMARY KEY,actor TEXT,body TEXT);
  CREATE INDEX freedom_event_archive_actor ON freedom_event_archive(actor,sequence);`);
 const query=[];
 const store={prepare(sql){
  query.push(sql);return {bind:(...args)=>({all:async()=>({results:db.prepare(sql).all(...args)})})};
 }};
 const e=(sequence,kind,actor='owned',data={firm:2,role:0})=>({id:'private-id-'+sequence,sequence,kind,actor,data,source:'private-source',worldMs:100*sequence});
 const insert=x=>db.prepare('INSERT INTO freedom_event_archive VALUES(?,?,?)').run(x.sequence,x.actor,JSON.stringify(x));
 for(let i=1;i<=9;i++) insert(e(i,'job.started'));
 insert(e(10,'job.started','another'));
 insert(e(11,'item.purchased'));
 insert(e(12,'work.paid','owned',{firm:3,role:1,amountMinor:19,settlement:'early'})); // concurrently rotated, not in this caller's cutoff
 const hot=e(12,'work.paid','owned',{firm:3,role:1,amountMinor:19,settlement:'early'});
 const close=e(13,'job.left','owned',{firm:3,role:1,finalWageMinor:12,settlement:'full'});
 const state={worldEventRelay:{archivedThrough:11,events:[hot,close,e(14,'job.started','another')]}};
 const rows=await readEmploymentHistory(store,state,'owned');
 assert.deepEqual(rows.map(x=>x.worldMs),[1300,1200,900,800,700,600,500,400]);
 assert.deepEqual(rows[0],{kind:'job.left',worldMs:1300,firm:3,role:1,amountMinor:12,settlement:'full'});
 assert.deepEqual(rows[1],{kind:'work.paid',worldMs:1200,firm:3,role:1,amountMinor:19,settlement:'early'});
 assert(!JSON.stringify(rows).includes('private-'));
 assert.equal(query.length,1);
 assert.deepEqual((await readEmploymentHistory(store,state,'another')).map(x=>x.worldMs),[1400,1000]);
 assert.deepEqual(await readEmploymentHistory(store,state,'bystander'),[]);
 assert.deepEqual(await readEmploymentHistory(store,{worldEventRelay:{archivedThrough:0,events:[]}},'owned'),[]);
 assert.equal(query.length,3);
});
