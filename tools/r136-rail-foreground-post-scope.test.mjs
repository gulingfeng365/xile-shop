import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as foreground from '../site/city2d-rail-foreground.js';
import {railMotionProtocol,railwayElapsed} from '../site/city2d-rail-resume.js';
import {connections} from '../site/city2d-hubs.js';

const src=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
function slice(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert(i>=0&&j>i,a);return s.slice(i,j)
}
const society=src('site/city2d-society.js');
const worker=src('development/society/worker.mjs');
const auth=src('development/society/world63-auth-entry.mjs');
const dispatch=slice(worker,'  return {...projected,account,ledger,paused,','\n }\n throw new RuleError');
const worldRead=slice(auth,' return Response.json({...projected,...(superWalk','\n}\n\n// This authorizes');
const hooks=slice(society," if(world63OwnerPlay){\n  document.addEventListener('visibilitychange',()=>{\n   ownerLease.suspend();"," function flushPending()");
const setup=slice(society,' const sceneClock=createWorldSceneClock()',' const trafficTime=');
const apply=slice(society,'   if(!command&&result.me&&typeof result.visualReturnScope','   if((world63ReadOnly||world63OwnerPlay)&&!command){');
const loseAuthority=society.includes('const clearRailIdentity')?'clearRailIdentity()':'';
const defaults={
 projected:null,account:null,ledger:[],paused:false,lifeRule:null,env:{SOCIETY:'enabled',official:true},existingWorld63:'official',
 trafficClockProjection:clock=>clock,clock:null,calendar:null,replay:false,
 appointmentHistory:null,employmentHistory:null,lineageHistory:null,farmEnabled:false,cultureEnabled:false,
 superWalk:false,crop:null,court:null,ownerCommunications:false,authority:null,visualReturnScope:null,epoch:null,version:1,
 backpack:null,headers:{'Cache-Control':'private, no-store'}
};
const envelope=(source,fixture)=>new Function(...Object.keys(defaults),source)(...Object.values({...defaults,...fixture}));
const replay=new Function('e','m',String.raw`
 const {railForegroundView,railReadIdentity,railWakeSnapshot}=m;
 const world63OwnerPlay=true,world63ReadOnly=false,ownerLease={suspend(){},intended:()=>false},ownerEquipSeen=false;
 const document={hidden:false,addEventListener:(name,f)=>e.doc[name]=f},window={addEventListener:(name,f)=>e.win[name]=f};
 const performance={now:()=>e.frameAt},createWorldSceneClock=()=>null;
 let data=e.data,ownerEquipmentLastRead=0,sessionRejected=false;
 const refreshOwnerEquipment=force=>{e.gets.push({force,issued:railView.issuing()});return Promise.resolve()};
 `+setup+hooks+String.raw`
 return {read:(result,command,railRead)=>{`+apply+String.raw`data=result},time:ride=>railView.time(ride,e.frameAt,e.oldPhase),
  failure:()=>{`+loseAuthority+String.raw`}};
 `);

test('ordinary rail POST cannot supply GET scope, but an existing same-role GET permits a rail-only foreground read',async()=>{
 const [line]=connections.filter(l=>l.name==='K102');
 const [from,to]=line.path;
 const scope='a'.repeat(64),otherScope='b'.repeat(64);
 const ride={id:'isolated-k102-committed',generation:4,line:line.name,from,to,motionProtocol:railMotionProtocol,
  departMotion:45000,arriveMotion:45000+line.seconds*1000};
 const me={generation:4,cid:'fixture-cid-existing'},inRide={...me,railJourney:ride};
 const finalClock={protocol:railMotionProtocol,motionMs:ride.departMotion+4500,worldMs:20000,revision:6,paused:false,rate:1.5};
 const authority={clock:finalClock,account:null};
 const projectRead=async (me,visualReturnScope=scope,clock=finalClock)=>
  envelope(worldRead,{projected:{me},authority:{...authority,clock},visualReturnScope}).json();
 const initial=await projectRead(me);
 const posted=envelope(dispatch,{projected:{me:inRide},clock:finalClock});
 assert.equal(posted.visualReturnScope,undefined,'the actual command response shape does not provide read scope');
 const instance=()=>{const e={doc:{},win:{},gets:[],frameAt:0,oldPhase:ride.arriveMotion+1},p=replay(e,foreground);
  p.read(initial,false,null);p.read(posted,{type:'railLife',op:'board'},null);return {p,e}};
 const wake=({e},name)=>name==='visibilitychange'?e.doc.visibilitychange():e.win.pageshow({persisted:true});
 for(const name of ['visibilitychange','pageshow']){
  const q=instance();
  wake(q,name);
  assert.equal(q.e.gets.length,1,name+' triggers the genuine existing read request');
  assert.equal(q.e.gets[0].force,true);
  assert.equal(railwayElapsed(ride,q.p.time(ride)),null,'the old projected arrival remains held');
  q.p.read(await projectRead(inRide),false,q.e.gets[0].issued);
  assert.equal(railwayElapsed(ride,q.p.time(ride)),4500);
 }
 for(const response of [await projectRead(inRide,otherScope),
  await projectRead({...inRide,cid:'wrong-cid'}),
  await projectRead({...inRide,generation:5,railJourney:{...ride,generation:5}})]){
  const q=instance();wake(q,'pageshow');q.p.read(response,false,q.e.gets[0].issued);
  assert.equal(q.p.time(ride),null,'the existing displayed ride cannot adopt another account or generation');
 }
 const q=instance();wake(q,'visibilitychange');
 const stale=q.e.gets[0].issued;q.p.failure();q.p.read(await projectRead(inRide),false,stale);
 assert.equal(q.p.time(ride),null,'authority loss invalidates stale issued reads');
});
