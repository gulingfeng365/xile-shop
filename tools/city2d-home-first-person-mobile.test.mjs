import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {rentalDoorAccess}=await import('../site/city2d-destination-search.js');
const {generate}=await import('../site/city2d-build-model.js');
const {homeInterior}=await import('../site/city2d-home-interior.js');
const {perspectiveView}=await import('../site/city2d-perspective.js');
const {rotate}=await import('../site/city2d-orbit.js');
const art=new Proxy({}, {get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>art})};
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function from(a,b){
 const start=app.indexOf(a),end=app.indexOf(b,start+1);
 assert.ok(start>=0&&end>start,a);return app.slice(start,end)
}
test('unit zero: independent touch rotation and joystick still reach and operate the original apartment door',()=>{
 const address=apartment(0),id=address.id,key=id+':1',scope='a'.repeat(64);
 const ordinary={exit:[420,490],stairs:[630,450],service:[420,250]};
 const view=homeInterior({unit:key,revision:1,plan:generate(key)},ordinary),room=view.stops;
 const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
 const entry=[7903393,8332908],tile=world.at(...entry);
 const captured=[],eye={getContext:()=>({}),setPointerCapture:n=>captured.push(['eye',n])};
 const perspective=perspectiveView(eye,{initial:0,canSee:()=>true});
 const stickEl={firstElementChild:{style:{}},getBoundingClientRect:()=>({left:12,top:580,width:102}),
  setPointerCapture:n=>captured.push(['stick',n])};
 const quick={},canvas={dataset:{floor:'1'}},messages=[];
 const ctx=createContext({x:420,y:444,dir:0,room,locationId:id,world63OwnerPlay:true,world63ScopedPlay:true,
  floor:1,canvas,officialHomeBuild:{room,view},rentalEntryFoot:{id,scope,point:entry},roomArt:{},mapEntryPainted:true,
  coastService:false,blocker,rotate,angle:()=>0,world,stickEl,quick,perspective,apartment,wards,
  street:tile.stops,rentalDoorAccess,pedestrianRoadPlace,down:new Set(),stick:[0,0],stickPointer:null,leverChoice:'',
  society:{sessionRejected:()=>false,tradeSnapshot:()=>({tick:5,me:{lease:{city:address.city,unit:0,until:30}}}),
   visualReturnScope:()=>scope},inStore:()=>false,inMetro:()=>false,inDetention:()=>false,
  $:key=>key==='incident'?{hidden:true,dataset:{}}:null,paused:()=>false,rememberStreetView(){},
  syncOfficialEyeHome(){},destinations(){},tell:message=>messages.push(message),companyList:[]});
 world.syncFronts=()=>{};
 const exec=s=>runInContext(s,ctx);
 exec(`const here=()=>locationId;
 const indoor=()=>locationId!=='street';
 const roomKey=()=>locationId+':'+floor;
 const pois=()=>room,local=()=>room;
 let taps=0;
 `+from('function walkable(x,y,i=+indoor()){','const pois=')+from('const near=()=>','function target()')+
 from('function officialRentalExit(){','function sameOfficialHome(binding)')+
 from('function steer(a,b,manual=false){','let walkingMarch=')+
 from('function leverInput(v){','// Follow the resident')+from('quick.onclick=()=>{','function pad(){')+
 'function interact(){taps++;const k=near(); if(k!==\'exit\')return; release();\n'+
 from("  else if(k==='exit'){\n   const origin=officialRentalExit();",'\n  else if(residents[k])').replace('  else if','  if')+'}');
 const touch=(pointerId,clientX,clientY)=>({pointerId,clientX,clientY,pointerType:'touch'});
 eye.onpointerdown(touch(1,60,200));
 stickEl.onpointerdown(touch(2,63,586));
 eye.onpointerdown(touch(3,160,200));eye.onpointermove(touch(3,280,200));
 assert.equal(perspective.heading(),0,'second eye pointer must not steal the turn');
 eye.onpointermove(touch(1,60+Math.PI/(2*.007),200));
 assert.ok(Math.abs(perspective.heading()-Math.PI/2)<1e-10);
 assert.deepEqual(captured,[['eye',1],['stick',2]]);
 const projection=from('  const pitch=angle()&&!flatTrainCabin()', '  if(cab){');
 exec('const flatTrainCabin=()=>false;const [inputX,inputY]=stick;'+projection+
  'for(let step=0;step<8;step++)steer(a*4,b*4,true)');
 assert.equal(exec('near()'),'exit');
 assert.ok(Math.abs(ctx.x-420)<1e-7&&ctx.y>470,'upward stick walks forward in the rotated view');
 stickEl.onpointercancel(touch(2,63,586));
 eye.onlostpointercapture(touch(1,60,200));eye.onpointermove(touch(1,60,200));
 assert.ok(Math.abs(perspective.heading()-Math.PI/2)<1e-10,'released eye input no longer rotates');
 quick.onclick();
 assert.equal(exec('taps'),1);
 assert.deepEqual([ctx.x,ctx.y],entry);
 assert.equal(ctx.locationId,'street');assert.equal(ctx.officialHomeBuild,null);
 assert.equal(canvas.dataset.floor,undefined);
 assert.equal(blocker('street',ctx.x,ctx.y,world,true),undefined);
 assert.deepEqual(messages,['已回到公寓门前。']);
});

test('official control requires native fullscreen and the confirmed one-floor lease, then closes on leaving',()=>{
 const room={},attrs=new Set();
 let closed=0;
 const worldViewport={hasAttribute:k=>attrs.has(k),toggleAttribute:(k,v)=>v?attrs.add(k):attrs.delete(k)};
 const document={fullscreenElement:null};
 const ctx=createContext({world63OwnerPlay:true,worldViewport,document,
  mapPresentation:{native:()=>false},officialHomeBuild:{room,binding:{}},perspective:null,room,floor:1,
  indoor:()=>true,sameOfficialHome:()=>true,closePerspective(){closed++;ctx.perspective=null}});
 const run=s=>runInContext(s,ctx);
 run(from('const realEyeFullscreen=()=>','function closePerspective(){'));
 const sync=()=>{run('syncOfficialEyeHome()');return attrs.has('data-home-eye')};
 assert.equal(sync(),false,'immersive page fallback is not fullscreen');
 document.fullscreenElement={};assert.equal(sync(),false,'unexpected fullscreen element');
 ctx.mapPresentation={native:()=>true};assert.equal(sync(),true,'phone native fullscreen');
 ctx.floor=2;assert.equal(sync(),false);
 ctx.floor=1;ctx.sameOfficialHome=()=>false;assert.equal(sync(),false);
 ctx.sameOfficialHome=()=>true;ctx.room={};assert.equal(sync(),false);
 ctx.room=room;assert.equal(sync(),true);
 ctx.perspective={};ctx.indoor=()=>false;assert.equal(sync(),false);
 assert.equal(closed,1);
 const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
 assert.match(css,/body\[data-world63-owner-play\] \.world\[data-home-eye\]:is\(\[data-view-tools-open\],\.eye-level\) #eyeToggle\{\s*display:block!important/);
 assert.match(css,/#eyeView:not\(\[hidden\]\)\{display:block;z-index:1/);
 assert.match(css,/\.world #stick\{position:absolute;z-index:3/);
 assert.match(css,/#thumb:not\(\[hidden\]\)\{[^}]+z-index:3/);
});
