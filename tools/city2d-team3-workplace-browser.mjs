// CITY_NATIONAL=1 node tools/city2d-team3-workplace-browser.mjs ./local.mjs SHA256 ./proof [--transition|--finder] [--orbit]
// Requires a private R494+ integration copy with G09's floor guide and
// either G09 #581 or the map frontage patch. No server or persisted session.
// --finder uses R496+ search to walk up from 80 units and checks indoor reload.
// --transition requires the transition patch. Two isolated owners build
// neighbouring plots. The first stands at the old gate until widening.
// Add --orbit on R496+ with the facade patch to inspect the model and
// follow the new gate after construction, with no manual adjustments.
import {readFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {cityNames} from '../site/city2d-cities.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,onLocalFootway} from '../site/city2d-streets.js';
import {workplaceSpace} from '../development/society/world63-workplace-space.mjs';
import {byDoor,builds,developmentEntrance} from '../site/city2d-development.js';
import {create,advance} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {shiftMs} from '../site/city2d-jobs.js';

const [file,hash,out,mode,extra]=process.argv.slice(2);
const transition=mode==='--transition';
const finder=mode==='--finder';
assert.ok(!mode||transition||finder,'unexpected option');
const orbit=extra==='--orbit';
assert.ok(!extra||orbit&&(transition||finder),'unexpected camera option');
assert.equal(process.env.CITY_NATIONAL,'1');
assert.ok(file?.endsWith('.mjs')&&/^[a-f0-9]{64}$/.test(hash)&&out,'local.mjs SHA256 output-directory');
const source=readFileSync(file,'utf8');
assert.equal(createHash('sha256').update(source).digest('hex'),hash);
const {chromium}=createRequire(import.meta.url)('playwright');
globalThis.fetch=()=>assert.fail('isolated browser test cannot contact a remote service');
const {default:app}=await import(pathToFileURL(resolve(file)));
const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)]
  .map(([,k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
assert.ok(assets.get('/city2d.js').includes('workplaceDirectory'));
const origin='https://workroom.invalid',api='/api/world/world63/society';
mkdirSync(out,{recursive:true,mode:0o700});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  headless:true,args:['--disable-dev-shm-usage','--disable-background-networking','--disable-gpu']});
const report=[];
function approach(world,id,[x,y]){
  const tile=world.at(x,y);
  assert.equal(tile.lots.find(l=>l.plotId===id).facing,'S');
  // A straight walk along the south facade, with a clear start on the
  // actual apron. No navigational or position overrides during the run.
  for(const offset of [0,4,8,-4,12,-8,16,-12]){
    for(const step of [1,-1]){
      for(let n=0;n<=300;n++){
        const a=x+n*step,b=y+offset;
        if(world.at(a,b)!==tile||blocker('street',a,b,world,true)||pedestrianRoadPlace(tile,a,b)==='road')break;
        if(n>=48&&onLocalFootway(tile,a,b))return [a,b];
      }
    }
  }
  assert.fail('No clear street approach '+id);
}
async function exercise(id,width,kind){
  const {db,XILE_DB}=sandbox();
  try{await visit(db,XILE_DB,id,width,kind)}finally{db.close()}
}
async function visit(db,XILE_DB,id,width,kind){
  assert.ok([1,2].includes(kind));
  const q=byDoor.get(id),board=developmentEntrance(id);
  assert.ok(q&&board);
  const world=expand(region(simulate(0)),0,()=>{});
  const a=await guest(db,1000),state=create(0);
  advance(state,shiftMs);
  state.people[a.id]={...newBlankPlayer(),cid:'isolated-frontage-visitor',generation:1};
  const neighbour=transition?await guest(db,1000):null;
  if(neighbour)state.people[neighbour.id]={...newBlankPlayer(),cid:'isolated-neighbour',generation:1};
  XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),...writeState(XILE_DB,state,7)]);
  const clock={worldMs:state.now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
  const env={db,XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const send=(url,body,headers={'x-xile-map-mode':'national-63'},user=a)=>app.fetch(new Request(url,{
    headers:{origin,'content-type':'application/json',...headers,cookie:'__Host-xile_session='+user.token},
    ...(body?{method:'POST',body}:{})}),env);
  const post=async(cmd,user=a)=>{
    const r=await send(origin+api,JSON.stringify(cmd),undefined,user),data=await r.json();
    assert.equal(r.status,200,cmd.type+' '+(data.error||data.code));
    return data;
  };
  const get=async()=>await (await send(origin+api)).json();
  const finish=until=>{
    clock.worldMs=until;clock.motionMs=Math.floor((until-state.now)/1.5);
  };
  async function build(user,site,plan,hold=false){
    const door=developmentEntrance(site.id);
    let charge=0,until;
    for(const item of site.phase==='derelict'?[-1,plan]:[plan]){
      db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(user.id,'isolated-visitor',door.room,Math.round(door.x),Math.round(door.y),0,Date.now());
      const receipt=await post({type:'develop',id:site.id,kind:item,request:'test-development-'+item+'-'+site.id},user);
      const dev=receipt.development[site.id];
      assert.equal(dev.phase,item===-1?'clearing':'building');
      charge+=item===-1?60:builds[item].cost;
      assert.equal(receipt.account.deposit,1000-charge);
      until=dev.until;
      if(!hold||item===-1)finish(until);
    }
    return {charge,until};
  }
  const {charge}=await build(a,q,kind);
  const next=byDoor.get('road-'+(q.key*4+(q.slot===2?3:2)));
  const pending=transition?await build(neighbour,next,3,true):null;
  const view=await post({type:'stride',run:false,request:'test-ready-'+id});
  const active=(await get()).development;
  assert.equal(active[id]?.phase,'open');
  assert.equal(active[id].kind,kind);
  world.syncSites(active);
  const v=workplaceSpace(world,id);assert.ok(v,id);
  const point=v.entrance.position;
  const tile=world.at(...point),door=tile.stops[id].slice(0,2);
  if(transition)assert.equal(active[next.id]?.phase,'building');
  if(finder){
    assert.ok(assets.get('/city2d.js').includes('workplaceCommunity'));
    const facing=tile.lots.find(l=>l.plotId===id).facing;
    assert.equal(facing,kind===2?'S':'N');
    assert.equal(Math.hypot(point[0]-door[0],point[1]-door[1]),kind===2?0:18);
  }else if(!transition)assert.deepEqual(point,door);
  const start=transition?point:finder?[point[0]-80,point[1]]:approach(world,id,point);
  if(finder)for(let n=0;n<=80;n++){
    const a=start[0]+n,b=start[1];
    assert.equal(world.at(a,b),tile);
    assert.ok(!blocker('street',a,b,world,true));
    assert.notEqual(pedestrianRoadPlace(tile,a,b),'road');
  }
  const keypress=start[0]<point[0]?'ArrowRight':'ArrowLeft';
  const scope=view.visualReturnScope??(await get()).visualReturnScope;
  assert.ok(typeof scope==='string'&&scope.length===64);
  const key='xile.world63.visual-return.v1:'+scope;
  const mobile=width<700,height=width===320?568:mobile?844:800;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const errors=[],operations=[],checks=[];
  page.on('pageerror',e=>errors.push(e.message.slice(0,120)));
  page.setDefaultTimeout(36000);
  const turn=async(tile,tag)=>{
    const lot=tile.lots[q.slot];
    assert.equal(lot.plotId,id);
    const target={S:0,E:4,N:8,W:12}[lot.facing];
    assert.ok(Number.isSafeInteger(target));
    const yaw=n=>page.waitForFunction(value=>Number(document.querySelector('#game').dataset.yaw)===value,n);
    await page.keyboard.press('x');await yaw(0);
    const direction=target===12?'q':'c';
    for(let i=1;i<=(target===12?4:target);i++){
      await page.keyboard.press(direction);
      await yaw(direction==='q'?16-i:i);
    }
    await snap(tag+'-'+lot.facing);
    await page.keyboard.press('x');await yaw(0);
  };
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
    const goal=target==='exit'?dest.landing:dest.stations.find(p=>p.key===target).position;
    await click(option);
    await note.waitFor({state:'hidden',timeout:4000});
    await page.waitForFunction(({key,goal,floor,id})=>{
      const saved=JSON.parse(localStorage.getItem(key));
      return saved?.scene==='indoor'&&saved.locationId===id&&saved.floor===floor&&
        Math.hypot(saved.x-goal[0],saved.y-goal[1])<=Math.SQRT2*5 &&
        document.querySelector('#guide').textContent!=='停下';
    },{key,goal,floor,id});
    const pose=await remember();
    assert.ok(await action.isEnabled());
    if(target==='service')assert.equal(await action.textContent(),kind===1?'查看展示台':'查看导诊台');
    if(target==='exit')assert.equal(await action.textContent(),'走出'+builds[kind].name);
    checks.push({floor,target,x:pose.x,y:pose.y,action:await action.textContent()});
  };
  try{
    await page.goto(origin+'/open-world',{waitUntil:'commit'});
    await ready();
    assert.equal(await entry.count(),0);
    const enter=page.locator('#action:enabled:not([data-road-check])').filter({hasText:/^进入/});
    const findAndWalk=async()=>{
      const result=page.locator('#destinationSearchResults [data-destination="door:'+id+'"]');
      await click(page.locator('#trip'));
      await click(page.locator('#walkTrip'));
      await page.getByRole('searchbox',{name:'搜索目的地'}).fill(cityNames[q.city]+builds[kind].name);
      await result.waitFor({state:'visible'});
      assert.equal(await result.count(),1);
      assert.ok((await result.textContent()).includes('已建成'));
      await snap('search');
      await click(result);
      // Observe the real route controller's arrival, not solely a position
      // within 29 of the offset navigation point. Never nudge the player.
      await page.waitForFunction(()=>document.querySelector('#walkingJourney span')?.textContent.includes('已到目的地。'));
      assert.ok(await enter.isEnabled());
      assert.ok((await enter.textContent()).includes(builds[kind].name));
    };
    if(transition){
      await enter.waitFor({state:'visible'});
      const oldPose=await remember();
      assert.deepEqual([oldPose.x,oldPose.y],point);
      assert.ok((await enter.textContent()).includes(builds[kind].name));
      await snap('old-gate');
      finish(pending.until);
      const second=await post({type:'stride',run:false,request:'test-adjacent-'+next.id},neighbour);
      assert.equal(second.development[next.id].phase,'open');
      world.syncSites(second.development);
      const fresh=workplaceSpace(world,id).entrance.position;
      assert.ok(Math.hypot(point[0]-fresh[0],point[1]-fresh[1])>29);
      const tile=world.at(...fresh),initial=blocker('street',...point,world,true)||
        pedestrianRoadPlace(tile,...point);
      assert.ok(tile.fourLane);
      assert.ok(['stone','road'].includes(initial));
      const delivered=page.waitForResponse(async response=>{
        if(new URL(response.url()).pathname!==api||!response.ok())return false;
        const msg=await response.json().catch(()=>null);
        return msg?.development?.[next.id]?.phase==='open';
      },{timeout:50000});
      const city=page.locator('#civic');
      if(await city.isVisible())await click(city);
      await delivered;
      if(await page.locator('#society').isVisible())await page.keyboard.press('Escape');
      // The old door must no longer offer an action once the new map arrives.
      await enter.waitFor({state:'hidden'});
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const recovered=await remember(),land=[recovered.x,recovered.y];
      const stop=tile.stops['stop'+tile.key].slice(0,2);
      const result={id,width,kind,point,initial,fresh,land,stop,charge,neighbourCharge:pending.charge,operations};
      await snap('rebuilt');
      assert.equal(recovered.scene,'street');
      assert.equal(land[0],point[0]);
      assert.ok(land[1]>point[1]&&land[1]<=point[1]+100);
      assert.equal(blocker('street',...land,world,true),undefined);
      assert.equal(pedestrianRoadPlace(tile,...land),null);
      assert.ok(Math.hypot(land[0]-fresh[0],land[1]-fresh[1])>29);
      await page.reload({waitUntil:'commit'});
      await ready();
      const cold=await remember();
      assert.equal(cold.scene,'street');
      assert.deepEqual([cold.x,cold.y],land);
      await snap('safe-reload');
      if(orbit){
        await turn(tile,'face');
        const pose=await remember();
        assert.deepEqual([pose.x,pose.y],land);
        await findAndWalk();
        await page.waitForFunction(({key,fresh})=>{
          const p=JSON.parse(localStorage.getItem(key));
          return p?.scene==='street'&&Math.hypot(p.x-fresh[0],p.y-fresh[1])<29;
        },{key,fresh});
        const target=await remember(),p=[target.x,target.y];
        result.gap=Math.hypot(p[0]-fresh[0],p[1]-fresh[1]);
        result.facing=tile.lots[q.slot].facing;
        result.position=p;
        assert.ok(result.gap<29);
        assert.equal(blocker('street',...p,world,true),undefined);
        assert.notEqual(pedestrianRoadPlace(tile,...p),'road');
        await turn(tile,'arrival');
        await click(enter);
        await entry.waitFor();
        await choose(1,'exit');await click(action);
        await entry.waitFor({state:'detached'});
        await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.scene==='street',key);
        const exit=await remember();
        result.returned=[exit.x,exit.y];
        assert.deepEqual(result.returned,p);
        assert.ok(Math.hypot(exit.x-point[0],exit.y-point[1])>29);
      }
      for(const [user,debit] of [[a,charge],[neighbour,pending.charge]]){
        assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,1000-debit);
      }
      assert.deepEqual(errors,[]);
      result.checks=checks;
      console.log(JSON.stringify(result));report.push(result);
      return;
    }
    assert.equal(await enter.count(),0);
    await snap('pavement');
    if(finder){
      await findAndWalk();
    }else{
      await page.keyboard.down(keypress);
      try{await enter.waitFor({state:'visible',timeout:10000})}
      finally{await page.keyboard.up(keypress)}
    }
    await page.waitForFunction(({key,point})=>{
      const p=JSON.parse(localStorage.getItem(key));
      return p?.scene==='street'&&Math.hypot(p.x-point[0],p.y-point[1])<29;
    },{key,point});
    const atDoor=await remember();
    assert.ok(Math.abs(atDoor.x-start[0])>18);
    assert.notEqual(pedestrianRoadPlace(world.at(atDoor.x,atDoor.y),atDoor.x,atDoor.y),'road');
    const title=await enter.textContent();
    assert.ok(title.includes(builds[kind].name),title);
    if(finder){
      const gap=Math.hypot(atDoor.x-door[0],atDoor.y-door[1]);
      const offset=Math.hypot(atDoor.x-point[0],atDoor.y-point[1]);
      assert.ok(gap<29&&Math.abs(atDoor.x-start[0])>49);
      assert.ok(!blocker('street',atDoor.x,atDoor.y,world,true));
      assert.equal(world.at(atDoor.x,atDoor.y),tile);
      checks.push({target:'arrived',action:title,position:[atDoor.x,atDoor.y],gate:door,point,gap,offset});
    }
    await snap(finder?'arrived':'south');
    await click(enter);
    await entry.waitFor();
    await choose(1,'service');
    const desk=await remember();
    assert.equal(desk.locationId,id);
    assert.equal(desk.floor,1);
    await snap('inside');
    if(finder){
      await page.reload({waitUntil:'commit'});
      await ready();
      await entry.waitFor({timeout:10000});
      const cold=await remember();
      assert.deepEqual([cold.scene,cold.locationId,cold.floor],['indoor',id,1]);
      assert.ok(Math.hypot(cold.x-desk.x,cold.y-desk.y)<2);
      await snap('resumed');
    }
    await choose(1,'exit');await click(action);
    await entry.waitFor({state:'detached'});
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.scene==='street',key);
    const after=await remember(),t=world.at(after.x,after.y);
    assert.equal(t.key,q.key);
    assert.ok(Math.hypot(after.x-point[0],after.y-point[1])<29);
    assert.ok(Math.hypot(after.x-door[0],after.y-door[1])<29);
    assert.equal(blocker('street',after.x,after.y,world,true),undefined);
    assert.notEqual(pedestrianRoadPlace(t,after.x,after.y),'road');
    assert.deepEqual(errors,[]);
    assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,1000-charge);
    const paid=db.prepare('SELECT command,delta FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version').all(a.id);
    const expected=q.phase==='derelict'?[-1,kind]:[kind];
    assert.deepEqual(paid.map(r=>{const c=JSON.parse(r.command);return [c.type,c.id,c.kind,r.delta]}),
     expected.map(k=>['develop',id,k,k===-1?-60:-builds[k].cost]));
    await snap('outside');
    if(orbit){
      await turn(tile,'exit');
      const pose=await remember();
      assert.deepEqual([pose.x,pose.y],[after.x,after.y]);
      assert.deepEqual(errors,[]);
    }
    const result={id,kind,width,start,approached:[atDoor.x,atDoor.y],board:[board.x,board.y],door:point,title,checks,charge,returned:[after.x,after.y],operations};
    console.log(JSON.stringify(result));report.push(result);
  }catch(error){
    await snap('failed');
    const p=await remember();
    console.error({id,width,errors,operations,checks,room:p?.locationId,floor:p?.floor,scene:p?.scene,
      x:p?.x,y:p?.y,action:await action.textContent(),modal:await page.locator('dialog[open]').count()});
    throw error;
  }finally{await page.close()}
}
try {
  await exercise('road-962793970',390,2);
  if(transition||finder){
    await exercise('road-962793970',320,1);
    if(transition)await exercise('road-969792531',1280,1);
  }else{
    await exercise('road-969792531',320,1);
    await exercise('road-894313167',1280,2);
  }
  console.log(JSON.stringify({sha:hash,sites:report.length,legs:report.reduce((n,c)=>n+(c.checks?.length??0),0)}));
}finally{await browser.close()}
