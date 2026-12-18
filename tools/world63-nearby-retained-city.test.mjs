// CITY_NATIONAL=1 node tools/world63-nearby-retained-city.test.mjs BASELINE_CITY2D_JS
// Input: actual R136 authored map source or exact served source extracted read-only.
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const raw=readFileSync(process.argv[2],'utf8');
const candidate=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const authority=candidate.match(/function resumeStreetView\(\)\{[\s\S]*?(?=\n\/\/ Capture the latest physics position)/)?.[0];
const helper=candidate.match(/function nearbyFinderPosition\(\)\{[\s\S]*?(?=\nfunction openDestinationFinder)/)?.[0];
if(!helper||!authority)throw Error('Candidate Finder helper missing');

const {region,simulate,width,originY,column,row}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {nearestSeat}=await import('../site/city2d-nation.js');
const {cityNames}=await import('../site/city2d-cities.js');
const {createWorldSceneClock}=await import('../site/city2d-world-calendar.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {destinationSurveyCells,nearbyDestinations,usableDestination,destinationDistanceLabel}=await import('../site/city2d-destination-search.js');
const {metresFor}=await import('../site/city2d-grid.js');
const {blocker}=await import('../site/city2d-geometry.js');
const begin=(reg,q)=>reg.get(q)?.[0];
const assert=(c,m)=>{if(!c)throw Error(m)};
function run(raw,helperSource,authoritySource){
 const world=expand(region(simulate(0)),0,()=>{});
 const points={0:[7844099,8347480],1:[8931076,7698920]};
 for(const [city,p] of Object.entries(points)){
  assert(nearestSeat(...p)===+city,'actual same map city');
  assert(!blocker('street',...p,world,true)&&pedestrianRoadPlace(world.at(...p),...p)!=='road','use existing legal footpoints');
 }
 const clock=createWorldSceneClock(),worldMs=Date.UTC(1995,0,1,8),t1=1000,t2=3601000,t3=7201000;
 assert(clock.observe({worldMs,protocol:'world63-dual-phase-v1',motionMs:9000,revision:1,paused:false,rate:1.5},null,t1),'authority accepts current clock protocol');
 assert(clock.worldMs(t2)-clock.worldMs(t1)===5400000&&clock.worldMs(t3)-clock.worldMs(t2)===5400000,'x1.5 clock progresses between street-footpoint snapshots');
 const read=raw.match(/function finderReadOrigin\([\s\S]*?(?=\nconst mapDistanceTo)/)?.[0];
 const index=raw.match(/const destinationTile=[\s\S]*?(?=\nfunction destinationEntries)/)?.[0];
 const old=raw.match(/const worldPoint=finderWorldPoint\(\);[\s\S]*?(?=\n   const saved=)/)?.[0];
 assert(read&&index&&old,'R136 old snapshot source');
 const deps={world,cityNames,nearestSeat,width,originY,column,row,destinationSurveyCells,nearbyDestinations,usableDestination,destinationDistanceLabel,
 metresFor,walkable:(x,y)=>!blocker('street',x,y,world,true),points};
 const exercise=Function('q','AbortController','setTimeout','clearTimeout',[
 "const {world,cityNames,nearestSeat,width,originY,column,row,destinationSurveyCells,nearbyDestinations,usableDestination,destinationDistanceLabel,metresFor,walkable,points}=q;",
 "let [x,y]=points[0],passage=false,trainRide=false,coastRide=false,silverRide=false,bridgeRide=false,cab=false,roadTrip=false,autoTrip=null,roomNow=false,who=null,scopeGone=false,mapEntryPainted=false,locked=false;let visualScope=null,lastSafeStreet=null;const stableStreetView=()=>false,visualReturn={locked:()=>locked,observe:()=>null};",
 "const indoor=()=>roomNow,here=()=>roomNow?'room-1':'street',street={'room-1':points[0]},society={sessionRejected:()=>scopeGone,visualReturnScope:()=>who,tradeSnapshot:()=>null};",
 "const silverService={services:()=>[]},transportStops=new Map(),transitPlatformPoint=()=>null,indoorFinderReadOnly=()=>roomNow;",
 "let rendered=0,write=0;const actions=[];const selectFormalDestination=(n,p)=>actions.push([n,p]);",
 "class E {constructor(){this.children=[];this.dataset={};this.listen=new Map();this.textContent='';this.isConnected=true;this.open=true;this.value='';}addEventListener(k,h,o){this.listen.set(k,[...(this.listen.get(k)??[]),[h,o?.signal]]);} dispatch(k,e={}){for(const [h,s] of this.listen.get(k)??[])if(!s?.aborted)h(e);} contains(n){return n===this||this.children.includes(n);} append(x){this.children.push(x);} replaceChildren(){this.children=[];rendered++;} get childElementCount(){return this.children.length;}focus(){document.activeElement=this;}setAttribute(k,v){this[k]=v;}}",
 "const document=new E(),dialog=new E(),shortcuts=new E(),input=new E();document.createElement=()=>new E();const tripIntro=new E();",
 "const $=q=>({travel:dialog,findMapDestination:input,tripIntro})[q];const button=(n,h)=>{const b=new E();b.textContent=n;b.onclick=h;return b};",
 "let refreshNearbyFinder=null,disposeNearbyFinder=null;",read,index,helperSource,authoritySource,"function oldNearby(){",old,"}",
 "const labels=()=>shortcuts.children.map(q=>q.textContent), check=(a,m)=>{if(!a)throw Error(m)};",
 "oldNearby();const oldA=labels();[x,y]=points[1];check(labels().join('|')===oldA.join('|'),'old open dialog retains city A');shortcuts.replaceChildren();oldNearby();const oldB=labels();check(oldB.join('|')!==oldA.join('|'),'old reopening already uses city B');[x,y]=points[0];",
 "mountNearbyFinder(shortcuts);check(!shortcuts.children[0].dataset.destination,'before admitted map, no location list');",
 "mapEntryPainted=true;mountNearbyFinder(shortcuts);const preview=shortcuts.children[0],beforeSync=rendered,initial=labels();check(preview.dataset.destination&&preview['aria-disabled']==='true','existing painted map static first open');preview.onclick();check(!actions.length,'static cannot navigate');",
 "[x,y]=points[1];refreshNearbyFinder();check(rendered===beforeSync+1&&!shortcuts.children[0].dataset.destination&&labels()[0].includes('尚未核对当前位置'),'pending scope hides prior city without querying new feet');",
 "[x,y]=points[0];who='fixture-a';resumeStreetView();check(rendered===beforeSync+2&&shortcuts.children[0]['aria-disabled']!=='true','authority upgrades the static list');",
 "who=null;scopeGone=true;mountNearbyFinder(shortcuts);check(!shortcuts.children[0].dataset.destination,'rejected no position fallback');scopeGone=false;who='fixture-a';mountNearbyFinder(shortcuts);locked=true;resumeStreetView();check(!shortcuts.children[0].dataset.destination,'other role lock removes visible stale rows');locked=false;who='fixture-a';",
 "mountNearbyFinder(shortcuts);const A=labels(),oldButton=shortcuts.children[0],r1=rendered;refreshNearbyFinder();check(rendered===r1,'same-position no render');",
 "input.value='保留原查询';[x,y]=points[1];refreshNearbyFinder();check(rendered===r1&&input.value==='保留原查询','input preserved');oldButton.onclick();check(!actions.length,'search stale button ignored');",
 "input.value='';refreshNearbyFinder();const B=labels();check(B.length&&A.join('|')!==B.join('|'),'actual cities must differ');const live=shortcuts.children[0];",
 "shortcuts.dispatch('pointerdown',{isPrimary:true,button:0,pointerId:8,target:{closest:()=>true}});[x,y]=points[0];refreshNearbyFinder();check(labels().join('|')===B.join('|'),'pointer row preserved');live.onclick();check(!actions.length,'old city pointer cannot navigate');document.dispatch('pointercancel',{pointerId:8});",
 "q.flush();check(labels().join('|')===A.join('|'),'A-B-A re-scoped');const atA=rendered;passage=true;[x,y]=[420,490];refreshNearbyFinder();check(shortcuts.children[0].dataset.destination===undefined,'cabin local coords ignored');",
 "passage=false;[x,y]=points[1];refreshNearbyFinder();check(labels().join('|')===B.join('|'),'landed at actual city B');",
 "const scopeRefresh=rendered;who='fixture-b';refreshNearbyFinder();check(rendered===scopeRefresh+1&&labels().join('|')===B.join('|'),'identity scope');",
 "return {A:A.slice(0,3),B:B.slice(0,3),coords:points,samePosition:true,query:true,pointerStale:true,cabin:true,roleRescope:true,earlyStatic:initial.slice(0,3),protectedCold:true,writes:write,actions:actions.length,oldSnapshot:[oldA.slice(0,3),oldB.slice(0,3)],oldProof:atA>r1};"
 ].join('\n'));
 let id=0,queue=new Map();const flush=()=>{for(const [n,f] of [...queue]){queue.delete(n);f()}};
 console.log(JSON.stringify(exercise({...deps,flush},globalThis.AbortController,(f)=>{const n=++id;queue.set(n,f);return n},n=>queue.delete(n))));
}

run(raw,helper,authority);
