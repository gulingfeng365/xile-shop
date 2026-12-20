import test from 'node:test';
import assert from 'node:assert/strict';
import {walkingOverlaySuspends,pocketFootRoute,pocketModalOpen,journeyGuide} from '../site/city2d-journey-guide.js';
test('backpack or phone continue a walking route across a path-chunk boundary without canceling',()=>{
 const sheets=new Set(),lookup=id=>({open:sheets.has(id)}); let hidden=false,position=[0,0],token,finished=null;
 const views=[];
 const g=journeyGuide({atPlatform:()=>position[0]===120,canWalk:()=>!hidden,suspended:()=>walkingOverlaySuspends(lookup,hidden),
  currentPosition:()=>position,startWalk:()=>token=[[30,0]],continueWalk:()=>token=[[120,0]],walkActive:t=>token===t&&t.length>0,
  segmentEnded:t=>t===token&&t.length===0,stopWalk:()=>token=null,setMarker:()=>{},clearMarker:()=>{},
  publish:value=>views.push(value?.state)});
 g.start({name:'实际站点'},'步行',{x:120,y:0},{onArrival:()=>finished=[...position]});
 const first=token;
 sheets.add('inventory');assert.ok(pocketModalOpen(lookup));assert.equal(walkingOverlaySuspends(lookup,false),false);
 position=[30,0];first.length=0;g.tick();assert.notEqual(token,first);
 const second=token;
 hidden=true;g.tick();assert.equal(token,second);assert.equal(finished,null);
 hidden=false;sheets.delete('inventory');sheets.add('streetPhoneDialog');g.tick();
 assert.equal(token,second);assert.equal(views.at(-1),'walking');
 position=[120,0];g.tick();assert.deepEqual(finished,[120,0]);assert.equal(views.at(-1),'arrived');
 sheets.add('photo');assert.equal(walkingOverlaySuspends(lookup,false),true);
});
test('arriving at a non-walking boarding point while phone open defers any callback',()=>{
 let open=true,arrivals=0;
 const g=journeyGuide({atPlatform:()=>true,canWalk:()=>true,canDepart:()=>true,
  arrivalHeld:mode=>open&&mode!=='步行',currentPosition:()=>[1,1],startWalk:()=>null,
  setMarker:()=>{},clearMarker:()=>{},publish:()=>{}});
 g.start({name:'站台'},'公交',{x:1,y:1},{onArrival:()=>arrivals++});g.tick();
 assert.equal(arrivals,0);open=false;g.tick();assert.equal(arrivals,1);
});

test('only the unified pocket page continues an eligible guided walk',()=>{
 const sheets={armory:{open:true},kitTools:{hidden:false}},lookup=id=>sheets[id];
 const marker={transit:true,station:{name:'银杏路'},mode:'步行'};
 const suspended=()=>walkingOverlaySuspends(lookup,false,false,pocketFootRoute(lookup,marker));
 assert.equal(suspended(),false);
 sheets.kitTools.hidden=true;assert.equal(suspended(),true);
 delete sheets.kitTools;assert.equal(suspended(),true);
 sheets.kitTools={hidden:false};
 sheets.photo={open:true};assert.equal(suspended(),true);
 sheets.photo.open=false;
 assert.equal(walkingOverlaySuspends(lookup,true,false,true),true);
 assert.equal(pocketFootRoute(lookup,null),false);
 assert.equal(pocketFootRoute(lookup,{...marker,transit:false}),false);
 for(const mode of ['航空','普铁','高铁','有轨电车','渡轮'])assert.equal(pocketFootRoute(lookup,{...marker,mode}),false);
 assert.equal(pocketFootRoute(lookup,{mode:'公交',transit:true}),false);
});

test('guided bus and metro approach can change path chunks but cannot board with the unified pack open',()=>{
 for(const mode of ['公交','地铁']){
  const sheets={armory:{open:false},kitTools:{hidden:false}},lookup=id=>sheets[id];
  let marker,token,arrivals=0,position=[0,0];
  const guide=journeyGuide({atPlatform:()=>position[0]===120,
   canWalk:()=>!sheets.armory.open||pocketFootRoute(lookup,marker),
   suspended:()=>walkingOverlaySuspends(lookup,false,false,pocketFootRoute(lookup,marker)),
   arrivalHeld:m=>m!=='步行'&&pocketModalOpen(lookup),
   currentPosition:()=>position,startWalk:()=>token=[[30,0]],continueWalk:()=>token=[[120,0]],
   walkActive:t=>t===token&&t.length>0,segmentEnded:t=>t===token&&t.length===0,
   stopWalk:()=>token=null,setMarker:m=>marker=m,clearMarker:()=>marker=null,publish:()=>{}});
  guide.start({name:'银杏路'},mode,{x:120,y:0},{onArrival:()=>arrivals++});
  sheets.armory.open=true;
  const before=token;position=[30,0];token.length=0;guide.tick();
  assert.notEqual(token,before);assert.deepEqual(token,[[120,0]]);
  position=[120,0];guide.tick();assert.equal(arrivals,0);
  sheets.armory.open=false;guide.tick();guide.tick();assert.equal(arrivals,1);
 }
});
