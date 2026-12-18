import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {newBlankPlayer} from './player-shape.mjs';

// Isolated transaction design. No prod DDL, signup, session, wallet or runner.
// actor, approved district and verified physical point arrive from private
// adapters in the enclosing worker, never from the request body.
const schema=`
 CREATE TABLE world_live(version INTEGER, epoch TEXT, map_revision TEXT);
 INSERT INTO world_live VALUES(17,'epoch-current','map-survey-4');
 CREATE TABLE person(uid TEXT PRIMARY KEY, revision INTEGER, body TEXT);
 CREATE TABLE pending_new_role(uid TEXT PRIMARY KEY, intent TEXT UNIQUE, cid TEXT, epoch TEXT, expires INTEGER, used INTEGER DEFAULT 0);
 CREATE TABLE first_footpoint(uid TEXT, cid TEXT, generation INTEGER, epoch TEXT, map_revision TEXT, x INTEGER, y INTEGER,
  PRIMARY KEY(uid,cid,generation));
`;
function isolate(){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const add=db.prepare('INSERT INTO person VALUES(?,0,?)');
 add.run('brand-new',JSON.stringify(newBlankPlayer()));add.run('legacy-blank',JSON.stringify(newBlankPlayer()));
 db.prepare('INSERT INTO pending_new_role(uid,intent,cid,epoch,expires) VALUES(?,?,?,?,?)')
  .run('brand-new','confirmed-role-event','new-cid','epoch-current',1_001);
 return db;
}
const authority={uid:'brand-new',now:1000,version:17,epoch:'epoch-current',mapRevision:'map-survey-4'};
const physical={uid:'brand-new',cid:'new-cid',generation:1,epoch:'epoch-current',mapRevision:'map-survey-4',
 source:'verified-server-birth-zone',scene:'street',complete:true,clear:true,x:31140,y:2970};
function firstPlacement(db,actor,request,byAuthority){
 if(!actor||typeof request?.intent!=='string'||Object.keys(request).length!==1)return false;
 const point=byAuthority();
 if(point?.source!=='verified-server-birth-zone'||point.scene!=='street'||point.uid!==actor.uid||
    point.generation!==1||point.epoch!==actor.epoch||point.mapRevision!==actor.mapRevision||
    point.complete!==true||point.clear!==true||!Number.isSafeInteger(point.x)||!Number.isSafeInteger(point.y))return false;

 db.exec('BEGIN IMMEDIATE');
 try{
  const head=db.prepare('SELECT version,epoch,map_revision FROM world_live').get();
  const pending=db.prepare('SELECT * FROM pending_new_role WHERE uid=? AND intent=? AND used=0 AND expires>?').get(actor.uid,request.intent,actor.now);
  if(head.version!==actor.version||head.epoch!==actor.epoch||head.map_revision!==actor.mapRevision||
     pending?.epoch!==actor.epoch||pending.cid!==point.cid)throw Error('unconfirmed scope');
  const row=db.prepare('SELECT body,revision FROM person WHERE uid=?').get(actor.uid);
  if(row?.revision!==0||row.body!==JSON.stringify(newBlankPlayer()))throw Error('not a newly reserved shell');
  if(db.prepare('UPDATE pending_new_role SET used=1 WHERE uid=? AND intent=? AND used=0').run(actor.uid,request.intent).changes!==1)
   throw Error('consumed');
  if(db.prepare('UPDATE person SET body=?,revision=? WHERE uid=? AND revision=0').run(
   JSON.stringify({...JSON.parse(row.body),cid:pending.cid,generation:1}),head.version+1,actor.uid).changes!==1)throw Error('active actor raced');
  db.prepare('INSERT INTO first_footpoint VALUES(?,?,?,?,?,?,?)').run(actor.uid,pending.cid,1,actor.epoch,actor.mapRevision,point.x,point.y);
  if(db.prepare('UPDATE world_live SET version=version+1 WHERE version=? AND epoch=? AND map_revision=?')
    .run(head.version,actor.epoch,actor.mapRevision).changes!==1)throw Error('world raced');
  db.exec('COMMIT');return true;
 }catch{db.exec('ROLLBACK');return false;}
}
const intent={intent:'confirmed-role-event'};
const count=db=>db.prepare('SELECT count(*) n FROM first_footpoint').get().n;

test('confirmed first character and certified footpoint are committed together exactly once',()=>{
 const db=isolate();
 assert.equal(firstPlacement(db,authority,intent,()=>physical),true);
 assert.deepEqual({...db.prepare('SELECT uid,cid,generation,x,y FROM first_footpoint').get()},{uid:'brand-new',cid:'new-cid',generation:1,x:31140,y:2970});
 assert.equal(JSON.parse(db.prepare("SELECT body FROM person WHERE uid='brand-new'").get().body).cid,'new-cid');
 assert.equal(firstPlacement(db,{...authority,version:18},intent,()=>({...physical,x:0})),false);
 assert.equal(count(db),1);
 db.close();
});

test('legacy blank row, guessed intent, client coordinates and missing physical clearance cannot open a birthplace',()=>{
 const db=isolate(),old={...authority,uid:'legacy-blank'};
 assert.equal(firstPlacement(db,old,intent,()=>({...physical,uid:old.uid})),false);
 assert.equal(firstPlacement(db,authority,{intent:'made-up'},()=>physical),false);
 assert.equal(firstPlacement(db,authority,{...intent,x:1,y:2},()=>physical),false);
 assert.equal(firstPlacement(db,authority,intent,()=>({...physical,complete:false})),false);
 assert.equal(firstPlacement(db,authority,intent,()=>({...physical,clear:false})),false);
 assert.equal(firstPlacement(db,authority,intent,()=>({...physical,source:'client-presence'})),false);
 assert.equal(count(db),0);assert.equal(db.prepare('SELECT used FROM pending_new_role').get().used,0);
 db.close();
});

test('old map version or failed footpoint write never consumes the creation or activates the character',()=>{
 const db=isolate();db.prepare("UPDATE world_live SET map_revision='next'").run();
 assert.equal(firstPlacement(db,authority,intent,()=>physical),false);
 db.prepare('UPDATE world_live SET map_revision=?').run(authority.mapRevision);
 db.exec("CREATE TRIGGER simulated_failure BEFORE INSERT ON first_footpoint BEGIN SELECT RAISE(ABORT, 'stop'); END");
 assert.equal(firstPlacement(db,authority,intent,()=>physical),false);
 assert.equal(db.prepare('SELECT used FROM pending_new_role').get().used,0);
 assert.equal(db.prepare("SELECT revision FROM person WHERE uid='brand-new'").get().revision,0);
 assert.equal(count(db),0);assert.equal(db.prepare('SELECT version FROM world_live').get().version,17);
 db.close();
});
