import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createOwnerScene} from './owner-scene.mjs';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';

const root=process.env.REVISE_ROOT,enabled={skip:!root};
const load=path=>readFile(join(root,path));
const pin=root?JSON.parse(await readFile(process.env.REVISE_PIN??join(root,'pin.json'))):null;
const view=root?await openMapSnapshot({pin,read:load,limit:3,acceptCandidate:true}):null;
const source='xlb-yd-cg-01-village-0042-8',destination='xlb-yd-cg-01-village-0042-2g';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64);
const origin='https://city.invalid';
const setup=async(t,initialDoor=source)=>{
  // This one ephemeral SQLite row is the only state retained between
  // requests. Compiled visits and position hosts are deliberately discarded.
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('CREATE TABLE player(id TEXT PRIMARY KEY,version INTEGER,record TEXT)');
  let now=1000,allowed=true,active=true,paused=false,generation=4,migration,deny=false,arrival=null;
  const at=n=>{assert(Number.isSafeInteger(n)&&n>=now);now=n};
  const clock=()=>({motionMs:now,worldMs:now*50+1,revision:1,protocol:railMotionProtocol,
    rate:paused?0:50,paused});
  const read=(user='a')=>db.prepare('SELECT * FROM player WHERE id=?').get(user);
  const lot=await view.locate(initialDoor);
  const index={pin,search:(term,{point,limit})=>{
    assert.equal(limit,12);assert.equal(term,initialDoor);assert.deepEqual(point,lot.point);
    return [{...lot,settlementName:'示例区',privateField:'hidden'}];
  }};
  async function openActor(_,context){
    const {user}=context,r=read(user);
    return {verified:active,user,version:r?.version??0,scope:user.repeat(64),clock:clock(),pin,
      releaseDigest,bundleDigest,initialDoor,migration,record:JSON.parse(r?.record??'null'),
      subject:{epochId:'test-world',epochAt:1,cid:'actor-'+user,generation},
      readArrival:()=>arrival,
      visibleUnits:lot=>allowed&&lot.id===initialDoor?
        [lot.spec.unnumbered?'home':'101','101','99904','private-note']:[],
      finish:async({context:ctx,version,record,subject,scope,tick,arrival:consumed})=>{
        assert.deepEqual(tick,clock());
        if(deny||subject.generation!==generation||!active||ctx.releaseDigest!==releaseDigest||
          scope!==user.repeat(64)||version!==(read(user)?.version??0))return false;
        if(!record)return true;
        if(consumed!==null){
          assert.equal(consumed,arrival.receiptId);
          arrival=null;
        }
        const args=[JSON.stringify(record),user,version];
        return version?db.prepare('UPDATE player SET record=?,version=version+1 WHERE id=? AND version=?').run(...args).changes===1:
          db.prepare('INSERT INTO player VALUES(?,1,?)').run(user,args[0]).changes===1;
      }};
  }
  async function request(action,body=null,{user='a',status=200,headers={},binding={}}={}){
    const call=createOwnerScene({view,index,openActor});
    const req=new Request(origin+'/world63-map/'+pin.revision+'/scene/'+action,{
      method:body===null?'GET':'POST',headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,
        'Content-Type':'application/json',...headers},body:body===null?undefined:JSON.stringify(body)});
    const res=await call(req,null,{action,user,pin,releaseDigest,bundleDigest,...binding});
    assert.equal(res.status,status,action+' '+(body?.id??body?.action??'read'));
    return res.json();
  }
  const move=(seq,points,extra={})=>request('pose',{pin,seq,points,action:'move',...extra});
  const version=()=>read()?.version??0;
  return {request,move,read,version,at,now:()=>now,allow:v=>allowed=v,active:v=>active=v,pause:v=>paused=v,
    generation:v=>generation=v,migrate:v=>migration=v,deny:v=>deny=v,arrival:v=>arrival=v};
};

test('fresh instance per request preserves a private interior, bookmark, access revocation and actor isolation',enabled,async t=>{
  const {request,move,read,version,allow,active,generation,deny}=await setup(t);
  const [initial,trip]=await Promise.all([request('pose'),request('metro')]);
  assert(initial.ok&&trip.ok&&!trip.pose);
  assert.deepEqual(initial.journey,trip);
  assert.equal(version(),1);
  const search=await request('search',{term:source});
  assert.equal(search.rows[0].id,source);assert.equal(search.rows[0].privateField,undefined);
  assert.equal((await request('guide',{door:destination})).door,destination);
  const entered=await move(0,[],{action:'enter',door:source});
  assert(entered.ok);assert.equal(entered.pose.scene,'indoor');
  assert.deepEqual(entered.units,['101']);
  assert.equal(entered.guide,destination);
  assert.deepEqual(await request('pose'),{...entered,journey:trip});
  assert.equal((await request('pose',null,{user:'b'})).pose.scene,'street');
  assert.equal((await request('pose',null,{user:'b'})).guide,null);
  assert.equal((await move(0,[],{action:'exit'})).reason,'stale-pose');
  allow(false);
  const outside=await request('pose');
  assert.equal(outside.pose.scene,'street');
  assert.equal(outside.pose.seq,2);
  assert.deepEqual(outside.pose.point,initial.pose.point);
  assert.deepEqual(outside.units,[]);
  assert.equal((await move(2,[],{action:'enter',door:source})).reason,'access-denied');
  const previous=read();
  deny(true);
  await request('guide',{door:null},{status:409});
  deny(false);generation(5);
  await request('pose',null,{status:503});
  generation(4);active(false);
  await request('pose',null,{status:503});
  active(true);
  await request('metro',null,{status:503,binding:{releaseDigest:'0'.repeat(64)}});
  await request('pose',null,{headers:{'If-Match':'"retired"'},status:412});
  await request('guide',{door:null},{headers:{Origin:'https://elsewhere.invalid'},status:403});
  await request('guide',{door:source,scope:'b'.repeat(64)},{status:400});
  await request('guide',{door:'a'.repeat(32769)},{status:400});
  assert.deepEqual(read(),previous);
});

test('server movement allowance, stale packets and a concurrent commit survive process loss',enabled,async t=>{
  const {request,move,at,version}=await setup(t);
  const start=(await request('pose')).pose;
  const lot=await view.locate(source);
  const side=lot.sidewalk;
  const first=start.point.map((v,i)=>v+(side[i]-v)*.5);
  assert((await move(0,[first])).ok);
  assert.equal((await move(1,[side])).reason,'too-fast');
  at(2000);
  const before=version();
  const pair=await Promise.all([200,409].map(status=>request('pose',{pin,seq:1,points:[side]},{status})));
  assert(pair[0].ok&&!pair[1].ok);
  assert.equal(version(),before+1);
  assert.deepEqual((await request('pose')).pose.point,side);
  assert.equal((await move(1,[side])).reason,'stale-pose');
});

test('only an owner migration can choose the initial location',enabled,async t=>{
  const {request,migrate,version}=await setup(t);
  const lot=await view.locate(destination);
  const pose={version:2,mode:'national-63',mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,
    scene:'street',x:lot.point[0],y:lot.point[1]};
  migrate({ok:true,pose:{...pose,mapRevision:'wrong'}});
  await request('pose',null,{status:503});
  assert.equal(version(),0);
  migrate({ok:true,pose});
  const restored=await request('pose');
  assert.deepEqual(restored.pose.point,lot.point);
  assert.equal(restored.pose.seq,1);
  migrate({ok:false});
  assert.deepEqual(await request('pose'),restored);
});

test('a native trip resumes solely from one verified arrival, with the same atomic owner as parking',enabled,async t=>{
  const {request,arrival,read,at,deny}=await setup(t);
  const start=await request('pose');
  const lot=await view.locate(destination);
  const handoff={action:'handoff',pin,seq:0,points:[]};
  const proof={verified:true,pin,scope:start.scope,subject:JSON.parse(read().record).subject,
    position:lot.point,receiptId:'park-1',fromSeq:0,motionMs:9900};
  at(10000);
  const old=read();
  for(const invalid of [null,{...proof,verified:false},{...proof,scope:'0'.repeat(64)},
    {...proof,subject:{...proof.subject,generation:2}},{...proof,fromSeq:1},
    {...proof,motionMs:10001},{...proof,motionMs:999},{...proof,position:lot.threshold}]){
    arrival(invalid);
    assert(!(await request('pose',handoff)).ok);
    assert.deepEqual(read(),old);
  }
  arrival(proof);
  for(const field of [{points:[lot.point]},{position:lot.point},{receiptId:proof.receiptId}]){
    assert(!(await request('pose',{...handoff,...field})).ok);
    assert.deepEqual(read(),old);
  }
  deny(true);
  await request('pose',handoff,{status:409});
  deny(false);
  assert.deepEqual(read(),old);
  const next=await request('pose',handoff);
  assert.equal(next.pose.seq,1);
  assert.deepEqual(next.pose.point,lot.point);
  assert(!(await request('pose',handoff)).ok);
  assert(!(await request('pose',{...handoff,seq:1})).ok);
  assert.deepEqual(await request('pose'),{...next,journey:await request('metro')});
});

async function journey(t,line,foot){
  const [start,end]=line.stations??line.ends;
  const api=await setup(t,foot);
  const {request,at,move,now,pause,version,deny}=api;
  const district=await view.district(view.districtFor(foot));
  const from=(await request('pose')).pose;
  const path=streetGround(district).walk(from.point,start.point);
  assert(path&&path.distanceM>0&&path.distanceM<150);
  let seq=0;
  for(const p of path.points.slice(1)){
    const a=(await request('pose')).pose.point;
    const n=Math.ceil(Math.hypot(a[0]-p[0],a[1]-p[1])/480);
    for(let i=1;i<=n;i++){
      at(now()+2700);
      const next=await move(seq++,[p.map((q,k)=>a[k]+(q-a[k])*i/n)]);
      assert(next.ok,next.reason);
    }
  }
  const enter={id:'enter',seq:0,lineId:line.id,stationId:start.id,exitId:start.id};
  assert.equal((await request('metro',{...enter,point:end.point})).reason,'invalid-request');
  const first=await request('metro',enter);
  assert(first.ok);
  const blocked=await move(seq,[start.point]);
  assert.equal(blocked.reason,'transit-active');
  const act=(seq,id)=>request('metro',{seq,id});
  let action;
  if(line.stations){
    at(first.pose.proof.readyMs);
    const waiting=await act(1,'wait');
    assert(waiting.ok);
    at(Math.max(waiting.pose.openMs,now()));
    const on=await act(2,'board');
    assert.equal(on.pose.stage,'ride');
    const {departMs,arriveMs}=on.pose.trip;
    at(Math.floor((departMs+arriveMs)/2));
    const riding=await request('metro');
    assert.deepEqual((await request('pose')).journey,riding);
    assert.equal(riding.pose.trip.runId,on.pose.trip.runId);
    assert.notDeepEqual(riding.pose.point,on.pose.point);
    pause(true);
    assert.equal((await request('metro')).pose.blocked,'paused');
    assert.equal((await act(3,'alight')).reason,'paused');
    pause(false);
    at(arriveMs+400);
    assert.equal((await act(3,'alight')).pose.stationId,end.id);
    const leaving=await act(4,'exit');
    at(leaving.pose.proof.readyMs);
    action={seq:5,id:'ack'};
  }else{
    const entryTime=now();
    at(entryTime+Math.floor(line.durationMs/2));
    const walk=await request('metro');
    assert.deepEqual((await request('pose')).journey,walk);
    assert.equal(walk.pose.status,'walk');
    assert(walk.pose.depthM>0);
    at(entryTime+line.durationMs);
    action={seq:1,id:'ack'};
  }
  const ready=await request('metro');
  assert.equal(ready.pose.stage,'outside');
  assert.deepEqual(ready.pose.point,end.point);
  const before=version();
  deny(true);await request('metro',action,{status:409});deny(false);
  assert.equal(version(),before);
  assert.deepEqual((await request('pose')).pose.point,start.point);
  assert.equal((await request('metro')).pose.stage,'outside');
  assert((await request('metro',action)).settled);
  assert.equal(version(),before+1);
  assert.equal((await request('metro',action)).reason,'ground-unconfirmed');
  assert.deepEqual((await request('pose')).pose.point,end.point);
  assert.equal((await request('metro')).pose,null);
}

test('recover the exact run on a new instance, commit alighting together with the exit foot',enabled,async t=>{
  const foot='xlb-yd-bc-03-main-0001-3o5';
  const d=await view.district(view.districtFor(foot));
  const ref=d.metro.regional.find(q=>q.sourceDoor===foot);
  if(!ref)return t.skip('regional service absent from survey baseline');
  await journey(t,d.metro.lines.find(l=>l.id===ref.line),foot);
});

test('recover a walking passage after losing every instance and acknowledge its landing once',enabled,async t=>{
  const foot='xlb-yd-yl-01-town-0007-lh';
  const d=await view.district(view.districtFor(foot));
  const tube=d.passages.find(q=>q.from===foot);
  if(!tube)return t.skip('passage absent from survey baseline');
  await journey(t,tube,foot);
});
