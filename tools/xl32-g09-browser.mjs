// Execute an exact local candidate with ephemeral people and the repository
// preview database. Chromium can reach only page.route's .invalid origin.
// Each use starts on a real, collision-checked sidewalk, never in a job.
import {readFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {chromium} from 'playwright';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {cityNames} from '../site/city2d-cities.js';
import {workplaceSpace} from '../development/society/world63-workplace-space.mjs';
import {sha} from './xl32-g09-host.mjs';
const [file,hash,out,...cases]=process.argv.slice(2);
assert.equal(process.env.CITY_NATIONAL,'1');
const source=readFileSync(file,'utf8');
assert.equal(sha(source),hash);
const {default:app}=await import(pathToFileURL(resolve(file)));
const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)]
  .map(([,k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
assert.ok(assets.get('/city2d.js').includes('workplaceDirectory'));
const origin='https://workroom.invalid',api='/api/world/world63/society';
mkdirSync(out,{recursive:true,mode:0o700});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
const report=[];
async function exercise(id,width,finder){
  const build=/^open([123])(?:-(cold|live)([0123]))?$/.exec(finder??'');
  const env=sandbox(),a=await guest(env.db,100);
  const world=expand(region(simulate(0)),0,()=>{});
  let opening,openAdjacent;
  const firm=finder==='firm'||finder==='branch';
  if(firm){
    const {create,advance,view}=await import('../development/society/model.mjs');
    const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
    const {writeState}=await import('../development/society/storage.mjs');
    const {shiftMs}=await import('../site/city2d-jobs.js');
    const s=create(0);advance(s,shiftMs);
    const sponsor=finder==='branch'&&await guest(env.db,600);
    if(sponsor)s.people[sponsor.id]={...newBlankPlayer(),cid:'isolated-sponsor',generation:1};
    s.people[a.id]={...newBlankPlayer(),cid:'isolated-client',generation:1};
    const {XILE_DB}=env;
    XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),...writeState(XILE_DB,s,7)]);
    const clock={worldMs:s.now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
    Object.assign(env,{WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
    if(sponsor){
      Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'});
      const place=async command=>{
        const r=await app.fetch(new Request(origin+api,{method:'POST',headers:{origin,
          'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+sponsor.token},
          body:JSON.stringify({...command,request:crypto.randomUUID()})}),env);
        const response=await r.json();
        assert.equal(r.status,200,response.error);
        assert.equal(response.account.deposit,100);
        return response;
      };
      const opened=await place({type:'found',name:'本机办公试点',city:0,sector:11});
      const index=opened.firms.length-1;
      const added=await place({type:'expand',firm:index});
      assert.deepEqual(added.firms[index].sites,[1,2]);
      world.syncFronts(added.firms);
    }else world.syncFronts(view(s,a.id).firms);
  }else if(build){
    const {openTrialSite}=await import('./xl32-g09-opening.mjs');
    const trial=await openTrialSite({app,env,visitor:a,map:world,id,kind:Number(build[1]),
      nextKind:build[3]==null?undefined:Number(build[3])});
    opening=trial.site??trial;
    openAdjacent=trial.openAdjacent;
  }else{
    env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
    await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
    env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
  }
  const v=workplaceSpace(world,id);
  assert.ok(v,id);
  let current=v;
  const neighbour=async()=>{
    opening.next=await openAdjacent();
    current=workplaceSpace(world,id);
    assert.equal(current.name,v.name);
    const point=current.entrance.position;
    opening.shift=Math.hypot(point[0]-v.entrance.position[0],point[1]-v.entrance.position[1]);
    assert.ok(opening.shift>=29);
  };
  const start=v.entrance.approach.slice();
  const rescue=finder==='rescue'&&id.startsWith('post-');
  if(rescue||build){
    const [x,y]=v.entrance.position;
    for(let dx=0;dx<=80;dx++){
      const tile=world.at(x-dx,y);
      assert.ok(tile.stops[id]&&!blocker('street',x-dx,y,world,true));
      assert.notEqual(pedestrianRoadPlace(tile,x-dx,y),'road');
    }
    start[0]=x-80;start[1]=y;
  }
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'});
  const send=(url,body,headers={'x-xile-map-mode':'national-63'})=>app.fetch(new Request(url,{
    headers:{origin,'content-type':'application/json',...headers,cookie:'__Host-xile_session='+a.token},
    ...(body?{method:'POST',body}:{})}),env);
  const scope=(await (await send(origin+api)).json()).visualReturnScope;
  assert.ok(typeof scope==='string'&&scope.length===64);
  const key='xile.world63.visual-return.v1:'+scope;
  const mobile=width<700,height=width===320?568:mobile?844:800;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const errors=[],operations=[],checks=[];
  page.on('pageerror',e=>errors.push(e.message.slice(0,120)));
  page.setDefaultTimeout(36000);
  const remember=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const snap=tag=>page.screenshot({path:join(out,id+'-'+width+'-'+tag+'.png')});
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    const name=u.pathname==='/open-world'?'/open-world.html':u.pathname.replace('/world63-assets','');
    if(assets.has(name))return route.fulfill({body:assets.get(name),contentType:name.endsWith('html')?
      'text/html;charset=utf-8':name.endsWith('css')?'text/css':'application/javascript;charset=utf-8'});
    if(u.pathname.startsWith(api)){
      if(req.method()==='POST'&&u.pathname===api)operations.push(req.postDataJSON()?.type??'unknown');
      const result=await send(req.url(),req.postData(),req.headers());
      if(!page.isClosed())return route.fulfill({status:result.status,body:await result.text(),contentType:'application/json'});
      return;
    }
    return route.fulfill({status:404,body:'{}'});
  });
  // Supply a starting position only for an entirely new, local visitor.
  await page.addInitScript(({key,start})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:2,mode:'national-63',scene:'street',x:start[0],y:start[1],at:Date.now()}));
  },{key,start});
  const entry=page.getByRole('button',{name:'查看本层工作点'}),action=page.locator('#action');
  const note=page.locator('#placeNote'),section=page.getByRole('region',{name:'本层工作点'});
  const click=loc=>mobile?loc.tap():loc.click();
  const ready=async()=>page.locator('body:not([data-world63-map-loading]) #guide:enabled').waitFor({state:'attached',timeout:48000});
  const choose=async (floor,target)=>{
    await click(entry);
    await section.waitFor({state:'visible'});
    assert.equal(await section.locator('svg').count(),1);
    const sizes=await section.evaluate(e=>[e.clientWidth,e.scrollWidth,e.closest('dialog').clientWidth,e.closest('dialog').scrollWidth]);
    assert.equal(sizes[0],sizes[1]);
    assert.equal(sizes[2],sizes[3]);
    const option=section.locator('[data-floor-point="'+target+'"]');
    assert.ok(await option.count());
    if(!checks.some(c=>c.floor===floor))await snap('floor-'+floor);
    const dest=workplaceSpace(world,id,floor);
    const goal=target==='exit'?dest.landing:target==='stairs'?dest.stairs:dest.stations.find(p=>p.key===target).position;
    await click(option);
    await note.waitFor({state:'hidden',timeout:4000});
    await page.waitForFunction(({key,goal,floor,id})=>{
      const saved=JSON.parse(localStorage.getItem(key));
      return saved?.scene==='indoor'&&saved.locationId===id&&saved.floor===floor&&
        Math.hypot(saved.x-goal[0],saved.y-goal[1])<=Math.SQRT2*5 &&
        document.querySelector('#guide').textContent!=='停下';
    },{key,goal,floor,id});
    const pose=await remember();
    if (target==='shelf-0') assert.equal(await action.textContent(),'阅读城市书籍');
    if (target==='student') assert.equal(await action.textContent(),'查看课堂');
    if (target==='counter') assert.equal(await action.textContent(),'查看'+dest.stations.find(p=>p.key===target).title);
    if (target!=='waiting') assert.ok(await action.isEnabled());
    checks.push({floor,target,x:pose.x,y:pose.y,action:await action.textContent()});
  };
  try{
    await page.goto(origin+'/open-world',{waitUntil:'commit'});
    await ready();
    assert.equal(await entry.count(),0);
    if(finder==='rescue'||build){
      const target=rescue||build?v:workplaceSpace(world,'post-0-2');
      const result=page.locator('#destinationSearchResults [data-destination="door:'+target.plotId+'"]');
      const input=page.getByRole('searchbox',{name:'搜索目的地'});
      await click(page.locator('#trip'));
      await click(page.locator('#walkTrip'));
      for(const term of new Set([target.name,build?cityNames[target.city]+target.name:target.name.replace('消防救援站','消防站')])){
        await input.fill(term);
        await result.waitFor({timeout:8500});
        assert.equal(await result.count(),1);
        assert.ok((await result.textContent()).startsWith(target.name));
      }
      await snap('finder');
      assert.deepEqual(operations,[]);
      if(rescue||build){
        const first=await remember();
        assert.ok(Math.hypot(first.x-start[0],first.y-start[1])<2);
        await click(result);
        await page.waitForFunction(({key,goal})=>{
          const p=JSON.parse(localStorage.getItem(key));
          return p?.scene==='street'&&Math.hypot(p.x-goal[0],p.y-goal[1])<29&&
            document.querySelector('#guide').textContent!=='停下';
        },{key,goal:v.entrance.position});
        const actual=await remember();
        checks.push({target:build?'developed-door':'rescue-door',walked:Math.round(Math.hypot(actual.x-first.x,actual.y-first.y))});
        assert.ok(checks.at(-1).walked>49);
      }else{
        await click(page.locator('#travel [data-dialog-close]'));
        await input.waitFor({state:'hidden'});
        checks.push({target:'remote-rescue-search',start:id});
      }
    }
    // A nearby driver's encounter can temporarily take priority. Wait for
    // the real entrance button instead of acknowledging an unrelated event.
    const enter=page.locator('#action:enabled:not([data-road-check])').filter({hasText:/^进入/});
    await click(enter);
    await entry.waitFor({timeout:12500});
    await choose(1,'service');
    await page.locator('#action:enabled').waitFor();
    await click(action);
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open]')].some(d=>d.id!=='placeNote'||
      !d.querySelector('[data-floor-point]')));
    const dialog=page.locator('dialog[open]').last();
    const service=await dialog.getAttribute('id');
    await snap('service');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    if(build?.[2]==='cold')await neighbour();
    await page.reload({waitUntil:'commit'});
    await ready();
    await entry.waitFor({timeout:7400});
    const resumed=await remember();
    assert.equal(resumed.locationId,id);
    assert.equal(resumed.floor,1);
    assert.ok(Math.hypot(resumed.x-420,resumed.y-250)<2);
    if(build?.[2]==='live'){
      await neighbour();
      await page.waitForResponse(async r=>{
        if(!r.url().startsWith(origin+api)||r.request().method()!=='GET')return false;
        try{return (await r.json()).development?.[opening.next.id]?.phase==='open'}catch{return false}
      },{timeout:58000});
    }
    if(rescue||firm){
      await choose(1,'stairs');await click(action);
      await choose(2,'service');
      const duty=await action.textContent();
      if(rescue)assert.equal(duty,'检修灯光');
      await page.reload({waitUntil:'commit'});await ready();
      await entry.waitFor({timeout:12500});
      const second=await remember();
      assert.equal(second.locationId,id);
      assert.equal(second.floor,2);
      assert.ok(Math.hypot(second.x-420,second.y-250)<2);
      assert.equal(await action.textContent(),duty);
      if(finder==='branch'){
        await choose(2,'stairs');await click(action);
        await choose(3,'service');
        const office=await action.textContent();
        await page.reload({waitUntil:'commit'});await ready();
        await entry.waitFor({timeout:12500});
        const third=await remember();
        assert.equal(third.locationId,id);
        assert.equal(third.floor,3);
        assert.ok(Math.hypot(third.x-420,third.y-250)<2);
        assert.equal(await action.textContent(),office);
        await choose(3,'exit');await click(action);
      }
      await choose(2,'exit');await click(action);
    }
    if(id.startsWith('district-')&&id.endsWith('-4'))await choose(1,'waiting');
    if(v.stations.some(s=>s.key==='counter'))await choose(1,'counter');
    if(id==='school'||id==='district-0-5'){
      await choose(1,'stairs');await click(action);
      await choose(2,id==='school'?'service':'student');
      await choose(2,'stairs');await click(action);
      await choose(3,id==='school'?'shelf-0':'service');
      await choose(3,'exit');await click(action);
      await choose(2,'exit');await click(action);
    }
    await choose(1,'exit');
    await click(action);
    await entry.waitFor({state:'detached'});
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.scene==='street',key);
    const returned=await remember();
    assert.ok(Math.hypot(returned.x-current.entrance.position[0],returned.y-current.entrance.position[1])<29);
    if(firm){
      const tile=world.at(returned.x,returned.y),door=tile?.stops?.[id];
      assert.ok(door&&Math.hypot(door[0]-returned.x,door[1]-returned.y)<29);
      assert.notEqual(pedestrianRoadPlace(tile,returned.x,returned.y),'road');
      assert.ok(!blocker('street',returned.x,returned.y,world,true));
      await page.reload({waitUntil:'commit'});
      await ready();
      await enter.waitFor({timeout:12000});
      const outside=await remember();
      assert.equal(outside.scene,'street');
      assert.ok(Math.hypot(outside.x-returned.x,outside.y-returned.y)<2);
      assert.equal(await entry.count(),0);
      assert.deepEqual(operations,[]);
      await snap('street-return');
    }
    if(build){
      const tile=world.at(returned.x,returned.y);
      assert.notEqual(pedestrianRoadPlace(tile,returned.x,returned.y),'road');
      assert.ok(!blocker('street',returned.x,returned.y,world,true));
      const p=tile.stops[id];
      opening.exitGap=Math.hypot(p[0]-returned.x,p[1]-returned.y);
      assert.ok(opening.exitGap<29);
      if(opening.next){
        await page.reload({waitUntil:'commit'});
        await ready();
        await page.getByRole('button',{name:'进入'+current.name,exact:true}).waitFor({timeout:12000});
        const outside=await remember();
        assert.equal(outside.scene,'street');
        assert.ok(Math.hypot(outside.x-returned.x,outside.y-returned.y)<2);
        await snap('street-return');
      }
    }
    assert.deepEqual(errors,[]);
    assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,100);
    const result={id,width,service,checks,reload:true,exited:true,streetReload:firm||undefined,operations,opening};
    console.log(JSON.stringify(result));
    report.push(result);
  }catch(error){
    await snap('failed');
    const p=await remember();
    console.error({id,width,errors,operations,checks,opening,room:p?.locationId,floor:p?.floor,scene:p?.scene,
      x:p?.x,y:p?.y,action:await action.textContent(),visiting:await note.locator('#body').textContent()});
    throw error;
  }finally{await page.close();env.db.close()}
}
try {
  for(const item of cases.length?cases:['school:320','district-0-4:390','district-0-5:1280']){
    const [id,width,finder]=item.split(':');
    await exercise(id,Number(width),finder);
  }
  console.log(JSON.stringify({sha:hash,sites:report.length,legs:report.reduce((n,c)=>n+c.checks.length,0)}));
}finally{await browser.close()}
