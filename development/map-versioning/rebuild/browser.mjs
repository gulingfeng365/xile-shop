// Use the real /open-world entry through tools/with-society-preview.mjs.
// No injected game state, time controls, seeded saves or direct DOM events.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readArtifact} from './artifact.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {hallId} from '../../../site/city2d-rebuild-native.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {streetRect} from '../../../site/city2d-rebuild-block.js';
import {metre} from '../../../site/city2d-grid.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const {CITY_URL,CITY_REBUILD_BUNDLE:root,MAP_SHOTS,CHROMIUM_PATH}=process.env;
if(!root||!/^http:\/\/127\.0\.0\.1:\d+$/.test(CITY_URL))throw Error('managed preview expected');
const artifact=readArtifact(root);
const mobile=process.argv.includes('--mobile'),ride=process.argv.includes('--ride');
const noCamera=process.argv.includes('--no-camera'),smoke=process.argv.includes('--smoke');
const passage=process.argv.includes('--passage'),bridge=process.argv.includes('--bridge');
const transfer=process.argv.includes('--transfer');
const regional=transfer||process.argv.includes('--regional');
const finder=process.argv.includes('--finder')||passage||bridge,guided=process.argv.includes('--guided')||regional;
const counter=process.argv.includes('--counter'),changeFloor=process.argv.includes('--stairs');
const city=process.argv.includes('--city');
if(transfer)assert.ok(ride&&!city&&!finder&&!smoke,'a transfer needs two full train rides');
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
      const act=req.action??req.id??path.split('/').at(-1);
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
  const key=foot.near.replace(/^hall\//,'');
  const district=districts.find(d=>d.locate(key)),lot=district.locate(key);
  assert.equal(hallId(lot.id),foot.near);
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
  if(counter){
    const panel=page.locator('#placeNote[open]');
    await click(action('counter-guide'));
    await panel.waitFor({state:'visible'});
    assert.match(await panel.locator('#title').innerText(),/楼层导览/);
    await shot('guide');
    const choice=panel.locator('#rides button').filter({hasText:/^去/}).first();
    const room=(await choice.innerText()).slice(1);
    await click(choice);
    await action('counter-open').waitFor({state:'visible',timeout:60000});
    await click(action('counter-open'));
    await panel.waitFor({state:'visible'});
    assert.ok((await panel.locator('#title').innerText()).includes(room));
    await shot('counter');
    const names=await panel.locator('#rides button').allTextContents();
    status('verified service '+room+' '+names.slice(0,4).join(' / '));
    await click(panel.locator('form button'));
    await click(action('go-exit'));
    await action('exit').waitFor({state:'visible',timeout:60000});
  }
  if(changeFloor){
    assert(lot.spec.levels>=2);
    await click(action('go-stairs'));
    await action('level-2').waitFor({state:'visible',timeout:60000});
    await click(action('level-2'));
    await wait('[data-map-level="2"]');
    await shot('upper');
    await reload();
    await wait('[data-map-level="2"]');
    await click(action('level-1'));
    await wait('[data-map-level="1"]');
    await click(action('go-exit'));
    await action('exit').waitFor({state:'visible',timeout:60000});
    status('returned by stairs');
  }
  await click(action('exit'));
  await wait('[data-map-scene="street"]');
  const out=await state();
  assert.deepEqual([out.x,out.y],[foot.x,foot.y]);
  const access=district.metro?.access?.find(q=>q.settlement===lot.settlementId);
  const tube=passage&&district.passages.find(q=>q.from===key);
  const pair=bridge&&district.footways.pairs.find(q=>q.from===key);
  const demand=regional&&district.metro.regional.find(q=>transfer?
    q.kind==='rural'&&q.settlement===lot.settlementId:q.sourceDoor===key);
  if(passage)assert(tube);
  if(bridge)assert(pair);
  if(regional)assert(demand?.line);
  let destinationLot=regional?district.locate(demand.targetDoor):null;
  if(finder){
    await click(page.locator('#trip'));
    const box=page.locator('#findMapDestination');
    await box.waitFor({state:'visible'});
    const row=id=>page.locator('button[data-destination="door:'+hallId(id)+'"]');
    await box.fill('喜乐城市政厅');
    const civic=row('district-0-0');
    await civic.waitFor({state:'visible'});
    await shot('search');
    await box.fill('101室');
    await civic.waitFor({state:'hidden'});
    destinationLot=district.locate(tube?.to??pair?.to??access?.destination??lot.id);
    await box.fill(destinationLot.id);
    const picked=row(destinationLot.id);
    await picked.waitFor({state:'visible'});
    assert.ok((await picked.innerText()).includes(destinationLot.name));
    await shot('finder');
    await click(picked);
    await page.locator('#travel').waitFor({state:'hidden'});
    status('selected measured route '+destinationLot.name);
  }
  if(passage||bridge){
    if(passage){
      const [start,end]=tube.ends;
      await wait('[data-route="idle"][data-near="'+start.id+'"]',180000);
      const button=page.locator('#xlMapStation');
      await button.waitFor({state:'visible'});
      assert.match(await button.innerText(),/过地道/);
      await shot('passage-entrance');
      await click(button);
      await wait('[data-metro-stage="passage"]');
      await wait('[data-metro-status="down"]',16000);
      await shot('passage-lift');
      await wait('[data-metro-status="walk"]',16000);
      const moving=await state();
      assert.equal(moving.station,start.id);
      await page.waitForTimeout(5000);
      await shot('passage');
      await reload();
      await wait('[data-metro-stage="passage"]');
      const saved=await state();
      assert.equal(saved.station,start.id);
      assert(Number(saved.remaining)<Number(moving.remaining)&&Number(saved.remaining)>0);
      status('resumed underpass '+saved.remaining+'s left');
      await wait('[data-map-scene="street"]',tube.durationMs+15000);
      const place=await state();
      assert(Math.hypot(place.x-end.point[0],place.y-end.point[1])<1);
      assert(!events.some(x=>['board','alight','wait'].includes(x)));
      await reload();
      await wait('[data-near="'+end.id+'"]');
      const next=page.locator('#xlMapConnection');
      await next.waitFor({state:'visible'});
      assert.match(await next.innerText(),/继续前往/);
      await shot('passage-landing');
      await click(next);
    }else{
      const survey=streetGround(district).walk(lot.point,destinationLot.point);
      const edge=district.footways.bridges.find(b=>survey.streets.includes(streetId(...b.edge)));
      assert(edge,'missing measured bridge on this route');
      const [i,j,axis]=edge.edge,[x,y,w,h]=streetRect(i,j,1-axis,axis);
      status('walking across '+edge.water+' · '+survey.distanceM.toFixed(2)+'m');
      await wait('[data-route="walking"]');
      await page.waitForFunction(([x,y,axis])=>{
        const state=document.querySelector('#game').dataset;
        const dx=Math.abs(Number(state.x)-x),dy=Math.abs(Number(state.y)-y);
        return state.route==='walking'&&(axis?dy:dx)<56&&(axis?dx:dy)<186;
      },[x+w/2,y+h/2,axis],{timeout:180000});
      await shot('bridge');
    }
    await wait('[data-route="idle"][data-near="'+hallId(destinationLot.id)+'"]',240000);
    const handoff=await state();
    assert(Math.hypot(handoff.x-destinationLot.point[0],handoff.y-destinationLot.point[1])<1);
    await reload();
    await wait('[data-near="'+hallId(destinationLot.id)+'"]');
    await shot('destination');
    status('walked to verified destination '+destinationLot.name);
  }else if(!smoke){
    const hub=district.metro.city?.stations.find(h=>h.plotId===lot.id);
    const line=regional?district.metro.lines.find(l=>l.id===demand.line):city?district.metro.lines.find(l=>l.id===hub?.lines[1]):
      district.metro.lines.find(l=>l.stations.some(s=>s.plotId===lot.id)&&/^(xlm|xlt)-/.test(l.id));
    assert.ok(line);
    const terminal=line.id.startsWith('xlt-');
    const origin=regional?line.stations[0]:line.stations.find(s=>s.plotId===lot.id&&(!terminal||s.id.endsWith('-hall')));
    const destination=city?line.stations.find((s,i)=>i&&i<line.stations.length-1&&
      Math.hypot(...s.platform.map((v,k)=>v-origin.platform[k]))>metre*900):line.stations.find(s=>s!==origin);
    assert.ok(destination);
    if(guided&&!finder){
      const target=regional&&await page.locator('#xlMapShop').isVisible()?'#xlMapShop':'#xlMapConnection';
      const item=page.locator(target);
      if(regional)assert.match(await item.innerText(),/乘地铁去商店/);
      await click(item);
    }
    // Exercise each leg via the same visible controls. In particular, the
    // interchange must end on the first exit's own plot before the player
    // can request a new walk. Keep both rides' screenshots separately.
    async function takeTrain(line,origin,destination,from,prefix=''){
      const snapshot=title=>shot(prefix+title);
      if(city){
        const chooser=page.locator('#xlMapLines');
        await chooser.waitFor({state:'visible'});
        assert.equal(await chooser.locator('option').count(),hub.lines.length);
        await chooser.selectOption(origin.id);
        assert.equal(await chooser.inputValue(),origin.id);
        await snapshot('interchange');
      }else if(!terminal){
        if(!finder&&!guided)await click(page.locator('#xlMapStation'));
        await wait('[data-route="walking"]');
        await wait('[data-route="idle"][data-near="'+origin.id+'"]',660000);
      }else if(guided)await action('cancel-guide').waitFor({state:'visible'});
      const reached=await state();
      assert.ok(Math.hypot(reached.x-origin.point[0],reached.y-origin.point[1])<1);
      status('walked '+Math.round(Math.hypot(from.x-reached.x,from.y-reached.y)/metre)+'m displacement to '+origin.name);
      await click(page.locator('#xlMapStation'));
      await wait('[data-metro-stage="enter"]');
      await snapshot('lift');
      await wait('[data-metro-stage="platform"]',330000);
      if(city){
        const choices=page.locator('#xlMapStops');
        assert.equal((await state()).station,origin.id);
        await choices.waitFor({state:'visible'});
        assert.equal(await choices.locator('option').count(),line.stations.length-1);
        await choices.selectOption('choose:'+destination.id);
        await page.waitForFunction(name=>document.querySelector('[data-map-action="wait"]')?.textContent.includes(name),
          destination.name);
        await snapshot('selected');
        await reload();
        await wait('[data-metro-stage="platform"]');
        assert.equal(await choices.inputValue(),'choose:'+destination.id);
        status('resumed selected stop '+destination.name);
      }
      await click(action('wait'));
      await action('board').waitFor({state:'visible'});
      await snapshot('platform');
      status('platform');
      if(ride){
        await page.waitForFunction(()=>document.querySelector('[data-map-action="board"]')?.disabled===false,
          null,{timeout:Math.ceil(compileMetroLine(line).headwayMs)+60000});
        await click(action('board'));
        await wait('[data-metro-stage="ride"]');
        const boarded=await state();
        status('boarded '+line.name+' '+boarded.remaining+'s left');
        await page.waitForTimeout(4000);
        await snapshot('train');
        await reload();
        await wait('[data-metro-stage="ride"]');
        const resumed=await state();
        assert.equal(resumed.station,origin.id);
        assert.ok(Number(resumed.remaining)<=Number(boarded.remaining));
        status('resumed train '+resumed.remaining+'s left');
        // The train must actually move after reconnection. Observe 12 m on
        // the public map before the destination doors open, without warping time.
        if(Number(resumed.remaining)>30){
          await page.waitForFunction(({x,y,threshold})=>{
            const d=document.querySelector('#game').dataset;
            return d.metroStage==='ride'&&d.metroStatus==='riding'&&
              Math.hypot(Number(d.x)-x,Number(d.y)-y)>threshold;
          },{x:resumed.x,y:resumed.y,threshold:12*metre},{timeout:Number(resumed.remaining)*1000});
          assert.match(await page.locator('#status').innerText(),/目的站/);
          assert.equal(await page.locator('#action').isVisible(),false);
          await snapshot('motion');
          status('observed train motion after reconnect');
        }
        // Long journeys can leave the camera's initial district tiles and
        // outlive a browser session. Use the real timetable, never seek.
        if(Number(resumed.remaining)>600){
          let prior=resumed;
          for(const quarter of [1,2,3]){
            const until=Math.ceil(Number(resumed.remaining)*(4-quarter)/4);
            await page.waitForFunction(limit=>{
              const d=document.querySelector('#game').dataset;
              return d.metroStage==='ride'&&d.metroStatus==='riding'&&Number(d.mapRemaining)<=limit;
            },until,{polling:1000,timeout:(Number(prior.remaining)-until+90)*1000});
            const mid=await state();
            assert.equal(mid.station,origin.id);
            const metres=Math.hypot(mid.x-prior.x,mid.y-prior.y)/metre;
            assert.ok(metres>12&&metres<=(Number(prior.remaining)-Number(mid.remaining)+3)*60/3.6);
            status('journey '+quarter+'/4 · '+Math.round(metres)+'m displacement · '+mid.remaining+'s left');
            await snapshot('journey-'+quarter);
            prior=mid;
            if(quarter===2){
              await reload();
              await wait('[data-metro-stage="ride"]');
              prior=await state();
              assert.equal(prior.station,origin.id);
              assert.ok(Number(prior.remaining)<=Number(mid.remaining));
              assert.ok(Math.hypot(prior.x-mid.x,prior.y-mid.y)/metre<=
                (Number(mid.remaining)-Number(prior.remaining)+3)*60/3.6);
              status('resumed mid-route '+prior.remaining+'s left');
            }
          }
        }
        await page.waitForFunction(()=>document.querySelector('[data-map-action="alight"]')?.disabled===false,
          null,{timeout:(Number(resumed.remaining)+45)*1000});
        await click(action('alight'));
        await wait('[data-metro-stage="platform"][data-map-stop="'+destination.id+'"]');
        await snapshot('arrived');
      }
      await click(action('exit'));
      await wait('[data-metro-stage="exit"]');
      await wait('[data-map-scene="street"]',330000);
      const arrived=await state(),target=ride?destination:origin;
      assert.ok(Math.hypot(arrived.x-target.point[0],arrived.y-target.point[1])<1);
      await snapshot('landing');
      await reload();
      assert.deepEqual([(await state()).x,(await state()).y],[arrived.x,arrived.y]);
      status('verified landing and reload '+target.name);
      return arrived;
    }
    let start=out;
    if(transfer){
      const feeder=district.metro.lines.find(l=>l.id===access?.line);
      assert.ok(feeder&&feeder.id!==line.id&&feeder.stations.length===2);
      const entry=feeder.stations.find(s=>s.id.endsWith('-extension'));
      const exit=feeder.stations.find(s=>s.id.endsWith('-centre'));
      assert.ok(entry&&exit&&entry.plotId===key);
      start=await takeTrain(feeder,entry,exit,out,'feeder-');
      const follow=page.locator('#xlMapConnection');
      await follow.waitFor({state:'visible'});
      await page.waitForFunction(name=>document.querySelector('#xlMapConnection')?.textContent
        ?.includes('继续前往 '+name),destinationLot.name);
      assert.ok(Math.hypot(start.x-origin.point[0],start.y-origin.point[1])>metre);
      await shot('transfer');
      status('continuing to second station '+origin.name);
      await click(follow);
    }
    await takeTrain(line,origin,destination,start);
    if((finder||guided)&&ride){
      const follow=page.locator('#xlMapConnection');
      await follow.waitFor({state:'visible'});
      if(terminal){
        await page.getByText('到达 · '+destinationLotName(),{exact:true}).waitFor();
        function destinationLotName(){return district.metro.terminals.find(t=>t.id===lot.id).name}
      }else{
        destinationLot??=district.locate(access.destination);
        await page.waitForFunction(id=>document.querySelector('#xlMapConnection')?.textContent?.includes(id),destinationLot.name);
        await click(follow);
        await wait('[data-route="idle"][data-near="'+hallId(destinationLot.id)+'"]',660000);
        const final=await state();
        assert.ok(Math.hypot(final.x-destinationLot.point[0],final.y-destinationLot.point[1])<1);
        status('walked to verified destination '+destinationLot.name);
      }
      await shot('destination');
    }
  }
  assert.deepEqual(problems,[]);
  assert.ok(!await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('xile.world63.visual-return.'))));
  status(JSON.stringify({ok:true,name,ride,smoke,finder,guided,counter,changeFloor,city,passage,regional,transfer,bridge,actions:events.filter(e=>e!=='move'),requests:requests.length}));
}catch(e){
  console.warn(await state().catch(()=>null),await page.locator('body').innerText({timeout:3000}).then(s=>s.slice(-330)).catch(()=>''));
  await shot('failure').catch(()=>{});
  throw e;
}finally{await browser.close()}
