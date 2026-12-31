import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const F=JSON.parse(readFileSync(new URL('./city2d-r838-background-boundary-proof.json',import.meta.url),'utf8'));
const progress=s=>s.replaceAll('export ','');
const guide=progress(F.guide);
function world(candidate){
 const src=progress(candidate?F.progressAfter:F.progressBefore)+guide+(candidate?F.cityAfter:F.cityBefore)+(candidate?F.boardAfter:F.boardBefore);
 return new Function(`
 let now=1000,last=0,x=0,y=0,moved=0,callbacks=0,saves=0,rideTicks=0;
 const document={hidden:false},performance={now:()=>now};
 const scope='old',actor={scope,pending:false,rejected:false};
 const society={visualReturnScope:()=>actor.scope,visualReturnPending:()=>actor.pending,sessionRejected:()=>actor.rejected,live:()=>true,boardingIssue:()=>null};
 const visualScope=scope,visualReturn={locked:()=>actor.rejected},world63OwnerPlay=true,world={},mapEntryPainted=true;
 let autoTrip={state:'approach'},waypoint={transit:true,mode:'步行'},silverRide=null,car=false,cab=false,cycleRide=false,roadTrip=false,passage=false;
 let ruralTerrain=null,coastService=false,region=true;
 const indoor=()=>false,inDetention=()=>false,ruralRegionReady=()=>region;
 const ui={armory:{open:false},kitTools:{hidden:false},inventory:{open:false},streetPhoneDialog:{open:false},photo:{open:false}};
 const lookup=id=>ui[id];
 const paused=(p=false)=>ui.photo.open||(!p&&pocketModalOpen(lookup));
 const footRoutePaused=()=>paused(pocketFootRoute(lookup,waypoint));
 const autoNavKeepsMoving=()=>!!autoTrip||!!waypoint||!!silverRide;
 const timer={running:false},setInterval=()=>{timer.running=true;return 1},clearInterval=()=>timer.running=false;
 const bus={route:'line',atStop:'A',nextStop:'B'},busWait={route:'line',from:'A',to:'B'},renderedBuses=new Map([['line',bus]]);
 const arrivedAtTransitPlatform=()=>true,routeStop=n=>n,walkable=()=>true,roadBodies=[];
 const visibleStreetBusBoarding=(bus,rendered)=>rendered===bus;
 const transitGuide={tick:()=>callbacks++};
 const update=dt=>{if(!footRoutePaused()){moved+=dt;x+=dt*24}},
 updateAutoTrip=()=>callbacks++,updateSilverBus=()=>rideTicks++,updateMetro2=()=>callbacks++,updateCoastRide=()=>callbacks++,rememberStreetView=()=>saves++;
 const canvas={dataset:{}};
 `+src+`
 return {actor,ui,timer,hide(){document.hidden=true;syncAutoNavBackground()},show(){document.hidden=false;syncAutoNavBackground()},advance(ms){now+=ms;pumpAutoNavBackground()},skip(ms){now+=ms},board:()=>canEnterSilver(bus),paint:()=>renderedBuses.set('line',bus),replaceRoute:()=>{autoTrip={state:'approach'}},get progress(){return moved},get ticks(){return callbacks},get saved(){return saves},get rideTicks(){return rideTicks},setSeat(){silverRide={scope}},stop(){autoTrip=null;waypoint=null;silverRide=null},regionReady(v){ruralTerrain={};region=v}};
 `)()
}
test('R838 original actually steps the old actor and invokes transitions after scope change, candidate refuses',()=>{
 const old=world(false),fixed=world(true);
 for(const w of [old,fixed]){w.hide();w.actor.scope='new';w.advance(1000)}
 assert.ok(old.progress>.99);assert.ok(old.ticks>0);
 assert.equal(fixed.progress,0);assert.equal(fixed.ticks,0);assert.equal(fixed.saved,0);
 fixed.actor.scope='old';fixed.advance(1000);assert.equal(fixed.progress,0);
 fixed.advance(1000);assert.ok(Math.abs(fixed.progress-1)<1e-8)
});
test('normal pocket remains movable (actual R838 pocket allowlist), no overlay replay or route replacement',()=>{
 const w=world(true);w.ui.armory.open=true;w.hide();w.advance(500);
 assert.ok(Math.abs(w.progress-.5)<1e-8);
 w.ui.kitTools.hidden=true;w.advance(500);
 assert.ok(Math.abs(w.progress-.5)<1e-8);
 w.ui.kitTools.hidden=false;w.advance(2000);
 assert.ok(Math.abs(w.progress-.5)<1e-8);
 w.advance(250);assert.ok(Math.abs(w.progress-.75)<1e-8);
 w.replaceRoute();w.advance(1000);assert.ok(Math.abs(w.progress-.75)<1e-8)
});
test('unready scene and rejected session cannot replay; ordinary foreground return only once',()=>{
 const w=world(true);w.hide();w.advance(1000);w.actor.pending=true;w.advance(1000);
 w.actor.pending=false;w.advance(1000);assert.ok(Math.abs(w.progress-1)<1e-8);
 w.advance(500);w.skip(500);w.show();assert.ok(Math.abs(w.progress-2)<1e-8);
 w.show();assert.ok(Math.abs(w.progress-2)<1e-8);
 w.hide();w.actor.rejected=true;w.advance(2000);assert.ok(Math.abs(w.progress-2)<1e-8)
});
test('old foreground paint permits hidden boarding, new waits for current visible paint; accepted ride remains held',()=>{
 const old=world(false),fixed=world(true);old.hide();fixed.hide();
 assert.equal(old.board(),true);assert.equal(fixed.board(),false);
 fixed.paint();assert.equal(fixed.board(),false);
 fixed.show();assert.equal(fixed.board(),false);
 fixed.paint();assert.equal(fixed.board(),true);
 fixed.setSeat();fixed.hide();fixed.advance(1000);assert.equal(fixed.rideTicks,0);
 fixed.skip(500);fixed.show();assert.equal(fixed.rideTicks,1)
});
test('geometry unavailable, no route and fresh route cannot inherit the previous elapsed interval',()=>{
 const w=world(true);w.hide();w.regionReady(false);w.advance(2000);assert.equal(w.progress,0);
 w.regionReady(true);w.advance(2000);assert.equal(w.progress,0);w.advance(100);assert.ok(Math.abs(w.progress-.1)<1e-8);
 w.stop();w.advance(1000);assert.equal(w.timer.running,false)
});
