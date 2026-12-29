import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {linksFixture} from './fixture.mjs';
import {linkCatalog} from './catalog.mjs';
import {railSites,railLeg} from '../../../../site/city2d-rebuild-link-rail.js';
import {linkCall} from '../../../../site/city2d-rebuild-link-visit.js';
import {stopApproach} from '../../../../site/city2d-rebuild-link-guide.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {createRebuildMetro} from '../../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../../site/city2d-rebuild-itinerary.js';
import {linkPlanSections} from '../../../../site/city2d-rebuild-link-plan.js';
import {drawLinkView} from '../../../../site/city2d-rebuild-link-view.js';

const {view,pin,original}=await linksFixture();
const district=await view.district('YD-XL-XLC-YX',pin);
const door=district.metro.lines.find(l=>l.stations.length===20).stations[0].plotId;
const here=await view.locate(door,pin),point=here.point;
const catalog=linkCatalog({view,pin,original,ground:{point,scene:'street',district:here.district}});
const ground=streetGround(district,original),lines=district.metro.lines;
const gates=new Map();
for(const line of lines)for(const station of line.stations)
  for(const entry of [station,...station.exits??[]])gates.set(entry.id,{station,line,entry,exitId:entry.id});
const area={metro:{lines,gates}},world={area:()=>area,gate:id=>gates.get(id),ground:()=>ground};
const quotedMs=81000,clock=()=>({motionMs:quotedMs,protocol:'world63-dual-phase-v1',paused:false});
const metro=createRebuildMetro({pin,lines,clock});
const client={sync:async()=>true,plan:q=>planItinerary({...q,pin,metro,lines})};
const session={pin,locked:()=>false,scene:()=>'street',world,street:()=>point,metro:()=>client};
const station=await catalog.station(railSites[0].siteId),option=station.options[0],l=railLeg(original,option);
const accessM=l.origin.access.distanceM,accessMs=l.origin.access.durationMs;
const path=await stopApproach(session,station,accessM);
const plan={...option,quotedMs,accessM,accessMs,exitM:l.destination.access.distanceM,exitMs:l.destination.access.durationMs,
  fromPoint:l.origin.street,toPoint:l.destination.street,run:linkCall(l,quotedMs+accessMs),
  fare:{payable:true,free:false,amount:92},canStart:false};
const route=path.route;

test('every street and subway section of the West station approach survives the preview, only the first is walkable now',()=>{
  const chart=linkPlanSections(route);
  assert.equal(chart,linkPlanSections(route));
  assert.equal(plan.service,'G102');
  assert.ok(!plan.canStart&&chart.rides.length>=2);
  assert.equal(chart.rides.length,route.transfers+1);
  assert.deepEqual(chart.layers.map(l=>l.points),route.legs.filter(leg=>leg.kind!=='wait').map(l=>l.points));
  assert.deepEqual(chart.rows.map(q=>q.kind),['walk','metro','walk','metro','walk']);
  assert.deepEqual(chart.start,point);
  assert.deepEqual(chart.end,plan.fromPoint);
  assert.deepEqual(path.leg.points,route.legs[0].points);
  assert.notDeepEqual(chart.end,path.leg.points.at(-1));
  const sum=fn=>route.legs.reduce((total,l)=>total+fn(l),0);
  assert.equal(chart.waitMs,sum(l=>l.kind==='wait'?l.durationMs:0));
  assert.equal(chart.rideMs,sum(l=>l.kind==='ride'?l.durationMs:0));
  assert.equal(chart.liftMs,sum(l=>l.segments?.reduce((n,s)=>n+(s.kind==='lift'?s.durationMs:0),0)??0));
  assert.equal(chart.walkMs+chart.waitMs+chart.rideMs+chart.liftMs+chart.doorTimeMs,path.durationMs);
  assert.equal(chart.rows.reduce((n,r)=>n+r.durationMs,0),route.durationMs);
  for(const leg of route.legs)for(const [x,y] of leg.points){
    const [west,north,east,south]=chart.bounds;
    assert.ok(x>=west&&x<=east&&y>=north&&y<=south);
  }
});
test('an omitted train or invented time never produces an artificial direct connection',()=>{
  assert.equal(linkPlanSections({...route,legs:route.legs.filter(l=>l.kind!=='ride')}),null);
  assert.equal(linkPlanSections({...route,durationMs:route.durationMs-1}),null);
  assert.equal(linkPlanSections({...route,to:{point:path.leg.points.at(-1)}}),null);
  const legs=structuredClone(route.legs);
  legs.find(l=>l.kind==='ride').points[0][1]++;
  assert.equal(linkPlanSections({...route,legs}),null);
});

let createCanvas;
try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
test('the route panel displays both connector lines, separate walk and wait and the scheduled train',
  {skip:!createCanvas},()=>{
    for(const [width,height] of [[374,666],[760,220],[980,570]]){
      const canvas=createCanvas(width,height),ctx=canvas.getContext('2d'),labels=[];
      const fill=ctx.fillText.bind(ctx);
      ctx.fillText=(s,x,y,maxWidth)=>{
        assert.ok([x,y,maxWidth].every(Number.isFinite));
        labels.push(s);return fill(s,x,y,maxWidth);
      };
      drawLinkView(ctx,{page:'plan',width,height,bottomInset:0,point,path,choice:station,plan,option,station});
      const text=labels.join(' ');
      for(const leg of route.legs.filter(l=>l.kind==='ride')){
        assert.ok(text.includes(leg.lineName));
        assert.ok(text.includes(leg.fromName)&&text.includes(leg.toName));
      }
      assert.match(text,/步行.+候车/);
      assert.match(text,/电梯/);
      assert.match(text,/G102/);
      labels.length=0;
      drawLinkView(ctx,{page:'plan',width,height,bottomInset:0,point:station.point,plan:{...plan,canStart:true}});
      assert.match(labels.join(' '),/步行至站台.+预计候车.+车上时间.+下车出站/);
      assert.ok(!labels.includes('北 ↑'));
    }
  });
