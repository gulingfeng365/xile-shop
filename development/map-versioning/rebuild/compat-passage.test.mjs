// Public passage geometry and isolated street saves only. A pedestrian
// lift is not a metro credential. Do not synthesize a completed journey.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {overlaps} from '../../../site/city2d-rebuild-block.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {compilePassage,walkingMps,liftMps,doorMs,isPassage} from '../../../site/city2d-rebuild-passage.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {createMetroHost} from './metro-host.mjs';
import {sceneHost} from './scene-host.mjs';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {createPoseHost} from './pose-host.mjs';

const root=process.env.REGIONAL_TARGET,reference=process.env.REGIONAL_PIN;
test('every underpass exit is a distinct walkable saved street position, with neither a parking nor a rail entitlement',
  {skip:!root||!reference},async t=>{
    const pin=JSON.parse(await readFile(reference)),read=file=>readFile(join(root,file));
    const view=await openMapSnapshot({read,pin,acceptCandidate:true});
    const expected=view.manifest.summary.streets;
    if(!expected.passages)return t.skip('this survey predates pedestrian underpasses');
    const passages=new Set(),entrances=new Set(),coordinates=new Set();
    let affected=0,metres=0,trips=0;
    for(const ref of view.manifest.districts){
      if(!ref.summary.streets.passages)continue;
      affected++;
      const d=await view.district(ref.id,pin),ground=streetGround(d);
      const project=createRebuildCompatibility({pin,sourceRevision:view.manifest.sourceRevision,
        streetClear:(x,y)=>ground.clear([x,y],[x,y],8)});
      const saves=new Map();
      const initial=d.locate(d.passages[0].ends[0].plotId);
      let motionMs=72000;
      const clock=()=>({motionMs,worldMs:50*motionMs,rate:50,revision:1,paused:false,protocol:'world63-dual-phase-v1'});
      const metro=createMetroHost({pin,clock,resolveLine:id=>d.passages.find(p=>p.id===id)});
      const host=createPoseHost({pin,view,initial,clock,canMove:key=>!metro.read(key).pose,
        migrate:key=>project.restore(saves.get(key))});
      assert.equal(d.passages.length,ref.summary.streets.passages);
      for(const raw of d.passages){
        const p=compilePassage(raw);
        assert.equal(p.district,ref.id);
        assert(!passages.has(p.id)&&isPassage(p.id));
        passages.add(p.id);
        assert.equal(view.lineDistrict(p.id),null);
        const horizontal=routeMetres(p.path);
        assert.equal(p.distanceM,horizontal+2*p.depthM);
        assert.equal(p.durationMs,Math.ceil((horizontal/walkingMps+2*p.depthM/liftMps)*1000+2*doorMs));
        assert.throws(()=>compilePassage({...raw,durationMs:p.durationMs-1}));
        metres+=p.distanceM;
        for(const [i,e] of p.ends.entries()){
          const key=e.point.join(',');
          assert(!entrances.has(e.id)&&!coordinates.has(key)&&isPassage(e.id));
          entrances.add(e.id);coordinates.add(key);
          assert.equal(view.districtAt(...e.point),ref.id);
          const building=d.locate(e.plotId),anchor=d.locate(i?p.to:p.from);
          assert.equal(building.settlementId,p.settlement);
          assert.equal(anchor.settlementId,p.settlement);
          const block=d.at(...e.point);
          const attached=block.stations.filter(s=>s.id===e.id);
          assert.deepEqual(attached,[e]);
          assert(blockClear(block,e.point)&&ground.clear(e.point,e.point,8));
          for(const b of block.lots){
            assert(!overlaps(e.rect,b.rect)&&!overlaps(e.rect,b.approach));
            assert(!b.bays.some(bay=>overlaps(e.rect,bay)));
          }
          const scope=(++trips).toString(16).padStart(64,'0');
          saves.set(scope,{mode:'national-63',version:2,scene:'street',x:e.point[0],y:e.point[1]});
          const restored=await host.recover(scope);
          assert(restored.ok,restored.reason);
          assert.equal(restored.pose.scene,'street');
          assert.equal(restored.pose.district,p.district);
          assert.deepEqual(restored.pose.point,e.point);
          assert.equal(host.land(scope,e.point,{stage:'outside',depthM:0,point:e.point,
            lineId:p.id,stationId:e.id,exitId:e.id}),null);
          assert.deepEqual(host.read(scope),restored.pose);
          assert.equal((await host.recover(scope)).reason,'recovery-unavailable');
          const exit=p.ends[1-i],enter={id:'enter',seq:0,lineId:p.id,stationId:e.id,exitId:e.id};
          assert.equal(metro.act(scope,{...enter,exitId:exit.id},e.point).reason,'invalid-entrance');
          const start=metro.act(scope,enter,host.read(scope).point);
          assert(start.ok,start.reason);
          assert.equal(start.pose.proof.kind,'passage');
          assert.equal(start.pose.proof.readyMs,motionMs+p.durationMs);
          assert.deepEqual(start.actions,[]);
          assert.equal(metro.act(scope,{id:'board',seq:start.seq},e.point).reason,'action-unavailable');
          assert.equal(metro.act(scope,{id:'alight',seq:start.seq},e.point).reason,'action-unavailable');
          assert.equal((await host.move(scope,{pin,seq:restored.pose.seq,points:[e.point]})).reason,'transit-active');
          motionMs+=p.durationMs-1;
          const ack={id:'ack',seq:start.seq};
          assert.equal(metro.act(scope,ack,exit.point).reason,'ground-unconfirmed');
          assert.equal(metro.read(scope).pose.stage,'passage');
          motionMs++;
          const arrival=metro.read(scope);
          assert.equal(arrival.pose.stage,'outside');
          assert.deepEqual(arrival.pose.point,exit.point);
          assert.equal(metro.act(scope,ack,e.point).reason,'ground-unconfirmed');
          assert.equal(host.land(scope,exit.point,{...arrival.pose,startMs:motionMs}),null);
          const accepted=host.land(scope,exit.point,arrival.pose);
          assert.deepEqual(accepted?.point,exit.point);
          assert.equal(accepted.district,p.district);
          assert.equal(metro.act(scope,ack,host.read(scope).point).settled,true);
          assert.equal(metro.act(scope,ack,host.read(scope).point).ok,false);
          assert.equal(host.land(scope,exit.point,arrival.pose),null);
        }
      }
    }
    assert.equal(passages.size,expected.passages);
    assert.equal(entrances.size,expected.passageLifts);
    assert.equal(trips,2*passages.size);
    assert(Math.abs(metres-expected.passageM)<1e-5);
    console.log({affected,passages:passages.size,entrances:entrances.size,restoredStreetPositions:trips,completedPassages:trips});
  });

test('scene request can only enter from the confirmed street, keeps its walking time across a revision and lands once',
  {skip:!root||!reference},async t=>{
    const pin=JSON.parse(await readFile(reference)),read=file=>readFile(join(root,file));
    const view=await openMapSnapshot({read,pin,acceptCandidate:true});
    const row=view.manifest.districts.find(d=>d.summary.streets.passages>0);
    if(!row)return t.skip('no public underpasses');
    const district=await view.district(row.id),passage=district.passages[0];
    const [from,to]=passage.ends,initial=district.locate(from.plotId);
    let now=72000,active=pin;
    const scope='a'.repeat(64),clock=()=>({motionMs:now,worldMs:50*now,rate:50,revision:1,paused:false,
      protocol:'world63-dual-phase-v1'});
    const serve=sceneHost({clock,view,initial,units:[],scope:()=>scope});
    async function request(body=null,action='metro',expected=200){
      const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
      Object.assign(req,{method:body?'POST':'GET',headers:{host:'127.0.0.1',origin:'http://127.0.0.1',
        'content-type':'application/json','if-match':'"'+active.manifestDigest+'"'}});
      let status,result;
      await serve(req,{writeHead:code=>status=code,end:raw=>result=JSON.parse(raw)},action);
      assert.equal(status,expected,JSON.stringify(result));
      return result;
    }
    const enter={id:'enter',seq:0,lineId:passage.id,stationId:from.id,exitId:from.id};
    assert.equal((await request({...enter,point:from.point})).reason,'invalid-request');
    assert.equal((await request(enter)).reason,'invalid-entrance');
    const path=streetGround(district).walk(initial.point,from.point);
    assert(path);
    let seq=0;
    for(let i=1;i<path.points.length;i++){
      const [x,y]=path.points[i-1],[u,v]=path.points[i];
      const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/600));
      for(let j=1;j<=n;j++){
        const point=j===n?[u,v]:[x+(u-x)*j/n,y+(v-y)*j/n];
        now+=3000;
        const result=await request({pin,seq:seq++,points:[point]},'pose');
        assert(result.ok,result.reason);
      }
    }
    const entered=await request(enter);
    assert(entered.ok,entered.reason);
    const {proof}=entered.pose;
    assert.equal(proof.kind,'passage');
    assert.equal(proof.readyMs,now+passage.durationMs);
    assert.equal((await request({id:'board',seq:entered.seq})).reason,'action-unavailable');
    now+=Math.floor(passage.durationMs/2);
    const before=await request();
    assert.equal(before.pose.stage,'passage');
    const child={...pin,revision:'isolated-passage',manifestDigest:'6'.repeat(64)};
    const side={district:row.id,bounds:initial.rect,plots:[initial.id],streets:['isolated-check']};
    const changes=[{kind:'building',id:initial.id,layer:'buildings',before:side,after:side}];
    const current={...view,pin:child,manifest:{...view.manifest,amendment:{parent:pin,changes}},district:id=>view.district(id)};
    const stage=await serve.stageMapChange({previous:view,current,event:mapUpdate(pin,child,changes)});
    assert.equal((await request(null,'metro',503)).reason,'map-update-pending');
    stage.commit();
    await request(null,'metro',412);
    active=child;
    const after=await request();
    assert.equal(after.pose.stage,'passage');
    assert.deepEqual(after.pose.point,before.pose.point);
    assert.equal(after.pose.proof.readyMs,proof.readyMs);
    assert.equal(after.pose.proof.manifestDigest,child.manifestDigest);
    assert.equal(after.seq,before.seq+1);
    const ack={id:'ack',seq:after.seq};
    now=proof.readyMs-1;
    assert.equal((await request(ack)).reason,'ground-unconfirmed');
    now++;
    assert.equal((await request()).pose.stage,'outside');
    assert.equal((await request({...ack,point:to.point})).reason,'ground-unconfirmed');
    assert.deepEqual((await request(null,'pose')).pose.point,from.point);
    assert.equal((await request(ack)).settled,true);
    assert.deepEqual((await request(null,'pose')).pose.point,to.point);
    assert.equal((await request(ack)).ok,false);
  });
