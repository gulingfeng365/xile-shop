/** Real native touch on existing ordinary street board button; actual surveyed bus apertures, isolated controlled reads. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops,blocker}=await import('../site/city2d-geometry.js');
const {streetBusAccess}=await import('../site/city2d-vehicles.js');
const {compilePhysicalBus,silverRightBus,silverRightRunAt}=await import('../site/city2d-physical-bus.js');
const {visibleStreetBusBoarding,roadVehicleFootprint}=await import('../site/city2d-traffic.js');
const {avenues,railClock}=await import('../site/city2d-corridors.js');
const {tramPose}=await import('../site/city2d-npc-street-mobility.js');
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function part(a,b,from=0){const i=city.indexOf(a,from),j=city.indexOf(b,i);assert(i>=0&&j>i);return city.slice(i,j)}
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus);assert(route);
const a=silverRightRunAt(.5,route),same=silverRightRunAt(100,route),next=silverRightRunAt(route.cycleMs+.5,route),door=streetBusAccess(a);
for(const q of [a,same,next]){
 const body={...roadVehicleFootprint(q),level:'surface',kind:'bus',route:q.route};
 assert(visibleStreetBusBoarding(q,q,door.curbX,door.curbY,{walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:[body]}),'real signed bus aperture must be independently boardable');
}
assert.equal(a.cycle,same.cycle);assert.notEqual(a.cycle,next.cycle);assert.equal(a.doorX,next.doorX);assert.equal(a.doorY,next.doorY);
const routeTram=avenues.find(q=>q.tram),station=routeTram.stops[0],tile=world.at(station.i*width,originY(station.j));
const tramRead=new Function('world','x','y','society','roadBodies','tramPose',part('function nearbyBoardableTram(){','function updateStreetTramRide(')+'return nearbyBoardableTram()');
const times=[800,900,6600],trams=times.map(t=>{
 const q=tramPose(tile,t,1);assert(q&&q.doors>=.6);
 const sample=tramRead(world,q.x,q.y+36,{trafficTime:()=>t},[{kind:'tram',c:1,x:q.x,y:q.y}],tramPose);
 assert(sample&&sample.dir===1);return {...sample,cycle:railClock(t,1).cycle}
});
assert.equal(trams[0].cycle,trams[1].cycle);assert.notEqual(trams[0].cycle,trams[2].cycle);assert.equal(trams[0].x,trams[2].x);assert.equal(trams[0].y,trams[2].y);
const tramTile={key:tile.key,avenue:{station:tile.avenue.station,stops:tile.avenue.stops}};
const fields=['x','y','route','vehicleId','cycle','arrivalPhase','atStop','nextStop','doorX','doorY','groundRevision','stopped'];
const buses=[a,same,next].map(q=>({...Object.fromEntries(fields.map(f=>[f,q[f]])),legal:true}));
const boardStart=city.indexOf('function syncStreetActions(){'),clickStart=city.indexOf('function installStreetActions(){',boardStart),end=city.indexOf('  const jack=nearbyCarjackTarget(visibleRoadScenes,x,y);',clickStart);
assert(end>clickStart);
const source=city.slice(boardStart,end)+' };\n}';
const nearby=part('function nearbyBoardableBus(){','function nearbyBoardableTram(){');
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>button{min-width:74px;min-height:48px;margin:24px;touch-action:manipulation}</style><div id=streetActions><button id=streetBoard>上车</button></div><div id=status></div><script>
const $=id=>document.getElementById(id),world63OwnerPlay=true,canvas={dataset:{}},rebuilt={},visibleRoadScenes=[];let x=${door.curbX},y=${door.curbY};
let inside=false,car=false,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,tramNow=null;
const indoor=()=>inside,nearbyBoardableTram=()=>tramNow,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,tell=s=>$('status').textContent=s;
const buses=${JSON.stringify(buses)},trams=${JSON.stringify(trams)},tramTile=${JSON.stringify(tramTile)},world={at:()=>tramTile},renderedBuses=new Map(),calls=[];const railClock=(t,dir)=>({cycle:trams.find(q=>q.departure===t&&q.dir===dir)?.cycle});
const silverTraffic=key=>renderedBuses.get(key),canEnterSilver=(bus,queue)=>!!bus&&bus.legal&&bus.route===queue.route&&bus.atStop===queue.from&&bus.nextStop===queue.to;
function enterSilverBus(){throw Error('legacy board not expected')}
function startReviewedSurfaceTransport(intent){const q=intent.mode==='tram'?tramNow:renderedBuses.get(intent.service);calls.push({...intent,cycle:q.cycle});return true}
function setCar(on){car=on;calls.push({mode:'private',on})}
${nearby}
${source}
installStreetActions();window.fixture={set(which,privateReady=false){renderedBuses.clear();privateDoor=privateReady;tramNow=null;x=${door.curbX};y=${door.curbY};if(which>=3){tramNow=trams[which-3];x=tramNow.x;y=tramNow.y+36}else if(which>=0){const b=buses[which];renderedBuses.set(b.route,b)}syncStreetActions()},state:()=>({calls:[...calls],hint:$('status').textContent,label:$('streetBoard').textContent,hidden:$('streetBoard').hidden})};
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,total=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 const set=(n,priv=false)=>p.evaluate(([n,priv])=>fixture.set(n,priv),[n,priv]),state=()=>p.evaluate(()=>fixture.state());
 const tests=[
 ['same actual run, later frame still boards once',0,false,1,false,1,'bus',a.cycle],
 ['next real cycle at same doorway must not substitute',0,false,2,false,0,null,null],
 ['previous lawful bus changed to another private board intent',0,false,-1,true,0,null,null],
 ['previous ordinary private board intent cannot switch to newly arrived bus',-1,true,0,false,0,null,null],
 ['same ordinary private door stays usable',-1,true,-1,true,1,'private',null],
 ['same actual tram cycle refreshed still boards once',3,false,4,false,1,'tram',trams[0].cycle],
 ['next actual tram cycle at the same stop cannot substitute',3,false,5,false,0,null,null]
 ];
 for(const [name,first,firstPrivate,second,secondPrivate,count,mode,cycle] of tests){
  total++;try{
   errors.length=0;await p.goto('https://isolated.test/map');await set(first,firstPrivate);
   const c=await ctx.newCDPSession(p),box=await p.locator('#streetBoard').boundingBox();assert(box);
   const pt={x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2),id:1};
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});await p.waitForTimeout(80);
   await set(second,secondPrivate);await p.waitForTimeout(80);
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(120);
   const q=await state();assert.equal(q.calls.length,count,JSON.stringify(q.calls));if(count){assert.equal(q.calls[0].mode,mode);if(cycle!==null)assert.equal(q.calls[0].cycle,cycle)}else assert(q.hint,'invalidated ordinary intent should explain retry');
   assert.deepEqual(errors,[]);pass++;console.log('PASS',viewport.width,name)
  }catch(e){console.log('FAIL',viewport.width,name,String(e),errors.join(';'))}
 }
 // Native keyboard path also holds actual displayed transport intent.
 total++;try{await p.goto('https://isolated.test/map');await set(0);await p.locator('#streetBoard').focus();await p.keyboard.down(' ');await set(2);await p.keyboard.up(' ');await p.waitForTimeout(100);let q=await state();assert.equal(q.calls.length,0);assert(q.hint);pass++;console.log('PASS',viewport.width,'native keyboard cannot substitute later run')}catch(e){console.log('FAIL',viewport.width,'keyboard',String(e))}
 await ctx.close()
}
console.log('Actual signed aperture',a.route,a.atStop,a.nextStop,door.curbX,door.curbY,'cycles',a.cycle,next.cycle,'interval',route.cycleMs,'tram',tramTile.key,tramTile.avenue.station.name,'cycles',trams[0].cycle,trams[2].cycle,'Chromium',browser.version(),pass+'/'+total);await browser.close();if(pass!==total)process.exitCode=1;
