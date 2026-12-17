import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {canBoardTransitLeg,transfersAtArrival,transitPlatformKind,itinerary} from '../site/city2d-transit.js';

const origin={name:'银杏路'},target='大学路';
test('every published mode requires the exact named station and its mode checkpoint',()=>{
 let reached=false;
 for(const mode of ['公交','大巴','城际','有轨电车','地铁','高铁','航空','渡轮']){
  const leg={line:{mode},from:origin.name,to:target};
  const at=(station,asked)=>{assert.equal(station,origin);assert.equal(asked,mode);return reached};
  assert.ok(transitPlatformKind(mode));
  reached=false;
  assert.equal(canBoardTransitLeg(leg,origin,at),false,mode);
  assert.equal(canBoardTransitLeg(leg,origin,at,false),true,'legacy is not changed');
  reached=true;
  assert.equal(canBoardTransitLeg(leg,origin,at),true,mode);
  assert.equal(canBoardTransitLeg(leg,{name:'另一站'},()=>true),false,mode);
  assert.equal(canBoardTransitLeg(leg,null,()=>true),false,mode);
 }
 assert.equal(canBoardTransitLeg({from:'当前位置',line:{mode:'公交'}},origin,()=>true),false);
 assert.equal(canBoardTransitLeg({from:origin.name,line:{mode:'未知'}},origin,()=>true),false);
});

test('through riders may stay on the same service; line changes cannot ride through',()=>{
 const same={mode:'公交',name:'银杏 1 路'};
 const a={from:origin.name,to:target,line:same};
 assert.equal(transfersAtArrival(a,{from:target,to:'湖畔公园',line:same}),false);
 assert.equal(transfersAtArrival(a,{from:target,to:'湖畔公园',line:{...same}}),true);
 assert.equal(transfersAtArrival(a,{from:'另一站',to:'湖畔公园',line:same}),true);
 assert.equal(transfersAtArrival(a,undefined),false);
 assert.equal(itinerary(origin.name,target)[0].from,origin.name);
});

test('built official entry connects the route plan, shuttles and booking to physical gates',()=>{
 const builder=fileURLToPath(new URL('../tools/build-city2d-worker.py',import.meta.url));
 const raw=execFileSync('python',[builder,'--world63-owner-rollout'],{encoding:'utf8',maxBuffer:5000000});
 const assets=JSON.parse(raw.split('\n',1)[0].slice('const files = '.length,-1));
 const get=name=>gunzipSync(Buffer.from(assets[name],'base64')).toString();
 const map=get('/city2d.js'),transit=get('/city2d-transit.js');
 assert.match(map,/enforcePlatforms:world63OwnerPlay/);
 assert.match(map,/here\(\)===id&&near\(\)===checkpoint/);
 assert.match(map,/Math.hypot\(x-u,y-v\)<29/);
 assert.match(map,/clock:\(\)=>world63OwnerPlay\?society\?\.trafficTime\(\)\?\?null:transportTime\(\)/);
 assert.match(transit,/if\(trip\|\|!confirmed\.length\|\|!boardFromHere\(\)\)return false/);
 assert.match(transit,/\(!through&&!resumed&&\(!departureReady\(\)\|\|!atBoardingPoint\(leg\)\)\)/);
 assert.match(transit,/enforcePlatforms\?nearest\(x,y\):null/);
 assert.match(transit,/enforcePlatforms&&transfersAtArrival\(leg,trip\[0\]\)/);
});
