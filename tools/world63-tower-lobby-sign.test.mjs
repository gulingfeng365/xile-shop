// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-tower-lobby-sign.test.mjs BASELINE_ART_JS
// Real generated doors and original indoor control dispatch. Canvas commands only.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const baseline=readFileSync(process.argv[2],'utf8');
async function loadArt(oldArt){
 const seen=new Map();
 function resolve(name){
  if(seen.has(name))return seen.get(name);
  const source=oldArt&&name==='site/city2d-art.js'?baseline:readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const m=new SourceTextModule(source,{identifier:name});
  seen.set(name,m);return m;
 }
 for(const path of ['site/city2d-art.js','site/city2d-roam.js']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){const name=spec.split('?')[0];return name.startsWith('/')?'site'+name:path.normalize(path.join(path.dirname(base),name));}
const run=(v,w,main)=>{
 const r=v("site/city2d-region.js"), world=v("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const geo=v("site/city2d-geometry.js"), tower=v("site/city2d-towers.js"), original=v("site/city2d-art.js"), next=w("site/city2d-art.js");
 const section=(start,end)=>main.slice(main.indexOf(start),main.indexOf(end,main.indexOf(start))); const stairs=section("function enterFloor(lot,n){","function changeCredit(n){");
 const elevator=section("function elevator(lot){","// Only the actual first-floor");
 const dispatcher=main.match(/else if\(k==='stairs'&&world\.venues\.get\(here\(\)\)\?\.tower\)elevator\(world\.venues\.get\(here\(\)\)\);\n *else if\(k==='stairs'\)enterFloor\(world\.venues\.get\(here\(\)\),floor\+1\);/)?.[0];if(!dispatcher)throw Error("runtime dispatch moved");
 const furniture=geo.furniture, id=(x)=>x;
 const floorA=Function("world","lot","services","furniture","floorLabel",`let room,officialHomeBuild,rentalEntryFoot,floor,x,y,locationId,lastPaint,roomArt;
   const canvas={dataset:{}}, locNames={},guideLines={},store={exit:[420,490,'出口','走出超市',[341,495,158,60]]},world63OwnerPlay=true, indoor=()=>false, sunnyMallFloor=()=>false,
   landmarks=[], society={live:()=>true}, destinations=()=>{},tell=()=>{},loadOfficialHomeBuild=()=>{}, lobby=()=>null;
   ${section("const shifts={","function elevator(lot){")}
   ${stairs}
   enterFloor(lot,1);return {room, floor, x,y};`);
 const liftA=Function("lot","floorLabel","room","world",`let floor=1; const state={},host={children:[],replaceChildren(){this.children=[]},append(i){this.children.push(i)}};
   const $=k=>k==='rides'?host:(state[k]??={}),modal={showModal(){state.open=true}},button=(name,click)=>({name,click}),clearInput=()=>{},here=()=>lot.plotId;
   let nextFloor=null;const enterFloor=(_,n)=>{nextFloor=n};
   ${elevator}
   const k='stairs';if(false){} ${dispatcher}
   return {state,buttons:host.children.map(q=>q.name),nextFloor};`);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const rows=[];
 for(const [doorId,x,y,floors] of [["road-965543420",7898717.5,8343682,17],["road-965793356",7896194,8345880,14],["road-966043292",7893666.5,8347856,null]]){
  const tile=world.at(x,y),lot=world.venues.get(doorId);
  if(!same(tile.stops[doorId].slice(0,2),[x,y])||geo.blocker('street',x,y,world,true)||lot.tower?.floors!==(floors??undefined))throw Error("not original access");
  const state=floorA(world,lot,r.services,furniture,tower.floorLabel);
  const reach=state.room.stairs.slice(0,2);
  if(!same(reach,[630,450])||geo.blocker(doorId+':1',...reach,world,true))throw Error("runtime stand blocked");
  const flow=liftA(lot,tower.floorLabel,state.room,world);
  if(floors?!(flow.state.open&&flow.buttons.length===floors&&flow.buttons[0].startsWith(floors+'F')&&flow.buttons.at(-1).startsWith('1F')):flow.nextFloor!==2)throw Error("wrong existing action");
  const paint=(m)=>{
   const label=[],rects=[];const c=new Proxy({},{get(o,k){if(k in o)return o[k];if(k==="fillText")return (...a)=>label.push(a);if(k==="roundRect")return (...a)=>rects.push(a);return ()=>{}}});
   const saved=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>c})};
   try{m.lobby(lot,state.room.service[2])}finally{globalThis.document=saved}
   return {label,rects};
  };
  const a=paint(original),b=paint(next);
  if(floors){
   const marked=a.label.findIndex(p=>p[0]==="2F ↑"),expect=a.label.map((p,i)=>i===marked?["电梯",634,502]:p);
   if(marked<0||!same(expect,b.label)||a.rects.length-b.rects.length!==4)throw Error("diff changed outside stair label");
  }else if(!same(a,b))throw Error("ordinary stairs changed");
  rows.push({doorId,lot:lot.name,point:[x,y],foot:reach,floors,from:a.label.slice(-2),to:b.label.slice(-2),runtime:floors?"opens floor selector "+flow.buttons.length:"opens floor "+flow.nextFloor});
 }
 return rows;
};
console.log(JSON.stringify(run(await loadArt(true),await loadArt(false),readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')),null,2));
