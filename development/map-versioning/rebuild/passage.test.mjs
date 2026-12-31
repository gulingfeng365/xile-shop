import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {passageGeometry,compilePassage} from '../../../site/city2d-rebuild-passage.js';
import {createPassageVisit} from '../../../site/city2d-rebuild-passage-trip.js';
import {createMetroSession} from '../../../site/city2d-rebuild-metro-session.js';
import {planFootway,planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {firstLeg} from '../../../site/city2d-rebuild-guide.js';
import {createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {metroLine} from './metro-plan.mjs';
import {createMetroHost} from './metro-host.mjs';
import {rebindMetroVisit} from './metro-revision.mjs';

const pin={...mapFormat,revision:'visit',manifestDigest:'a'.repeat(64)};
const next={...pin,revision:'visit-2',manifestDigest:'b'.repeat(64)};
const scope='local';
function passage(from='west',to='east',start=0){
  const ends=[start,start+2400].map((x,i)=>({id:'xlp-'+from+'-'+to+(i?'-b':'-a'),
    name:i?'东口':'西口',plotId:i?to:from,point:[x,-54],shaft:[x,0],district:'test',facing:'S',
    rect:[x-60,-24,120,48]}));
  return passageGeometry({district:'test',settlement:'test-village',name:'柳荫地道',from,to,ends});
}
const tube=passage(),[a,b]=tube.ends;
const tick=t=>({motionMs:t,worldMs:t*50,revision:1,protocol:railMotionProtocol,rate:50,paused:false});
const request=stationId=>({id:'enter',seq:0,lineId:tube.id,stationId,exitId:stationId});

test('both directions use motion time, measured ground, two lifts and the exact opposite end',async()=>{
  assert.equal(tube.distanceM,116.5);
  assert.equal(tube.durationMs,Math.ceil(104.5/1.4*1000+14000));
  for(const [start,end] of [[a,b],[b,a]]){
    let at=300,foot=start.point;
    const clock=()=>tick(at);
    const host=createMetroHost({pin,lines:[tube],clock});
    const read=()=>host.read(scope),act=body=>host.act(scope,body,foot);
    const enter=request(start.id);
    for(const key of ['proof','line','readyMs','motionMs','point','depthM','saved'])
      assert.equal(act({...enter,[key]:1}).ok,false);
    assert.equal(act({...enter,exitId:end.id}).ok,false);
    assert.equal(act(request(end.id)).ok,false);
    assert.equal(host.act(scope,enter,end.point).ok,false);
    const mirror=()=>createMetroSession({pin,lines:[],passages:[tube],read,act,now:()=>at});
    const client=mirror();
    assert(await client.sync());
    assert(await client.enter(enter));
    assert.equal(client.pose().stage,'passage');
    assert.deepEqual(client.pose().point,start.point);
    assert.equal(read().saved.proof.readyMs,300+tube.durationMs);
    assert.deepEqual(client.actions(),[]);
    assert.equal(host.read('another').pose,null);
    at+=5000;
    const p=read().pose;
    assert(p.depthM>0&&p.depthM<6);
    assert.equal(p.status,'down');
    for(const id of ['wait','board','alight','exit','ack'])assert.equal(act({seq:1,id}).ok,false);
    at=300+Math.round(tube.durationMs/2);
    const resumed=mirror();
    assert(await resumed.sync());
    assert.equal(resumed.pose().depthM,6);
    assert(Math.abs(resumed.pose().point[0]-1200)<1);
    assert.equal(resumed.pose().status,'walk');
    assert.equal(await resumed.acknowledge(),false);
    at=300+tube.durationMs-1;
    assert.equal(read().pose.stage,'passage');
    assert.equal(act({id:'ack',seq:1}).ok,false);
    at++;
    assert(await resumed.sync());
    assert.equal(resumed.pose().stage,'outside');
    assert.equal(resumed.pose().exitId,end.id);
    assert.deepEqual(resumed.pose().point,end.point);
    assert.equal(await resumed.acknowledge(),false);
    foot=end.point;
    assert(await resumed.acknowledge());
    assert.equal(read().pose,null);
    assert.equal(read().seq,2);
    assert.equal(act(enter).ok,false);
  }
});

test('held clocks, corrupt geometry, forged receipts and changed pins cannot complete a crossing',async()=>{
  for(const patch of [{depthM:4},{durationMs:1},{distanceM:1},{id:'xlp-unknown'},{path:tube.path.toReversed()}])
    assert.throws(()=>compilePassage({...tube,...patch}));
  let current=pin,t=tick(30);
  const options={pin,passage:tube,clock:()=>t,currentPin:()=>current};
  const visit=createPassageVisit({...options,...request(a.id),point:a.point});
  const source=visit.save();
  t={...t,paused:true,rate:0};
  assert.equal(visit.step().blocked,'paused');
  t=tick(1500);
  for(const patch of [{from:b.id},{to:a.id},{startMs:-1},{readyMs:2},{revision:next.revision},{unknown:true}]){
    const saved={...source,proof:{...source.proof,...patch}};
    assert.equal(createPassageVisit({...options,saved}),null);
  }
  assert.equal(createPassageVisit({...options,saved:{...source,stationId:b.id}}),null);
  const c=createMetroSession({pin,lines:[],passages:[tube],read:()=>({ok:true,pin,seq:1,settled:false,
    pose:{...visit.step(),depthM:70},saved:source,clock:t})});
  assert.equal(await c.sync(),false);
  const row={clock:t};
  const migrated=await rebindMetroVisit({source,lines:[tube],previous:pin,current:next,row,livePin:()=>next});
  assert.deepEqual(migrated.visit.pose().point,visit.pose().point);
  assert.equal(migrated.visit.save().proof.readyMs,source.proof.readyMs);
  assert.equal(migrated.visit.save().proof.revision,next.revision);
  current=next;
  assert(visit.step().blocked);
  t=tick(0);
  assert.equal(createPassageVisit({...options,currentPin:()=>pin,saved:source}),null);
});

const door=(id,x)=>({id,name:id,point:[x,-54]});
function paths(...pairs){
  const key=(a,b)=>JSON.stringify([a,b]);
  const map=new Set(pairs.map(([a,b])=>key(a.point,b.point)));
  return {pin,passages:[tube],clear:()=>true,walk:(a,b)=>map.has(key(a,b))?
    {mode:'walk',points:[a,b],distanceM:routeMetres([a,b]),streets:['tiles']}:null};
}
test('each pedestrian leg is verified and charged before, between and after lifts',()=>{
  const from=door('home',-120),to=door('shop',2520),ground=paths([from,a],[b,to]);
  const plan={pin,from,to,ground};
  assert.equal(planFootway({...plan,walkLimitM:126.4}),null);
  const route=planFootway({...plan,walkLimitM:126.5});
  assert.equal(route.distanceM,126.5);
  assert.equal(route.liftM,12);
  assert.equal(route.walkM,114.5);
  assert.equal(route.outdoorM,10);
  assert.deepEqual(route.legs.map(l=>l.kind),['walk','passage','walk']);
  const first=firstLeg({start:from.point,to,route});
  assert.equal(first.id,a.id);
  assert.deepEqual(first.points.at(-1),a.point);
  assert.equal(planFootway({...plan,from:to,to:from}),null);
  const second=passage('left','right',2640),[c,d]=second.ends,school=door('school',5280);
  const sequence=paths([from,a],[b,c],[d,school]);
  sequence.passages.push(second);
  const multiple=planFootway({...plan,ground:sequence,to:school});
  assert.equal(multiple.legs.length,5);
  assert.equal(multiple.distanceM,258);
  assert.equal(multiple.liftM,24);
});
test('a real train can follow the pedestrian section, including on the return itinerary',()=>{
  const from=door('home',-120),to=door('retail',50340);
  const line=metroLine('rail','柳荫支线','test',[
    {...door('one',2520),shaft:[2520,0]},{...door('two',50460),shaft:[50460,0]}]);
  const [one,two]=line.stations;
  const ground=paths([from,a],[b,one],[two,to],[to,two],[one,b],[a,from]);
  const metro=createRebuildMetro({pin,lines:[line],clock:()=>tick(300)});
  const plan={pin,from,to,metro,lines:[line],ground,lineId:line.id};
  const route=planItinerary(plan);
  assert.equal(route.mode,'metro');
  assert.equal(firstLeg({start:from.point,to,route}).id,a.id);
  assert.deepEqual(route.legs.slice(0,4).map(l=>l.kind),['walk','passage','walk','enter']);
  const back=planItinerary({...plan,from:to,to:from});
  assert.equal(back.legs.at(-2).kind,'passage');
  assert.equal(firstLeg({start:to.point,to:from,route:back}).id,two.id);
  assert(!planItinerary({...plan,passages:[]}));
});
