import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';
const router=process.env.TEST_BUILT_WORLD?
 (await import(pathToFileURL(process.env.TEST_BUILT_WORLD).href)).default:world63CutoverRouter(world63OwnerEntry([]));
const path='/api/world/world63/society/silver-quote';
const args='?route=xile.local.silver-ginkgo.bus&from=银杏路&to=大学路';
test('existing official session sees approved read-only fare and authoritative bus cycle; quote never debits or reserves',async()=>{
 const env=sandbox();
 // Same clock is passed through the authenticated official entry, not a
 // timestamp supplied by the quote caller or browser.
 let clock={worldMs:1802480205842,rate:0,paused:true,revision:1};
 Object.assign(env,{WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const owner=await guest(env.db),notYet=await guest(env.db);
 const req=(actor,t='',method='GET')=>router.fetch(new Request('https://official.fixture.invalid'+path+(t||args),{
  method,headers:{'X-Xile-Map-Mode':'national-63',...(actor?{cookie:'__Host-xile_session='+actor.token}:{})}}),env);
 const count=()=>env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n;
 const cash=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit;
 try{
  assert.equal((await req(null)).status,401);
  assert.equal((await(await req(owner)).json()).code,'world-not-initialized');
  env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(owner.id,JSON.stringify(newBlankPlayer()));
  assert.equal((await initializePausedNationalWorld(env,{worldMs:clock.worldMs,revision:1})).ok,true);
  const before=count(),deposit=cash();
  assert.equal((await(await req(notYet)).json()).code,'player-not-initialized');
  const stopped=await req(owner);assert.equal(stopped.status,200);
  assert.match(stopped.headers.get('cache-control'),/no-store/);
  const paused=await stopped.json();
  assert.equal(paused.status,'paused');
  assert.equal(paused.fare.amount,1);
  clock={...clock,rate:50,paused:false,revision:2};
  const here=await(await req(owner)).json();
  assert.equal(here.status,'vehicle-at-stop');
  assert.equal(here.vehicleId,'silver-bus:01');
  assert.equal(here.clockRevision,2);
  assert.equal(here.billing.enabled,false);
  assert.equal(here.charged,0);assert.equal(here.seatHeld,false);
  clock.worldMs+=9000*50;
  const next=await(await req(owner)).json();
  assert.equal(next.status,'waiting');assert.notEqual(next.departureId,here.departureId);
  assert.equal((await req(owner,args,'POST')).status,405);
  assert.equal((await req(owner,args+'&actor=other')).status,404);
  assert.equal((await req(owner,'?route=another.bus&from=银杏路&to=大学路')).status,404);
  assert.equal(count(),before);
  assert.equal(cash(),deposit);
 }finally{env.db.close()}
});
