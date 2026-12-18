import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const map=read('site/city2d.js'),traffic=read('site/city2d-traffic.js');
function part(text,start,end){
 const i=text.indexOf(start),j=text.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,'missing source section '+start);return text.slice(i,j);
}
const footprint=traffic.match(/^export function roadVehicleFootprint\(v\)\{[\s\S]*?^\}/m)?.[0];
assert.ok(footprint);
const cast=map.split('\n').find(line=>line.trim().startsWith('if(p.vehicle&&!tram)addRoadBody('));
assert.ok(cast);
const drawPeer=Function('p','tram','u','v','addRoadBody',cast);
const actual=[
 footprint,part(traffic,'const eps=1e-7;','// Nearby traffic keeps its lane and identity.'),
 part(map,'const keepRoadClear=createRoadClearance()','const moveAmbientTraffic='),
 part(map,'function localRoadBody(v){','function driverBody('),
 part(map,'function stopOnVehicleContact(body){','function manualLakeFooting('),
 'return {localRoadBody,roadVehicleContact,roadContactEpisodes,stopOnVehicleContact,bindPeerContactScope,readContact:()=>trafficContact,readDrive:()=>[throttle,yawRate,brakeUntil]};'
].join('\n').replace(/^export /gm,'');
const caption='与另一辆车接触，车辆已停下。请确认周围情况后再继续。';

function fixture(){
 const notices=[],localEvents=[],domEvents={},pageEvents={};
 let scope='fixture-role-a',stamp=0;
 const status={textContent:''};
 const document={hidden:false,addEventListener:(type,fn)=>{domEvents[type]=fn}};
 const bindings={
  models:{sedan:[24,9]},transitSize:{},inTunnel:()=>false,world:{at:()=>({})},
  document,addEventListener:(key,fn)=>{pageEvents[key]=fn},world63OwnerPlay:true,
  $:()=>status,society:{visualReturnScope:()=>scope},
  createRoadClearance:()=>{},
  tell:text=>{status.textContent=text;if(text)notices.push(text)},
  performance:{now:()=>stamp},canvas:{dispatchEvent:event=>localEvents.push(event)},
  CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail}},
  fetch:()=>assert.fail('unexpected network request')
 };
 const api=Function(...Object.keys(bindings),
  'let throttle=1,yawRate=1,brakeUntil=0,contactUntil=0,trafficContact=null,contactSequence=0;\n'+actual
 )(...Object.values(bindings));
 api.bindPeerContactScope();
 const peer=name=>{
  let value;
  drawPeer({alias:name,style:'sedan',angle:0,vehicle:true},false,100,0,
   projected=>{value=api.localRoadBody(projected)});
  return value
 };
 const player=api.localRoadBody({x:51,y:0,angle:0,style:'sedan'});
 const held=(name,at)=>{
  stamp=at;const other=peer(name);
  api.roadContactEpisodes.observe(player,[other]);
  const contact=api.roadVehicleContact([other],player,{...player,x:player.x+3});
  assert.equal(contact,other,'same real collision hull, not a HUD-only fake');
  api.stopOnVehicleContact(contact);
 };
 return {...api,held,notices,localEvents,status,peer,
  separate:name=>api.roadContactEpisodes.observe({...player,x:0},[peer(name)]),
  switchRole(){scope='fixture-role-b';api.bindPeerContactScope()},
  hide(){document.hidden=true;domEvents.visibilitychange();document.hidden=false;api.bindPeerContactScope()},
  pageHide(){pageEvents.pagehide();api.bindPeerContactScope()}
 }
}

test('one ongoing contact: redraws do not repeat the original game feedback or its local event',()=>{
 const f=fixture(),id='fixture-peer-handle';
 for(const at of [0,500,1100,1700,2300,5000])f.held(id,at);
 assert.deepEqual(f.notices,[caption]);
 assert.deepEqual(f.readDrive(),[0,0,5420],'every real touch still puts on the brakes');
 assert.equal(f.localEvents.length,1);
 assert.equal(f.localEvents[0].type,'xile:local-vehicle-contact');
 assert.deepEqual(Object.keys(f.localEvents[0].detail).sort(),['kind','severity']);
 assert.deepEqual(Object.keys(f.readContact()).sort(),['id','key','kind','route','until','x','y']);
 assert.ok(!JSON.stringify([f.localEvents,f.readContact(),f.notices]).includes(id));
});

test('a different car and a truly separate second contact are both real new notices',()=>{
 const f=fixture();
 f.held('peer-a',0);f.held('peer-b',100);
 f.separate('peer-a');f.held('peer-a',200);
 assert.deepEqual(f.notices,[caption,caption,caption]);
});

test('forget only nearby-car feedback on background, page cache, or role switch',()=>{
 const f=fixture();
 const existing={kind:'bus',route:'fixture-ordinary-bus'};
 assert.equal(f.roadContactEpisodes.enter(existing),true);
 f.held('peer-a',0);
 f.hide();assert.equal(f.status.textContent,'');assert.equal(f.readContact(),null);
 f.held('peer-a',100);
 f.pageHide();assert.equal(f.readContact(),null);
 f.held('peer-a',200);
 f.status.textContent='另一条地图提示';
 f.switchRole();assert.equal(f.status.textContent,'另一条地图提示');assert.equal(f.readContact(),null);
 f.held('peer-a',300);
 assert.equal(f.notices.length,4);
 assert.equal(f.roadContactEpisodes.enter(existing),false,'existing route continuity was not cleared');
 assert.match(map,/function frame\(t\)\{\s*if\(world63OwnerPlay\)bindPeerContactScope\(\)/);
});
