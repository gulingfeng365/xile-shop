import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {journeyGuide,walkingOverlaySuspends,pocketModalOpen} from '../site/city2d-journey-guide.js';

const client=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const guideSrc=readFileSync(new URL('../site/city2d-journey-guide.js',import.meta.url),'utf8');
const pause=client.match(/^const paused=[^\n]+/m)?.[0];
const foot=client.match(/^function footRoutePaused\([\s\S]*?^}/m)?.[0];
assert.ok(pause&&foot);
const legacyGuide=Function(guideSrc.slice(guideSrc.indexOf('const walkingOverlayIds'),guideSrc.indexOf('// Long travel never'))
 .replaceAll('export ','').replace(",'travel'","")+';return walkingOverlaySuspends')();

function run(id,suspends=walkingOverlaySuspends){
 const dialogs={},$=key=>dialogs[key]??(dialogs[key]={open:false,hidden:true});
 const gamePause=Function('$','pocketModalOpen', `
  const world63OwnerPlay=true,mapEntryPainted=true,waypoint={transit:true,mode:'步行'};
  const society=null,passage=null,car=null,cab=null,cycleRide=null,bridgeRide=null,silverRide=null,coastRide=null,roadTrip=null,worksDialog=null,talk=null;
  const growth={open:false},modal={open:false},indoor=()=>false,manualLakeFooting=()=>false,inDetention=()=>false;
  ${pause}
  ${foot}
  return footRoutePaused
 `)($,pocketModalOpen);
 const pos=[7843625,8346762],target={x:7843720,y:8347480}; // 银杏路已勘站位 → 原耽银行真入口
 const path=[[pos[0],pos[1]+24],[target.x,target.y]],states=[];
 let attached=null;
 const move=()=>{
  if(attached&&!gamePause())pos[1]++;
 };
 const guide=journeyGuide({suspended:()=>suspends($,false),atPlatform:()=>false,canWalk:()=>!gamePause(),currentPosition:()=>pos,
  startWalk:()=>(attached=path),continueWalk:()=>path,walkActive:p=>p===attached,stopWalk:()=>{attached=null},
  setMarker(){},clearMarker(){},publish:q=>states.push(q?.state)});
 guide.start({name:'原耽银行',point:target},'步行',target,{retryObstructions:true});
 $(id).open=true;guide.tick();move();
 const yIn=pos[1];
 $(id).open=false;guide.tick();move();
 return {states,walking:attached===path,during:yIn-8346762,after:pos[1]-yIn};
}

test('opening Finder pauses the physical route but closing resumes its original path',()=>{
 assert.deepEqual(run('travel',legacyGuide),{states:['walking','directions'],walking:false,during:0,after:0});
 assert.deepEqual(run('travel'),{states:['walking'],walking:true,during:0,after:1});
});

test('backpack and phone still allow an already-owned walking path to move',()=>{
 for(const id of ['inventory','streetPhoneDialog'])
  assert.deepEqual(run(id),{states:['walking'],walking:true,during:1,after:1});
});

test('this UI gate stays separate from selecting a replacement and ticking an existing bus seat',()=>{
 assert.match(client,/if\(walkingSheetOpen\(\)&&\(\['approach','last','resume-connector'\]/);
 assert.match(client,/updateAutoTrip\(\);updateSilverBus\(\);updateMetro2\(\)/);
 assert.match(client,/\$\('travel'\)\.close\(\);if\(autoTrip\)cancelAutoTrip\(\);transitGuide\?\.cancel\(\);/);
});
