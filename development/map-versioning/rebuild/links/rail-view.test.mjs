import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {linksFixture} from './fixture.mjs';
import {railSites,railOptions,railLeg} from '../../../../site/city2d-rebuild-link-rail.js';
import {linkPose,stationEntry} from '../../../../site/city2d-rebuild-link-visit.js';
import {railCrossing,railDisplay} from '../../../../site/city2d-rebuild-link-rail-view.js';
import {drawLinkView} from '../../../../site/city2d-rebuild-link-view.js';

const {original}=await linksFixture();
const legs=railSites.flatMap(s=>railOptions(s.siteId).map(o=>railLeg(original,o)));
const start=100000;
const initial=leg=>({leg,visit:{enteredMs:start,start:leg.origin.street}});
const poseAt=(m,t)=>linkPose(m.leg,m.visit,t);
const board=m=>{
  const {run,readyMs}=poseAt(m,start);
  return {...m,visit:{...m.visit,boardedMs:Math.max(readyMs,run.openMs),runId:run.runId}};
};

test('both lifts, measured concourse and correct ticket gate are visible on entry and in reverse on exit',()=>{
  for(const leg of legs){
    const m=initial(leg),walk=stationEntry(leg,m.visit);
    const q=railCrossing(m,poseAt(m,start));
    assert.equal(q.part,'hall');
    assert.equal(q.name,leg.from);
    assert.equal(q.gate,leg.mode==='rail'?'02 普铁':'01 高铁');
    assert.equal(q.rise,6);
    assert.ok(Math.abs(q.bridgeM+q.hallM+2*q.rise-walk.distanceM)<1e-8);
    assert.ok(Math.abs(q.hallM-(499-leg.origin.local[1])/24)<1e-8);
    const parts=new Set();
    for(let dt=0;dt<walk.durationMs;dt+=217){
      const p=poseAt(m,start+dt),a=railCrossing(m,p);
      parts.add(a.part);
      assert.ok(a.forward);
      assert.ok(Math.abs(a.height*a.rise-p.heightM)<1e-8);
      if(a.part==='hall')assert.equal(a.across,0);
      if(a.part==='bridge')assert.equal(a.fraction,1);
      if(a.part==='first'||a.part==='last'){
        const lift=a[a.part];
        if(lift.progress>0&&lift.progress<1)assert.equal(lift.doors,0);
      }
    }
    assert.deepEqual([...parts],['hall','first','bridge','last']);
    const paid=board(m),{run}=poseAt(m,start);
    const exitMs=run.clearMs+5000;
    const leaving={...paid,visit:{...paid.visit,exitMs}};
    const e=railCrossing(leaving,poseAt(leaving,exitMs));
    assert.equal(e.name,leg.to);assert.equal(e.part,'platform');assert.equal(e.forward,false);
    assert.equal(e.across,1);assert.equal(e.fraction,1);
    const out=railCrossing(leaving,poseAt(leaving,exitMs+leg.destination.access.durationMs));
    assert.equal(out.part,'hall');
    assert.equal(out.across,0);assert.equal(out.fraction,0);
  }
});

test('cancelling in a lift completes that landing without reflecting the player to the other shaft',()=>{
  for(const leg of legs){
    const m=initial(leg),walk=stationEntry(leg,m.visit);
    for(const s of walk.spans.filter(q=>q.vertical)){
      const cancelMs=start+s.start+500;
      const back={...m,visit:{...m.visit,cancelMs}};
      for(const dt of [500,1900,3500]){
        const at=start+s.start+dt;
        const p=poseAt(back,at);
        assert.equal(p.finishingLift,true);
        assert.deepEqual(railCrossing(back,p),railCrossing(m,poseAt(m,at)));
        const returnAt=start+s.end*2-s.start-dt;
        const returning=railCrossing(back,poseAt(back,returnAt));
        const original=railCrossing(m,poseAt(m,at));
        assert.equal(returning.forward,false);
        assert.equal(returning.across,original.across);
        assert.ok(Math.abs(returning.height-original.height)<1e-9);
      }
    }
  }
});

test('the eight-car display tracks the same physical running profile, edge and arrival as the ticket',()=>{
  for(const leg of legs){
    const m=initial(leg),b=board(m),{run}=poseAt(m,start);
    const panel=(model,motion)=>railDisplay({model,motion,pose:poseAt(model,motion)});
    const dock=panel(m,Math.max(run.openMs,poseAt(m,start).readyMs));
    assert.equal(dock.name,leg.from);assert.equal(dock.door,1);
    assert.equal(dock.vehicles,8);assert.equal(dock.trainM,200);
    let last=Infinity,max=0;
    for(let t=run.departMs;t<=run.arriveMs;t+=1000){
      const a=panel(b,t);
      assert.equal(a.inCar,true);
      assert.ok(a.remainingM<=last);
      assert.equal(a.progress,poseAt(b,t).vehicle.progress);
      max=Math.max(max,a.speed);
      last=a.remainingM;
    }
    assert.equal(last,0);
    assert.equal(panel(b,run.departMs).speed,0);
    assert.equal(panel(b,run.arriveMs).speed,0);
    assert.equal(max,leg.mode==='rail'?100:240);
    const done=panel(b,run.clearMs+1000);
    assert.equal(done.name,leg.to);assert.equal(done.carPresent,false);
  }
});

let createCanvas;
try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
test('rail information remains legible on portrait and desktop canvases and exposes no future grant',
  {skip:!createCanvas},()=>{
    for(const [width,height] of [[320,486],[377,603],[977,480]]){
      for(const mode of ['hsr','rail']){
        const leg=legs.find(l=>l.mode===mode),m=initial(leg),b=board(m);
        const {run,readyMs}=poseAt(m,start),canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
        const labels=[],fill=ctx.fillText.bind(ctx);
        ctx.fillText=(s,x,y,maxWidth)=>{
          assert.ok([x,y,maxWidth].every(Number.isFinite));
          labels.push(s);return fill(s,x,y,maxWidth);
        };
        const ellipse=ctx.ellipse.bind(ctx);
        ctx.ellipse=(...args)=>{
          assert.ok(args.length>=7&&args.slice(0,7).every(Number.isFinite));
          return ellipse(...args);
        };
        const draw=(model,motion)=>{
          labels.length=0;
          drawLinkView(ctx,{page:'visit',width,height,bottomInset:65,model,motion,pose:poseAt(model,motion)});
          return labels.join(' ');
        };
        assert.match(draw(m,start+2500),mode==='rail'?/02 普铁 检票口/:/01 高铁 检票口/);
        assert.match(draw(m,Math.max(run.openMs,readyMs)),/8 节 · 200 米/);
        assert.match(draw(b,Math.floor((run.departMs+run.arriveMs)/2)),/公里.时.+剩余/);
        const end=draw(b,run.clearMs+500);
        assert.ok(end.includes(leg.to));assert.doesNotMatch(end,/已开门，可上车/);
      }
    }
  });
