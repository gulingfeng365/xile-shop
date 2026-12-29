// Use the real /open-world entry through tools/with-society-preview.mjs.
// No injected game state, time controls, seeded saves or direct DOM events.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readArtifact} from './artifact.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {metre} from '../../../site/city2d-grid.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const {CITY_URL,CITY_REBUILD_BUNDLE:root,MAP_SHOTS,CHROMIUM_PATH}=process.env;
if(!root||!/^http:\/\/127\.0\.0\.1:\d+$/.test(CITY_URL))throw Error('managed preview expected');
const artifact=readArtifact(root);
const mobile=process.argv.includes('--mobile'),ride=process.argv.includes('--ride');
const noCamera=process.argv.includes('--no-camera'),smoke=process.argv.includes('--smoke');
const name=mobile?'phone':'desktop';
const browser=await chromium.launch({headless:true,...(CHROMIUM_PATH?{executablePath:CHROMIUM_PATH}:{}),
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'zh-CN',viewport:mobile?{width:390,height:844}:{width:1360,height:880},
  hasTouch:mobile,isMobile:mobile});
page.setDefaultTimeout(20000);
const problems=[],requests=[],events=[];
const status=message=>console.info(new Date().toISOString(),message);
const action=id=>page.locator('[data-map-action="'+id+'"]');
const errors=message=>{problems.push(message);console.warn(message)};
page.on('pageerror',error=>errors(String(error.stack??error).slice(0,460)));
page.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('Failed to load resource'))errors(msg.text().slice(0,280))});
page.on('response',async res=>{
  const path=new URL(res.url()).pathname;
  requests.push(path);
  if(res.status()>=400)errors(res.status()+' '+path);
  if(path.includes('/scene/')&&res.request().method()==='POST'){
    try{
      const out=await res.json(),req=res.request().postDataJSON();
      const act=req.action??req.id;
      if(!out.ok)errors(act+' '+out.reason);
      if(act!=='move')status('host '+act+' '+(out.pose?.scene??out.pose?.stage??'settled'));
      events.push(act);
    }catch{}
  }
});
const state=()=>page.locator('#game').evaluate(c=>{
  const d=c.dataset;
  return {scene:d.mapScene,door:d.mapDoor,level:d.mapLevel,stage:d.metroStage,status:d.metroStatus,
    remaining:d.mapRemaining,station:d.mapStop,near:d.near,route:d.route,x:Number(d.x),y:Number(d.y),revision:d.mapRevision};
});
const wait=async(selector,timeout=20000)=>page.locator('#game'+selector).waitFor({state:'attached',timeout});
const click=async loc=>mobile?loc.tap():loc.click();
const ready=()=>page.locator('body:not([data-world63-map-loading]) #game[data-map-revision]').waitFor({state:'visible',timeout:60000});
const shot=async title=>{
  if(!MAP_SHOTS)return;
  await mkdir(MAP_SHOTS,{recursive:true});
  await page.screenshot({path:resolve(MAP_SHOTS,name+'-'+title+'.png')});
};
const reload=async()=>{await page.reload({waitUntil:'domcontentloaded',timeout:60000});await ready()};
try{
  await page.goto(CITY_URL+'/open-world',{waitUntil:'domcontentloaded',timeout:60000});
  await ready();
  const foot=await state();
  assert.equal(foot.revision,artifact.pin.revision);
  assert.equal(foot.scene,'street');
  assert.ok(foot.near);
  status('street '+foot.near);
  const file=requests.find(r=>r.includes('/districts/')&&r.includes('/world63-map/'));
  assert.ok(file);
  const districts=requests.filter(r=>r.includes('/world63-map/')&&r.includes('/districts/'))
    .map(r=>openDistrict(artifact.district(r.split('/').at(-1).split('.')[0])));
  const district=districts.find(d=>d.locate(foot.near)),lot=district.locate(foot.near);
  assert.ok(Math.hypot(foot.x-lot.point[0],foot.y-lot.point[1])<1);
  const three=()=>requests.filter(p=>/three-walk|interior3d|city2d-perspective/.test(p));
  assert.deepEqual(three(),[]);
  await shot('street');
  if(!mobile){
    await page.keyboard.press('c');
    await page.waitForFunction(()=>document.querySelector('#game').dataset.yaw!=='0');
    await shot('corner');
    await page.keyboard.press('x');
  }
  if(mobile)await click(page.locator('#quick'));else await page.keyboard.press('e');
  await wait('[data-map-scene="floor"]');
  await wait('[data-map-level="1"]');
  assert.equal((await state()).door,lot.id);
  assert.deepEqual(three(),[]);
  await shot('floor');
  if(!noCamera){
    await click(action('camera'));
    await page.locator('#xlFloorEye').waitFor({state:'visible'});
    await page.waitForFunction(()=>document.fullscreenElement&&document.querySelector('#xlFloorEye')?.width>300);
    assert.ok(three().some(p=>p.includes('three.module')));
    await page.waitForTimeout(800);
    await shot('inside');
    await click(action('camera'));
    await page.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('#xlFloorEye'));
    assert.equal((await state()).scene,'floor');
    status('fullscreen enter / exit');
  }
  await reload();
  await wait('[data-map-scene="floor"][data-map-level="1"]');
  assert.equal((await state()).door,lot.id);
  status('restored room');
  await click(action('exit'));
  await wait('[data-map-scene="street"]');
  const out=await state();
  assert.deepEqual([out.x,out.y],[foot.x,foot.y]);
  if(!smoke){
    const line=district.metro.lines.find(l=>l.stations.some(s=>s.plotId===lot.id));
    assert.ok(line);
    const origin=line.stations.find(s=>s.plotId===lot.id),destination=line.stations.find(s=>s!==origin);
    await click(page.locator('#xlMapStation'));
    await wait('[data-route="walking"]');
    await wait('[data-route="idle"][data-near="'+origin.id+'"]',60000);
    const reached=await state();
    assert.ok(Math.hypot(reached.x-origin.point[0],reached.y-origin.point[1])<1);
    status('walked '+Math.round(Math.hypot(out.x-reached.x,out.y-reached.y)/metre)+'m displacement to '+origin.name);
    await click(page.locator('#xlMapStation'));
    await wait('[data-metro-stage="enter"]');
    await shot('lift');
    await wait('[data-metro-stage="platform"]',100000);
    await click(action('wait'));
    await action('board').waitFor({state:'visible'});
    await shot('platform');
    status('platform');
    if(ride){
      await page.waitForFunction(()=>document.querySelector('[data-map-action="board"]')?.disabled===false,
        null,{timeout:390000});
      await click(action('board'));
      await wait('[data-metro-stage="ride"]');
      const boarded=await state();
      status('boarded '+line.name+' '+boarded.remaining+'s left');
      await page.waitForTimeout(4000);
      await shot('train');
      await reload();
      await wait('[data-metro-stage="ride"]');
      const resumed=await state();
      assert.equal(resumed.station,origin.id);
      assert.ok(Number(resumed.remaining)<=Number(boarded.remaining));
      status('resumed train '+resumed.remaining+'s left');
      await page.waitForFunction(()=>document.querySelector('[data-map-action="alight"]')?.disabled===false,
        null,{timeout:(Number(resumed.remaining)+45)*1000});
      await click(action('alight'));
      await wait('[data-metro-stage="platform"][data-map-stop="'+destination.id+'"]');
      await shot('arrived');
    }
    await click(action('exit'));
    await wait('[data-metro-stage="exit"]');
    await wait('[data-map-scene="street"]',110000);
    const arrived=await state(),target=ride?destination:origin;
    assert.ok(Math.hypot(arrived.x-target.point[0],arrived.y-target.point[1])<1);
    await shot('landing');
    await reload();
    assert.deepEqual([(await state()).x,(await state()).y],[arrived.x,arrived.y]);
    status('verified landing and reload '+target.name);
  }
  assert.deepEqual(problems,[]);
  assert.ok(!await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('xile.world63.visual-return.'))));
  status(JSON.stringify({ok:true,name,ride,smoke,actions:events.filter(e=>e!=='move'),requests:requests.length}));
}catch(e){
  console.warn(await state().catch(()=>null),await page.locator('body').innerText({timeout:3000}).then(s=>s.slice(-330)).catch(()=>''));
  await shot('failure').catch(()=>{});
  throw e;
}finally{await browser.close()}
