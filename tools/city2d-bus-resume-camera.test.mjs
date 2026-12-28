import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const reveal=js.slice(js.indexOf('function revealStreetView(){'),js.indexOf('function frame(t){'));
const restore=js.slice(js.indexOf('function restorePersistedBusRide(){'),js.indexOf('const silverCurbWait='));
test('a restored ride keeps the default home scene covered until its first vehicle position',()=>{
 const ride={key:'campus-federal:02',to:'大学路东站'},note={},changes=[],messages=[];
 const ctx={ruralTerrain:null,tell:message=>messages.push(message),restoreHighwayJourney(){},performance:{now:()=>50},world:{},sessionStorage:{},society:{visualReturnScope:()=> 'a',trafficTime:()=>5},
  readBoardedRide:()=>({}),restoreBoardedRide:()=>ride,updateSilverBus:()=>{},silverRide:null,busHud:{},
  mapEntryPainted:false,visualReturn:null,$:id=>id==='world63LoadingText'?note:{setAttribute:k=>changes.push(k)},
  canvas:{dataset:{},parentElement:{removeAttribute:k=>changes.push(k)}},
  document:{body:{removeAttribute:k=>changes.push(k)}}};
 runInNewContext(restore+reveal+';restorePersistedBusRide();revealStreetView()',ctx);
 assert.equal(ctx.mapEntryPainted,false);
 assert.match(messages[0],/公交/);
 assert.deepEqual(changes,[]);
 assert.match(note.textContent,/公交/);
 const start=js.indexOf('if(bus){[x,y]=[bus.x,bus.y]');
 const end=js.indexOf('label(busNumber(silverRide.line)',start);
 assert.ok(start>0&&end>start);
 Object.assign(ctx,{cross:null,bus:{x:7,y:12},apricotLocal:{owns:()=>false},x:0,y:0});
 runInNewContext(js.slice(start,end)+';revealStreetView()',ctx);
 assert.equal(ctx.mapEntryPainted,true);
 assert.deepEqual([ctx.x,ctx.y],[7,12]);
 assert.deepEqual(changes,['hidden','aria-busy','data-world63-map-loading']);
});

test('slow or missing vehicle data cannot leave the entry overlay indefinitely',()=>{
 const ctx={ruralTerrain:null,restoreHighwayJourney(){},silverRide:{awaitingPoseUntil:10100},performance:{now:()=>10100},mapEntryPainted:false,
  visualReturn:null,$:()=>null,canvas:{parentElement:{removeAttribute(){}}},document:{body:{removeAttribute(){}}}};
 runInNewContext(reveal+';revealStreetView()',ctx);
 assert.equal(ctx.mapEntryPainted,true);
});
