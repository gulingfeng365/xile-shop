// Local browser integration using native fullscreen and synthetic clock responses only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.join(__dirname,'..','site'),shots=process.env.STREET_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const mime={'.html':'text/html','.jpg':'image/jpeg','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.glb':'model/gltf-binary','.svg':'image/svg+xml'};
let hour=12;
const server=http.createServer((q,r)=>{
 const {pathname:p}=new URL(q.url,'http://localhost');
 if(p==='/api/world/clock'){
   r.setHeader('content-type','application/json');return r.end(JSON.stringify({ok:true,worldMs:Date.UTC(2026,11,15,hour-8),rate:50,offsetMinutes:480}));
 }
 if(p.startsWith('/api/')){r.writeHead(401,{'Content-Type':'application/json'});return r.end('{}');}
 const f=path.resolve(root,'.'+p+(p.endsWith('/')?'index.html':path.extname(p)?'':'.html'));
 if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}
 r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+server.address().port,errors=[];
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 let p;
 async function shot(name){
   if(!shots)return;
   await p.waitForTimeout(350);
   await p.screenshot({path:path.join(shots,name+'.jpg'),type:'jpeg',quality:92});
 }
 async function open(width,link,spawn){
   if(p)await p.close();
   p=await browser.newPage({viewport:{width,height:width<500?844:720},hasTouch:width<500,isMobile:width<500,deviceScaleFactor:1,reducedMotion:'reduce'});
   p.setDefaultTimeout(45000);
   const seen=[];
   p.on('pageerror',e=>{errors.push(String(e));console.error(e);});
   p.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('401'))console.warn(msg.text().slice(0,220));});
   p.on('request',r=>seen.push(new URL(r.url()).pathname));
   await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   if(spawn)await p.addInitScript(p=>sessionStorage.setItem('xile-world-handoff-v1',JSON.stringify({from:'legacy',to:'three',at:Date.now(),p})),spawn);
   if(link.startsWith('/'))await p.goto(base+link);
   else{
     await p.goto(base+'/');await shot('map-'+width);
     await p.locator('.south-link a').filter({hasText:link}).click();
   }
   await shot('start-'+width);
   assert.ok(!seen.some(x=>x.endsWith('.glb')||x.includes('three.module')||x.endsWith('south.js')));
   await p.locator('#enter').click();
   await p.waitForFunction(()=>document.fullscreenElement?.id==='exp-view'&&document.querySelector('#world').dataset.worldX&&!document.querySelector('#hud').hidden);
   return seen;
 }
 const hasText=t=>p.waitForFunction(t=>!document.querySelector('#door').hidden&&document.querySelector('#door').textContent.includes(t),t);
 const floor=(n,u=0)=>p.waitForFunction(([n,u])=>{
   const v=document.querySelector('#exp-view').dataset;return +v.floor===n&&+v.unit===u;
 },[n,u]);
 async function walk(key,t){
   await p.keyboard.down(key);
   try{await hasText(t);}finally{await p.keyboard.up(key);}
 }
 const act=async()=>{await p.keyboard.press('e');};
 async function choose(n){
   const menu=p.locator('#house-lift');
   await menu.locator('button[data-floor="'+n+'"]').click();
   await floor(n);
 }
 try{
   await open(1152,'从南区街口出发');
   await p.waitForFunction(()=>document.querySelector('#world').dataset.district==='canopy,facades,props'&&document.querySelector('#world').dataset.person==='ready'&&document.querySelector('#world').dataset.parkedCar==='ready'&&document.querySelector('#world').dataset.martAsset==='blender-glb');
   assert.ok(await p.locator('#walk-cover').evaluate(img=>img.naturalWidth>0));
   await p.waitForFunction(()=>document.querySelector('#world-date').textContent.startsWith('银杏南路 · 12:'));
   assert.equal(await p.locator('#world').getAttribute('data-mart-asset'),'blender-glb');
   await shot('street');
   await p.keyboard.press('m');
   assert.equal(await p.locator('#walk-destinations [data-route]').count(),49);
   await shot('navigation');
   await p.locator('[data-route="/explore?visit=s6-3"]').click();
   assert.ok(await p.evaluate(()=>window.XileWaypoints.route().length>1));
   await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#world').dataset.worldZ< -18);
   await p.keyboard.up('w');
   await p.locator('#reset').click();await p.waitForFunction(()=>+document.querySelector('#world').dataset.worldZ===1.3);
   assert.ok(await p.evaluate(()=>!window.XileWaypoints.goal()&&document.querySelector('#world-date').textContent.startsWith('银杏路 · ')));
   await shot('old-town');
   console.log('District packs, 49 destinations, south street and reset passed');
   await open(1152,'/explore?transfer=street&people=off&noCar=1',{x:10.4,z:-66.45,a:Math.PI,pitch:.03});
   await hasText('南栖里3座');await shot('tower-door');await act();await floor(1);
   await shot('lobby');await walk('w','乘电梯');await act();
   assert.equal(await p.locator('#house-lift button[data-floor]').count(),23);
   await shot('lift');await choose(23);
   await shot('hall');
   await walk('w','2301');await act();await floor(23,1);
   await shot('flat');await hasText('回到走廊');await act();await floor(23);
   await walk('w','乘电梯');await act();await choose(1);
   await walk('w','返回街区');await act();
   await p.waitForFunction(()=>!document.querySelector('#exp-view').dataset.building);
   assert.equal(await p.locator('#world').getAttribute('data-world-z'),'-66.450');
   await shot('back-outside');console.log('Tower door → lobby → 23F → 2301 → lobby → same street passed');
   hour=21;
   const mobileRequests=await open(390,'梧桐里 2 号');await floor(1);
   await p.waitForFunction(()=>document.querySelector('#world-date').textContent.includes('21:'));
   await shot('mobile-house');
   await walk('a','走楼梯');await p.locator('#door').tap();
   await p.locator('#house-lift button[data-floor="3"]').tap();await floor(3);await shot('mobile-study');
   await p.locator('#door').tap();await choose(1);
   assert.equal(mobileRequests.filter(url=>url.endsWith('.glb')).length,0,'indoor visit loaded street models');
   await p.locator('#reset').tap();
   await p.waitForFunction(()=>document.querySelector('#world').dataset.martAsset==='blender-glb'&&document.querySelector('#world').dataset.parkedCar==='ready');
   assert.ok(mobileRequests.some(url=>url.endsWith('ginkgo-walker.glb')));
   console.log('No GLB downloads inside, streamed on exit');
   await p.waitForFunction(()=>!document.querySelector('#exp-view').dataset.building);
   await p.locator('#walk-route').tap();await p.locator('.walk-tabs button').last().tap();
   assert.equal(await p.locator('.local-stops:visible button').count(),26);
   await p.locator('[data-route="/explore?visit=s6-4"]').tap();
   assert.ok(await p.evaluate(()=>window.XileWaypoints.route().length>1));
   console.log('Touch controls, 3-storey home, world time and navigation passed');
   await open(1152,'/explore?district=south&people=off&noCar=1');
   await p.waitForFunction(()=>document.querySelector('#world-date').textContent.includes('21:'));
   await shot('night');await p.evaluate(()=>document.exitFullscreen());await p.waitForURL(base+'/');
   assert.deepEqual(errors,[]);
 }catch(e){
    console.error(await p?.evaluate(()=>({view:{...document.querySelector('#exp-view')?.dataset},pose:{...document.querySelector('#world')?.dataset},text:document.body.innerText.slice(-450)})));
    await shot('failed');throw e;
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
