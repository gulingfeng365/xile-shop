import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const {pin,view,original}=await linksFixture(),folder=new URL('../rail-map/',import.meta.url);
const read=p=>readFileSync(new URL(p,folder));
const from=await view.locate('shop',pin);assert(from);
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-walk-budget.invalid',user='isolated-budget';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
async function setup(t,{slow=false}={}){
 const {d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[from.district,[null,null,null,from.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:from.id,migration:{ok:true,
  pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:from.point[0],y:from.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action='pose',body=null,extra={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v] of Object.entries(extra))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 let posts=0,ownerReads=0;const replies=[],requests=[],base='/world63-map/'+pin.revision+'/';
 let release,started;const receive=new Promise(r=>release=r),begin=new Promise(r=>started=r);
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,moving=action==='pose'&&body?.action==='move';
  if(moving){posts++;requests.push(body);if(slow&&posts===1){started();await receive}}else if(action==='pose'&&!body)ownerReads++;
  const result=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(moving){const data=await result.clone().json();replies.push(data);}
  return result;
 });
 const session=await openRebuildSession(binding);
 assert.deepEqual(session.saved().point,from.point);
 return {session,replies,requests,ownerReads:()=>ownerReads,posts:()=>posts,begin,release,clock,set,call,actual:async()=>(await call()).json(),
  tick:ms=>{clock.motionMs+=ms;clock.worldMs+=Math.round(ms*1.5)}};
}



test('actual public indoor floor original delayed request and current same-route automatic timing recovery never resets reached floor or route',async t=>{
 const f=await setup(t,{slow:true}),{session,tick,actual,begin,release,posts,replies,requests,ownerReads}=f;
 assert.ok(await session.transition('enter',{door:from.id}));const visit=session.floor();
 const foot=()=>{const p=visit.pose();return [p.x,p.y]},origin=foot();
 assert.ok(visit.move(4,0));session.mark(foot());const first=foot();
 tick(500);session.advance(1000);await begin;
 assert.deepEqual((await actual()).pose.point,origin);assert.equal(posts(),1);
 for(let i=1;i<=9;i++){assert.ok(visit.move(i%2?5:-5,0));session.mark(foot());tick(200)}
 const last=foot();assert.notDeepEqual(first,last);assert.equal(session.movementBackpressure(),false);
 release();assert.equal(await session.flush(),false);
 assert.deepEqual(replies.map(v=>v.reason??'ok'),['ok','too-fast']);
 assert.deepEqual(foot(),last);assert.equal(session.floor(),visit);assert.ok(session.timingAutomaticPending());
 assert.deepEqual((await actual()).pose.point,first);
 const events=[];session.listen((x,y)=>events.push([x,y]));
 const reads=ownerReads();tick(1000);await new Promise(r=>setTimeout(r,600));
 session.advance(50000,()=>true);
 for(let i=0;i<100&&session.timingAutomaticPending();i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(session.fault(),null);assert.equal(session.timingAutomaticPending(),false);
 assert.equal(posts(),3);assert.equal(ownerReads(),reads+1);assert.deepEqual(requests[1],requests[2]);
 assert.deepEqual((await actual()).pose.point,last);assert.deepEqual(foot(),last);assert.equal(session.floor(),visit);
 assert.deepEqual(events,[['movement-time-synced',undefined]]);
 // Check the actual paired game bridge, not a substitute UI path: one
 // foreground callback, held frame before destructive owner halt, and
 // timing-sync listener exits before placing or resetting route.
 const game=readFileSync(new URL('../../../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 assert.ok(game.includes('frameCurrent=()=>context===ui&&!document.hidden'));
 assert.equal(game.split('session.canRecoverMovement()&&!session.timingOwnerCheck?.()').length,3);
 const start=game.indexOf('session.listen((type,reason)=>{'),end=game.indexOf("if(type==='train')return;",start);
 const firstSettlement=game.slice(start,end);
 assert.ok(firstSettlement.includes("if(type==='movement-time-synced')"));
 assert.ok(firstSettlement.includes('return;'));
 assert.ok(!firstSettlement.includes('ui.place('));assert.ok(!firstSettlement.includes('floorPath=[]'));
 const cb=firstSettlement.slice(firstSettlement.indexOf("if(type==='movement-time-synced')"));
 for(const [mode,hidden] of [['floor',false],['street',true],['metro',false]]){
  const output={textContent:'正在核对实际位置，原路线已保留。',hidden:false};
  new Function('readout','mode','type',cb)(output,mode,'movement-time-synced');
  assert.equal(output.hidden,hidden,'normal controls visibility after timing recovery '+mode);
 }
 const unrelated={textContent:'正常楼层出口',hidden:false};
 new Function('readout','mode','type',cb)(unrelated,'floor','movement-time-synced');
 assert.equal(unrelated.hidden,false);assert.equal(unrelated.textContent,'正常楼层出口');
 const fs=game.indexOf('session.advance(time,frameCurrent);'),fe=game.indexOf('sync();',fs);
 const held=game.slice(fs,fe);
 assert.ok(held.indexOf('if(session.timingAutomaticPending?.())')<held.indexOf('return holdOwnerFrame(session.fault())'));
 assert.ok(held.indexOf('return true;')<held.indexOf('return holdOwnerFrame(session.fault())'));
});
