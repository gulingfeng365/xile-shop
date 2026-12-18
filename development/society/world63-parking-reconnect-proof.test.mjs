import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Fixture only: this catalogue and the server-issued motion proofs are not
// available in production. Untrusted request body must never supply them.
test('new authenticated parking survives reconnect; a delayed or foreign proof cannot move it',t=>{
 const dir=mkdtempSync(join(tmpdir(),'parking-reconnect-')),f=join(dir,'state.sqlite');
 const a=new DatabaseSync(f), b=new DatabaseSync(f);
 t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true})});
 a.exec(`CREATE TABLE plots(id TEXT PRIMARY KEY,x INT,y INT);
  INSERT INTO plots VALUES('one',90,20),('two',95,20),('three',100,20);
  CREATE TABLE titles(v TEXT PRIMARY KEY, uid TEXT,cid TEXT,epoch TEXT,valid INT);
  INSERT INTO titles VALUES('v','a','ca','e',1),('foreign','b','cb','e',1);
  CREATE TABLE parks(v TEXT PRIMARY KEY, bay TEXT UNIQUE, seq INT);
  INSERT INTO parks VALUES('foreign','three',4);
  CREATE TABLE parking_receipts(id TEXT PRIMARY KEY,v TEXT,seq INT,bay TEXT);`);
 const current={uid:'a',cid:'ca',epoch:'e'};
 const read=(db,actor,id)=>db.prepare(`SELECT p.bay,p.seq,k.x,k.y FROM titles t JOIN parks p USING(v)
 INNER JOIN plots k ON k.id=p.bay WHERE t.v=? AND t.uid=? AND t.cid=? AND t.epoch=? AND t.valid=1`)
  .get(id,actor.uid,actor.cid,actor.epoch);
 function save(db,actor,e){
  db.exec('BEGIN IMMEDIATE');
  try{
   assert.ok(db.prepare('SELECT 1 FROM titles WHERE v=? AND uid=? AND cid=? AND epoch=? AND valid=1')
     .get(e.vehicle,actor.uid,actor.cid,actor.epoch));
   assert.equal(e.epoch,actor.epoch);assert.equal(e.source,'trusted-motion');
   assert.ok(db.prepare('SELECT 1 FROM plots WHERE id=?').get(e.bay));
   const old=db.prepare('SELECT v,seq,bay FROM parking_receipts WHERE id=?').get(e.id);
   if(old){
    assert.deepEqual({...old},{v:e.vehicle,seq:e.seq,bay:e.bay});
    db.exec('COMMIT');return 'replay'
   }
   const u=db.prepare(`INSERT INTO parks VALUES(?,?,?) ON CONFLICT(v) DO UPDATE SET
      bay=excluded.bay,seq=excluded.seq WHERE parks.seq<excluded.seq`).run(e.vehicle,e.bay,e.seq);
   assert.equal(u.changes,1,'stale');
   db.prepare('INSERT INTO parking_receipts VALUES(?,?,?,?)').run(e.id,e.vehicle,e.seq,e.bay);
   db.exec('COMMIT');return 'written';
  }catch(ex){db.exec('ROLLBACK');throw ex}
 }
 const cmd={vehicle:'v',epoch:'e',source:'trusted-motion',id:'p1',seq:1,bay:'one'};
 const newer={...cmd,id:'p2',seq:2,bay:'two'};
 assert.equal(save(a,current,cmd),'written');assert.equal(save(a,current,newer),'written');
 assert.deepEqual({...read(b,current,'v')},{bay:'two',seq:2,x:95,y:20});
 assert.equal(save(b,current,cmd),'replay');
 assert.throws(()=>save(b,current,{...cmd,id:'new-delayed'}),/stale/);
 assert.throws(()=>save(b,{...current,cid:'old-life'},{...newer,id:'wrong',seq:3}));
 assert.throws(()=>save(b,current,{...newer,epoch:'old-epoch',id:'wrong',seq:3}));
 assert.throws(()=>save(b,current,{...newer,id:'p3',seq:3,bay:'three'}),/UNIQUE/);
 assert.equal(read(b,current,'foreign'),undefined);
 assert.deepEqual({...read(b,{uid:'b',cid:'cb',epoch:'e'},'foreign')},{bay:'three',seq:4,x:100,y:20});
 assert.equal(read(b,current,'v').seq,2);
});
