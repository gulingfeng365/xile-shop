import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sandbox} from '../development/society/preview.mjs';
import {localFamily,localFoot,testMembers} from '../development/society/world63-family-mobility-fixture.mjs';
import {readState} from '../development/society/storage.mjs';
import {familyGarage,settleFamilyTrade,familyTradeAuthority,readFamily,travelOptions} from '../development/society/world63-family-mobility.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {quoteCar,fleet} from '../site/city2d-fleet.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
const env=sandbox(),db=env.XILE_DB;
try{
 const world=expand(region(simulate(0)),0,()=>{});
 const [owner]=testMembers;
 const {ids:[id],head}=await localFamily(env,{members:[owner]});
 const cmd={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const balance=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 const freeze=flag=>env.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(flag,id);
 const summary=async()=>{
  const family=await readFamily(db,head());
  const {state}=await readState(db);
  const garage=familyGarage(family,[{owner,kind:'private',caravan:state.people[id].caravan}],world);
  const {registered,parked,mapVehicles}=garage;
  return {registered,parked,mapVehicles,rentals:garage.cars.length-registered,
   modes:travelOptions(['walk','cycle','bus','taxi'],false),
   quote:garage.cars.length?null:{name:fleet[1][0],total:cmd.price}};
 };
 const page=await browser.newPage({viewport:{width:320,height:640}});
 const errors=[];
 let missed=false,replayed=false;
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/panel.js')return route.fulfill({contentType:'text/javascript',body:readFileSync('development/society/world63-family-mobility-panel.mjs')});
  if(path==='/summary')return route.fulfill({json:await summary()});
  if(path==='/confirm'&&route.request().method()==='POST'){
   const motion=await localFoot(env,id,world);
   try{
    const result=await settleFamilyTrade(db,{...head(),owner,uid:id,kind:'private',world,peers:[],request:'buy',motion},
     cmd,familyTradeAuthority);
    if(!missed){
     assert.equal(result.replayed,false);
     missed=true;
     return route.abort('connectionreset');
    }
    replayed=result.replayed;
   }catch(e){
    assert.match(e.message,/society_bank/);
    return route.fulfill({status:409,json:{error:'settlement'}});
   }
   return route.fulfill({json:await summary()});
  }
  return route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width">
   <main></main><script type=module>import {renderFamilyMobility} from '/panel.js';
   renderFamilyMobility(document.querySelector('main'),await (await fetch('/summary')).json(),async()=>{const res=await fetch('/confirm',{method:'POST'});if(!res.ok)throw Error();return res.json()})</script>`});
 });
 await page.goto('https://isolated.invalid/');
 await page.getByText('自有 0 辆',{exact:false}).waitFor();
 freeze(1);
 const button=page.getByRole('button',{name:'确认购车'});
 await button.click();
 await page.getByText('未能确认成交',{exact:false}).waitFor();
 assert.equal(balance(),500000);
 freeze(0);
 await button.click();
 await page.getByText('未能确认成交',{exact:false}).waitFor();
 assert.equal(missed,true);
 assert.equal(balance(),500000-cmd.price);
 await button.click();
 await page.getByText('自有 1 辆',{exact:false}).waitFor();
 assert.equal(replayed,true);
 assert.equal(balance(),500000-cmd.price);
 assert.equal(await button.count(),0);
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
 assert.equal(balance(),500000-cmd.price);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id='buy'").get(id).n,1);
}finally{env.db.close();await browser.close()}
