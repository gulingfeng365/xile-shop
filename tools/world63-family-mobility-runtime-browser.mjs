// Chromium, the original national /open-world page and the signed Worker.
// All requests terminate here. No listener, external site or real user.
import {createRequire} from 'node:module';
import {readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from '../development/society/world63-pop-formal-local-scene-feed.mjs';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {testMembers} from '../development/society/world63-family-mobility-fixture.mjs';
import {origin} from '../development/society/world63-family-mobility-gateway-fixture.mjs';
import {runtimeFixture} from '../development/society/world63-family-mobility-runtime-fixture.mjs';
import {familyVehiclePath} from '../development/society/world63-family-mobility-gateway.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from '../development/society/world63-family-mobility-runtime.mjs';
import {composeFamilyVehicleAssets} from './world63-family-mobility-compose.mjs';
import {source} from './world63-family-mobility-browser-entry.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const files=readdirSync('site').filter(f=>['open-world.html','city-lab-engine.mjs','xile-owned-inventory.mjs'].includes(f)||
 /^city2d.*\.(css|js)$/.test(f));
const assets=new Map(files.map(f=>['/'+f,source(f)]));
const {next,undo,tag}=composeFamilyVehicleAssets(assets);
assert.deepEqual(undo(next),assets);
assert.throws(()=>composeFamilyVehicleAssets(next));
assert.throws(()=>undo(new Map(next).set('/city2d.js','different entry')));
const pack=contents=>Object.fromEntries([...contents].map(([path,src])=>[path,gzipSync(src).toString('base64')]));
const site=world63OwnerEntry(pack(next));
const s=await runtimeFixture(),{worker}=createFamilyVehicleRuntime({site,bank:s.bank,manifestId:'test'},familyRuntimeAuthority);
const browser=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true});
const sizes=[[320,640],[640,320],[1280,820]];
const errors=[],posts=[],requests=[],missing=[];
const page=await browser.newPage({viewport:{width:320,height:640},serviceWorkers:'block'});
page.setDefaultTimeout(18000);
page.on('pageerror',error=>errors.push(error.message.slice(0,160)));
const debug=process.env.FAMILY_BROWSER_DEBUG==='1';
if(debug)page.on('console',m=>{if(m.type()==='error')console.log('browser',m.text().split('?')[0].slice(0,135))});
const login=async i=>{
 const m=testMembers[i];
 const topology=await readFormalSceneTopology(s.env,{...s.q,worldVersion:s.head().worldVersion},formalMotionContextAuthority);
 const {door}=chooseRegisteredDepotBay(topology.map,{model:1,city:0}).pickup;
 Object.assign(s.env,{WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',
  WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify({approvalId:'isolated',uid:s.ids[i],cid:m.cid,generation:m.generation,
   epochId:s.q.epochId,epochAt:s.q.epochAt,topologyHash:topology.topologyHash,
   anchorPosition:[Math.round(door.x),Math.round(door.y)],targetOrdinal:100})});
 await page.context().clearCookies();
 await page.context().addCookies([{url:origin+'/',name:'__Host-xile_session',value:s.cookies[i].split('=')[1],secure:true,httpOnly:true,sameSite:'Strict'}]);
};
const family=page.locator('[data-family-vehicles]');
const action=name=>family.getByRole('button',{name,exact:true});
const visible=label=>family.getByText(label,{exact:false}).first().waitFor();
const api='/api/world/world63/society';
try{
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  const {pathname:path}=url;
  const headers=await req.allHeaders();
  if(path.startsWith(familyVehiclePath)&&req.method()==='POST'){
   assert.equal(headers.origin,origin);
   const body=req.postDataJSON();
   assert.deepEqual(Object.keys(body),['actionRef']);
   posts.push(path.slice(familyVehiclePath.length));
  }
  const request=new Request(url,{headers,method:req.method(),body:req.postData()??undefined});
  const response=await worker.fetch(request,s.env);
  if(!response.ok&&missing.length<16)missing.push([path,response.status]);
  if(path.startsWith(familyVehiclePath))requests.push([req.method(),response.status]);
  const payload=Buffer.from(await response.arrayBuffer());
  if(path.startsWith(familyVehiclePath)){
   for(const value of [s.uid,s.driver,s.token,'vehicleInstanceId','deposit','wallet','topologyHash','householdId'])
    assert.ok(!payload.toString().includes(value));
  }
  if(path==='/open-world'&&response.ok){
   const csp=response.headers.get('Content-Security-Policy');
   for(const suffix of ['','/use','/finance'])assert.ok(csp.includes(origin+familyVehiclePath+suffix));
   assert.ok(!csp.includes('connect-src *'));
  }
  await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:payload});
 });
 async function open(){
  await page.goto(origin+'/open-world');
  await page.locator('#world63Loading').waitFor({state:'hidden'});
  await page.locator('#civic').click();
  await page.locator('#society nav').getByRole('button',{name:'车队',exact:true}).click();
  await action('家庭车辆').click();
  await action('车籍').waitFor();
 }
 async function check(label){
  await visible(label);
  for(const [width,height] of sizes){
   await page.setViewportSize({width,height});
   await visible(label);
   await family.scrollIntoViewIfNeeded();
   assert.ok(await family.evaluate(root=>root.scrollWidth<=root.clientWidth+1&&
    [...root.querySelectorAll('button')].every(b=>b.offsetHeight>=44&&b.getBoundingClientRect().right<=innerWidth+1)),
    'family controls overflow at '+width+'px');
  }
  await page.setViewportSize({width:320,height:640});
 }
 await login(0);await open();await check('自有 0 辆');
 assert.equal(await page.evaluate(()=>document.cookie),'');
 await action('车款').click();await check('银行贷款 600 元');
 const confirm=action('原地确认贷款购车');
 assert.ok(await confirm.isDisabled());
 await family.getByRole('checkbox').check();
 await confirm.click();await visible('结果待核对');
 assert.equal((await s.read()).loans,0);
 await s.atDealer();await confirm.click();await check('当前结清金额');
 const bought=await s.read();
 assert.ok(bought.car);assert.equal(bought.deposit,5000);
 await open();await visible('自有 1 辆');await visible('已核验停放 1 辆');
 await action('车款').click();await visible('当前结清金额');
 await family.getByRole('button',{name:/预还一期/}).click();await visible('已还 51 元');
 await s.license();await s.approve(await s.plan());
 await action('用车').click();await check('等候车主确认');
 await action('同意本次用车').click();await visible('已获一次用车授权');
 await login(1);await open();await visible('自有 1 辆');
 await action('用车').click();await visible('已获一次用车授权');
 // This fixture deliberately drives the scene separately. Wait for a
 // genuine heartbeat boundary so the next idle walking update cannot
 // accidentally race the isolated doorway and seat records.
 const nextFoot=()=>page.waitForResponse(r=>r.url()===origin+api+'/presence'&&r.ok()&&
  r.request().method()==='POST'&&r.request().postDataJSON()?.vehicle===false);
 await nextFoot();
 await s.stand();await action('在车门提车').click();
 await visible('已核验车门');
 // An actual walking heartbeat after reservation must prevent departure.
 await nextFoot();
 const denied=page.waitForResponse(r=>r.url()===origin+familyVehiclePath+'/use'&&r.request().method()==='POST');
 await action('上车出发').click();
 assert.equal((await denied).status(),409);
 await visible('操作未确认');
 assert.equal((await s.view('/use',1)).phase,'reserved');
 assert.equal((await s.read()).car,bought.car);
 await nextFoot();
 await s.sit();await action('上车出发').click();await visible('行驶中');
 await open();await visible('自有 1 辆');await visible('已核验停放 0 辆');
 await action('用车').click();await check('行驶中');
 await page.context().clearCookies();
 await action('车籍').click();await visible('家庭车辆待核验');
 assert.equal(requests.at(-1)[1],401);
 const final=await s.read();
 assert.deepEqual([final.stock,final.loans,final.paid,final.payments,final.car],[1,1,51,1,bought.car]);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({tag,sizes,authenticatedPage:true,oneOrder:true,paid:final.paid,
  footCannotDepart:true,sharedDeparture:true,reload:true,logout:true,posts,errors,missing}));
}catch(error){
 console.error(JSON.stringify({errors,requests,missing,state:await page.evaluate(()=>({
  loading:document.querySelector('#world63LoadingText')?.textContent?.slice(0,48),
  ready:document.querySelector('#world63Loading')?.hidden,
  dialog:document.querySelector('#society')?.open,
  active:[...document.querySelectorAll('dialog[open]')].map(n=>n.id),
  family:!!document.querySelector('[data-family-vehicles]')})).catch(()=>null)}));
 throw error;
}finally{await browser.close();s.close()}
