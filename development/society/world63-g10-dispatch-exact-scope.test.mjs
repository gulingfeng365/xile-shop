import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {address} from '../../site/city2d-jobs.js';
import {coreX,coreY,national} from '../../site/city2d-grid.js';
import {caseDesk,legalAction,policeHasFieldAssignment} from './legal.mjs';

const now=1700000000000,scene={room:'street',x:coreX+20,y:coreY+20},
 station={room:address(0,1).id+':1',x:150,y:220};
function fixture(t){
 assert.equal(national,true,'run with CITY_NATIONAL=1');
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY, room TEXT, x INTEGER, y INTEGER, alias TEXT, vehicle INTEGER, seen INTEGER)');
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,0,?)').run('officer',station.room,station.x,station.y,'officer',Date.now());
 const reader={prepare(sql){const stmt=db.prepare(sql);return {bind(...vals){return {first:async()=>stmt.get(...vals)??null}}}}};
 const people={caller:{generation:4,cid:'case-role'},officer:{generation:2,cid:'officer-role',firm:1,role:0,work:{offSite:false,elapsed:100,last:now}}};
 const s={people,firms:[null,{city:0,sector:1,owner:null,open:true,staff:['officer']}],now};
 const act=(id,a,spot=scene)=>legalAction(s,id,people[id],a,spot,[],(ok,msg)=>{if(!ok)throw Error(msg)},()=>{},true);
 const read=id=>caseDesk(reader,s,id,{worldMs:s.now,paused:false},true);
 act('caller',{op:'call',kind:'help'});
 const call=people.caller.policeCall;
 act('officer',{op:'reviewCall',number:call.number},station);
 act('officer',{op:'dispatchCall',number:call.number},station);
 return {s,call,read,act,release:()=>act('officer',{op:'releaseCall',number:call.number},station)};
}
for(const type of ['subjectScope','actorScope'])test('malformed extended '+type+' cannot authorize existing field work',async t=>{
 const f=fixture(t),{s,call,read,release}=f,record=type==='subjectScope'?call:call.dispatch;
 assert.equal(policeHasFieldAssignment(s,'officer'),true);
 assert.equal((await read('officer')).fieldAssignment.number,call.number);
 const exact=record[type];
 record[type]=[...exact,'unexpected'];
 const snapshot=structuredClone(s);
 assert.equal(policeHasFieldAssignment(s,'officer'),false);
 assert.ok(!Object.hasOwn(await read('officer'),'fieldAssignment'));
 assert.throws(release,/没有属于本角色/);
 assert.deepEqual(s,snapshot,'denial must not write the assignment');
 record[type]=exact;
 assert.equal(policeHasFieldAssignment(s,'officer'),true);
 assert.match(release(),/已退回/);
 assert.equal(policeHasFieldAssignment(s,'officer'),false);
});
