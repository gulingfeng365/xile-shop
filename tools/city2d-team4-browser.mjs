// 仓库根目录获取共享浏览器锁后，运行 CITY_NATIONAL=1 node tools/city2d-team4-browser.mjs。
// 可在末尾加 --integrated 使用已接线源码，或给出本地候选 Worker 的 .mjs 文件路径。
// 只在临时副本套用交接补丁，请求拦截到内存 Worker，不读本机账号。
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync,mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
assert.equal(process.env.CITY_NATIONAL,'1','请设置 CITY_NATIONAL=1');
function fixtureAssets(){
 const cwd=mkdtempSync(join(tmpdir(),'city2d-team4-'));
 try{
  cpSync('site',join(cwd,'site'),{recursive:true});
  if(!process.argv.includes('--integrated')){
   const patch=readFileSync('tools/city2d-team4-integration.patch');
   execFileSync('git',['apply','--whitespace=error','-'],{cwd,input:patch})
  }
  // d17b5ad 的清单漏列了两个已被引用的试点，入口脚本路径也落后于版本号。
  // 仅补测试包，不修改工作树的构建器、入口或资源。
  const builder='tools/build-city2d-worker.py';
  let source=readFileSync(builder,'utf8');
  for(const name of ['city2d-population-lifecycle-pilot.js','city2d-occupation-market-pilot.js']){
   if(!source.includes("'"+name+"'")){
    console.log('仅临时清单补入',name);
    source=source.replace("('open-world.html','city2d.html'", "('open-world.html','city2d.html','"+name+"'");
   }
  }
  mkdirSync(join(cwd,'tools'));
  writeFileSync(join(cwd,builder),source);
  const built=execFileSync('python3',[builder,'--world63-owner-rollout'],{cwd,maxBuffer:16*1024*1024,encoding:'utf8'});
  const files=JSON.parse(built.split('\n')[0].slice('const files = '.length,-1));
  const key='/open-world.html',html=gunzipSync(Buffer.from(files[key],'base64')).toString();
  if(html.includes('src="/city2d.js?')){
   console.log('仅临时入口修正主脚本资源路径');
   files[key]=gzipSync(html.replace('src="/city2d.js?','src="/world63-assets/city2d.js?')).toString('base64')
  }
  return files
 }finally{rmSync(cwd,{recursive:true,force:true})}
}
const source=process.argv[2];
assert.ok(process.argv.length<=3&&(!source||source==='--integrated'||source.endsWith('.mjs')),
 '使用 --integrated 或本地 .mjs 文件');
globalThis.fetch=()=>assert.fail('浏览器回归不能访问外部服务');
const edge=source&&source!=='--integrated'?
 (await import(pathToFileURL(resolve(source)).href)).default:world63OwnerEntry(fixtureAssets());
assert.equal(typeof edge?.fetch,'function','候选文件应导出 Worker');
const env=sandbox(),raw=1802479753842;
let paused=true,epoch=performance.now();
const clock=()=>{const elapsed=paused?0:Math.floor(performance.now()-epoch);return {protocol:'world63-dual-phase-v1',motionMs:100000+elapsed,worldMs:raw+Math.floor(1.5*elapsed),paused,rate:paused?0:1.5,revision:1}};
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock())}});
const a=await guest(env.db),b=await guest(env.db);
env.XILE_OWNER_UID=a.id;
const actor={...newBlankPlayer(),cid:'fixture-team4',health:46,generation:2,vitals:{natural:0,armor:{head:{key:'helmet-lv2',max:16,durability:4}}}};
for(const [who,row] of [[a,newBlankPlayer()],[b,newBlankPlayer()]])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(who.id,JSON.stringify(row));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(actor),a.id);
for(const migration of ['nutrition','practice-rounds'])env.db.exec(readFileSync('database/migrations/'+migration+'.sql','utf8'));
env.db.prepare("INSERT INTO orders VALUES(?,?,?,18,'')").run('order-a',a.id,'order');
env.db.prepare("INSERT INTO order_items VALUES(?,?,?,?,18,?,18)").run(a.id,'order-a','notes','旅行笔记本',1);
let notesGate=null,failBag=false;
const errors=[],unexpected=[],motions=[],cache=new Map(),calls={notes:0,bag:0,police:0,stride:0};
paused=false;epoch=performance.now();
let user=a; const origin='https://team4.invalid';
const api='/api/world/world63/society';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-dev-shm-usage','--disable-background-networking','--disable-gpu']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(30000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  const method=req.method(),body=req.postData()??undefined;
  if(url.origin!==origin||method!=='GET'&&!(method==='POST'&&(url.pathname===api+'/presence'||
      url.pathname===api&&['stride','pulse'].includes(JSON.parse(body).type)))){
   unexpected.push(method+' '+url.pathname);return route.abort()
  }
  if(method==='POST'&&url.pathname===api&&JSON.parse(body).type==='stride')calls.stride++;
  if(url.pathname===api&&url.searchParams.get('feed')==='police')calls.police++;
  if(url.pathname===api+'/official-backpack'){
   if(url.searchParams.has('sku')){
    calls.notes++;
    if(notesGate)await notesGate.promise
   }else{
    calls.bag++;
    if(failBag)return route.fulfill({status:503,body:''})
   }
  }
  const asset=url.pathname.startsWith('/world63-assets/');
  if(asset&&cache.has(req.url()))return route.fulfill(cache.get(req.url()));
  const headers={...req.headers(),Cookie:'__Host-xile_session='+user.token};
  const out=await edge.fetch(new Request(url,{method,headers,body}),env);
  if(method==='POST'&&url.pathname===api&&JSON.parse(body).type==='stride'){
   const op=JSON.parse(body),result=await out.clone().json();
   motions.push({status:out.status,run:op.run,confirmed:result.me?.effort?.running})
  }
  const reply={status:out.status,headers:Object.fromEntries(out.headers),body:Buffer.from(await out.arrayBuffer())};
  if(asset&&out.ok)cache.set(req.url(),reply);
  await route.fulfill(reply)
 });
 const loaded=async()=>{
  await p.goto(origin+'/open-world',{timeout:150000});
  await p.waitForFunction(()=>document.querySelector('#game')?.dataset.x&&!document.body.hasAttribute('data-world63-map-loading'));
  await p.waitForSelector('#world63Condition:not([hidden])')
 };
 const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const rotate=async(width,height)=>{await p.setViewportSize({width,height});await settle()};
 const hidden=async flag=>p.evaluate(value=>{
  Object.defineProperty(document,'hidden',{configurable:true,value});
  document.dispatchEvent(new Event('visibilitychange'))
 },flag);
 const openBag=async()=>{
  if(!await p.locator('#pocket').isVisible())await p.tap('#mapToolsToggle');
  await p.tap('#pocket');
  await p.waitForSelector('#armory[open] #officialMapBackpack [data-shelf-refresh]:enabled',{state:'attached'})
 };
 const closeBag=async()=>{
  await p.tap('#armory [aria-label="关闭背包"]');await p.waitForSelector('#armory',{state:'hidden'});await settle()
 };
 const equipped='#armory [data-backpack-equipment="super-walk"] button';
 const note=p.getByRole('button',{name:'拿出旅行笔记本'});
 const values=()=>p.evaluate(()=>Array.from(document.querySelectorAll('#world63Condition label:not([hidden]) [data-vital-value]'),e=>e.textContent));
 const rect=selector=>p.locator(selector).boundingBox();
 const disjoint=(a,b)=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y;
 const within=(a,b)=>a.x>=b.x&&a.y>=b.y&&a.x+a.width<=b.x+b.width&&a.y+a.height<=b.y+b.height;
 const screenshot=async name=>{
  if(process.env.TEAM4_SHOTS)await p.screenshot({path:join(process.env.TEAM4_SHOTS,name+'.png')})
 };
 await loaded();
 assert.deepEqual(await values(),['46/100','4/46','4/16']);
 await p.waitForSelector('#stick');
 const ring=await rect('#stick');
 const session=await p.context().newCDPSession(p);
 const touch={x:ring.x+ring.width*.8,y:ring.y+ring.height*.5};
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
 await p.waitForFunction(()=>document.querySelector('#stick i').style.transform.includes('translate'));
 await rotate(640,320);
 await p.waitForFunction(()=>!document.querySelector('#stick i').style.transform);
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 for(const [width,height] of [[640,320],[844,390],[320,740],[390,844]]){
  await rotate(width,height);
  const health=await rect('#world63Condition'),stick=await rect('#stick'),area=await rect('.world');
  assert.ok(disjoint(health,stick)&&within(health,area)&&within(stick,area),JSON.stringify({width,height,health,stick,area}));
  await screenshot('状态-'+width);
  await p.tap('#viewToolsToggle');await settle();
  for(const name of ['#turnLeft','#turnRight','#north','#zoomIn']){
   const target=await rect(name);
   assert.ok(target&&disjoint(target,health),JSON.stringify({width,name,target,health}))
  }
  const yaw=Number(await p.locator('#game').getAttribute('data-yaw'));
  await p.tap('#turnRight');
  await p.waitForFunction(previous=>Number(document.querySelector('#game').dataset.yaw)!==previous,yaw);
  await p.tap('#north');await p.waitForFunction(()=>document.querySelector('#game').dataset.yaw==='0');
  await p.tap('#viewToolsToggle')
 }
 console.log('通过 · 触点取消、横竖屏状态条、视角旋转与回正');
 await p.tap('#viewToolsToggle');await p.tap('#mapPresentationEnter');
 await p.waitForSelector('.frame[data-map-presentation]');
 const mode=await p.locator('.frame').getAttribute('data-map-presentation');
 assert.ok(['native','immersive'].includes(mode));
 await rotate(844,390);
 const expanded=await rect('#stick');
 assert.ok(expanded.width>ring.width&&disjoint(expanded,await rect('#world63Condition')));
 await p.tap('#mapPresentationExit');await p.waitForSelector('.frame[data-map-presentation]',{state:'detached'});
 await rotate(390,844);
 assert.equal((await rect('#stick')).width,ring.width);
 assert.equal(await p.locator('#eyeToggle').isVisible(),false);
 console.log('通过 · 扩展视图旋转和退出，保留正式地图视角限制',mode);
 await p.tap('#run');
 const stride=run=>p.waitForResponse(res=>{
  const req=res.request();
  if(req.method()!=='POST'||new URL(req.url()).pathname!==api)return false;
  const op=req.postDataJSON();return op.type==='stride'&&op.run===run
 });
 // 两个响应都从按键前开始监听。慢帧可能在等待耐力条时已触发自动停步。
 async function sprint(){
  const moving=Promise.all([stride(true),p.waitForSelector('#breath:not([hidden])')]);
  await p.keyboard.down('ArrowRight');
  try{await moving}finally{await p.keyboard.up('ArrowRight')}
 }
 await Promise.all([stride(false),sprint()]);
 await p.tap('#run');
 assert.ok(motions.some(q=>q.run===true&&q.confirmed===true&&q.status===200),JSON.stringify(motions));
 assert.deepEqual(motions.at(-1),{status:200,run:false,confirmed:false});
 console.log('通过 · 跑步、耐力显示及服务器确认停止');
 await openBag();
 assert.match(await p.locator('#armory [data-shield-details]').innerText(),/基础护盾 0\/30.*头部 4\/16/);
 assert.equal(await p.locator(equipped).innerText(),'装备');
 await p.tap(equipped);await p.waitForSelector(equipped+'[aria-pressed="true"]');
 await screenshot('背包');
 await closeBag();
 assert.equal(await p.evaluate(()=>document.activeElement.id),'mapToolsToggle');
 await loaded();await openBag();
 await p.waitForSelector(equipped+'[aria-pressed="true"]');
 assert.equal(await p.locator(equipped).innerText(),'卸下');
 await hidden(true);
 assert.equal(await p.locator('#officialMapBackpack ul li, #armory [data-worn-protection]:not([hidden])').count(),0);
 await hidden(false);
 await p.waitForSelector(equipped+'[aria-pressed="true"]');
 await p.tap(equipped);await p.waitForSelector(equipped+'[aria-pressed="false"]');
 console.log('通过 · 刷新重验、模拟后台恢复和主动卸下，旧护具保留真实耐久');
 await note.waitFor();
 notesGate=Promise.withResolvers();
 const reading=p.waitForRequest(req=>req.url().includes('official-backpack?sku=notes'));
 await note.tap();await reading;
 await closeBag();await openBag();
 notesGate.resolve();notesGate=null;await settle();
 assert.notEqual(await p.locator('#game').getAttribute('data-item'),'owned-notebook');
 await note.tap();await p.waitForSelector('#game[data-item="owned-notebook"]');
 assert.equal(await p.locator('#armory').isVisible(),false);
 await p.tap('#useItem');await p.waitForSelector('#society[open] [data-personal-journal]');
 await screenshot('笔记本');
 await p.keyboard.press('Escape');await p.waitForSelector('#society',{state:'hidden'});
 assert.ok(calls.notes>=3);
 await openBag();await p.getByRole('button',{name:'收起旅行笔记本'}).tap();await closeBag();
 assert.notEqual(await p.locator('#game').getAttribute('data-item'),'owned-notebook');
 console.log('通过 · 延迟的持用请求、重新拿出、翻看与收回正式笔记本');
 await p.tap('#world63PhoneLink');
 await p.waitForFunction(()=>document.querySelector('#world63PoliceStatus').textContent.includes('暂无'));
 await rotate(640,320);
 await p.locator('#streetPhoneDialog').evaluate(el=>el.scrollTop=el.scrollHeight);await settle();
 const button=await rect('#streetPhoneDialog form button');
 assert.ok(within(button,await rect('#streetPhoneDialog'))&&button.width>=44&&button.height>=44);
 await screenshot('手机');
 await hidden(true);assert.equal(await p.locator('#world63PoliceStatus').textContent(),'');
 await hidden(false);await p.waitForFunction(()=>document.querySelector('#world63PoliceStatus').textContent.includes('暂无'));
 await p.tap('#streetPhoneDialog form button');await p.waitForSelector('#streetPhoneDialog',{state:'hidden'});
 assert.ok(calls.police>=2);
 console.log('通过 · 手机横屏滚动、模拟后台后只读恢复与关闭');
 await rotate(390,844);
 failBag=true;await openBag();
 assert.match(await p.locator('#officialMapBackpack [role=status]').innerText(),/暂时无法读取/);
 failBag=false;await p.tap('#officialMapBackpack [data-shelf-refresh]');await note.waitFor();
 await hidden(true);user=b;await hidden(false);
 await p.waitForSelector('#armory',{state:'hidden'});
 await loaded();await openBag();
 assert.deepEqual(await values(),['100/100','30/30']);
 assert.equal(await p.locator(equipped).count(),0);
 assert.equal(await note.count(),0);
 assert.match(await p.locator('#officialMapBackpack ul').innerText(),/当前没有未使用/);
 await closeBag();
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log('通过 · 读取失败重试、切换角色、空库存和无护具默认状态',calls)
}catch(error){
 console.error('隔离回归失败时的调用数与步态回执',calls,motions);
 throw error
}finally{
 notesGate?.resolve();await browser.close();env.db.close()
}
