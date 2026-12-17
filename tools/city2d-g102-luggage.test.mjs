import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {g102LuggageRacks,g102Racks,g102RestApproach,isG102CabinLeg,isG102LuggagePoint} from '../site/city2d-g102-cabin.js';
import {atG102JourneyNeighbor,atG102RestSeat,transitCabinLocation} from '../site/city2d-rail-resume.js';
import {blocker} from '../site/city2d-geometry.js';
import {findFootPath} from '../site/city2d-journey-guide.js';

const directions=[['喜乐西站','松泽湖站'],['松泽湖站','喜乐西站']];
const line={name:'G102',mode:'高铁'};
const code=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const handler=code.slice(code.indexOf('function cabinLuggageHere(){'),code.indexOf('function interact('));
const noOp=()=>{};

test('both existing physical racks are walkable from the real boarding point and back to the live rest landmark in either direction',()=>{
 assert.equal(g102LuggageRacks.length,2);
 assert.ok(atG102RestSeat(...g102RestApproach));
 assert.equal(atG102JourneyNeighbor(...g102RestApproach),false);
 for(const [from,to] of directions){
  const room=transitCabinLocation(line.mode,line.name,from,to)+':1';
  const clear=(x,y)=>!blocker(room,x,y,{},true);
  for(const [index,rack] of g102LuggageRacks.entries()){
   const [x,y,w,h]=rack.box;
   assert.strictEqual(rack.box,g102Racks[index]);
   assert.ok(isG102LuggagePoint(rack.id));
   assert.equal(clear(x+w/2,y+h/2),false);
   for(const [start,end] of [[[420,402],rack.point],[rack.point,g102RestApproach]]){
    const path=findFootPath(start,end,{width:840,passable:clear,maxNodes:4000});
    assert.ok(path.length>3,from+' '+rack.id);
    assert.ok(path.every(p=>clear(...p)));
    assert.ok(Math.hypot(path.at(-1)[0]-end[0],path.at(-1)[1]-end[1])<12);
   }
  }
 }
});
test('near the corresponding in-cabin rack only, same ride, one real walking action; never claim items or charge',()=>{
 const [rack]=g102LuggageRacks,[from,to]=directions[0],leg={line,from,to,cabinRestAvailable:true},events=[];
 const modal={open:false,addEventListener:noOp,showModal(){modal.open=true;},close(){modal.open=false;}};
 const elements={title:{},visit:{},body:{},rides:{replaceChildren(){delete elements.rides.current},append(b){elements.rides.current=b;}}};
 const ctx=vm.createContext({world63OwnerPlay:true,passage:{leg,windowSide:()=>0},trainRide:{},
  exterior:()=>!ctx.canvas.dataset.cabin,canvas:{dataset:{cabin:'高铁'}},path:[],document:{hidden:false},
  paused:()=>false,walkable:()=>true,near:()=>ctx.id,id:'service',isG102CabinLeg,g102LuggageRacks,
  g102RestApproach,x:rack.point[0],y:rack.point[1],stop:noOp,clearInput:noOp,$:key=>elements[key],modal,
  button:(label,run)=>({label,run}),plan:(key,...point)=>{events.push({key,point});ctx.path=[point];},tell:noOp});
 vm.runInContext(handler,ctx);
 assert.equal(ctx.cabinLuggageHere(),null);
 assert.equal(ctx.showCabinLuggage(rack),false);

 ctx.id=rack.id;
 assert.equal(ctx.cabinLuggageHere(),rack);
 assert.equal(ctx.showCabinLuggage(rack),true);
 assert.equal(elements.title.textContent,rack.name);
 assert.match(elements.body.textContent,/不能领取/);
 assert.equal(elements.rides.current.label,'沿过道步行回小憩位');
 const option=elements.rides.current;

 ctx.canvas.dataset.cabin='';
 option.run();assert.equal(events.length,0);
 ctx.canvas.dataset.cabin='高铁';
 ctx.passage.windowSide=()=>1;
 option.run();assert.equal(events.length,0);
 ctx.passage.windowSide=()=>0;
 const original=ctx.passage;ctx.passage={leg};
 option.run();assert.equal(events.length,0);
 ctx.passage=original;
 ctx.document.hidden=true;
 option.run();assert.equal(events.length,0);
 ctx.document.hidden=false;
 option.run();
 assert.equal(modal.open,false);
 assert.deepEqual(events,[{key:'',point:g102RestApproach}]);
 ctx.path=[];leg.cabinRestAvailable=false;
 assert.equal(ctx.showCabinLuggage(rack),true);
 assert.equal(elements.rides.current,undefined);
 assert.doesNotMatch(handler,/compete\(|railLife\(|boardMetro|worldViewport|setWaypoint|\[x,y\]\s*=/);
});

test('the pre-existing local action can open the rack without adding a pinned tool or touching the travel clock',()=>{
 const board=code.slice(code.indexOf('function boardPassenger('),code.indexOf('function transitPlatformPoint('));
 assert.match(board,/world63OwnerPlay&&hasWindow\)for\(const rack of g102LuggageRacks\)/);
 assert.match(board,/room\[rack.id\]=\[\.\.\.rack.point,rack.name,'查看大件行李架',rack.box\]/);
 assert.match(board,/luggageDialog&&modal.open\)modal.close\(\)/);
 assert.match(code,/if\(rack\)\{showCabinLuggage\(rack\);return\}/);
 assert.match(code,/filter\(\(\[id\]\)=>!isG102LuggagePoint\(id\)\)/);
});
