// Real isolated browser execution of exact residential visual restore code.
// Map points/roles are synthetic; no official session, save or coordinate write.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8'),city=read('city2d.js'),housing=read('city2d-housing-return.js'),dest=read('city2d-destination-search.js'),calendar=read('city2d-world-calendar.js');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
const app=section(city,'function residentialRestoreRole(){','const coordStreet=');
const pose=section(city,'function currentPose(){','function savedRailArrivalPose');
const seed=section(city,'  if(world63OwnerPlay&&!indoor()){\n   rentalEntryFoot=null;','  officialHomeBuild=null;floor=n;');
const binding=section(city,'function officialHomeBinding(){','function officialRentalExit(){');
const resolver=section(housing,'export function restoreResidentialLot','// 私人布局').replace('export function','function');
const right=section(housing,'export function activeHousing(','// Only ordinary residential corridors').replace('export function activeHousing','function verifiedHousing')+'\n'+section(housing,'export function matchesHomeAddress(','// 与 home-market').replace('export function','function');
const access=section(dest,'export function rentalDoorAccess(','export function civicDestination(').replace('export function','function');
const clock=('const shiftMs=4*3600000;\n'+section(calendar,'export function readPublicClock','export function clockAnchorAccepted')+section(calendar,'export function homeLeaseTiming(','export function homeLeaseTimingText(')).replaceAll('export function','function');
const require=createRequire(import.meta.url),{chromium}=require('playwright');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const scope='a'.repeat(64),id='road-40',foreign='road-80',role={lease:{city:0,unit:0,until:40}};
const saved=(locationId=id,floor=1,streetX=100,streetY=100)=>({scene:'indoor',mode:'national-63',version:2,locationId,floor,x:420,y:490,streetX,streetY});
async function fixture(appCode,poseCode,{roleData=role,roleScope=scope,dataScope=scope,road=false,blocked=false,allBlocked=false,remoteBlocked=false}={}){
 const context=await browser.newContext(),page=await context.newPage();await page.setContent('<!doctype html><meta charset="utf-8"><button id="restore">刷新恢复</button><output id="report"></output>');
 await page.evaluate(({appCode,poseCode,seed,binding,resolver,right,access,clock,roleData,roleScope,dataScope,road,blocked,allBlocked,remoteBlocked,scope,id,foreign})=>{
  const lot={plotId:id,use:'residential',levels:4},lot2={plotId:foreign,use:'residential',levels:4},neighbor={plotId:'road-41',use:'retail',levels:2};
  const tile={key:10,lots:[lot,neighbor],stops:{[id]:[100,100],[neighbor.plotId]:[128,100]}},tile2={key:20,lots:[lot2],stops:{[foreign]:[1000,1000]}};
  const world={venues:new Map([[id,lot],[foreign,lot2],[neighbor.plotId,neighbor]]),at:(x,y)=>((x>=900&&y>=900)||x===2100)?tile2:tile};
  const blockCoords=k=>({i:k===10?1:2,j:0}),streetTop=()=>0;
  // Centers passed by map resolver are 1260 and 2100; use the actual tile ids.
  world.at=(x,y)=>x===1260&&y===280?tile:x===2100&&y===280?tile2:x>=900&&y>=900?tile2:tile;
  const utilities=new Function('blockCoords','streetTop','const finite=p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]);\n'+resolver+'\n'+right+'\n'+access+'\n'+clock+'\nreturn {restoreResidentialLot,verifiedHousing,matchesHomeAddress,rentalDoorAccess,homeLeaseTiming}')(blockCoords,streetTop);
  const data={me:roleData,visualReturnScope:dataScope,tick:30,paused:false,trafficClock:{worldMs:30*4*3600000,paused:false,rate:50}},ctx={...utilities,world63OwnerPlay:true,national:true,world,visualScope:scope,scope:roleScope,society:{live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>roleScope,tradeSnapshot:()=>data},
   stableStreetView:()=>ctx.locationId==='street',roomKey:()=>ctx.locationId+':'+ctx.floor,here:()=>ctx.locationId,indoor:()=>ctx.locationId!=='street',inStore:()=>false,inMetro:()=>false,inDetention:()=>false,apartment:u=>u===0?{id,city:0,i:1,j:0}:{id:foreign,city:1,i:2,j:0},wards:[{},{}],
   walkable:(u,v,level)=>level===0?!allBlocked&&!(remoteBlocked&&u>=900&&v>=900)&&!(blocked&&u===100&&v===100):true,pedestrianRoadPlace:(tile,u,v)=>road&&u===100&&v===100?'road':null,
   blockCoords,originY:streetTop,coreX:200,coreY:200,width:840,workplaceContinuity:{restore:()=>undefined},schools:[],workplacePost:()=>{},blocker:()=>false,byDoor:new Map(),builds:[],development:{},workplaceDoorApproach:()=>{},resumeOrdinaryRetail:()=>undefined,districtReturnLot:()=>null,
   x:200,y:200,locationId:'street',floor:1,room:{},officialHomeRead:null,roomArt:null,lastSafeStreet:null,rentalEntryFoot:null,officialHomeBuild:null,canvas:{dataset:{}},clearInput(){},path:[],nav:'',tell(){},visualChanged:false,lastPaint:'',ruralInterior:null,car:null,autoTrip:null,waypoint:null,
   coordStreet:(u,v)=>Number.isFinite(u)&&Number.isFinite(v),destinations(){},refresh(){},enterFloor(l,n){ctx.locationId=l.plotId;ctx.floor=n;ctx.x=420;ctx.y=490;ctx.room={l,n}}};
  const funcs=new Function('ctx','with(ctx){'+appCode+'\n'+poseCode+'\n'+binding+'\nreturn {applySavedPose,currentPose,officialHomeBinding}}')(ctx);
  const seedFoot=new Function('ctx','lot','with(ctx){'+seed+'}');
  window.fixture={ctx,run:p=>{const ok=funcs.applySavedPose(p);return {ok,location:ctx.locationId,floor:ctx.floor,point:[ctx.x,ctx.y],pose:funcs.currentPose(),privateBinding:funcs.officialHomeBinding()}},reset(){Object.assign(ctx,{locationId:'street',floor:1,x:200,y:200,lastSafeStreet:null,rentalEntryFoot:null,room:{}})},entry(){Object.assign(ctx,{x:100,y:100,locationId:'street',floor:1});ctx.near=()=>id;seedFoot(ctx,lot);return ctx.rentalEntryFoot}};
  document.querySelector('#restore').onclick=()=>{document.querySelector('#report').textContent=JSON.stringify(window.fixture.run(window.nextPose))};
 },{appCode,poseCode,seed,binding,resolver,right,access,clock,roleData,roleScope,dataScope,road,blocked,allBlocked,remoteBlocked,scope,id,foreign});
 const restore=async p=>{await page.evaluate(v=>{window.nextPose=v},p);await page.click('#restore');return JSON.parse(await page.locator('#report').innerText())};
 return {context,page,restore,reset:()=>page.evaluate(()=>window.fixture.reset()),entry:()=>page.evaluate(()=>window.fixture.entry()),close:()=>context.close()};
}
async function run(appCode,poseCode){
 const missing={...saved(),streetX:null,streetY:null};
 const checkOutside=v=>{assert.equal(v.ok,true);assert.equal(v.location,'street');assert.equal(v.floor,1);assert.deepEqual(v.point,[100,100]);assert.equal(v.privateBinding,null)};
 let f=await fixture(appCode,poseCode);let v=await f.restore(missing);checkOutside(v);await f.close();
 const lease4={lease:{city:0,unit:0,until:40,door:id,floor:4,room:'401',home:id+'#401'}};
 f=await fixture(appCode,poseCode,{roleData:lease4});v=await f.restore({...missing,floor:4});checkOutside(v);await f.close();
 const title4={homeTitle:{city:0,unit:0,serial:2,door:id,floor:4,room:'401',home:id+'#401'},homeRevision:2};
 f=await fixture(appCode,poseCode,{roleData:title4});v=await f.restore({...missing,floor:4});checkOutside(v);await f.close();
 for(const item of [
  {opts:{roleData:{}},p:missing},{opts:{roleData:{lease:{city:0,unit:0,until:30}}},p:missing},
  {opts:{roleData:{...title4,homeRevision:3}},p:{...missing,floor:4}},{opts:{dataScope:'b'.repeat(64)},p:missing},
  {opts:{},p:{...missing,locationId:foreign}},{opts:{},p:{...missing,floor:2}},
  {opts:{},p:{...missing,streetY:100}},{opts:{allBlocked:true},p:missing},
  {opts:{remoteBlocked:true},p:{...saved(),streetX:1000,streetY:1000}}
 ]){
  f=await fixture(appCode,poseCode,item.opts);v=await f.restore(item.p);assert.equal(v.ok,false);assert.equal(v.location,'street');assert.deepEqual(v.point,[200,200]);assert.equal(v.privateBinding,null);await f.close();
 }
 f=await fixture(appCode,poseCode);v=await f.restore({...saved(),streetX:1000,streetY:1000});assert.equal(v.location,'street');assert.deepEqual(v.point,[1000,1000]);await f.close();
 f=await fixture(appCode,poseCode,{road:true});v=await f.restore(saved());assert.equal(v.ok,true);assert.equal(v.location,'street');assert.notDeepEqual(v.point,[100,100]);assert(Math.hypot(v.point[0]-100,v.point[1]-100)<29);assert.equal(v.privateBinding,null);await f.close();
 f=await fixture(appCode,poseCode);v=await f.restore(saved());assert.equal(v.location,id);assert.equal(v.privateBinding.unit,id+':1');await f.close();
 console.log(JSON.stringify({pass:true,realChromium:true,oldMissingFootSameDoorExterior:true,legacyActiveLease:true,explicitLease4:true,validTitle4:true,denials:9,validRemoteStreetPreserved:true,unsafeNearDoorSafeEquivalent:true,validOldPoseStillRestores:true,privateBindingNeverGrantedByFallback:true,productionWrites:0}));
}
try{await run(app,pose)}finally{await browser.close()}
