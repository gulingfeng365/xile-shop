import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {familyGarage,familyTrade,travelOptions} from '../development/society/world63-family-mobility.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {quoteCar} from '../site/city2d-fleet.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
const env=sandbox(),db=env.XILE_DB;
try{
 const world=expand(region(simulate(0)),0,()=>{}),s=create(1810000000000);
 const {id}=await guest(env.db,500000);
 const owner={cid:'npc-cid-'+'a'.repeat(64),generation:1,lifeState:'active',age:29};
 const family={householdId:'browser-test',members:[owner]};
 s.people[id]=owner;
 await db.batch(writeState(db,s,1));
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/panel.js')return route.fulfill({contentType:'text/javascript',body:readFileSync('development/society/world63-family-mobility-panel.mjs')});
  if(path==='/summary'){
   const {state}=await readState(db);
   const garage=familyGarage(family,[{owner,kind:'private',caravan:state.people[id].caravan}],world);
   const {registered,parked,mapVehicles}=garage;
   return route.fulfill({json:{registered,parked,mapVehicles,rentals:garage.cars.length-registered,
    modes:travelOptions(['walk','cycle','bus','taxi'],false)}});
  }
  return route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width">
   <main></main><script type=module>import {renderFamilyMobility} from '/panel.js';
   renderFamilyMobility(document.querySelector('main'),await (await fetch('/summary')).json())</script>`});
 });
 await page.goto('https://isolated.invalid/');
 await page.getByText('自有 0 辆',{exact:false}).waitFor();
 const {state,previous}=await readState(db);
 const cmd={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const delta=familyTrade(state,{family,owner,uid:id,kind:'private',world,peers:[]},cmd);
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(id,'buy',JSON.stringify(cmd),delta,2,state.now),
  ...writeState(db,state,2,previous)]);
 for(const [width,height] of [[320,640],[640,320],[1280,820]]){
  await page.setViewportSize({width,height});await page.reload();
  await page.getByText('自有 1 辆',{exact:false}).waitFor();
  const text=await page.locator('main').innerText();
  assert.match(text,/已核验停放 1 辆/);assert.match(text,/地图实车 待核验/);
  assert.ok(!text.includes(id)&&!text.includes(owner.cid));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log(width,height,'OK');
 }
 assert.deepEqual(errors,[]);
}finally{env.db.close();await browser.close()}
