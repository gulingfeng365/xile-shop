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
 const gate=(line,wrong=false)=>{
  const terminal=terminals.find(t=>t.name===line.path[0]&&t.mode==='高铁');
  const g=line.mode==='普通铁路'?ordinaryRailGate:metro2Gate;
  db.prepare('INSERT OR REPLACE INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
   .run(actor.id,'metro-'+blockKey(terminal.i,terminal.j)+':1',wrong?g.x+80:g.x,g.y,0,Date.now(),'railfixture');
 };
 const move=motion=>{clock.worldMs+=Math.ceil((motion-clock.motionMs)*clock.rate);clock.motionMs=motion;};
 return {db,env,req,gate,move,clock,actor};
}
function cmd(op,line,extra={}){return {type:'railLife',op,line:line.name,request:crypto.randomUUID(),...extra}}
const oldMs=line=>(24+Math.ceil(line.km*3600/((line.mode==='高铁'?240:100)*50)))*1000;
const rail=connections.filter(l=>['高铁','普通铁路'].includes(l.mode));
test('existing exact asset lines obey physical speed and retain prior unversioned tickets, not fresh timing flags',()=>{
 assert.ok(rail.length>=10);
 for(const line of rail){
  assert.equal(line.seconds,railRunProfile(line.km,line.mode==='普通铁路').seconds);
  assert.ok(line.seconds*1000>oldMs(line));
  const limit=line.mode==='高铁'?240:100;
  let last=0;
  for(let i=1;i<=1000;i++){
   const ratio=railPosition(line,i/1000);
   assert.ok(ratio>=last);
   assert.ok((ratio-last)*1000*line.km*3600/(line.seconds*1.5)<=limit+1e-6);
   last=ratio;
  }
  const old={line:line.name,from:line.path[0],to:line.path[1],generation:2,id:'old',motionProtocol:railMotionProtocol,departMotion:1,arriveMotion:1+oldMs(line)};
  assert.ok(railwayPassage(old,line,2));
  assert.equal(railwayPassage({...old,timing:'distance-v2'},line,2),null);
  assert.equal(railwayPassage({...old,arriveMotion:old.arriveMotion-1},line,2),null);
  assert.ok(railwayPassage({...old,timing:'distance-v2',arriveMotion:1+line.seconds*1000},line,2));
 }
});
for(const name of ['G102','K102'])test(name+' exact new and old issued ticket survives upgrade, early arrive denied, no debit',async t=>{
 const line=rail.find(l=>l.name===name);assert.ok(line);
 const f=await fixture();t.after(()=>f.db.close());
 const ticket=()=>cmd('board',line,{from:line.path[0],to:line.path[1]});
 f.gate(line,true);assert.equal((await f.req(app,ticket())).status,409);
 f.gate(line);
 const oldTicket=ticket(),old=await f.req(oldApp,oldTicket);assert.equal(old.status,200,old.data.error);
 const a=old.data.me.railJourney;assert.equal(a.arriveMotion-a.departMotion,oldMs(line));assert.equal(a.timing,undefined);
 const account=old.data.account.deposit;
 f.move(a.departMotion+Math.floor(oldMs(line)/2));
 const afterUpgrade=(await f.req(app)).data.me.railJourney;assert.equal(afterUpgrade.id,a.id);
 assert.ok(railwayPassage(afterUpgrade,line,2));assert.equal(railwayElapsed(afterUpgrade,f.clock.motionMs),Math.floor(oldMs(line)/2));
 assert.equal((await f.req(app,cmd('arrive',line,{journey:a.id}))).status,409);
 f.move(a.arriveMotion);
 const oldDone=await f.req(app,cmd('arrive',line,{journey:a.id}));assert.equal(oldDone.status,200,oldDone.data.error);
 assert.equal(oldDone.data.me.railHistory[0].id,a.id);assert.equal(oldDone.data.account.deposit,account);
 f.gate(line);const nextTicket=ticket(),next=await f.req(app,nextTicket);assert.equal(next.status,200,next.data.error);
 const b=next.data.me.railJourney;assert.equal(b.timing,'distance-v2');assert.equal(b.arriveMotion-b.departMotion,line.seconds*1000);
 assert.ok(railwayPassage(b,line,2));
 const early=b.departMotion+oldMs(line);f.move(early);
 assert.equal((await f.req(app,cmd('arrive',line,{journey:b.id}))).status,409);
 const re=(await f.req(app)).data.me.railJourney;assert.ok(railwayPassage(re,line,2));assert.equal(re.id,b.id);assert.equal(re.arriveMotion,b.arriveMotion);
 f.move(b.arriveMotion-1);
 assert.equal((await f.req(app,cmd('arrive',line,{journey:b.id}))).status,409);
 f.clock.paused=true;f.clock.rate=0;
 assert.notEqual((await f.req(app,cmd('arrive',line,{journey:b.id}))).status,200);
 f.clock.paused=false;f.clock.rate=1.5;f.move(b.arriveMotion);
 const done=await f.req(app,cmd('arrive',line,{journey:b.id}));assert.equal(done.status,200,done.data.error);
 assert.equal(done.data.me.railHistory[0].id,b.id);assert.equal(done.data.account.deposit,account);
 console.log(name,{distanceKm:line.km,oldRealSec:oldMs(line)/1000,newRealSec:line.seconds});
});
