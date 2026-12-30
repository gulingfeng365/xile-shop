import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const markup=read('open-world.html'),css=read('city2d.css');
const header=markup.match(/<header>[\s\S]*?<\/header>/)?.[0];assert.ok(header);
// Exact built-in public header and stylesheet; no authentication, no NPC
// messages, no game state. The enabled state only tests existing CSS and
// touch hit geometry after the original owner logic chooses to enable it.
const documentHtml=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body data-world63-owner-play><div class="frame">${header}</div><script>document.querySelector('#world63PhoneLink').textContent='手机';</script></body></html>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,total=0;
for(const viewport of [{width:320,height:720},{width:360,height:780},{width:390,height:844},{width:1200,height:800}]){
 const mobile=viewport.width<681;
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
 const p=await context.newPage();p.setDefaultTimeout(5000);
 await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:documentHtml}):r.abort());
 const init=()=>p.goto('https://isolated.test/map');
 const rect=selector=>p.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return{hidden:e.hidden,disabled:e.disabled??null,rects:e.getClientRects().length,width:r.width,height:r.height,left:r.left,right:r.right}});
 const cases=[
  ['official hidden unavailable NPC control occupies no header width',async()=>{
   await init();const r=await rect('#npcOpen');assert.equal(r.hidden,true);assert.equal(r.disabled,true);
   assert.equal(r.rects,0,'hidden NPC button must not occupy layout');
   assert.equal(r.width,0);assert.equal(r.height,0);
   assert.equal((await rect('#world63NpcLink')).rects,0);
   // No other visible navigation action is removed.
   assert.ok(await p.locator('#streetPhone').isVisible());
   assert.ok(await p.locator('#world63PhoneLink').isVisible());
   assert.ok(await p.locator('#world63HomeLink').isVisible());
  }],
  ['explicitly enabled NPC control remains visible and reachable',async()=>{
   await init();await p.locator('#npcOpen').evaluate(e=>{e.hidden=false;e.disabled=false;window.hit=0;e.addEventListener('click',()=>hit++)});
   const q=await rect('#npcOpen');assert.ok(q.rects>0&&q.width>0&&q.height>0);
   if(mobile){assert.ok(q.width>=44&&q.height>=44);await p.locator('#npcOpen').tap()}else await p.locator('#npcOpen').click();
   assert.equal(await p.evaluate(()=>hit),1);
   await p.locator('#npcOpen').evaluate(e=>{e.hidden=true;e.disabled=true});
   await p.locator('#world63NpcLink').evaluate(e=>e.hidden=false);
   const link=await rect('#world63NpcLink');assert.ok(link.rects>0);
   if(mobile)assert.ok(link.width>=44&&link.height>=44);
   assert.ok(await p.locator('#world63HomeLink').isVisible());
  }],
  ['restoring hidden state removes the formerly visible control',async()=>{
   await init();await p.locator('#npcOpen').evaluate(e=>{e.hidden=false;e.disabled=false});
   assert.ok(await p.locator('#npcOpen').isVisible());
   await p.locator('#npcOpen').evaluate(e=>{e.hidden=true;e.disabled=true});
   assert.equal((await rect('#npcOpen')).rects,0);
   assert.ok(await p.locator('#world63PhoneLink').isVisible());
  }]
 ];
 for(const [name,run] of cases){total++;try{await run();pass++;console.log('PASS',viewport.width,name)}catch(e){console.log('FAIL',viewport.width,name,String(e))}}
 await context.close();
}
console.log('Chromium',browser.version(),pass+'/'+total);await browser.close();if(pass!==total)process.exitCode=1;
