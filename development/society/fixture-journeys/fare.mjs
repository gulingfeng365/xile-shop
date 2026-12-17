// A disposable SQLite contract for fake credits. No import into live Worker.
import {DatabaseSync} from 'node:sqlite';
const denied=reason=>({ok:false,reason});
export function disposableFareFixture({now,presence,vehicle,online=()=>true}){
 const db=new DatabaseSync(':memory:');
 db.exec(`
 CREATE TABLE wallet(uid TEXT PRIMARY KEY,balance INTEGER NOT NULL CHECK(balance>=0));
 CREATE TABLE quote(id TEXT PRIMARY KEY,uid TEXT NOT NULL,journey TEXT NOT NULL,leg TEXT NOT NULL,departure TEXT NOT NULL,
   service TEXT NOT NULL,vehicle TEXT NOT NULL,from_stop TEXT NOT NULL,to_stop TEXT NOT NULL,
   fare INTEGER NOT NULL CHECK(fare>=0),expires INTEGER NOT NULL,cancelled INTEGER NOT NULL DEFAULT 0,
   UNIQUE(uid,journey,leg,departure));
 CREATE TABLE reservation(quote_id TEXT PRIMARY KEY, uid TEXT NOT NULL, departure TEXT NOT NULL,
   vehicle TEXT NOT NULL, fare INTEGER NOT NULL, at INTEGER NOT NULL,UNIQUE(uid,departure));
 `);
 const prepared={
  quote:db.prepare('SELECT * FROM quote WHERE uid=? AND id=?'),
  replay:db.prepare('SELECT * FROM reservation WHERE quote_id=? AND uid=?'),
  number:db.prepare('SELECT COUNT(*) n FROM reservation WHERE vehicle=? AND departure=?'),
  wallet:db.prepare('UPDATE wallet SET balance=balance-? WHERE uid=? AND balance>=?'),
  reserve:db.prepare('INSERT INTO reservation VALUES(?,?,?,?,?,?)'),
  cancel:db.prepare('UPDATE quote SET cancelled=1 WHERE uid=? AND id=? AND NOT EXISTS (SELECT 1 FROM reservation WHERE quote_id=?)')
 };
 const cancel=(uid,id)=>prepared.cancel.run(uid,id,id).changes===1;
 function board(uid,id,{afterDebit}={}){
  db.exec('BEGIN IMMEDIATE');
  try{
   const settle=r=>{db.exec(r.ok?'COMMIT':'ROLLBACK');return r};
   const q=prepared.quote.get(uid,id);
   if(!q)return settle(denied('no-quote'));
   const replay=prepared.replay.get(id,uid);
   if(replay)return settle({ok:true,id,charged:replay.fare,replay:true});
   if(q.cancelled)return settle(denied('cancelled'));
   if(!online())return settle(denied('paused'));
   const phase=now();
   if(!Number.isSafeInteger(phase)||phase>=q.expires)return settle(denied('expired'));
   const v=vehicle(q.departure,phase);
   if(!v||!v.stopped||!v.open||v.id!==q.vehicle||v.service!==q.service||
    v.at!==q.from_stop||!v.stops?.includes(q.to_stop))return settle(denied('wait'));
   const p=presence(uid);
   if(!p||p.stop!==v.at||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
     !Number.isFinite(v.door?.x)||!Number.isFinite(v.door?.y)||
     Math.hypot(p.x-v.door.x,p.y-v.door.y)>14)return settle(denied('wrong-door'));
   if(!Number.isSafeInteger(v.seats)||v.seats<=prepared.number.get(v.id,q.departure).n)
    return settle(denied('full'));
   if(prepared.wallet.run(q.fare,uid,q.fare).changes!==1)return settle(denied('insufficient'));
   afterDebit?.();
   prepared.reserve.run(id,uid,q.departure,v.id,q.fare,phase);
   return settle({ok:true,id,charged:q.fare,replay:false});
  }catch{db.exec('ROLLBACK');return denied('rollback')}
 }
 return {db,cancel,board};
}
