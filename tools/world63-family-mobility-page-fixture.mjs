// Chromium, the original national /open-world page and the signed Worker.
// All requests terminate here. No listener, external site or real user.
import {createRequire} from 'node:module';
import {gunzipSync,gzipSync} from 'node:zlib';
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
import {ownerSource,files} from './fixtures/world63-family-mobility-source.mjs';

export async function withFamilyPage(run,{mapLink=false}={}){
const {chromium}=createRequire(import.meta.url)('playwright');
const {original,candidate,proof}=ownerSource();
const assets=new Map(Object.entries(original).map(([k,v])=>[k,gunzipSync(Buffer.from(v,'base64')).toString()]));
const {next,undo,tag}=composeFamilyVehicleAssets(assets,{mapLink});
assert.deepEqual(undo(next),assets);
assert.throws(()=>composeFamilyVehicleAssets(next));
assert.throws(()=>undo(new Map(next).set('/city2d.js','different entry')));
const pack=contents=>Object.fromEntries([...contents].map(([path,src])=>[path,gzipSync(src).toString('base64')]));
if(mapLink)assert.equal(tag,proof.tag);
const site=world63OwnerEntry(mapLink?files(candidate):pack(next));
const s=await runtimeFixture(),{worker}=createFamilyVehicleRuntime({site,bank:s.bank,manifestId:'test',mapLink},familyRuntimeAuthority);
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
 return door;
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
  if(debug&&path.endsWith('/presence')&&req.method()==='POST'){
   const {x,y,style,vehicle,driving,angle}=req.postDataJSON();
   console.log('presence',JSON.stringify({x,y,style,vehicle,driving,angle}));
  }
  if(path.startsWith(familyVehiclePath)&&req.method()==='POST'){
   assert.equal(headers.origin,origin);
   const body=req.postDataJSON();
   assert.deepEqual(Object.keys(body),['actionRef']);
   posts.push(path.slice(familyVehiclePath.length));
  }
  const request=new Request(url,{headers,method:req.method(),body:req.postData()??undefined});
  const response=await worker.fetch(request,s.env);
  if(debug&&path.startsWith(familyVehiclePath))console.log('family',req.method(),path.slice(familyVehiclePath.length),response.status);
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
  await panel();
 }
 async function panel(){
  await page.locator('#civic').click();
  await page.locator('#society nav').getByRole('button',{name:'车队',exact:true}).click();
  await action('家庭车辆').click();
  await action('车籍').waitFor();
 }
 async function check(label){
  await visible(label);
  const disclosure=family.locator('details:not([open]) > summary');
  const hasWithdrawal=!!await disclosure.count();
  if(hasWithdrawal){
   await disclosure.click();
   await action('确定撤回').waitFor();
  }
  for(const [width,height] of sizes){
   await page.setViewportSize({width,height});
   await visible(label);
   await family.scrollIntoViewIfNeeded();
   assert.ok(await family.evaluate(root=>root.scrollWidth<=root.clientWidth+1&&
    [...root.querySelectorAll('button,summary')].every(b=>b.offsetHeight>=44&&b.getBoundingClientRect().right<=innerWidth+1)),
    'family controls overflow at '+width+'px');
  }
  await page.setViewportSize({width:320,height:640});
  if(hasWithdrawal)await family.locator('details[open] > summary').click();
 }
 await run({login,open,panel,check,page,visible,family,action,api,s,tag,sizes,worker,posts,requests,missing,errors,debug});
}catch(error){
 console.error(JSON.stringify({errors,requests,missing,state:await page.evaluate(()=>({
  loading:document.querySelector('#world63LoadingText')?.textContent?.slice(0,48),
  ready:document.querySelector('#world63Loading')?.hidden,
  dialog:document.querySelector('#society')?.open,
  active:[...document.querySelectorAll('dialog[open]')].map(n=>n.id),
  family:!!document.querySelector('[data-family-vehicles]')})).catch(()=>null)}));
 throw error;
}finally{await browser.close();s.close()}

}
