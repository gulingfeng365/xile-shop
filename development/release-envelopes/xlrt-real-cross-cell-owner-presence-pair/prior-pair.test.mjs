import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {formalCurrentOrPriorVisualSQL,pairedVisualRow} from './formal-prior-visual-pair.mjs';
test('only current position or exact same-generation immutable direction pair can supply alias-veto presence',()=>{
 const db=new DatabaseSync(':memory:');try{
 db.exec(`CREATE TABLE h(epoch_id TEXT,epoch_at INTEGER,subject_kind TEXT,subject_key TEXT,cid TEXT,generation INTEGER,topology_hash TEXT,x INTEGER,y INTEGER);
 CREATE TABLE p(x INTEGER,y INTEGER,seen INTEGER);
 CREATE TABLE world63_formal_motion_receipts(epoch_id TEXT,epoch_at INTEGER,subject_kind TEXT,subject_key TEXT,cid TEXT,generation INTEGER,topology_hash TEXT,kind TEXT,request_id TEXT,source_receipt TEXT,expected_seq INTEGER,x INTEGER,y INTEGER,x0 INTEGER,y0 INTEGER,real_ms INTEGER)`);
 db.exec("INSERT INTO h VALUES('ep',1,'player','u','cid',1,'topo',100,129); INSERT INTO p VALUES(100,100,1000)");
 const q=db.prepare("SELECT 1 ok FROM h CROSS JOIN p JOIN world63_formal_motion_receipts r ON r.kind='walk' WHERE "+formalCurrentOrPriorVisualSQL);
 const ins=db.prepare("INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"),source='direction-intent-v1:south:1000:1817:800:37';
 const walk=['ep',1,'player','u','cid',1,'topo','walk','walk',source,2,100,129,100,100,1817],hold=['ep',1,'player','u','cid',1,'topo','hold','direction-atomic-hold:'+'a'.repeat(64),source,1,100,100,100,100,1817];
 ins.run(...walk);assert.equal(q.get(),undefined,'no paired hold');ins.run(...hold);assert.equal(q.get().ok,1);
 for(const sql of ["UPDATE world63_formal_motion_receipts SET generation=2 WHERE kind='hold'","UPDATE world63_formal_motion_receipts SET subject_key='other' WHERE kind='hold'","UPDATE world63_formal_motion_receipts SET source_receipt='other' WHERE kind='hold'","UPDATE world63_formal_motion_receipts SET expected_seq=8 WHERE kind='hold'","UPDATE world63_formal_motion_receipts SET y=90 WHERE kind='hold'","UPDATE p SET seen=1818","UPDATE p SET seen=-6000","UPDATE p SET x=101"]){db.exec('SAVEPOINT n');db.exec(sql);assert.equal(q.get(),undefined,sql);db.exec('ROLLBACK TO n; RELEASE n')}
 db.exec("DELETE FROM world63_formal_motion_receipts WHERE kind='hold'; UPDATE p SET x=100,y=129");assert.equal(q.get().ok,1,'original current point preserved');
 assert.equal(pairedVisualRow({visualX:100,visualY:100,x:100,y:129,receiptKind:'walk',receiptSource:source,receiptFromX:100,receiptFromY:100,seen:1000,receiptReal:1817}),true);
 assert.equal(pairedVisualRow({visualX:100,visualY:100,x:100,y:129,receiptKind:'walk',receiptSource:source,receiptFromX:100,receiptFromY:100,seen:1818,receiptReal:1817}),false)
 }finally{db.close()}
});
