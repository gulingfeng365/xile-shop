// Exercise the actual scene handlers with the regional release, without
// opening a network socket or reading a player. The synthetic amendment is
// used only here to test the memory handoff and its in-flight exclusion.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {createPoseHost} from './pose-host.mjs';
import {sceneHost} from './scene-host.mjs';

const root=process.env.REGIONAL_TARGET,enabled={skip:!root};
const scope=i=>i.toString(16).padStart(64,'0');
const clock=ms=>({motionMs:ms,worldMs:ms*50,revision:1,paused:false,rate:50,protocol:'world63-dual-phase-v1'});
async function snapshot() {
  const loads=[];
  const read=path=>{
    if(path.startsWith('districts/'))loads.push(path);
    return readFile(join(root,path));
  };
  const pin=JSON.parse(await readFile(process.env.REGIONAL_PIN));
  const view=await openMapSnapshot({pin,read,acceptCandidate:true});
  return {view,pin,loads};
}

test('every real regional landing requires the correct platform, plot and exit and stays inside the bounded district cache',enabled,async()=>{
  const {view,pin,loads}=await snapshot();
  const start=performance.now();
  let host,count=0,regional=0,other=0,secondary=0;
  for(const ref of view.manifest.districts){
    const area=await view.district(ref.id,pin);
    for(const line of area.metro?.lines??[]){
      if(!line.id.startsWith('xlr-')){
        for(const station of line.stations)other+=1+(station.exits?.length??0);
        continue;
      }
      regional++;
      for(const station of line.stations)for(const s of [station,...station.exits??[]]){
        assert.equal(view.lineDistrict(line.id),ref.id);
        assert.equal(view.districtAt(...s.point),ref.id);
        const initial=area.locate(s.plotId);
        if(!host){
          host=createPoseHost({pin,view,initial,clock:()=>clock(72000)});
          assert.equal(host.read(scope(1)).seq,0);
        }
        const proof={stage:'outside',depthM:0,point:s.point,lineId:line.id,stationId:station.id,exitId:s.id};
        assert.equal(host.land(scope(1),s.point,{...proof,exitId:'other'}),null);
        assert.equal(host.land(scope(1),s.point,{...proof,stationId:line.stations[station===line.stations[0]?1:0].id}),null);
        if(station!==s){
          secondary++;
          assert.equal(host.land(scope(1),s.point,{...proof,exitId:station.id}),null);
          assert.equal(host.land(scope(1),s.point,{...proof,stationId:s.id}),null);
        }
        const arrived=host.land(scope(1),s.point,proof);
        assert.equal(arrived?.seq,++count,line.id+' '+s.id);
        assert.deepEqual(arrived.point,s.point);
        assert.equal(arrived.district,ref.id);
      }
    }
    assert(view.loaded().length<=6);
  }
  const {regionalLines,stationLifts,throughLines=0,throughMembers=0,throughStops=0,
    crossTownLines=0,crossTownEntrances=0}=view.manifest.summary.streets;
  assert.equal(regional,regionalLines);
  assert.equal(count+other,stationLifts);
  assert.equal(count,2*(regionalLines-throughLines-crossTownLines+throughMembers)+crossTownEntrances);
  assert(secondary>=2*throughMembers-throughStops);
  assert.equal(loads.length,296);
  console.log({count,secondary,districts:loads.length,elapsedMs:Math.round(performance.now()-start),peakKiB:process.resourceUsage().maxRSS});
});

test('busy regional scene boards from a measured footpath and stages active guests without opening the other 295 districts',enabled,async()=>{
  const {view,pin,loads}=await snapshot();
  const ref=view.manifest.districts.reduce((a,b)=>a.lines.length>b.lines.length?a:b);
  const area=await view.district(ref.id);
  const line=area.metro.lines.find(l=>l.id.startsWith('xlr-')),station=line.stations[0];
  const initial=area.locate(station.plotId),route=streetGround(area).walk(initial.point,station.point);
  assert(route&&route.distanceM>0);
  // Shoulder lifts may be more than one packet's travel from the door.
  // Keep all guests on the measured walkway with a fresh clock per leg.
  const path=[];
  for(let i=1;i<route.points.length;i++){
    const [x,y]=route.points[i-1],[a,b]=route.points[i];
    const steps=Math.max(1,Math.ceil(Math.hypot(a-x,b-y)/600));
    for(let j=1;j<=steps;j++)path.push(j===steps?[a,b]:[x+(a-x)*j/steps,y+(b-y)*j/steps]);
  }
  let now=72000,active=pin;
  const serve=sceneHost({view,initial,units:[],clock:()=>clock(now),scope:req=>req.authenticated});
  async function request(i,action,body,expected=200){
    const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
    Object.assign(req,{method:body?'POST':'GET',authenticated:scope(i),headers:{
      host:'127.0.0.1',origin:'http://127.0.0.1','if-match':'"'+active.manifestDigest+'"','content-type':'application/json'}});
    let status,result;
    await serve(req,{writeHead:code=>status=code,end:raw=>result=JSON.parse(raw)},action);
    assert.equal(status,expected,JSON.stringify(result));
    return result;
  }
  const subjects=128;
  for(let i=1;i<=subjects;i++)assert.equal((await request(i,'pose')).pose.seq,0);
  const gate={id:'enter',seq:0,lineId:line.id,stationId:station.id};
  assert.equal((await request(1,'metro',gate)).reason,'invalid-entrance');
  const begin=performance.now();
  for(const [seq,point] of path.entries()){
    now+=3000;
    for(let i=1;i<=subjects;i++){
      const m=await request(i,'pose',{pin,seq,points:[point]});
      assert(m.ok,m.reason);
    }
  }
  for(let i=1;i<=subjects;i++){
    const entered=await request(i,'metro',gate);
    assert(entered.ok,entered.reason);
    assert.equal(entered.pose.stage,'enter');
  }
  const end=performance.now();
  const child={...pin,revision:'memory-test',manifestDigest:'4'.repeat(64)};
  const side={district:ref.id,bounds:initial.rect,plots:[initial.id],streets:['isolated-street']};
  const changes=[{kind:'building',id:initial.id,layer:'buildings',before:side,after:side}];
  const current={...view,pin:child,manifest:{...view.manifest,amendment:{parent:pin,changes}},district:id=>view.district(id)};
  const change={previous:view,current,event:mapUpdate(pin,child,changes)};
  const plan=await serve.stageMapChange(change);
  const staged=performance.now();
  assert.equal((await request(1,'pose',null,503)).reason,'map-update-pending');
  plan.commit();
  await request(1,'pose',null,412);
  active=child;
  for(let i=1;i<=subjects;i++){
    const s=await request(i,'metro');
    assert.equal(s.seq,2);
    assert.equal(s.pose.stage,'enter');
    assert.equal(s.pose.lineId,line.id);
    assert.deepEqual((await request(i,'pose')).pose.point,station.point);
  }
  assert.equal(loads.length,1);
  console.log({subjects,activeLines:ref.lines.length,loadedDistricts:loads.length,
    boardMs:Math.round(end-begin),stageMs:Math.round(staged-end)});
});
