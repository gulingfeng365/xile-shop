// Historical R111 audit: proves an actual UI/authority disagreement. If the
// client is later fixed, this audit should be retired or rewritten to assert
// agreement; it does not set stale remaining time as the desired behavior.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
process.env.CITY_NATIONAL='1';
const {apartment}=await import('../../site/city2d-atlas.js');
const {shiftMs}=await import('../../site/city2d-jobs.js');
const {localHomeLease}=await import('../../site/city2d-home-interior.js');
const {create,act}=await import('./model.mjs');
const {guest,sandbox}=await import('./preview.mjs');
const {writeState}=await import('./storage.mjs');
const {world63CutoverRouter}=await import('./world63-cutover-router.mjs');
const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');

const origin='https://rental-clock-audit.invalid';
const society='/api/world/world63/society',homeBuild='/api/world/world63/home-build';
const app=world63CutoverRouter(world63OwnerEntry({}));
const ui=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const cardBody=ui.match(/if\(me\.lease\?\.until>data\.tick\)\{\s+const home=apartment\(me\.lease\.unit\);\s+const lease=card\(([^;]+)\);/);
assert.ok(cardBody,'historical R111 stale lease-card source must be present for this audit');
const shownLabel=Function('me','data','apartment','cityNames','card',
 'if(me.lease?.until>data.tick){const home=apartment(me.lease.unit);return card('+cardBody[1]+')}return null;');
const quote=data=>shownLabel(data.me,data,apartment,['喜乐城'],(_title,text)=>text);
const table=(db,name)=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();

test('foreground lease card can stay at one shift even when the confirmed 1.5× world clock expires the actual apartment',async t=>{
 const local=sandbox();
 t.after(()=>local.db.close());
 const actor=await guest(local.db,900),start=shiftMs*120;
 const state=create(start),unit=0;
 assert.equal(act(state,actor.id,{type:'lease',unit}),-60); // prior lease of an actual apartment
 const player=state.people[actor.id];
 Object.assign(player,{cid:'isolated-existing-tenant',generation:1});
 const expires=player.lease.until*shiftMs,pre=expires-60_000;
 state.tick=player.lease.until-1;state.now=pre;
 local.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 local.XILE_DB.batch([local.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,start),...writeState(local.XILE_DB,state,2)]);
 const before=['society_world','society_entities','society_receipts','bank_accounts']
  .map(name=>[name,table(local.db,name)]);
 const signed=(rate,worldMs,motionMs,revision)=>({
  protocol:'world63-dual-phase-v1',rate,paused:rate===0,worldMs,motionMs,revision
 });
 let latest=signed(1.5,pre,80000,19);
 const env={...local,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(latest)}};
 const request=path=>app.fetch(new Request(origin+path,{headers:{
  Cookie:'__Host-xile_session='+actor.token,'X-Xile-Map-Mode':'national-63'
 }}),env);
 const read=async()=>{
  const res=await request(society);assert.equal(res.status,200);
  const data=await res.json();
  assert.deepEqual(data.trafficClock,latest);
  assert.equal(data.tick,player.lease.until-1,'the HTTP read never advances world storage');
  return data
 };
 const layout=await request(homeBuild);assert.equal(layout.status,200);
 const original=await layout.json();assert.equal(original.unit,apartment(0).id+':1');
 assert.equal(quote(await read()),'租期还剩 1 班');
 latest=signed(0,pre,80000,20);
 assert.equal((await read()).paused,true);
 assert.equal((await request(homeBuild)).status,409); // paused before expiry, not expired
 latest=signed(1.5,expires-1,119999,21); // foreground anchor, one millisecond left
 const near=await read();assert.equal(quote(near),'租期还剩 1 班');
 assert.equal((await request(homeBuild)).status,200);
 latest=signed(1.5,expires,120000,21); // exact formal lease boundary
 const expired=await read();
 const refusal=await request(homeBuild);assert.equal(refusal.status,403);
 assert.equal((await refusal.json()).code,'lease');
 assert.equal(Math.floor(expired.trafficClock.worldMs/shiftMs),expired.me.lease.until);
 assert.equal(quote(expired),'租期还剩 1 班');
 assert.ok(localHomeLease({scope:expired.visualReturnScope,lease:expired.me.lease,
  tick:expired.tick,plotId:apartment(0).id,room:original.unit},apartment),
  'client-side gate still thinks the same apartment is active');
 assert.equal(localHomeLease({scope:expired.visualReturnScope,lease:expired.me.lease,
  tick:expired.trafficClock.worldMs/shiftMs,plotId:apartment(0).id,room:original.unit},apartment),null);
 for(const [name,rows] of before)assert.deepEqual(table(local.db,name),rows,name);
});
