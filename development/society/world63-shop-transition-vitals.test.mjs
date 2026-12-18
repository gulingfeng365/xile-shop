// Archival diagnostic: the R135/R136 release diffs do not change this door or HUD wiring.
// A fixed ordinary character's numbers are fixture inputs. No browser access or production action.
// Only visual, ordinary game role, no injury or asset action. Runs the old
// silver-ginkgo door and the actual regular HUD section of the frame.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sceneCondition} from './player-scene-condition.mjs';

process.env.CITY_NATIONAL='1';
const [{bindSceneCondition},{streetStops,shelves},{region,simulate},{expand}]=await Promise.all([
 import('../../site/city2d-scene-condition.js'),import('../../site/city2d-geometry.js'),
 import('../../site/city2d-region.js'),import('../../site/city2d-roam.js')
]);
const read=path=>readFileSync(new URL('../../site/'+path,import.meta.url),'utf8');
const source=read('city2d.js'),html=read('open-world.html');
const cut=(a,b)=>{
 assert.equal(source.split(a).length,2,a);const i=source.indexOf(a),j=source.indexOf(b,i+a.length);
 assert.ok(j>i,b);return source.slice(i,j)
};
const typicalFrame=cut('  if(exterior()&&manual)passage.view(true);','  const footing=manualLakeFooting()');
const changeRoom=cut('function interact(preferStall=false){',"\n$('action').onclick=interact;");
const rentalExit=cut('function officialRentalExit(){','\nfunction sameOfficialHome(');
const store=cut('const street={...coreStops};','\nconst npc=shopStaff');
const near=cut('const near=()=>officialHomeBuild','\nfunction target(');
const frameBinding=source.split('\n').find(l=>l.includes('const updateSceneCondition=bindSceneCondition('));
const panelHtml=html.match(/<section hidden id="world63Condition"[\s\S]*?<\/section>/)?.[0];
assert.ok(panelHtml);
const seeds=[...panelHtml.matchAll(/<label hidden>[^<]*<meter data-vital="([^"]+)" min="0" max="(\d+)"/g)].map(x=>[x[1],+x[2]]);
assert.deepEqual(seeds.map(x=>x[0]),['health','shield','protection']);
function mount(){
 const meters=seeds.map(([key,max])=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {count,parentElement,max,value:0,dataset:{vital:key}}
 });
 const injury={textContent:'',hidden:true},panel={hidden:true,querySelectorAll:()=>meters,querySelector:()=>injury};
 const markers=new Map(),$=id=>{
  if(id==='world63Condition')return panel;
  if(!markers.has(id))markers.set(id,{dataset:{},textContent:'',hidden:false,disabled:false});
  return markers.get(id)
 };
 const world=expand(region(simulate(12)),12,()=>{}),door=streetStops.shop;
 world.at(door[0],door[1]).stops={...streetStops};
 assert.ok(!world.venues.has('shop'));
 const run=new Function('env',
  `const {$,world,bindSceneCondition,coreStops,shelves}=env;
 const clerk={name:'乔粒'};
 let [x,y]=coreStops.shop,locationId='street',floor=1,roomArt=null,room=null,offered=null;
 let officialHomeBuild=null,rentalEntryFoot=null,path=[],last=0,phase=0,previousStreetMovement=false,stride;
 let wasMoving,exerting,sprintedThisFrame,frameSprintSeconds,footPaceThisFrame;
 let bridgeRide=null,stickPointer=null,walkingMarch=0,shoreAssist=null,cab=null,car=null,cycleRide=null;
 const air=-10000,down=new Set(),manual=false,trainRide=null,passage=null,companyList=[];
 const world63OwnerPlay=true,coastService=false,nearbyPerson=null,silverRide=null,coastRide=null;
 const locNames={},guideLines={},canvas={dataset:{}},messages=[],entered=[];
 const tell=m=>messages.push(m),refresh=()=>{},clearInput=()=>{},destinations=()=>entered.push(locationId);
 const indoor=()=>locationId!=='street',inStore=()=>locationId==='shop',here=()=>locationId;
 const inMetro=()=>locationId.startsWith('metro-'),inDetention=()=>locationId.startsWith('detention-');
 const paused=()=>false,footRoutePaused=()=>false,nearbyAssembly=()=>null,marketHere=()=>null;
 const helper={deliver:()=>false},silverPlatformInteraction=()=>null,finishJob=()=>false,showFreightPickupCounter=()=>false;
 const exterior=()=>trainRide&&!canvas.dataset.cabin,updateDetention=()=>{},updateWalk=()=>{},rememberStreetView=()=>{};
 const society={tradeSnapshot:()=>offered,sceneTime:()=>1700000000000,exert:()=>null,sessionRejected:()=>false};
 const updateDesk=()=>{},pad=()=>{},queueMainFrame=()=>{},update=()=>{throw Error('no walking step was requested')};
 `+frameBinding+'\n'+store+
 `const pois=()=>inStore()?store:indoor()?room:street;
 const local=()=>indoor()?pois():world.at(x,y).stops;
 `+near+'\n'+rentalExit+'\n'+changeRoom+
 `\n$('action').onclick=interact;
 function frame(t){`+typicalFrame+` }
 return {scene:()=>locationId,foot:()=>[x,y],set:frame=>{offered=frame},draw:frame,
  door:()=>$('action').onclick({currentTarget:$('action')}),entered,messages};
 `)({$,world,bindSceneCondition,coreStops:streetStops,shelves});
 return {...run,meters,panel,status:()=>Object.fromEntries(meters.filter(m=>!m.parentElement.hidden).map(m=>[m.dataset.vital,m.count.textContent]))}
}
const at=1700000000000,role={cid:'fixture-same-room-role',generation:2,fitness:50};
const projected=(health,natural)=>({me:{cid:role.cid,generation:role.generation,sceneCondition:sceneCondition({...role,health,vitals:{natural}},at)}});
test('actual shop doorway and stationary indoor HUD keep current ordinary health/zero shield distinct from unknown',()=>{
 const world=mount(),first=projected(89,26);
 assert.deepEqual(world.foot(),streetStops.shop.slice(0,2));assert.equal(world.scene(),'street');
 world.set(first);world.draw(100);
 assert.deepEqual(world.status(),{health:'89/100',shield:'26/30'});
 world.door();world.draw(116);
 assert.equal(world.scene(),'shop');assert.deepEqual(world.foot(),[420,490]);
 assert.deepEqual(world.status(),{health:'89/100',shield:'26/30'});
 const zero=projected(90,0);assert.equal(zero.me.cid,first.me.cid);
 world.set(zero);world.draw(132);
 assert.deepEqual(world.status(),{health:'90/100',shield:'0/30'});
 assert.deepEqual(world.foot(),[420,490]);
 const unknown=projected(90,-1);
 world.set(unknown);world.draw(148);
 assert.deepEqual(world.status(),{health:'90/100'},'bad shield value is unknown, not zero or prior 26');
 assert.equal(world.panel.hidden,false);assert.equal(world.meters[1].count.textContent,'');
 world.door();world.draw(164);
 assert.equal(world.scene(),'street');assert.deepEqual(world.foot(),streetStops.shop.slice(0,2));
 assert.deepEqual(world.status(),{health:'90/100'});
 world.set(projected(91,23));world.draw(180);
 assert.deepEqual(world.status(),{health:'91/100',shield:'23/30'});
 assert.deepEqual(world.entered,['shop','street'])
});
