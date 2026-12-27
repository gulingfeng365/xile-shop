import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{chromium}from'file:///opt/codex/cua_node/lib/node_modules/playwright-core/index.mjs';
const origin=globalThis.fixtureOrigin,api='/api/world/world63/society';assert.ok(origin.startsWith('https://127.0.0.1:'));
import chromiumBinary from 'file:///workspace/scratch/8df309bc0a66/atomic-chromium-fixture/node_modules/@sparticuz/chromium/build/index.js';
const browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),headless:true,args:[...chromiumBinary.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--single-process'].includes(x)),'--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-proxy-server']});
const data=[{door:'road-203880457',point:[10399916,1761388],landing:[10399916,1761412],beds:6,rooms:3,viewport:{width:390,height:844},levels:2}],out=[];
try{for(const [idx,q] of data.entries()){
 const context=await browser.newContext({viewport:q.viewport,ignoreHTTPSErrors:true,hasTouch:true}),page=await context.newPage(),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message));const responses=[],consoleErrors=[];page.on('response',r=>{if(r.status()>=400)responses.push([new URL(r.url()).pathname,r.status()])});page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text().slice(0,220))});page.on('requestfailed',r=>failed.push([r.url().split('?')[0],r.failure()?.errorText]));
 assert.ok((await page.goto(origin+'/__fixture-login?n='+idx)).ok());
 const cfg=await context.request.get(origin+'/__fixture-config');const scopes=(await cfg.json()).scopes,key='xile.world63.visual-return.v1:'+scopes[idx];
 const before=await context.request.get(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',origin}});assert.equal(before.status(),200);const prior=await before.json();
 const saved={version:1,mode:'national-63',scene:'street',x:q.landing[0],y:q.landing[1]};
 await context.addInitScript(({key,saved})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(saved))},{key,saved});
 const snapshot=()=>page.evaluate(()=>{const d=document.querySelector('#game')?.dataset;return {x:+d?.x,y:+d?.y,near:d?.near,location:d?.location,route:d?.route,floor:d?.floor,beds:d?.ruralBeds,rooms:d?.ruralRooms,status:document.querySelector('#status')?.textContent,action:document.querySelector('#action')?.textContent,loading:document.body.hasAttribute('data-world63-map-loading')}});
 await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded'});
 try{await page.waitForFunction(({x,y})=>{const d=document.querySelector('#game')?.dataset;return document.body?.hasAttribute('data-world63-owner-play')&&!document.body.hasAttribute('data-world63-map-loading')&&d&&+d.x===x&&+d.y===y},{x:saved.x,y:saved.y},{timeout:30000})}catch(e){console.log('FIRST MAP FAILURE',JSON.stringify({actual:await snapshot(),errors,failed,responses,consoleErrors,body:await page.locator('body').innerText().then(t=>t.slice(0,500))}));throw Error('initial actual map did not reach legal fixture shoulder')}
 console.log('ACTUAL R600 OUTDOOR',idx,await snapshot());const cache=await page.evaluate(()=>({module:[...document.scripts].map(x=>x.src).find(x=>x.includes('city2d.js'))?.includes('ruralFeederTyped595v1'),status:document.querySelector('#formalSceneStatus')?.textContent||null}));assert.equal(cache.module,true);console.log('R600 preserved scene element & new cache',cache);
 const canvasHash=()=>page.evaluate(async()=>{const c=document.querySelector('#game'),ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',d)),v=>v.toString(16).padStart(2,'0')).join('')});const outdoorScreenshot=await canvasHash();
 // Actually walk a short distance from the known safe road shoulder. Do not
 // assert a navigation journey created by the fixture start.
 await page.evaluate(()=>document.activeElement?.blur());
 await page.keyboard.down('w');await page.waitForTimeout(100);await page.keyboard.up('w');await page.waitForTimeout(300);
 let entry=await snapshot();
 if(entry.near!==q.door){await page.keyboard.down('s');await page.waitForTimeout(100);await page.keyboard.up('s');await page.waitForTimeout(300);entry=await snapshot()}
 assert.equal(entry.near,q.door,JSON.stringify(entry));assert.match(entry.action,/进入/);
 assert.ok(Math.hypot(entry.x-q.point[0],entry.y-q.point[1])<=29);
 await page.locator('#action').click();
 await page.waitForFunction(({door,beds})=>{const d=document.querySelector('#game')?.dataset;return d?.location===door&&d?.ruralBeds===String(beds)&&d?.ruralRooms==='3'&&d?.floor==='1'},{door:q.door,beds:q.beds},{timeout:15000});
 const inside=await snapshot();console.log('ACTUAL INTERIOR',idx,inside);assert.equal(inside.x,420);assert.equal(inside.y,490);
 const interiorScreenshot=await canvasHash();
 const rendered=await page.evaluate(()=>{const c=document.querySelector('#game');const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const colors=new Set();for(let i=0;i<a.length;i+=1000)colors.add([a[i],a[i+1],a[i+2]].join(','));return {width:c.width,height:c.height,colors:colors.size}});
 assert.ok(rendered.colors>8);
 const walked=[];
 const walkAt=async(id)=>{await page.locator('#places button[data-place="'+id+'"]').click();try{await page.waitForFunction(id=>{const d=document.querySelector('#game')?.dataset;return d?.near===id&&d?.route==='idle'},id,{timeout:45000})}catch(e){console.log('ACTUAL WALK FAILURE',id,await snapshot(),errors,consoleErrors.slice(0,3));throw Error('actual route failed '+id)}return snapshot()};
 for(const n of q.levels===2?[1]:[1]){
  const id='rural-bed-'+n;await page.locator('#places button[data-place="'+id+'"]').click();
  await page.waitForFunction(id=>{const d=document.querySelector('#game')?.dataset;return d?.near===id&&d?.route==='idle'},id,{timeout:45000});
  const at=await snapshot();assert.equal(at.location,q.door);assert.match(at.action,/查看床位/);
  await page.locator('#action').click();await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('尚未完成正式入住登记'));
  walked.push({id,x:at.x,y:at.y});console.log('ACTUAL BED',idx,walked.at(-1))
 }
 if(q.levels===2){
  const firstStair=await walkAt('rural-stairs-up');assert.equal(firstStair.floor,'1');await page.locator('#action').click();await page.waitForFunction(()=>document.querySelector('#game')?.dataset.floor==='2');const upstairs=await snapshot();assert.equal(upstairs.location,q.door);assert.equal(upstairs.beds,'6');assert.equal(await page.locator('#places button[data-place="exit"]').count(),0);
  for(const n of [1]){const id='rural-bed-'+n,at=await walkAt(id);assert.equal(at.floor,'2');assert.match(at.action,/查看床位/);await page.locator('#action').click();await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('尚未完成正式入住登记'));walked.push({id,floor:2,x:at.x,y:at.y})}
  const stairDown=await walkAt('rural-stairs-down');assert.equal(stairDown.floor,'2');await page.locator('#action').click();await page.waitForFunction(()=>document.querySelector('#game')?.dataset.floor==='1');assert.equal((await snapshot()).location,q.door);
 }
 assert.equal(walked.length,2);
 await page.locator('#places button[data-place="exit"]').click();
 await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.near==='exit'&&d?.route==='idle'},null,{timeout:45000});await page.locator('#action').click();
 await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.location==='street'&&!d?.ruralBeds},null,{timeout:15000});
 const returned=await snapshot();assert.equal(returned.x,entry.x);assert.equal(returned.y,entry.y);
 const after=await context.request.get(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',origin}});assert.equal(after.status(),200);const final=await after.json();assert.deepEqual(final.me?.lease,prior.me?.lease);assert.deepEqual(final.me?.homeTitle,prior.me?.homeTitle);assert.deepEqual(final.me?.birthHome,prior.me?.birthHome);assert.equal(final.account?.deposit,prior.account?.deposit);
 assert.deepEqual(errors,[]);out.push({viewport:q.viewport,door:q.door,beds:q.beds,actualInitialShoulder:q.landing,actualEntry:[entry.x,entry.y],walked,actualExit:[returned.x,returned.y],rendered,canvasPixelSHA256:{outdoor:outdoorScreenshot,interior:interiorScreenshot},consoleErrors:consoleErrors.slice(0,5),httpErrors:responses.slice(0,8),balanceUnchanged:true,realTitleUnchanged:true,errors,fixtureRequestFailures:failed.filter(x=>!x[1]?.includes('ABORTED')).slice(0,8)});
 await context.close()
}}finally{await browser.close()}
console.log(JSON.stringify({candidate:'dbe65d81eab5a15349132f313a432d226d37ccc3505fa71d97e31b6906058c53',scope:'isolated older authorized source API; actual public static fixture with typed rural modules/stairs',out,productionWrites:0}));
