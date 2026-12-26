const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict'),http=require('http');
const site=path.resolve(__dirname,'../site');
const shots=process.env.STREET_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const server=http.createServer((q,r)=>{
 const p=new URL(q.url,'http://localhost').pathname;
 if(p.startsWith('/api/')){r.writeHead(401,{'Content-Type':'application/json'});return r.end('{}');}
 const f=path.resolve(site,'.'+p+(path.extname(p)?'':'.html'));
 if(!f.startsWith(site+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}
 r.setHeader('Content-Type',({'.jpg':'image/jpeg','.glb':'model/gltf-binary','.js':'text/javascript','.html':'text/html','.webp':'image/webp','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const root='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 try{
  const {lots}=await import(path.join(site,'three-walk/lots.js'));
  console.log('lots',lots.length);
  for(const [name,width,height,pose,lot] of [
   ['full',940,710,{x:0,z:-13,a:Math.PI,pitch:.11}],
   ['tower',1020,660,{x:lots[3].x,z:lots[3].front+2.48,a:Math.PI,pitch:.18}, lots[3]],
   ['house',390,844,{x:lots.at(-1).x,z:lots.at(-1).front+2.45,a:Math.PI,pitch:.16},lots.at(-1)],
   ['furniture',980,670,{x:-19,z:-24.94,a:-Math.PI*.37,pitch:-.12}],
   ['streetview',940,710,{x:0,z:-35.8,a:Math.PI*.64,pitch:.16}],
   ['north',940,710,{x:0,z:17,a:0,pitch:0}],
   ['fallback',940,710,{x:0,z:-14,a:Math.PI,pitch:0}]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500,deviceScaleFactor:1,reducedMotion:'reduce'});
   page.setDefaultTimeout(45000);
   const req=[],errs=[];
   page.on('request',r=>req.push(new URL(r.url()).pathname));page.on('pageerror',e=>{console.error(e);errs.push(String(e))});
   page.on('response',r=>{if(r.status()===404&&!r.url().endsWith('favicon.ico'))errs.push('404 '+r.url())});
   await page.route('**/*',r=>r.request().url().startsWith(root+'/')&&!(name==='fallback'&&r.request().url().includes('lots.js'))?r.continue():r.abort());
   await page.addInitScript(p=>{sessionStorage.setItem('xile-world-handoff-v1',JSON.stringify({from:'three',to:'legacy',p,at:Date.now()}))},pose);
   await page.goto(root+'/explore-legacy?transfer=street');
   assert.ok(!req.some(r=>r.endsWith('lots.js')||r.endsWith('explore.js')||r.endsWith('.glb')));
   await page.locator('#legacy-enter').click();
   await page.waitForFunction(()=>document.fullscreenElement?.id==='exp-view'&&document.querySelector('#exp-canvas')?.dataset.worldZ&&document.querySelector('#exp-touch-venues button'));
   await page.waitForTimeout(450);
   const state=await page.evaluate(()=>({position:{...document.querySelector('#exp-canvas').dataset},buttons:document.querySelectorAll('#exp-touch-venues button').length,map:document.querySelector('#exp-map-dialog svg').getAttribute('viewBox'),prompt:document.querySelector('#exp-place').textContent, label:document.querySelector('#exp-enter').getAttribute('aria-label')}));
   assert.deepEqual(errs,[]);
   assert.equal(state.buttons,17+(name==='fallback'?0:lots.length));
   if(shots)await page.screenshot({path:path.join(shots,'legacy-'+name+'.png')});
   if(name==='full'||width<500){
    await page.locator('#exp-open-map').click();
    await page.waitForSelector('#exp-map-dialog[open]');
    if(shots)await page.screenshot({path:path.join(shots,'legacy-'+name+'-map.png')});
    const stop=page.locator('#exp-touch-venues button').filter({hasText:lots.at(-1).name});
    await stop.click();
    await page.waitForFunction(()=>!document.getElementById('exp-map-dialog').open&&window.XileWaypoints?.goal());
    const route=await page.evaluate(()=>window.XileWaypoints.route());
    assert.ok(route.length);
    if(name==='full'){
     const fails=await page.evaluate(()=>{
       const result=[];
       for(const l of window.XileLegacyDistrict.lots){
         const p=window.XileWaypoints;
         p.set({name:l.name,x:l.x,z:l.z,href:'/explore?visit='+l.id},{x:0,z:1.3});
         const q=p.route().at(-1);
         if(!q||Math.hypot(q.x-l.x,q.z-l.front-1.35)>.01)result.push(l.id);
       }
       return result;
     });
     console.log('routing failures',fails);assert.deepEqual(fails,[]);
     await page.keyboard.down('w');
     await page.waitForFunction(()=>Number(document.getElementById('exp-canvas').dataset.worldZ)<-16);await page.keyboard.up('w');
     console.log('walked south across seam');
    }
   }
   if(lot){
     assert.ok(state.label.includes(lot.name));assert.equal(state.position.portal,'yes');
     if(width<500)await page.locator('#exp-enter').tap();else await page.keyboard.press('e');
     await page.waitForURL(root+'/explore?visit='+lot.id);
     console.log('opened',lot.id);
     assert.equal(await page.evaluate(()=>!!document.fullscreenElement),false);
     await page.locator('#enter').click();
     await page.waitForFunction(id=>document.fullscreenElement?.dataset.building===id&&document.querySelector('#hud').hidden===false,lot.id,{timeout:45000});
     console.log('verified real 3D',await page.evaluate(()=>document.getElementById('house-status').textContent));
     if(shots)await page.screenshot({path:path.join(shots,'legacy-'+name+'-inside.png')});
     assert.deepEqual(errs,[]);
   }
   if(name==='north'){
    assert.ok(await page.evaluate(()=>document.getElementById('exp-district-info').dataset.zone==='court'));
   }
   if(!lot){
     await page.locator('#exp-fullscreen').click();
     await page.waitForURL(root+'/explore-legacy');
     await page.locator('#legacy-enter').waitFor({state:'visible'});
     assert.equal(await page.evaluate(()=>!!document.fullscreenElement),false);
   }
   assert.deepEqual(errs,[]);
   console.log('Passed',name,state.buttons);
   await page.close();
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1})
