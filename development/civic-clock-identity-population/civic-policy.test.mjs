
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {populationAt,assignIdentitySQL,admitStationQueue,electionClockMs,identityDisplay} from './civic-policy.mjs';
const c=new DatabaseSync(':memory:');
c.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE player_uids(public_uid INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT UNIQUE NOT NULL);
CREATE TRIGGER uid AFTER INSERT ON users BEGIN INSERT INTO player_uids(user_id) VALUES(NEW.id); END;
INSERT INTO users VALUES('owner'),('p2'),('p3'),('p4'),('p5'),('p6'),('p7'),('p8');`);
c.exec(readFileSync(new URL('./identity-auth.sql',import.meta.url),'utf8'));
const apply=(user,n)=>c.prepare(assignIdentitySQL).run({1:user,2:n,3:'2026-12-14T11:00:00Z',4:'owner'});
for(const id of ['owner','p2','p3','p4','p5','p6','p7'])apply(id,25000000);
apply('p8',24999999);
apply('p7',99999999);
assert.deepEqual(c.prepare('SELECT number FROM xile_player_identity_number ORDER BY sequence_at_assignment').all().map(x=>x.number),[1000002,1000003,1000004,1000005,25000001,25000002,25000003]);
assert.equal(c.prepare("SELECT count(*) n FROM xile_player_identity_number WHERE user_id='owner'").get().n,0);
assert.throws(()=>c.exec("UPDATE xile_player_identity_number SET number=3 WHERE user_id='p2'"),/immutable/);
assert.throws(()=>c.exec("DELETE FROM xile_player_identity_number WHERE user_id='p2'"),/recycled/);
assert.equal(identityDisplay({identityIssued:1,number:25000001,publicUid:'100001',isOwner:true}),'ID-100001');
assert.equal(identityDisplay({identityIssued:0,number:25000001,publicUid:'100001',isOwner:false}),null);
const event=(i,subject,kind,origin,at=i)=>({sequence:i,eventId:'e'+i,subject,kind,origin,at});
const events=[event(1,'a','birth','newborn'),event(2,'b','outside','baseline'),event(3,'b','residence','baseline'),
 event(4,'c','deceased','baseline'),event(5,'d','residence','external'),event(6,'d','outside','external'),
 event(7,'d','deceased','external'),event(8,'b','residence','baseline'),event(9,'f','birth','newborn',100)];
assert.deepEqual(populationAt({baselineResidents:25_000_000,events,cutoffMs:10}),
 {baselineResidents:25000000,residents:25000000,births:1,deaths:1,arrivals:2,departures:2,deathsOutside:1,internalMoves:1,acceptedEvents:8});
assert.throws(()=>populationAt({baselineResidents:20,events:[events[0],events[0]],cutoffMs:10}),/duplicate/);
assert.equal(electionClockMs('wall',{wallMs:60_000,gameMs:3_000_000}),60_000);
const arrivals=Array.from({length:30},(_,i)=>({ordinal:i+1,at:0}));
const q=admitStationQueue({arrivals,opensAt:0,closesAt:60_000,lanes:3,serviceMs:15_000});
assert.equal(q.capacity,12);
assert.equal(q.admitted.length,9); // 60,000 is the strict cutoff, not an admitted vote.
const p=admitStationQueue({arrivals,opensAt:0,closesAt:125_000,lanes:3,serviceMs:15_000});
assert.equal(p.admitted.length,24);assert.ok(p.admitted.every(x=>x.at<125000));
for(let min=0;min<3;min++)assert.ok(p.admitted.filter(x=>Math.floor(x.at/60000)===min).length<=p.capacity);
console.log('Population accounting, strict cutoff, clock selection, owner exception, reserved IDs, monotonic allocation and immutable IDs passed.');
