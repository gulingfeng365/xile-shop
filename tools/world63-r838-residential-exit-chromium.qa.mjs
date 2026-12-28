// Real isolated Chromium exercises actual residence-exit action source, with
// a controlled obstruction at the same physical marker. No production calls.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
import {oldExitCode,newExitCode} from './world63-r838-residential-exit-slot.mjs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const city=read('city2d.js'),destination=read('city2d-destination-search.js'),housing=read('city2d-housing-return.js'),calendar=read('city2d-world-calendar.js');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
const action=section(city,'   const origin=officialRentalExit();','\n  }\n  else if(residents[k])');
const access=section(destination,'export function rentalDoorAccess(','export function civicDestination(').replace('export function','function');
const binding=section(city,'function officialHomeBinding(){','function officialRentalExit(){');
const verify=section(housing,'export function activeHousing(','// Only ordinary residential corridors').replace('export function activeHousing','function verifiedHousing')+'\n'+section(housing,'export function matchesHomeAddress(','// 与 home-market.housingAccess').replace('export function','function');
const clock=('const shiftMs=4*3600000;\n'+section(calendar,'export function readPublicClock','export function clockAnchorAccepted')+section(calendar,'export function homeLeaseTiming(','export function homeLeaseTimingText(')).replaceAll('export function','function');
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const id='road-964293701',scope='a'.repeat(64),door=[100,100];
async function trial(code,{me={},prior=null,blocked=false,scopeValue=scope,foreign=false,floor=1,retail=false,tick=30}={}){
 const context=await browser.newContext(),page=await context.newPage();await page.setContent('<!doctype html><meta charset="utf-8"><button id="leave">退出</button><output id="report"></output>');
 await page.evaluate(({code,action,access,binding,verify,clock,me,prior,blocked,scopeValue,foreign,floor,retail,tick,id,scope,door})=>{
  const lot={plotId:id,use:retail?'retail':'residential'},physicalDoor=foreign?[...door]:door,tile={stops:{[id]:physicalDoor},lots:[lot]};
  const world={venues:new Map([[id,lot]]),at:()=>tile,syncFronts(){}};
  const data={tick,paused:false,trafficClock:{worldMs:tick*4*3600000,paused:false,rate:50},me},home={id,city:0};
  const helpers=new Function('const finite=p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]);\n'+access+'\n'+verify+'\n'+clock+'\nreturn {rentalDoorAccess,verifiedHousing,matchesHomeAddress,homeLeaseTiming}')();
  let note='';const ctx={...helpers,world63OwnerPlay:true,indoor:()=>ctx.locationId===id,floor,inStore:()=>false,inMetro:()=>false,inDetention:()=>false,here:()=>ctx.locationId,roomKey:()=>ctx.locationId+':'+ctx.floor,
   society:{live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>scopeValue,tradeSnapshot:()=>data},wards:[{},{}],apartment:u=>u===0?home:{id:'road-other',city:1},street:{[id]:door},world,rentalEntryFoot:prior,
   walkable:(u,v)=>!blocked&&u===120&&v===100,pedestrianRoadPlace:(t,u,v)=>u===100&&v===100?'road':null,
   x:420,y:490,locationId:id,officialHomeBuild:null,companyList:[],lastSafeStreet:null,workplaceContinuity:{exit:()=>undefined},wardShopFoot:()=>undefined,
   canvas:{dataset:{floor}},roomArt:null,destinations(){},tell:s=>{note=s}};
  const exported=new Function('ctx','with(ctx){'+code+'\n'+binding+'\nreturn {officialRentalExit,officialHomeBinding}}')(ctx);ctx.officialRentalExit=exported.officialRentalExit;
  const act=new Function('ctx','with(ctx){'+action+'}');
  window.fixture={ctx,probe:()=>exported.officialRentalExit(),privateBinding:()=>exported.officialHomeBinding(),result:()=>({point:[ctx.x,ctx.y],location:ctx.locationId,note,privateBinding:exported.officialHomeBinding()})};
  document.querySelector('#leave').onclick=()=>{act(ctx);document.querySelector('#report').textContent=JSON.stringify(window.fixture.result())};
 },{code,action,access,binding,verify,clock,me,prior,blocked,scopeValue,foreign,floor,retail,tick,id,scope,door});
 const before=await page.evaluate(()=>({out:window.fixture.probe()??null,privateBinding:window.fixture.privateBinding()}));await page.click('#leave');const after=await page.evaluate(()=>window.fixture.result());await context.close();return {before,after};
}
try{
 const old=await trial(oldExitCode);assert.deepEqual(old.after.point,[100,100]);assert.equal(old.after.location,'street');assert.equal(old.before.privateBinding,null);
 const lost=await trial(newExitCode);assert.deepEqual(lost.after.point,[120,100]);assert.equal(lost.after.location,'street');assert.equal(lost.before.privateBinding,null);
 const elsewhere=await trial(newExitCode,{me:{lease:{unit:1,city:1,until:50}}});assert.deepEqual(elsewhere.after.point,[120,100]);assert.equal(elsewhere.before.privateBinding,null);
 const expired=await trial(newExitCode,{me:{lease:{unit:0,city:0,until:30}}});assert.deepEqual(expired.after.point,[120,100]);assert.equal(expired.before.privateBinding,null);
 const valid=await trial(newExitCode,{me:{lease:{unit:0,city:0,until:40}}});assert.deepEqual(valid.after.point,[120,100]);assert.equal(valid.before.privateBinding.unit,id+':1');
 const blocked=await trial(newExitCode,{blocked:true});assert.equal(blocked.after.location,id);assert.deepEqual(blocked.after.point,[420,490]);assert.match(blocked.after.note,/暂时受阻/);
 const foreign=await trial(newExitCode,{foreign:true});assert.equal(foreign.after.location,id);assert.deepEqual(foreign.after.point,[420,490]);assert.match(foreign.after.note,/暂时受阻/);
 const other=await trial(newExitCode,{retail:true});assert.deepEqual(other.after.point,[100,100]); // generic non-residential resolver unchanged
 const wrongPrior=await trial(newExitCode,{prior:{id,scope:'b'.repeat(64),point:[101,100]}});assert.deepEqual(wrongPrior.after.point,[120,100]);
 console.log(JSON.stringify({pass:true,execution:'real Chromium isolated actual exit action and helper',oldBlockedRoadMarkerReproduced:true,removedRightSafeExit:true,replacedRightNoTeleport:true,expiredRightNoPrivateBinding:true,validLeaseSameBinding:true,blockedOrForeignStops:true,nonResidentialUnchanged:true,wrongPriorNotUsed:true,productionWrites:0}));
}finally{await browser.close()}
