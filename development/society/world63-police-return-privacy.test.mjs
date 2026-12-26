import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {create,view} from './model.mjs';import {presence} from './presence.mjs';
test('persisted return receipt and work coordinates remain private in actual owner model projection',()=>{
 const s=create(1000000),p={bag:{},energy:80,firm:null,role:null,xp:{},work:{done:false,elapsed:10,policeReturn:{privateToken:'return-private'},policeDispatch:{privateToken:'dispatch-private'}},history:[],review:[],privatePoliceService:{privateToken:'receipt-private'}};
 s.people['owner']=p;const own=view(s,'owner',[1]).me;
 assert.ok(!('privatePoliceService' in own));assert.ok(!('policeReturn' in own.work));assert.ok(!('policeDispatch' in own.work));
 assert.equal(own.work.elapsed,10);assert.equal(p.privatePoliceService.privateToken,'receipt-private');assert.equal(p.work.policeReturn.privateToken,'return-private');
 const other=view(s,'other',[1]).me;assert.ok(!JSON.stringify(other).includes('receipt-private'));assert.ok(!JSON.stringify(other).includes('return-private'));
});
test('actual presence nearby projection does not expose persisted private trace or desk proof; ordinary appearance preserved',async()=>{
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT);CREATE TABLE society_world(body TEXT);');
 sqlite.prepare('INSERT INTO society_world VALUES(?)').run('{}');
 const stamp=1000,world=1000000,room='district-1-0:1';sqlite.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run('peer','public-alias',room,200,200,0,stamp);
 sqlite.prepare('INSERT INTO society_outfits VALUES(?,?)').run('peer',JSON.stringify({item:'umbrella',onlineSince:1,drive:{x:100},_deskPresenceProof:{secret:'desk-private'},policeTrace:[{secret:'trace-private'}]}));
 const db={prepare(sql){const statement=sqlite.prepare(sql);let params=[];return{bind(...v){params=v;return this},first(){return statement.get(...params)},run(){return statement.run(...params)},all(){return{results:statement.all(...params)}}}}};
 const result=await presence(db,'viewer',{room,x:205,y:205},stamp,world);
 assert.equal(result.nearby.length,1);assert.equal(result.nearby[0].alias,'public-alias');assert.equal(result.nearby[0].item,'umbrella');
 for(const k of ['onlineSince','drive','_deskPresenceProof','policeTrace'])assert.ok(!(k in result.nearby[0]),k);
 assert.ok(sqlite.prepare('SELECT detail FROM society_outfits WHERE actor=?').get('peer').detail.includes('trace-private'));sqlite.close();
});
