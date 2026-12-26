import test from 'node:test';
import assert from 'node:assert/strict';
import {trainPosition} from '../site/city2d-alignment.js';
import {railProfile,railAxes,connections,stationing,terminals} from '../site/city2d-hubs.js';
import {roadCenter} from '../site/city2d-streets.js';
import {groundPitch,screenLift} from '../site/city2d-projection.js';
import {consist,deckHeight,beamDepth,projectedHeight,railDeck,followTrain} from '../site/city2d-terminal.js';
import {national,kilometres} from '../site/city2d-grid.js';
import {expand} from '../site/city2d-roam.js';
import {simulate,region,column,row,width,originY} from '../site/city2d-region.js';

test('Eight coaches, consistent gauge and enough time to finish before a return service',()=>{
 assert.equal(kilometres(consist.cars*consist.pitch),.2);
 assert.ok(Math.abs(consist.gauge/24-1.435)<1e-10);
 assert.equal(railAxes.length,national&&terminals.filter(t=>t.mode==='高铁').length===25?27:10);
 assert.ok(deckHeight-beamDepth>=6*24);
 for(const axis of railAxes){
  const t=connections.find(q=>q.name===axis.name&&q.mode==='高铁');
  assert.equal(t.km,kilometres(axis.length));
  assert.ok(t.seconds>9);
  if(!national)assert.ok(t.seconds+9<72);
  assert.equal(t.seconds,24+Math.ceil(t.km*72/240))
 }
});
test('Every building intersecting a rail corridor has a covered crossing, even after local construction',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 let supports=0,furniture=0,underpassStops=0,inspected=0,covered=0,total=0,tunneled=0;
 for(const r of railAxes){
  const seen=new Set(),buildings=[];
  for(let t=0;t<r.length+240;t+=240){
   const p=r.at(t),i=column(p.x),j=row(p.y);
   for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const key=a+','+b;
    if(seen.has(key))continue;
    seen.add(key);
    const tile=world.at(a*width,originY(b));
    if(!tile)continue;
    const profile=railProfile(r,[tile],0,r.length);
    for(const t of profile.piers){
     const axis=r.at(t),u=axis.x-tile.x,v=axis.y-tile.y;
     assert.equal(r.grade(t).type,'bridge');
     assert.ok(!tile.avenue&&!tile.network?.tunnel);
     assert.ok(Math.abs(u-roadCenter(tile,v))>=(tile.network?.spine?150:125));
     assert.ok(Math.abs(v-tile.dy-280)>=120);
     supports++
    }
    for(const [u,v] of tile.trees){
     const at=stationing(r,tile.x+u,tile.y+v);
     const {cross}=r.project(tile.x+u,tile.y+v);
     if(Math.abs(cross)<196)assert.ok(!profile.surface.some(([a,b])=>a<=at&&at<=b),r.name+' tree '+key)
    }
    if(tile.key&&!tile.avenue&&!tile.lake){
     if(tile.omitted?.pole)underpassStops++;
     for(const [u,v,w,h] of tile.boxes){
      if(!(w===60&&h===13||w===9&&h===20||w===48&&h===43))continue;
      furniture++;
      const {at,cross}=r.project(tile.x+u+w/2,tile.y+v+h/2);
      if(Math.abs(cross)<154+Math.hypot(w,h)/2)
       assert.ok(!profile.surface.some(([a,b])=>a<=at&&at<=b),r.name+' furniture '+key)
     }
    }
    for(const lot of tile.lots){
     if(!lot.use&&!lot.site)continue;
     inspected++;
     // Independently project the footprint corners onto both rail axes.
     const points=[];
     for(const u of [-lot.w/2,lot.w/2])for(const v of [-Math.max(lot.footprint||0,164),0]){
      const x=tile.x+lot.u+u,y=tile.y+lot.v+v;
      points.push([stationing(r,x,y),r.project(x,y).cross])
     }
     if(points.every(p=>p[1]>154)||points.every(p=>p[1]<-154))continue;
     const start=Math.min(...points.map(p=>p[0])),end=Math.max(...points.map(p=>p[0]));
     if(end<0||start>r.length)continue;
     assert.ok(profile.surface.every(([l,h])=>h<=start||l>=end),r.name+' '+lot.plotId);
     covered++
    }
    if(profile.underground.length)buildings.push({x:tile.x,y:tile.y,dy:tile.dy,avenue:tile.avenue,place:tile.place,lots:tile.lots})
   }
  }
  const {underground}=railProfile(r,buildings,0,r.length);
  total+=r.length;tunneled+=underground.reduce((sum,[a,b])=>sum+Math.min(b,r.length)-Math.max(a,0),0)
 }
 assert.ok(covered>0&&tunneled>0&&tunneled<total);
 assert.ok(supports>0);
 console.log({supports,furniture,underpassStops,inspected,covered,km:kilometres(total),boreKm:kilometres(tunneled)});
 const r=railAxes[0],tile={...r.at(70000),lots:[]};
 assert.deepEqual(railProfile(r,[tile],69800,70200).surface,[[69800,70200]]);
 tile.lots.push({u:0,v:0,w:220,h:130,site:'new'});
 assert.deepEqual(railProfile(r,[tile],69800,70200).surface,[])
});

test('Rail head gap, body dimensions and vertical projection share the street scale',()=>{
 const shapes=[];
 const c={save(){},restore(){},translate(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},
  closePath(){},fill(){},clip(){},scale(){},rect(){},roundRect(...p){shapes.push(p)}};
 railDeck(c,0,0,0,0,[[0,600]]);
 const rails=shapes.filter(([, ,w,h])=>w===600&&h===consist.railHead);
 assert.equal(rails.length,4);
 assert.ok(Math.abs(rails[2][1]-rails[0][1]-5*24)<1e-8);
 assert.ok(Math.abs(rails[1][1]-rails[0][1]-rails[0][3]-1.435*24)<1e-8);
 for(let i=1;i<=16;i++){
  const a=i*Math.PI/8;
  c.orbit=a;
  const [dx,dy]=screenLift(a,projectedHeight(a,deckHeight));
  assert.ok(Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<1e-8);
  const rise=(dx*Math.sin(a)+dy*Math.cos(a))*groundPitch;
  assert.ok(Math.abs(rise-180*Math.sqrt(1-groundPitch**2))<1e-8);
  let cars=0;
  followTrain(c,{x:0,y:0,axis:.4,focus:3,distance:0},(...args)=>{
   const {section}=args.at(-1);
   assert.ok(Math.abs(52*section.width*consist.scale-3.35*24)<1e-8);
   assert.ok(Math.abs(56*section.height*consist.scale-3.75*24)<1e-8);
   cars++
  });
  assert.equal(cars,8)
 }
});

test('Chainage, curvature, reverse travel and grades remain consistent along every route',()=>{
 for(const r of railAxes){
  assert.ok(r.length>r.chord*(national?1:1.005));
  const first=r.at(0),last=r.at(r.length);
  assert.ok(Math.hypot(first.x-r.x,first.y-r.y)<1e-5);
  assert.ok(Math.hypot(last.x-r.endX,last.y-r.endY)<1e-5);
  let prev=first,grade=r.grade(0),distance=0;
  const kinds=new Set();
  for(let s=120;s<=r.length;s+=120){
   const p=r.at(s),offset=r.project(p.x,p.y);
   const g=r.grade(s);
   kinds.add(g.type);
   assert.ok(Math.abs(offset.at-s)<.001);
   assert.ok(Math.abs(offset.cross)<.001);
   assert.ok(Math.abs(g.rise-grade.rise)*deckHeight/120<.025);
   assert.ok(Math.abs(Math.atan2(Math.sin(p.axis-prev.axis),Math.cos(p.axis-prev.axis)))<.009);
   const length=Math.hypot(p.x-prev.x,p.y-prev.y);
   assert.ok(Math.abs(length-120)<.003);distance+=length;
   prev=p;grade=g
  }
  assert.ok(Math.abs(distance-r.length)<130);
  assert.deepEqual(kinds,new Set(['ground','approach','bridge']));
  for(const f of [.15,.32,.7,.94]){
   const outward=trainPosition(r,r.from,f,0,consist.pitch);
   const home=trainPosition(r,'reverse',1-f,0,consist.pitch);
   const tail=trainPosition(r,r.from,f,7,consist.pitch);
   assert.ok(Math.abs(Math.hypot(outward.x-home.x,outward.y-home.y)-120)<1e-6);
   assert.ok(Math.abs(Math.cos(outward.axis-home.axis)+1)<.00001);
   assert.equal(tail.playerX,outward.playerX);
   assert.equal(tail.playerY,outward.playerY);
   assert.ok(Math.abs(outward.at-tail.at-4200)<1e-6);
   assert.ok(Math.abs(tail.axis-outward.axis)>1e-6)
  }
 }
});

test('Skew crossings follow the street centre and covered roads have no duplicate mouth',()=>{
 const r=railAxes[0],s=56000;
 const p=r.at(s);
 const tile={x:p.x-420,y:p.y-280,dy:0,lots:[]};
 const sample=()=>railProfile(r,[tile],s-1200,s+1200);
 const {underpasses}=sample();
 assert.equal(underpasses.length,2);
 for(const pass of underpasses){
  assert.ok(Math.abs(pass.t-s)<1);
  assert.ok(pass.reach>pass.half)
 }
 tile.place={bend:46};
 const turn=sample().underpasses.find(q=>q.vertical);
 assert.ok(Math.abs(turn.x-tile.x-roadCenter(tile,turn.y-tile.y))<1);
 tile.lots.push({u:420,v:330,w:300,use:'civic'});
 assert.equal(sample().underpasses.length,0);
 const b=r.at((r.bridges[0].start+r.bridges[0].end)/2);
 const elevated=railProfile(r,[{...tile,lots:[],x:b.x-420,y:b.y-280}],0,r.length);
 assert.equal(elevated.underpasses.length,0)
});

test('Street rendering queues individual coaches at their actual locations in both directions',()=>{
 const r=railAxes.find(a=>a.name==='G102'),at=3.5*24000;
 for(const from of [r.from,'return']){
  const direction=from===r.from?1:-1;
  const pose=trainPosition(r,from,direction===1?at/r.length:1-at/r.length,0,consist.pitch);
  const actors=[],renders=[];
  const c=new Proxy({orbit:Math.PI/4},{get:(obj,key)=>obj[key]??(()=>{})});
  followTrain(c,{...pose,focus:0,surface:[[at-1800,at+1800]]},(...args)=>renders.push(args),actors);
  assert.equal(renders.length,0);
  assert.equal(actors.length,4);
  for(const q of actors){
   assert.ok(q.long&&q.rx>0&&q.ry>0);
   assert.ok(Math.abs(Math.abs(r.project(q.x,q.y).cross)-60)<1);
   q.draw()
  }
  assert.equal(renders.length,4);
  assert.equal(renders.filter(v=>!v.at(-1).coach).length,1)
 }
});
