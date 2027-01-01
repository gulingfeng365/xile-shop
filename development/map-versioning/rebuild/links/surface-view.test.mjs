import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {releasedRegionalGroups,surveyRegionalGroup} from './bus-survey.mjs';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {tramSites,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {surfaceDisplay} from '../../../../site/city2d-rebuild-link-surface-view.js';
import {drawLinkView} from '../../../../site/city2d-rebuild-link-view.js';

const fixture=await linksFixture(),{original}=fixture,groundAt=linkGround(fixture);
const trams=await Promise.all([tramSites[0],tramSites[21]].map(stop=>tramLeg(original,
  tramOptions(stop.siteId).find(q=>q.stops===21),groundAt)));
const spec=releasedRegionalGroups().find(s=>s.key==='city-physical-bus:0:9403:11569:9399:11565');
const {group}=await surveyRegionalGroup(spec,{original,groundAt});
const buses=[group.stations[0],group.stations.at(-1)].map(s=>
  busLeg(group,busOptions(group,s.siteId).find(b=>b.stops===6)));
const start=1843275;
function example(leg){
  const visit={enteredMs:start,start:leg.origin.street};
  const {run,readyMs}=linkPose(leg,visit,start);
  const at=(motion,riding=true)=>{
    const v=riding?{...visit,boardedMs:Math.max(readyMs,run.openMs),runId:run.runId}:visit;
    return {model:{leg,visit:v},motion,pose:linkPose(leg,v,motion)};
  };
  return {run,at,readyMs};
}

test('real trams identify every intermediate station, separating signal holds and passenger doors',()=>{
  for(const leg of trams){
    const {run:r,at,readyMs}=example(leg);
    const wait=surfaceDisplay(at(Math.max(readyMs,r.openMs),false));
    assert.equal(wait.name,leg.to);assert.ok(wait.waiting);
    assert.equal(wait.remaining,21);
    for(let i=0;i<21;i++){
      const elapsed=i*12800;
      const signal=surfaceDisplay(at(r.dockMs+elapsed+6500));
      assert.equal(signal.at,null);
      assert.equal(signal.remaining,21-i);
      assert.equal(signal.name,tramSites[leg.origin.index+(i+1)*leg.direction].name);
      assert.equal(signal.nextMs,6300);
      assert.ok(Math.abs(signal.nextM-52.5)<1e-6);
      const halt=surfaceDisplay(at(r.dockMs+elapsed+12800));
      assert.equal(halt.at,signal.name);
      assert.equal(halt.remaining,20-i);
      assert.equal(halt.end,i===20);
    }
    const after=surfaceDisplay(at(r.clearMs+10000));
    assert.equal(after.name,leg.to);assert.equal(after.remainingM,0);
    assert.equal(after.remaining,0);
  }
});

test('an interlined bus reports section-specific stops, physical route mileage and fractional station times',()=>{
  for(const leg of buses){
    const {run:r,at}=example(leg);
    assert.equal(leg.stops,6);
    let last=Infinity;
    for(const [i,c] of leg.sections.entries()){
      const t=Math.ceil(r.phase+c.elapsed+9000);
      const q=surfaceDisplay(at(t));
      const target=i===5?r.arriveMs:Math.ceil(r.phase+leg.sections[i+1].elapsed);
      assert.equal(q.name,c.to);
      assert.equal(q.remaining,6-i);
      assert.equal(q.nextMs,target-t);
      assert.ok(Math.abs(q.nextM-c.length/24)<.025);
      assert.ok(q.remainingM<last);last=q.remainingM;
      const halt=surfaceDisplay(at(target));
      assert.equal(halt.at,c.to);
      assert.equal(halt.end,i===5);
    }
    assert.equal(surfaceDisplay(at(r.clearMs+500)).remainingM,0);
  }
});

let createCanvas;
try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
test('portrait and desktop surface boards show the next stop and distance without changing an existing clock',
  {skip:!createCanvas},()=>{
    for(const leg of [trams[0],buses[0]])for(const [width,height] of [[320,486],[390,680],[900,517]]){
      const {run,at}=example(leg),v=at(run.departMs+3000),expected=surfaceDisplay(v);
      const ctx=createCanvas(width,height).getContext('2d');
      const labels=[],text=ctx.fillText.bind(ctx);
      ctx.fillText=(s,...args)=>{
        labels.push(s);assert.ok(args.every(Number.isFinite));
        return text(s,...args);
      };
      const ellipse=ctx.ellipse.bind(ctx);
      ctx.ellipse=(...args)=>{
        assert.ok(args.length>=7&&args.slice(0,7).every(Number.isFinite));return ellipse(...args);
      };
      const before=JSON.stringify(v);
      drawLinkView(ctx,{page:'visit',width,height,bottomInset:65,...v});
      assert.ok(labels.includes('下一站 '+expected.name),JSON.stringify(labels));
      assert.ok(labels.some(t=>/米.+秒|公里.+分/.test(t)));
      assert.equal(JSON.stringify(v),before);
    }
  });
