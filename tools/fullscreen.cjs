const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'),http=require('node:http');
const root=path.join(__dirname,'..','site');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.glb':'model/gltf-binary','.png':'image/png'};
const srv=http.createServer((q,r)=>{
 const u=new URL(q.url,'http://localhost'),p=u.pathname;
 if(p.startsWith('/api/')){r.writeHead(401,{'Content-Type':'application/json'});return r.end('{}');}
 const rel=p.endsWith('/')?p+'index.html':path.extname(p)?p:p+'.html';
 const f=path.resolve(root,'.'+rel);
 if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}
 r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+srv.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||'/tmp/xile-graphics/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 try{
  const proof=[];
  for(const width of [390,940]){
    const page=await browser.newPage({viewport:{width,height:width<500?844:710},hasTouch:width<500,isMobile:width<500,deviceScaleFactor:1});
    const req=[],errs=[];page.on('request',r=>req.push(new URL(r.url()).pathname));page.on('pageerror',e=>errs.push(String(e)));
    await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    await page.goto(base+'/');
    await page.getByRole('link',{name:/进入第一人称漫游/}).click();
    await page.waitForURL(base+'/explore');
    assert.equal(await page.locator('#world').isVisible(),false);
    assert.equal(await page.locator('#exp-canvas').count(),0);
    assert.equal(req.some(u=>u.endsWith('.glb')||u.includes('three.module')||u==='/explore.js'),false);
    await page.locator('#enter').click();
    await page.waitForFunction(()=>document.fullscreenElement?.id==='exp-view'&&document.getElementById('world')?.dataset.person==='ready'&&document.getElementById('world')?.dataset.parkedCar==='ready',null,{timeout:60000});
    assert.ok(req.some(u=>u.endsWith('/ginkgo-walker.glb')));
    assert.equal(req.some(u=>u==='/explore.js'),false);
    assert.deepEqual(errs,[]);
    proof.push({width,mainMapOriginalLink:true,noEarlyAssets:true,afterFullscreen:'Three.js + all 3 models'});
    await page.close();
  }
  const denied=await browser.newPage();
  const req=[];denied.on('request',r=>req.push(new URL(r.url()).pathname));
  await denied.addInitScript(()=>Element.prototype.requestFullscreen=()=>Promise.reject(Error('denied fixture')));
  for(const [route,button] of [['/explore','#enter'],['/explore-legacy','#legacy-enter']]){
    await denied.goto(base+route);await denied.locator(button).click();
    await denied.waitForFunction(()=>!document.fullscreenElement);
    assert.equal(await denied.locator('#exp-view').isVisible(),false);
  }
  assert.equal(req.some(u=>u.endsWith('.glb')||u.includes('three.module')||u==='/explore.js'),false);
  proof.push({explicitDenialStopsRenderer:['modern','legacy']});
  await denied.close();
  const legacy=await browser.newPage({viewport:{width:940,height:710}});
  const reads=[];legacy.on('request',r=>reads.push(new URL(r.url()).pathname));
  await legacy.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  await legacy.goto(base+'/explore-legacy');
  assert.equal(reads.includes('/explore.js'),false);
  await legacy.locator('#legacy-enter').click();
  await legacy.waitForFunction(()=>document.fullscreenElement?.id==='exp-view'&&document.getElementById('exp-canvas')?.dataset.worldZ, null,{timeout:60000});
  assert.ok(reads.includes('/explore.js'));
  await legacy.evaluate(()=>document.exitFullscreen());
  await legacy.waitForURL(base+'/explore-legacy');
  await legacy.locator('#legacy-enter').waitFor({state:'visible'});
  proof.push({legacyOnlyAfterFullscreen:true,legacySceneStopsOnExit:true});
  console.log(JSON.stringify(proof));
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);srv.close();process.exitCode=1;});
