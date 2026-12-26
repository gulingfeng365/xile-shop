// CITY_NATIONAL=1 node tools/city2d-team3-workplace-browser.mjs ./local.mjs SHA256 ./proof
// Requires a private R494+ integration copy with G09's floor guide and
// the optional frontage patch. No server or persisted browser session.
// Construct through the existing develop action with synthetic board
// presence, then walk from the pavement to each finished storefront.
import {readFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,onLocalFootway} from '../site/city2d-streets.js';
import {workplaceSpace} from '../development/society/world63-workplace-space.mjs';
import {byDoor,builds,developmentEntrance} from '../site/city2d-development.js';
import {create,advance} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {shiftMs} from '../site/city2d-jobs.js';

const [file,hash,out]=process.argv.slice(2);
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
  XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),...writeState(XILE_DB,state,7)]);
  const clock={worldMs:state.now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
  const env={db,XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const send=(url,body,headers={'x-xile-map-mode':'national-63'})=>app.fetch(new Request(url,{
    headers:{origin,'content-type':'application/json',...headers,cookie:'__Host-xile_session='+a.token},
    ...(body?{method:'POST',body}:{})}),env);
  const post=async cmd=>{
    const r=await send(origin+api,JSON.stringify(cmd)),data=await r.json();
    assert.equal(r.status,200,cmd.type+' '+(data.error||data.code));
    return data;
  };
  const get=async()=>await (await send(origin+api)).json();
  let charge=0;
  for(const item of q.phase==='derelict'?[-1,kind]:[kind]){
    db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(a.id,'isolated-visitor',board.room,Math.round(board.x),Math.round(board.y),0,Date.now());
    const receipt=await post({type:'develop',id,kind:item,request:'test-development-'+item+'-'+id});
    const dev=receipt.development[id];
    assert.equal(dev.phase,item===-1?'clearing':'building');
    charge+=item===-1?60:builds[item].cost;
    assert.equal(receipt.account.deposit,1000-charge);
    clock.worldMs=dev.until;clock.motionMs=Math.floor((dev.until-state.now)/1.5);
  }
  const view=await post({type:'stride',run:false,request:'test-ready-'+id});
  const active=(await get()).development;
  assert.equal(active[id]?.phase,'open');
  assert.equal(active[id].kind,kind);
  world.syncSites(active);
  const v=workplaceSpace(world,id);assert.ok(v,id);
  const point=v.entrance.position;
  assert.deepEqual(point,world.at(...point).stops[id].slice(0,2));
  const start=approach(world,id,point);
  const keypress=start[0]<point[0]?'ArrowRight':'ArrowLeft';
  const scope=view.visualReturnScope??(await get()).visualReturnScope;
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
    assert.equal(await enter.count(),0);
    await snap('pavement');
    await page.keyboard.down(keypress);
    try{await enter.waitFor({state:'visible',timeout:10000})}
    finally{await page.keyboard.up(keypress)}
    await page.waitForFunction(({key,point})=>{
      const p=JSON.parse(localStorage.getItem(key));
      return p?.scene==='street'&&Math.hypot(p.x-point[0],p.y-point[1])<29;
    },{key,point});
    const atDoor=await remember();
    assert.ok(Math.abs(atDoor.x-start[0])>18);
    assert.notEqual(pedestrianRoadPlace(world.at(atDoor.x,atDoor.y),atDoor.x,atDoor.y),'road');
    const title=await enter.textContent();
    assert.ok(title.includes(builds[kind].name),title);
    await snap('south');
    await click(enter);
    await entry.waitFor();
    await choose(1,'service');
    const desk=await remember();
    assert.equal(desk.locationId,id);
    assert.equal(desk.floor,1);
    await snap('inside');
    await choose(1,'exit');await click(action);
    await entry.waitFor({state:'detached'});
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.scene==='street',key);
    const after=await remember(),t=world.at(after.x,after.y);
    assert.equal(t.key,q.key);
    assert.ok(Math.hypot(after.x-point[0],after.y-point[1])<29);
    assert.equal(blocker('street',after.x,after.y,world,true),undefined);
    assert.notEqual(pedestrianRoadPlace(t,after.x,after.y),'road');
    assert.deepEqual(errors,[]);
    assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,1000-charge);
    const paid=db.prepare('SELECT command,delta FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version').all(a.id);
    const expected=q.phase==='derelict'?[-1,kind]:[kind];
    assert.deepEqual(paid.map(r=>{const c=JSON.parse(r.command);return [c.type,c.id,c.kind,r.delta]}),
     expected.map(k=>['develop',id,k,k===-1?-60:-builds[k].cost]));
    await snap('outside');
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
  await exercise('road-969792531',320,1);
  await exercise('road-894313167',1280,2);
  console.log(JSON.stringify({sha:hash,sites:report.length,legs:report.reduce((n,c)=>n+c.checks.length,0)}));
}finally{await browser.close()}
