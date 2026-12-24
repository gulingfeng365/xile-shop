import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentLakeOwner,parkIngress} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const c={domain:'qa-isolated-ingress-domain',uid:'qa-isolated-ingress-user',cid:'qa-isolated-ingress-life',worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const url='https://isolated-motion.internal/api/world/world63/lake',motion='https://isolated-motion.internal/api/world/world63/society/private-motion-pilot';
const vectors={east:[1,0],west:[-1,0],south:[0,1],north:[0,-1]};
test('actual park seam from prior ordinary street foot: real fenced street hop then bounded lake ingress, no teleport or water debit',async t=>{
 const seed=await buildIsolatedBootstrap(c),db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});db.exec(seed.simulation);reg.exec(seed.registry);
 for(const f of ['./world63-exclusive-latency-step.sql','./world63-isolated-independent-clock.sql'])db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),c.uid,'2099-01-01','');
 const sim=fixtureDB(db),registry=fixtureDB(reg),roads=await readMunicipalRoadGround(sim),g=declaredIsolatedRoster(roads);
 const x=(coreI+1)*width,y=streetTop(coreJ+1),bottom=streetTop(coreJ+2);
 const dry=(nx,ny)=>{const t=g.world.at(nx,ny);return t&&!t.lake&&!t.network?.tunnel&&!pedestrianRoadPlace(t,nx,ny)&&!blocker('street',nx,ny,g.world,true)};
 // Find a real dry seam. Start exactly 12 units further on the ordinary
 // side and take the actual existing short-walk handler to its boundary.
 let seam;
 const choices=[];
 for(let dy=16;dy<bottom-y-16;dy+=4)choices.push([x-4,y+dy],[x+width+3,y+dy]);
 for(let dx=16;dx<width-16;dx+=4)choices.push([x+dx,y-4],[x+dx,bottom+3]);
 for(const [sx,sy] of choices){
  const p=parkIngress(g.world,sx,sy);if(!p)continue;
  const [dx,dy]=vectors[p.direction];
  if(Array.from({length:13},(_,i)=>dry(sx-dx*i,sy-dy*i)).every(Boolean)){
   seam={sx,sy,px:sx-dx*12,py:sy-dy*12,...p};break
  }
 }
 assert.ok(seam,'no physically traversable dry seam on actual park');
 assert.equal(parkIngress(g.world,seam.px,seam.py),null);
 let reads=0,refDisabled=false;
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',
  WORLD63_PRIVATE_SIM_DB:sim,WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:c.domain,
  WORLD_CLOCK:{fetch(){reads++;if(refDisabled)throw Error('reference called after init');return Response.json({protocol:'world63-dual-phase-v1',worldMs:c.worldMs+15000,motionMs:10000,serverMs:Date.now()+377,paused:false,rate:1.5,revision:3})}},
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',
  WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1'};
 const jobs=[],ctx={storage:{async getAlarm(){return null},async setAlarm(){},async deleteAlarm(){}},waitUntil:p=>jobs.push(p)};
 const env=independentIsolatedClockEnv(raw),owner=new IndependentLakeOwner(ctx,env),frame=await env[isolatedD1ClockAuthority].samplePhysical();
 assert.ok(frame);refDisabled=true;
 const digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',g.world.busGroundRevision(),apricotLines,apricotTiming]));
 db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(c.uid,c.cid,1,roads.epoch,digest,3,0,
  'fixture:prior-verified-outside-park-street-foot',frame.worldMs,frame.motionMs,seam.px,seam.py);
 const foot=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 const request=(msg=null,path=url)=>owner.fetch(new Request(path,{
  headers:{cookie:'__Host-xile_session='+token,'content-type':'application/json',origin:'https://isolated-motion.internal','X-Xile-Map-Mode':'national-63'},
  ...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}));
 assert.equal((await(await request()).json()).code,'outside-park');
 await pause(350);
 let r=await(await request({op:'step',direction:seam.direction,sequence:1},motion)).json();
 assert.equal(r.ok,true,JSON.stringify({r,seam}));assert.equal(foot().x,seam.sx);assert.equal(foot().y,seam.sy);
 const status=await(await request()).json();assert.equal(status.zone,'dry');assert.equal(status.approach.direction,seam.direction);
 assert.equal((await(await request({op:'steer',direction:'hold',sequence:1})).json()).code,'park-approach-direction-required');
 const body=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body,prior=body();
 for(let attempt=0;attempt<3;attempt++){
  r=await(await request({op:'steer',direction:seam.direction,sequence:foot().seq})).json();
  assert.equal(r.ok,true,JSON.stringify(r));
  for(let j=0;j<30;j++){
   await pause(160);
   if(g.world.at(foot().x,foot().y)?.lake)break;
   if(!owner.lakeRun)break
  }
  if(g.world.at(foot().x,foot().y)?.lake)break;
  await jobs.at(-1)
 }
 assert.equal(g.world.at(foot().x,foot().y)?.lake,true,JSON.stringify({seam,foot:foot()}));
 // Explicitly stop current run with fresh observed sequence. No unrelated
 // player state, health or shield changes from dry seam movement.
 for(let i=0;i<15&&owner.lakeRun;i++){const q=await request({op:'disconnect',sequence:foot().seq});if(q.status===200)break;await pause(80)}
 await jobs.at(-1);
 const end=await(await request()).json();assert.equal(end.zone,'dry');assert.equal(end.approach,null);
 assert.equal(body(),prior);assert.equal(reads,1);
 assert.ok(Math.hypot(foot().x-seam.sx,foot().y-seam.sy)<100);
});
