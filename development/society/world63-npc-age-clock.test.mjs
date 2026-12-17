import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {world63AuthEntry} from './world63-auth-entry.mjs';
import {attachWorldCalendar} from './world-calendar-feed.mjs';
import {npcAgeElapsed,residentProfile,profileLine} from '../../site/city2d-avatar.js';

const raw=1802479753842,year=365*86400000;
const actualReported='local-9334-11594-11';
const endpoint='https://age-fixture.invalid/api/world/society';
test('old and rebuilt worlds preserve NPC age on 1995 calendar relabel; authenticated displays age without savestate changes',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),{db}=env;t.after(()=>db.close());
 let clock={worldMs:raw,revision:20,rate:0,paused:true},displayAnchor=Date.UTC(1994,11,31,16);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(attachWorldCalendar(clock,{version:1,revision:'age-audit-era',
   anchorWorldMs:raw,anchorDisplayMs:displayAnchor}))}});
 const a=await guest(db),previewOnly=await guest(db);
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,clock)).ok);
 const player={...newBlankPlayer(),avatar:{age:19,height:171,gender:'女',build:1,hair:1,since:raw}};
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(player),a.id);
 const edge=world63AuthEntry({},{ownerVisualReturn:true});
 const read=async(token=a.token)=>{
  const res=await edge.fetch(new Request(endpoint,{headers:{Cookie:'__Host-xile_session='+token}}),env);
  assert.equal(res.status,200);return res.json();
 };
 const age=view=>residentProfile(actualReported,npcAgeElapsed(view.trafficClock.worldMs,view.npcAgeOriginMs)).age;
 const before=await read();
 assert.equal(before.npcAgeOriginMs,raw);
 assert.equal(before.calendar.localIso,'1995-01-01T00:00:00.000+08:00');
 assert.equal(age(before),66);assert.match(profileLine(residentProfile(actualReported,raw)),/123 岁/);
 assert.equal(before.avatar.age,19);
 assert.equal((await read(previewOnly.token)).npcAgeOriginMs,raw);
 // A v2 reinitialization receipt stays separate from the calendar, honoring
 // the recorded production rebuild that retained the same raw epoch.
 db.exec('BEGIN');
 db.prepare("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('',?,?,0,2,?)")
  .run('national-initial-world.formal.v2','initial-national-world',raw);
 db.exec('UPDATE society_world SET version=2; COMMIT');
 const rebuilt=await read();
 assert.notEqual(rebuilt.visualReturnScope,before.visualReturnScope);
 assert.equal(age(rebuilt),66);assert.equal(rebuilt.avatar.age,19);
 displayAnchor=Date.UTC(1999,11,31,16);
 const relabeled=await read();
 assert.equal(relabeled.calendar.localIso,'2000-01-01T00:00:00.000+08:00');
 assert.equal(age(relabeled),66);assert.equal(relabeled.avatar.age,19);
 const previous=db.prepare('SELECT version,body FROM society_world').get();
 clock={worldMs:raw+year,revision:21,rate:50,paused:false};
 const later=await read();
 assert.equal(later.now,raw,'only the authoritative display ages, not the processed world snapshot');
 assert.equal(later.trafficClock.worldMs,raw+year);
 assert.equal(later.avatar.age,20);
 assert.equal(age(later),67);
 assert.deepEqual(db.prepare('SELECT version,body FROM society_world').get(),previous);
 assert.deepEqual(JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body),player);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,2);
});
