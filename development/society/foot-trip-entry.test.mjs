import assert from 'node:assert/strict';
import test from 'node:test';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {sandbox,guest} from './preview.mjs';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {national} from '../../site/city2d-grid.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {beginFootTrip,materializeFootTrip} from './foot-trip-authority.mjs';

test('actual national owner admission with known fixture anchor and real core collision geometry',async t=>{
 if(!national){t.skip('run with CITY_NATIONAL=1');return}
 const env=sandbox(),{db}=env;
 const stamp=1_802_480_205_842;
 const clock={worldMs:stamp,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const person=await guest(db);
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(person.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:stamp,revision:1})).ok,true);
 const files={'/open-world':'<html><body data-world63-owner-play>fixture</body></html>'};
 const app=world63OwnerEntry(files);
 const req=(path,token=person.token)=>app.fetch(new Request('https://isolated.invalid'+path,{headers:{
  Cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'
 }}),env);
 try{
  const api='/api/world/world63/society';
  const signed=await req(api);assert.equal(signed.status,200);assert.ok((await signed.json()).me);
  assert.equal((await req(api,'invalid')).status,401);
  assert.equal((await req(api+'/foot-trip')).status,404);
  // Ground location is provided from the fixture's synthetic admission,
  // never from an HTTP request, localStorage or client presence.
  const home=streetStops.home.slice(0,2);
  const [x,y]=home;
  const room='street', mapRevision=1;
  // Real home/shop/trees/bollard boxes in core block. Nothing outside the
  // known core square is accepted by this deliberately bounded test planner.
  const scene={top:0,w:x+680,h:y+360,at:(a,b)=>a>=x-95&&a<=x+550&&b>=y-110&&b<=y+220
   ?{key:0,x:x-160,y:y-200}:null};
  const passable=(a,b)=>!blocker(room,a,b,scene,true);
  const swept=(a,b,u,v)=>{
   const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)));
   for(let i=0;i<=n;i++)if(!passable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
   return true
  };
  Object.assign(clock,{paused:false,rate:50,revision:2});
  const c={uid:person.id,generation:1,mapRevision,clock};
  const anchor={uid:person.id,generation:1,mapRevision,at:stamp,position:home,room,motion:'stationary'};
  const destination=streetStops.shop.slice(0,2);
  const plan=({from,to})=>{
   const points=findFootPath(from,to,{width:scene.w,maxNodes:35000,cell:10,passable,edgePassable:swept});
   if(!points.length||!swept(...from,...points[0])||!swept(...points.at(-1),...to))return null;
   return [from,...points,to].filter((p,i,all)=>i===0||p[0]!==all[i-1][0]||p[1]!==all[i-1][1])
  };
  const first=beginFootTrip({anchor,c,destination,plan});assert.ok(first.ok,JSON.stringify(first));
  const before=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(person.id).deposit;
  let checked=0;
  // This single-player fixture explicitly holds the test geometry still.
  // The corresponding production certificate does not exist.
  const after=materializeFootTrip(first.trip,{...c,clock:{...clock,worldMs:stamp+1_000_000}},
   e=>{checked++;return swept(...e.from,...e.to)?'clear':'blocked'});
  assert.equal(after.trip.phase,'arrived');
  assert.deepEqual(after.trip.position,destination);
  assert.ok(checked>100);assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(person.id).deposit,before);
  assert.equal(db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 }finally{db.close()}
});
