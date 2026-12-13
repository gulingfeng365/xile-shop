const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
(async()=>{
 const dir=path.resolve(process.argv[2]),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
   const errs=[];page.on('pageerror',e=>errs.push(String(e)));
   await page.route(/^https?:/,r=>{errs.push('network');r.abort()});
   await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
   assert.equal(await page.locator('#period button').count(),7);
   for(const b of await page.locator('#period button').all()){
     await b.focus();await page.keyboard.press('Enter');assert.equal(await b.getAttribute('aria-pressed'),'true');
     assert(await page.locator('#overview').innerText());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await page.locator('#period button').first().click();
   await page.locator('summary').click();assert.equal(await page.locator('#fields p').count(),47);
   const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
   assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path())),JSON.parse(fs.readFileSync(path.join(dir,'aggregate.json'))));
   assert.deepEqual(errs,[]);console.log('PASS',width,'7 views, width, keyboard, 47 metrics, exact download, offline');
   if(process.env.SHOTS)await page.screenshot({path:path.join(dir,width+'.png')});
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
