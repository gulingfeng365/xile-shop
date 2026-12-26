// Read-only local fixture on the exact current and narrow new artifacts. All
// clock advancement is synthetic; never send these requests to the real site.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../../development/society/preview.mjs';
import {create} from '../../development/society/model.mjs';
import {newBlankPlayer} from '../../development/society/player-shape.mjs';
import {writeState,readState} from '../../development/society/storage.mjs';
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const [before,after,oldHash,newHash,assetRoot]=process.argv.slice(2);
if(!assetRoot||sha(before)!==oldHash||sha(after)!==newHash)throw Error('wrong exact modules');
const oldApp=(await import(pathToFileURL(before))).default,app=(await import(pathToFileURL(after))).default;
const {connections,terminals,ordinaryRailGate}=await import(pathToFileURL(assetRoot+'/city2d-hubs.js'));
const {metro2Gate}=await import(pathToFileURL(assetRoot+'/city2d-corridors.js'));
const {blockKey}=await import(pathToFileURL(assetRoot+'/city2d-grid.js'));
const {railRunProfile,railPosition}=await import(pathToFileURL(assetRoot+'/city2d-rail-time.js'));
const {railwayPassage,railwayElapsed,legacyRailArrival,railMotionProtocol}=await import(pathToFileURL(assetRoot+'/city2d-rail-resume.js'));
assert.equal(process.env.CITY_NATIONAL,'1');
const start=1700000000000;
async function fixture(){
 const env=sandbox(),{db,XILE_DB}=env;
 assert.equal(db.prepare('PRAGMA database_list').get().file,'');
 const actor=await guest(db,100),s=create(start);
 const clock={worldMs:start,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:railMotionProtocol,motionMs:33000000000};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 s.people[actor.id]={...newBlankPlayer(),cid:'isolated-rail507',generation:2};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(start),...writeState(XILE_DB,s,7)]);
 const origin='https://rail507-proof.invalid',site=origin+'/api/world/world63/society';
 const req=async(app,cmd)=>{
  const res=await app.fetch(new Request(site,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+actor.token},
   ...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})}),env);
  const data=await res.json();return {status:res.status,data};
 };
 const gate=(line,wrong=false,from=line.path[0])=>{
  const terminal=terminals.find(t=>t.name===from&&t.mode==='高铁');
  const g=line.mode==='普通铁路'?ordinaryRailGate:metro2Gate;
  db.prepare('INSERT OR REPLACE INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
   .run(actor.id,'metro-'+blockKey(terminal.i,terminal.j)+':1',wrong?g.x+80:g.x,g.y,0,Date.now(),'railfixture');
 };
 const move=motion=>{clock.worldMs+=Math.ceil((motion-clock.motionMs)*clock.rate);clock.motionMs=motion;};
 return {db,env,req,gate,move,clock,actor};
}

const {expressLines,expressPlan,expressJourney,confirmedContinuation,dwellMs}=await import(pathToFileURL(assetRoot+'/city2d-rail-express.js'));
const {expressDeparture}=await import(pathToFileURL(assetRoot+'/city2d-rail-timetable.js'));
function cmd(op,extra={}){return {type:'railLife',op,request:crypto.randomUUID(),...extra}}
const spine=expressLines[0];assert.equal(expressLines.length,1);assert.equal(spine.path.length,10);
for(const service of ['G901','G902'])test(service+' exact clock, opt-in gate, all 9 legs and old account balance',async t=>{
 const f=await fixture();t.after(()=>f.db.close());
 const stops=service==='G901'?spine.path:[...spine.path].reverse(),plan=expressPlan(stops[0],stops.at(-1),service);
 assert.equal(plan.legs.length,9);assert.equal(dwellMs,80000);
 const first=plan.legs[0], run=expressDeparture(service,first.from,f.clock.motionMs);
 f.move(Math.max(f.clock.motionMs,run.opens));
 const board=(extra={})=>cmd('board',{line:first.line.name,from:first.from,to:first.to,service,terminal:plan.terminal,generation:2,departureId:run.id,useTimetable:false,...extra});
 const disabled=await f.req(app);assert.equal(disabled.data.xl32Express,undefined);
 f.gate(first.line,false,first.from);assert.equal((await f.req(app,board())).status,409);
 f.env.XL32_RAIL='timetable-v1';
 assert.equal((await f.req(app)).data.xl32Express,undefined);assert.equal((await f.req(app,board())).status,409);
 for(const wrong of [{uid:'different',cid:'isolated-rail507',generation:2},{uid:f.actor.id,cid:'different',generation:2},{uid:f.actor.id,cid:'isolated-rail507',generation:3}]){
  f.env.XL32_RAIL_PILOT_SCOPE=JSON.stringify(wrong);
  assert.equal((await f.req(app)).data.xl32Express,undefined);
  assert.equal((await f.req(app,board())).status,409);
 }
 f.env.XL32_RAIL_PILOT_SCOPE=JSON.stringify({uid:f.actor.id,cid:'isolated-rail507',generation:2});
 assert.equal((await f.req(app)).data.xl32Express,true);
 f.gate(first.line,true,first.from);assert.equal((await f.req(app,board())).status,409);
 f.gate(first.line,false,first.from);assert.equal((await f.req(app,board({departureId:'invented'}))).status,409);
 const accepted=await f.req(app,board());assert.equal(accepted.status,200,accepted.data.error);
 const account=accepted.data.account.deposit;
 let q=accepted.data.me.railJourney;assert.equal(q.departMotion,run.depart);assert.equal(q.express.departureId,run.id);
 assert.ok(expressJourney(q,2));
 delete f.env.XL32_RAIL;delete f.env.XL32_RAIL_PILOT_SCOPE;
 assert.equal((await f.req(app)).data.xl32Express,undefined);
 assert.equal((await f.req(app,cmd('onward',{journey:q.id,generation:2}))).status,409);
 const stop=await f.req(app,cmd('requestStop',{journey:q.id,generation:2,stop:true}));assert.equal(stop.status,200,stop.data.error);assert.equal(stop.data.me.railJourney.stopRequested,true);
 assert.equal((await f.req(app,cmd('requestStop',{journey:q.id,generation:2,stop:false}))).status,200);
 for(let i=0;i<plan.legs.length;i++){
   assert.equal(q.express.index,i);assert.equal(q.departMotion,run.depart+plan.legs[i].depart);
   f.move(q.arriveMotion-1);
   assert.equal((await f.req(app,cmd('arrive',{line:q.line,journey:q.id}))).status,409);
   assert.equal((await f.req(app)).data.me.railJourney.id,q.id);
   f.move(q.arriveMotion);
   if(i+1<plan.legs.length){
    const onward=cmd('onward',{journey:q.id,generation:2}),r=await f.req(app,onward);assert.equal(r.status,200,r.data.error);assert.ok(confirmedContinuation(q,r.data.me));assert.equal(r.data.account.deposit,account);
    const replay=await f.req(app,onward);assert.equal(replay.status,200,replay.data.error);assert.equal(replay.data.me.railJourney.id,r.data.me.railJourney.id);
    q=r.data.me.railJourney;
   }else{
    const r=await f.req(app,cmd('arrive',{line:q.line,journey:q.id}));assert.equal(r.status,200,r.data.error);assert.equal(r.data.me.railHistory[0].id,q.id);assert.equal(r.data.me.railHistory.filter(h=>h.express?.departureId===run.id).length,9);assert.equal(r.data.account.deposit,account);
   }
 }
 console.log(service,{stops:stops.length,legs:plan.legs.length,durationSec:plan.duration/1000,account});
});
test('existing R508 ordinary single-leg ticket survives unchanged with through disabled',async t=>{
 const f=await fixture();t.after(()=>f.db.close());
 for(const name of ['G102','K102']){
  const line=connections.find(q=>q.name===name);f.gate(line);
  const r=await f.req(oldApp,cmd('board',{line:name,from:line.path[0],to:line.path[1]}));assert.equal(r.status,200,r.data.error);const q=r.data.me.railJourney;
  f.move(q.departMotion+Math.floor((q.arriveMotion-q.departMotion)/2));
  const next=(await f.req(app)).data.me.railJourney;assert.deepEqual(next,q);
  assert.equal((await f.req(app,cmd('arrive',{line:name,journey:q.id}))).status,409);
  f.move(q.arriveMotion);
  const end=await f.req(app,cmd('arrive',{line:name,journey:q.id}));assert.equal(end.status,200,end.data.error);assert.equal(end.data.account.deposit,r.data.account.deposit);
 }
});
