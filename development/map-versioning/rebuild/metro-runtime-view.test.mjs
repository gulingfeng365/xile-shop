import assert from 'node:assert/strict';
import test from 'node:test';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {transitSize,transitDoorSlots} from '../../../site/city2d-vehicles.js';
import {createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {drawMetroView} from '../../../site/city2d-rebuild-metro-view.js';
import {metroLine} from './metro-plan.mjs';

const pin={...mapFormat,revision:'metro-view-test',manifestDigest:'a'.repeat(64)};
const shirt='#ef7546';
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' versus '+y);

// Retain the canvas host's transform and record painted geometry in CSS
// pixels. This runs without a server, browser or additional dependencies.
function drawing(view) {
  const stack=[],text=[],rects=[],triangles=[];
  let path=[];
  let state={x:0,y:0,sx:1,sy:1};
  function finite(...args) {
    assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)));
  }
  function rect(x,y,w,h,r) {
    finite(x,y,w,h,r);
    const {sx,sy}=state;
    rects.push({fill:ctx.fillStyle,w,h,r,x:state.x+sx*(x+w/2),y:state.y+sy*(y+h/2),sx,sy});
  }
  function vertex(x,y) {
    finite(x,y);path.push([state.x+x*state.sx,state.y+y*state.sy]);
  }
  const ctx={orbit:Math.PI/2,flatOrbit:false,
    save(){stack.push({...state});},restore(){state=stack.pop();assert.ok(state);},
    translate(x,y){finite(x,y);state.x+=state.sx*x;state.y+=state.sy*y;},
    scale(x,y){finite(x,y);state.sx*=x;state.sy*=y;},
    createLinearGradient(...args){finite(...args);return {addColorStop:finite};},
    beginPath(){path=[];},moveTo:vertex,lineTo:vertex,closePath:finite,stroke:finite,ellipse:finite,
    fill(){if(path.length===3)triangles.push(path);},
    roundRect:rect,fillRect:rect,clip:finite,rect:finite,
    fillText(value,x,y,w) {
      finite(x,y,w);
      assert.equal(typeof value,'string');
      assert.doesNotMatch(value,/NaN|undefined|null/);
      text.push({value,x:state.x+state.sx*x,y:state.y+state.sy*y});
    }};
  drawMetroView(ctx,view);
  assert.equal(ctx.orbit,Math.PI/2);
  assert.equal(ctx.flatOrbit,false);
  assert.equal(stack.length,0);
  assert.deepEqual(state,{x:0,y:0,sx:1,sy:1});
  const labels=text.map(t=>t.value).join('\n');
  const cars=rects.filter(b=>b.w===transitSize['地铁'][0]&&b.r===10);
  return {text,labels,rects,cars,triangles};
}

function setup() {
  const raw=metroLine('L1','接驳线','test',[
    {id:'a',name:'东站',point:[0,-54],shaft:[0,0]},
    {id:'b',name:'西站',point:[120000,159946],shaft:[120000,160000]}
  ]);
  const b=raw.stations[1];
  b.exits=[{id:'extra',name:'西站二号口',point:[121000,160946],shaft:[121000,161000],
    depthM:b.depthM,galleryDepthM:12,platform:b.platform,
    access:[[121000,160946],[121000,161000],[120000,161000],b.shaft,b.platform]}];
  const clock={protocol:railMotionProtocol,motionMs:0,paused:false};
  const api=createRebuildMetro({pin,lines:[raw],clock:()=>clock});
  const line=api.line(raw.id);
  const frame=(station,index=0)=>{
    const preview=api.preview(line.id,station.id);
    const trains=api.trains(line.id);
    return {width:930,height:650,line,stage:'platform',station,platform:station.platform,
      position:station.platform,train:trains[index],trains,preview,shirt};
  };
  return {api,line,clock,frame};
}

test('scaled station view aligns the native door, feet and timetable to the same real car',()=>{
  const {api,line,clock,frame}=setup(),[a,b]=line.stations;
  for(const station of [a,b]) {
    const d=api.preview(line.id,station.id)[0];
    clock.motionMs=Math.max(d.openMs,clock.motionMs);
    const view=frame(station),paint=drawing(view);
    assert.equal(paint.cars.length,1);
    assert.match(paint.labels,/可以上车/);
    const width=transitDoorSlots('地铁')[0].b-transitDoorSlots('地铁')[0].a-2;
    const thresholds=paint.rects.filter(r=>Math.abs(r.w-width)<1e-6&&r.h===2);
    assert.equal(thresholds.length,4);
    const active=thresholds.find(r=>Math.abs(r.x-view.width/2)<1e-6);
    assert.ok(active);
    const torso=paint.rects.find(r=>r.fill===shirt&&r.w===18);
    close(torso.x,active.x);
    const wrong=drawing({...view,preview:[{...d,runId:'fake',canBoard:true}]});
    assert.doesNotMatch(wrong.labels,/可以上车/);
    clock.motionMs=d.departMs+30000;
    const gone=drawing(frame(station));
    assert.equal(gone.cars.length,0);
    assert.doesNotMatch(gone.labels,/可以上车/);
  }
});

test('ride view follows the boarded vehicle across direction changes and clock loss',()=>{
  const {api,line,clock,frame}=setup(),[a,b]=line.stations;
  const first=api.preview(line.id,a.id)[0];
  const wait=api.wait(line.id,a.id,b.id,a.platform,first.runId);
  clock.motionMs=first.openMs;
  const trip=api.board(wait,a.platform);
  const inside=()=>({...frame(a,1),stage:'ride',trip});
  assert.match(drawing(inside()).labels,/发车/);
  clock.motionMs=trip.departMs+30000;
  const moving=drawing(inside());
  assert.match(moving.labels,/60.0 km\/h/);
  assert.match(moving.labels,/下一站 {2}西站/);
  assert.match(moving.labels,/距下一站/);
  assert.match(drawing({...inside(),trains:[],train:null}).labels,/正在同步/);
  clock.motionMs=trip.arriveMs+500;
  const alight=drawing(inside());
  assert.match(alight.labels,/车门已开/);
  assert.match(alight.labels,/停靠 {2}西站/);
});

test('station section follows two real lifts and a gallery while leaving room for the host controls',()=>{
  const {api,line,clock,frame}=setup(),b=line.stations[1],gate=b.exits[0];
  const job=api.enter(line.id,b.id,gate.point,gate.id);
  for(const part of job.segments) {
    clock.motionMs+=part.durationMs/2;
    for(const [width,height] of [[360,720],[820,390],[1440,900]]) {
      const topInset=28,bottomInset=96;
      const view={...frame(b),width,height,topInset,bottomInset,stage:'enter',job,progress:api.accessAt(job)};
      const {labels,text,rects}=drawing(view);
      assert.match(labels,/西站二号口/);
      assert.match(labels,/夹层/);
      if (part.kind==='lift') assert.match(labels,/乘电梯/);
      assert.ok(text.every(t=>t.x>=0&&t.x<=width&&t.y>=topInset&&t.y<=height-bottomInset));
      const torso=rects.find(r=>r.fill===shirt&&r.w===18);
      assert.ok(torso&&torso.y>topInset&&torso.y<height-bottomInset);
    }
    clock.motionMs+=part.durationMs/2;
  }
  const exit=api.exit(line.id,b.id,b.platform,gate.id);
  const {labels}=drawing({...frame(b),stage:'exit',job:exit,progress:api.accessAt(exit)});
  assert.match(labels,/前往出口/);
});


test('the station camera restores street orbit and the arrow clears every avatar crown',()=>{
  const {line,frame}=setup();
  for (const [height,age] of [[105,7],[170,40],[215,75]]) for(let hair=0;hair<7;hair++) {
    const avatar={height,age,hair,gender:'女',build:1,outfit:3};
    const v={...frame(line.stations[0]),width:1344,height:758,avatar};
    const {rects,triangles}=drawing(v);
    const face=rects.find(q=>q.fill==='#ffca91'&&q.w===18);
    close(face.sx,face.sy);
    const head=rects.find(q=>q.w===22&&q.h===19);
    const arrows=triangles.filter(t=>Math.abs(t[2][0]-v.width/2)<1e-6&&t[0][1]===t[1][1]);
    assert.ok(arrows.length>=2);
    const lowest=Math.max(...arrows.flat().map(p=>p[1]));
    const crown=head.y-head.sy*(head.h/2+(hair===1?7:hair===3?2:0));
    assert.ok(lowest<crown,'arrow overlaps hair '+hair);
  }
});

test('a centre island faces the selected direction and labels intermediate destinations',()=>{
  const raw=metroLine('city','中心线','test',[
    {id:'a',name:'西站',point:[0,-54],shaft:[0,0]},
    {id:'b',name:'东站',point:[120000,-54],shaft:[120000,0]}
  ]);
  const stops=[40000,80000].map((x,i)=>{
    const point=[x,-54],shaft=[x,0],platform=[x,raw.track[0][1]+54];
    return {id:'mid-'+i,name:'中心'+(i+1)+'站',trackIndex:14+i,point,shaft,platform,
      access:[point,shaft,platform],depthM:18};
  });
  for(const track of [raw.track,raw.returnTrack])track.splice(14,0,...stops.map(s=>[s.point[0],track[13][1]]));
  raw.stations[1].trackIndex+=2;
  raw.stations.splice(1,0,...stops);
  for(const [from,to] of [[1,2],[2,1]]){
    const t={protocol:railMotionProtocol,motionMs:1000000,paused:false};
    const metro=createRebuildMetro({pin,lines:[raw],clock:()=>t}),line=metro.line(raw.id);
    const station=line.stations[from],target=line.stations[to];
    const preview=()=>metro.preview(raw.id,station.id,target.id);
    t.motionMs=Math.max(t.motionMs,preview()[0].openMs);
    for(const [width,height] of [[320,560],[1280,820]]){
      const paint=drawing({width,height,station,stage:'platform',line,shirt,trains:metro.trains(line.id),
        position:station.platform,platform:station.platform,preview:preview()});
      assert.match(paint.labels,/可以上车/);
      assert.ok(paint.labels.includes('下车 · '+target.name));
      assert.equal(paint.cars.length,1);
      const w=transitDoorSlots('地铁')[0].b-transitDoorSlots('地铁')[0].a-2;
      const threshold=paint.rects.find(r=>Math.abs(r.w-w)<1e-6&&r.h===2&&Math.abs(r.x-width/2)<1e-6);
      const player=paint.rects.find(r=>r.fill===shirt&&r.w===18);
      assert.ok(player&&threshold);close(player.x,threshold.x);
    }
  }
});

for(const kind of ['shared','direct','bent'])
test('a '+kind+' transfer renders both underground rides and the route on small and large screens',()=>{
  const first=metroLine('west','西线','test',[
    {id:'w1',name:'西站',point:[0,-54],shaft:[0,0]},
    {id:'w2',name:'西区公园',point:[50000,-54],shaft:[50000,0]}
  ]);
  const x=kind==='shared'?50000:52000;
  const second=metroLine('east','东线','test',[
    {id:'e1',name:'东区公园',point:[x,-54],shaft:[x,0]},
    {id:'e2',name:'东站',point:[120000,-54],shaft:[120000,0]}
  ],{depthM:30});
  const a=first.stations[1],b=second.stations[0];
  const via=[[50500,420],[51500,420]];
  for(const [s,l,t] of [[a,second,b],[b,first,a]])s.transfers=[
    {lineId:l.id,lineName:l.name,stationId:t.id,stationName:t.name,viaM:12,shaft:t.shaft,
     ...(kind==='bent'?{via:s===a?via:via.toReversed()}:{})}];
  const clock={protocol:railMotionProtocol,motionMs:0,paused:false};
  const api=createRebuildMetro({pin,lines:[first,second],clock:()=>clock});
  clock.motionMs=api.enter(first.id,a.id,a.point).readyMs;
  const job=api.interchange(first.id,a.id,a.platform,'transfer:east:e1');
  for(const step of job.segments){
    clock.motionMs+=step.durationMs/2;
    const progress=api.accessAt(job);
    assert.ok(progress.depthM>=12);
    for(const [width,height] of [[360,720],[820,390],[1440,900]]){
      const view={width,height,topInset:28,bottomInset:96,line:api.line(second.id),
        stage:'transfer',station:b,shirt,job,progress};
      const {labels,text,rects}=drawing(view);
      assert.match(labels,/换乘剖面/);
      assert.match(labels,/换乘层 · 12 m/);
      assert.equal(labels.includes('联络通道 · 平面'),kind==='bent');
      const cabins=rects.filter(r=>['#f5bd55','#9bbba8'].includes(r.fill)&&Math.abs(r.w/r.h-32/42)<1e-6);
      assert.equal(cabins.length,kind==='shared'?1:2);
      assert.equal(cabins.filter(r=>r.fill==='#f5bd55').length,step.kind==='lift'?1:0);
      assert.match(labels,/西区公园/);assert.match(labels,/东区公园/);
      if(step.kind==='lift')assert.match(labels,/乘电梯/);
      if(step.fromM===12&&step.kind==='walking')assert.match(labels,/站内联络通道/);
      assert.ok(text.every(t=>t.x>=0&&t.x<=width&&t.y>=28&&t.y<=height-96));
      const torso=rects.find(r=>r.fill===shirt&&r.w===18);
      assert.ok(torso&&torso.y>28&&torso.y<height-96);
    }
    clock.motionMs+=step.durationMs/2;
  }
});
