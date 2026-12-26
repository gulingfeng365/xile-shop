// CITY_NATIONAL=1 node tools/city2d-team5-browser.mjs [all|housing|culture] [本地候选.mjs]
// TEAM5_SHOTS 可指定存放验收截图的目录。
// 用临时副本应用交接补丁。所有请求在进程内交给正式入口和内存 SQLite，
// 不启动监听端口，不连接外网，不使用浏览器已有会话。运行时需要 Playwright 和 Chromium。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
process.env.CITY_NATIONAL='1';
const {chromium}=createRequire(import.meta.url)('playwright');
const {world63OwnerEntry}=await import('../development/society/world63-owner-entry.mjs');
const {sandbox,guest}=await import('../development/society/preview.mjs');
const {create,act}=await import('../development/society/model.mjs');
const {writeState}=await import('../development/society/storage.mjs');
const {shiftMs}=await import('../site/city2d-jobs.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops,blocker}=await import('../site/city2d-geometry.js');
const {blockCoords,streetTop}=await import('../site/city2d-grid.js');
const {apartment}=await import('../site/city2d-atlas.js');

const root=fileURLToPath(new URL('../',import.meta.url));
// 实际室内步进循环在走完第一个节点后可能剩下小于一个浮点间距的预算。
// 不产生位移的余量应留到下一帧，真实障碍仍要立即停步。
function checkIndoorSteps(source){
 const start=source.indexOf('let m=dt*fast.navigation;'),end=source.indexOf("if(!path.length){nav='';refresh();",start);
 assert.ok(start>=0&&end>start);
 const step=Function('state','dt','allowed',`
  const fast={navigation:160,active:false},path=state.path,indoor=()=>true,curbEgressPath=null,waypoint=null;
  let {x,y}=state;
  const steer=(dx,dy)=>{if(allowed){x+=dx;y+=dy}};
  const noteStep=()=>{},stop=()=>{state.stopped=true},tell=()=>{};
  ${source.slice(start,end)}
  Object.assign(state,{x,y})
 `);
 const state={x:400,y:376,path:[[400,380],[400,390]]};
 step(state,4.000000000000001/160,true);
 assert.equal(state.stopped,undefined);assert.equal(state.y,380);
 step(state,.025,true);assert.equal(state.y,384);
 step(state,.025,false);assert.equal(state.stopped,true);assert.equal(state.y,384)
}

function localFiles(){
 const cwd=mkdtempSync(join(tmpdir(),'city2d-team5-'));
 try{
  cpSync(join(root,'site'),join(cwd,'site'),{recursive:true});
  mkdirSync(join(cwd,'tools'));
  for(const [name,target,marker] of [
   ['integration','city2d.js','function addHousingDesk(lot)'],
   ['society','city2d-society.js','if(!data.preview&&me.lease)el(market,']
  ]){
   if(!readFileSync(join(cwd,'site',target),'utf8').includes(marker))
    execFileSync('git',['apply',join(root,'tools','city2d-team5-'+name+'.patch')],{cwd})
  }
  checkIndoorSteps(readFileSync(join(cwd,'site','city2d.js'),'utf8'));
  // d17b5ad 构建清单少两个已有依赖，模板引用主脚本的路径也未加前缀。
  // 只修补临时包，若集成版已修复则跳过，原构建器和站点文件不变。
  const builder='tools/build-city2d-worker.py';
  let source=readFileSync(join(root,builder),'utf8');
  for(const dep of ['city2d-population-lifecycle-pilot.js','city2d-occupation-market-pilot.js']){
   if(!source.includes("'"+dep+"'")){
    source=source.replace('for name in (',"for name in ('"+dep+"',");
    console.log('临时清单加入',dep)
   }
  }
  writeFileSync(join(cwd,builder),source);
  const out=execFileSync('python3',[builder,'--world63-owner-rollout'],{cwd,encoding:'utf8',maxBuffer:12*1024**2});
  const files=JSON.parse(out.split('\n')[0].slice('const files = '.length,-1));
  const path='/open-world.html',html=gunzipSync(Buffer.from(files[path],'base64')).toString();
  if(html.includes('src="/city2d.js?')){
   files[path]=gzipSync(html.replace('src="/city2d.js?','src="/world63-assets/city2d.js?')).toString('base64');
   console.log('临时模板使用 /world63-assets/ 下的主脚本')
  }
  return files
 }finally{rmSync(cwd,{recursive:true,force:true})}
}

const group=process.argv[2]??'all',source=process.argv[3];
assert.ok(process.argv.length<=4&&['all','housing','culture'].includes(group)&&(!source||source.endsWith('.mjs')),
 '使用 all、housing 或 culture，之后可给出本地 .mjs 文件');
globalThis.fetch=()=>assert.fail('浏览器回归不能访问外部服务');
const edge=source?(await import(pathToFileURL(resolve(source)).href)).default:world63OwnerEntry(localFiles());
assert.equal(typeof edge?.fetch,'function','候选文件应导出 Worker');
const env=sandbox(),start=shiftMs*120;
const actor=await guest(env.db,100000),state=create(start);
act(state,actor.id,{type:'shop',firm:6,price:18});
act(state,actor.id,{type:'divideMeal'});
act(state,actor.id,{type:'shop',firm:6,price:18});
Object.assign(state.people[actor.id],{cid:'isolated-living',generation:1,energy:20});
env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
 .bind('','national-initial-world.formal.v2','initial-national-world',0,2,start),...writeState(env.XILE_DB,state,2)]);
const epoch=performance.now();
let shift=0;
function clock(){
 const elapsed=Math.floor(performance.now()-epoch);
 return {protocol:'world63-dual-phase-v1',motionMs:100000+elapsed,worldMs:start+shift+Math.floor(1.5*elapsed),paused:false,rate:1.5,revision:2}
}
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
 WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock())}});
const origin='https://living.invalid',api='/api/world/world63/society',home='/api/world/world63/home-build';
const cookie='__Host-xile_session='+actor.token;
if(source){
 // 核对打包后实际返回的脚本，避免误用尚未接线的工作区源码。
 const r=await edge.fetch(new Request(origin+'/world63-assets/city2d.js',{headers:{Cookie:cookie}}),env);
 assert.equal(r.status,200);
 const js=Buffer.from(await r.arrayBuffer());
 checkIndoorSteps((js[0]===31&&js[1]===139?gunzipSync(js):js).toString('utf8'))
}
async function view(path=api,status=200){
 const r=await edge.fetch(new Request(origin+path,{headers:{Cookie:cookie,Origin:origin,'X-Xile-Map-Mode':'national-63'}}),env);
 const data=await r.json();assert.equal(r.status,status,data.error);return data
}
const first=await view(),scope=first.visualReturnScope;
assert.equal(first.homeMarket.quotes.length,1890);
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
function door(id){
 const {i,j}=blockCoords(Math.floor(id.slice(5)/4));
 const tile=world.at(i*840+420,streetTop(j)+280),[x,y]=tile.stops[id];
 assert.ok(!blocker('street',x,y,world,true),id);
 return {version:2,mode:'national-63',scene:'street',x,y}
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
 args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(55000);
 const errors=[],writes=[],commands=[],fault={read:false,drop:false,revoke:false};
 p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),body=req.postData()??undefined;
  const path=url.pathname;
  if(url.origin!==origin||method!=='GET'&&(method!=='POST'||![api,api+'/presence',home].includes(path))){
   errors.push(method+' '+path);return route.abort()
  }
  if(path===api&&method==='POST'){
   const cmd=JSON.parse(body);
   if(!['stride','pulse','homeMarket','eat','eatServing','rest','leisure'].includes(cmd.type)){
    errors.push(cmd.type);return route.abort()
   }
   if(!['stride','pulse'].includes(cmd.type))commands.push(cmd)
  }
  if(path===home&&method==='GET'&&fault.read){
   fault.read=false;return route.fulfill({status:503,json:{error:'模拟首次读取失败'}})
  }
  if(path===home&&method==='POST'){
   if(fault.revoke){
    fault.revoke=false;return route.fulfill({status:403,json:{error:'模拟布局授权撤销'}})
   }
   writes.push(JSON.parse(body))
  }
  const response=await edge.fetch(new Request(url,{method,headers:{...req.headers(),Cookie:cookie},body}),env);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(!response.ok)errors.push(method+' '+path+' '+response.status);
  if(path===home&&method==='POST'&&response.ok&&fault.drop){
   fault.drop=false;return route.fulfill({status:503,json:{error:'模拟落库后回执丢失'}})
  }
  await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:bytes})
 });
 // 各场所只预置一份独立的街道入口画面。此后的步行、交互、切楼和刷新均走页面原流程。
 await p.addInitScript(key=>{
  const seed=sessionStorage.getItem('streetStart');
  if(seed){sessionStorage.removeItem('streetStart');localStorage.setItem(key,seed)}
 },'xile.world63.visual-return.v1:'+scope);
 await p.route(origin+'/start',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>本地隔离</title>'}));
 await p.goto(origin+'/start');
 const go=async id=>{
  const pose=door(id);
  await p.evaluate(pose=>sessionStorage.setItem('streetStart',JSON.stringify(pose)),pose);
  await p.goto(origin+'/open-world');
  await p.waitForFunction(({x,y})=>{
   const game=document.querySelector('#game');
   return +game?.dataset.x===x&&+game?.dataset.y===y&&!document.body.hasAttribute('data-world63-map-loading')
  },pose);
  await action();
  await p.waitForSelector('#game[data-floor="1"]');
  return pose
 };
 const shot=async name=>{
  if(process.env.TEAM5_SHOTS)await p.screenshot({path:join(process.env.TEAM5_SHOTS,name+'.png')})
 };
 const status=()=>p.locator('#status').textContent();
 const modal=p.locator('#placeNote'),market=p.locator('#society'),editor=p.locator('#atelier');
 const tap=async selector=>{await p.tap(selector);await p.waitForTimeout(160)};
 const press=async (dialog,name)=>{await dialog.getByRole('button',{name,exact:typeof name==='string'}).tap();await p.waitForTimeout(160)};
 const menu=name=>press(modal,name),edit=name=>press(editor,name),shop=name=>press(market,name);
 const action=()=>tap('#action');
 const arrival=async k=>{
  await p.waitForFunction(place=>!document.querySelector('#action').disabled&&(
   document.querySelector('#places .selected')?.dataset.place===place||
   document.querySelector('#status').textContent.includes('走不通')),k);
  assert.equal(await p.locator('#places .selected').getAttribute('data-place'),k)
 };
 const walk=async k=>{await tap('#places [data-place="'+k+'"]');await arrival(k)};
 const use=async k=>{await walk(k);await action()};
 const waitHome=()=>p.waitForSelector('[data-place="home-build-edit"]');
 const emptyHome=()=>p.waitForSelector('[data-place="home-build-edit"]',{state:'detached'});
 const draftCount=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('xile.home-build.')).length);
 const position=()=>p.evaluate(()=>{const {x,y}=document.querySelector('#game').dataset;return [+x,+y]});
 const leave=async()=>{await shop('关闭');await market.waitFor({state:'hidden'})};
 const openMarket=()=>menu('市集 · 查看公寓租售');
 const hide=()=>modal.waitFor({state:'hidden'});
 const choose=async (unit,offer,confirm)=>{
  await openMarket();await p.locator('[aria-label="房源"]').selectOption(String(unit));
  const count=commands.length;
  await shop(offer);assert.equal(commands.length,count);
  await shop(confirm);await market.getByRole('button',{name:'回公寓'}).waitFor();
  await leave()
 };

 async function culture(){
  const amount=(await view()).account.deposit;
  const record=async (index,id)=>{
   const count=commands.length;
   await menu(/记录.*练习/);await hide();
   const state=await view(),book=state.me.leisure;
   assert.equal(commands.length,count+1);assert.equal(commands.at(-1).type,'leisure');
   assert.equal(book.active.index,index);assert.equal(book.active.room,id+':1');assert.equal(book.active.open,false);
   assert.equal(book.skills[index].days,1);assert.equal(state.account.deposit,amount);
   await shot('venue-'+index);console.log(id,book.album[0].line)
  };
  const puzzle=async()=>{
   await menu(/拼图/);
   const tiles=p.locator('#rides button:has(canvas)');
   assert.equal(await tiles.count(),4);
   for(let i=0;i<4;i++){
    const labels=await tiles.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
    const order=labels.map(label=>/树冠左侧|左侧雨篷/.test(label)?0:/树冠右侧|右侧雨篷/.test(label)?1:/树干|左下角/.test(label)?2:3);
    const n=order.findIndex((k,i)=>k!==i);if(n===-1)break;
    await tiles.nth(n).tap();await tiles.nth(order.indexOf(n)).tap()
   }
   await modal.getByText(/拼好了/).waitFor()
  };
  const mall='road-965959729',gallery='road-965626456',library='road-964293660',theater='road-963543820';
  await go(mall);await use('service');
  await menu('步行去橱窗展柜');await arrival('mall-showcase');await action();
  await shot('cabinet');
  await menu('点亮展柜灯');await p.waitForSelector('#game[data-sunny-showcase="lit"]');
  await action();await puzzle();await record(2,mall);
  await go(gallery);await use('service');await puzzle();await record(0,gallery);
  await go(library);await use('service');await menu('翻阅短篇');await menu('读完了');
  await menu(/裁缝铺|连起七座桥的弧线|夹进了湿纸船/);await record(4,library);
  await p.setViewportSize({width:844,height:390});
  await go(theater);
  // 横屏收起地点栏，实按摇杆从入口向上走到问询处。
  const stick=await p.locator('#stick').boundingBox(),touch=await p.context().newCDPSession(p);
  try{
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
    {x:stick.x+stick.width/2,y:stick.y+stick.height*.18}
   ]});
   await p.waitForFunction(()=>Math.abs(+document.querySelector('#game').dataset.y-250)<26)
  }finally{
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach()
  }
  await arrival('service');await action();await menu('排练一段舞');
  const sequence=(await p.locator('#body').textContent()).split('\n')[1].split(' → ');
  await menu('开始排练');for(const step of sequence)await menu(step);
  await record(3,theater);
  await p.setViewportSize({width:390,height:844});
  const rows=(await view()).me.leisure.album;
  await go('road-965043220');await use('service');await menu('翻阅短篇');await menu('读完了');
  await shot('bookshop');
  await menu(/裁缝铺|连起七座桥的弧线|夹进了湿纸船/);await menu('仅体验');
  assert.deepEqual((await view()).me.leisure.album,rows)
 }


 async function owner(){
  const homeId=apartment(6).id,front=await go(homeId);
  const price=first.homeMarket.quotes.find(([unit])=>unit===6)[2],balance=first.account.deposit-price;
  await use('service');await choose(6,/^购买 \d+ 元$/,'确认购入');
  const bought=await view();
  assert.equal(bought.me.homeTitle.room,'401');assert.equal(bought.account.deposit,balance);
  await shot('apartment');console.log('购入 401，实付',price);
  await action();await modal.getByText(/401 室/).waitFor();
  await menu(/步行去电梯/);await arrival('stairs');await action();
  fault.read=true;await menu(/^4F/);
  await p.waitForSelector('#game[data-floor="4"]');
  await use('service');await menu('读取公寓装修');await waitHome();
  assert.equal(fault.read,false);
  await use('home-furn-table');await menu(/吃一整份/);await hide();
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('用餐后体力'));
  await shot('meal');const meal=await view();assert.equal(meal.me.bag[6],0);assert.equal(meal.me.energy,55);
  await action();await menu(/吃一份分餐/);await hide();
  const part=await view();assert.equal(part.me.servings,1);assert.equal(part.me.energy,72);
  await use('home-furn-bed');await menu(/休息 ·/);await hide();
  await shot('rest');const rest=await view();assert.equal(rest.me.rested,rest.tick);assert.equal(rest.me.energy,100);
  await action();assert.equal(await modal.getByRole('button',{name:/休息 ·/}).count(),0);await menu('离开');
  console.log('餐桌、分餐和休息均已核实，体力',rest.me.energy);
  await use('home-build-edit');await editor.waitFor();
  await edit('沙发');await edit('右移');await edit('地板');await edit('存草稿');
  await shot('editor');assert.equal(await draftCount(),2);
  fault.drop=true;await edit('确认装修');await editor.getByText(/可重试同一笔/).waitFor();
  await shot('retry');await edit('确认装修');await editor.waitFor({state:'hidden'});
  assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
  const result=await view(home);
  assert.equal(result.revision,1);assert.equal(result.plan.floor,1);
  assert.equal(result.plan.items.find(o=>o.kind==='sofa').x,366);
  assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE request_id LIKE 'world63-home-build:%'").get().n,1);
  assert.equal((await view()).account.deposit,balance);
  await walk('home-furn-sofa');const feet=await position();
  assert.ok(blocker(homeId+':4',...feet,world,true),'此位置在公共大厅会被柜台挡住');
  await p.waitForFunction(({scope,feet})=>{
   const saved=JSON.parse(localStorage.getItem('xile.world63.visual-return.v1:'+scope));
   return saved?.floor===4&&saved.x===feet[0]&&saved.y===feet[1]
  },{scope,feet});
  await p.reload();await waitHome();await arrival('home-furn-sofa');
  assert.deepEqual(await position(),feet);
  await action();assert.match(await status(),/坐下/);
  console.log('丢失回执重试只写入一版，刷新恢复沙发落脚点',feet);
  await use('home-build-edit');await editor.waitFor();
  await edit('地板');await edit('存草稿');assert.ok(await draftCount());
  fault.revoke=true;await edit('确认装修');
  await editor.getByText(/已清除旧草稿/).waitFor();assert.equal(await draftCount(),0);
  assert.equal(await editor.getByRole('button',{name:'确认装修'}).isDisabled(),true);
  await edit('退出');await editor.waitFor({state:'hidden'});
  await action();await editor.waitFor();await edit('地板');await edit('存草稿');assert.ok(await draftCount());
  await edit('退出');await use('service');await openMarket();
  await shop(/^售回 \d+ 元$/);await shop('确认售回');await p.waitForSelector('[aria-label="房源"]');await leave();
  await emptyHome();assert.equal(await draftCount(),0);
  const sold=await view();
  assert.equal(sold.me.homeTitle,undefined);assert.equal(sold.account.deposit,balance+Math.floor(price*.9));
  assert.equal((await view(home,403)).code,'lease');
  await use('exit');await p.waitForSelector('#game[data-floor="1"]');await action();
  await p.waitForFunction(()=>!document.querySelector('#game').dataset.floor);
  assert.deepEqual(await position(),[front.x,front.y]);
  await shot('sale');console.log('售回后布局和草稿已移除，回到实际门点',front.x,front.y)
 }


 async function tenant(){
  const id=apartment(0).id,front=await go(id),before=await view();
  const rent=before.homeMarket.quotes.find(([unit])=>unit===0)[1];
  await use('service');await choose(0,/^租七天 \d+ 元$/,'确认租住七天');
  const rented=await view();
  assert.equal(rented.me.lease.room,'101');assert.equal(rented.account.deposit,before.account.deposit-rent);
  await action();await menu('读取公寓装修');await waitHome();
  assert.equal((await view(home)).revision,0);
  await use('home-furn-lamp');assert.match(await status(),/关灯/);
  await action();assert.match(await status(),/开灯/);
  await use('home-furn-plant');assert.match(await status(),/花开/);
  await use('home-furn-tv');assert.match(await status(),/看电视/);
  await action();assert.match(await status(),/结束使用/);
  await use('service');
  await openMarket();await market.getByRole('button',{name:'回公寓'}).waitFor();
  shift=rented.me.lease.until*shiftMs-start;
  await market.getByText('原租约已到期。',{exact:true}).waitFor();
  assert.equal(await market.getByRole('button',{name:'回公寓'}).count(),0);
  await leave();await emptyHome();assert.equal((await view(home,403)).code,'lease');
  await use('exit');await p.waitForFunction(()=>!document.querySelector('#game').dataset.floor);
  assert.deepEqual(await position(),[front.x,front.y]);
  assert.equal((await view()).account.deposit,rented.account.deposit);
  await shot('rent-end');console.log('租住 101，实际到期后不可再编辑，可正常出门，租金',rent)
 }

 try{
  if(group!=='housing')await culture();
  if(group!=='culture'){await owner();await tenant()}
  assert.deepEqual(errors,[]);
  console.log('隔离浏览器通过',group,'操作',commands.map(c=>c.op||c.type).join(', '))
 }catch(error){
  console.error('现场',await position(),await status(),await p.locator('dialog[open]').allInnerTexts().then(xs=>xs.map(x=>x.slice(0,240))),errors);
  throw error
 }
}finally{await browser.close();env.db.close()}
