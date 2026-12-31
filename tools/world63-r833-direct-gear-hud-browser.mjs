// Local/offline Chromium acceptance of real shell/CSS and exact changed UI functions.
// All role and bag reads are synthetic. No live account, production URL or actions.
// Set XILE_UI_FIXTURE_DIR to a directory containing exact unpacked candidate assets,
// and XILE_UI_BROWSER to an authorized Chromium executable. With no fixture directory
// this tests the current checked-in source, not the live packed artifact.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {R833_SHORT_STICK_PINS} from './world63-r833-short-stick-clamp.mjs';
const require=createRequire(import.meta.url);
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const assetNames=['city2d-pocket.js','city2d-map-hud.js','city2d.css','city2d.js','open-world.html'];
const one=(s,a,b)=>{const i=s.indexOf(a);assert.ok(i>=0&&s.indexOf(a,i+1)<0);const j=b?s.indexOf(b,i+a.length):s.length;assert.ok(j>i);return s.slice(i,j)};
export async function runDirectGearHudBrowser({files,chromiumExecutable,exactPacked=false,playwright}={}){
 const {chromium}=playwright??require('playwright');
 if(!files||!assetNames.every(n=>typeof files[n]==='string'))throw Error('Missing actual local candidate assets');
 if(exactPacked)for(const a of R833_SHORT_STICK_PINS.assets)assert.equal(sha(files[a.name.slice(1)]),a.after);
 const shell=files['open-world.html'].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
 const pocket=files['city2d-pocket.js'],entry=one(pocket," const equipmentShortcut=byId('equipmentShortcut');"," for(const [item,name,hint] of [...items"),install=one(pocket,'export function installCompactMapTools','').replace('export function','function');
 const hudURL='data:text/javascript;base64,'+Buffer.from(files['city2d-map-hud.js']).toString('base64');
 const browser=await chromium.launch({executablePath:chromiumExecutable||undefined,headless:true});
 const report=[];
 try{
  for(const [width,height,touch] of [[1363,936,false],[320,568,true],[390,844,true],[844,390,true],[568,200,true]]){
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
   const page=await context.newPage();let network=0,errors=[];
   await context.route('**/*',r=>{network++;return r.abort()});page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.setContent(shell);await page.addStyleTag({content:files['city2d.css']});
    await page.evaluate(async({entry,install,hudURL})=>{
     const $=id=>document.getElementById(id),world=$('game').closest('.world'),stick=$('stick'),frame=world.closest('.frame'),main=world.closest('main'),sheet=$('armory'),bag=$('pocket');
     document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;world.setAttribute('aria-busy','false');
     $('pin').textContent='喜乐城 · 测试街区';$('trip').textContent='找地点';bag.hidden=false;$('action').disabled=false;
     const vitals=$('world63Condition');vitals.hidden=false;const values={health:100,shield:40,protection:10};
     for(const meter of vitals.querySelectorAll('meter')){const label=meter.closest('label');label.hidden=false;meter.value=values[meter.dataset.vital];label.querySelector('[data-vital-value]').textContent=String(meter.value)}
     const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';view.type='button';world.append(view);
     const log=window.__fixture={reads:[],move:[],clear:0,refresh:0,writes:0};
     for(const tab of $('armoryTabs').querySelectorAll('button'))tab.addEventListener('click',()=>{for(const x of $('armoryTabs').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===tab))});
     for(const tab of $('kitCategoryTabs').querySelectorAll('button'))tab.addEventListener('click',()=>{for(const x of $('kitCategoryTabs').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===tab))});
     const bagView={open(){const active=$('armoryTabs').querySelector('[aria-pressed="true"]')?.dataset.armoryTab,kind=$('kitCategoryTabs').querySelector('[aria-pressed="true"]')?.dataset.kitTab;log.reads.push({active,kind});}};
     Function('byId','official','document','clear','sheet','bagView','refreshOwnerEquipment','open','supplies','dialog','intro',entry)($,true,document,()=>log.clear++,sheet,bagView,async()=>log.refresh++,bag,()=>{},$('inventory'),{});
     Function(install+'\nreturn installCompactMapTools')()(world,$('tools'),$('mapToolsToggle'),sheet);
     const hud=await import(hudURL),compactMedia=matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)');
     hud.installCompactMapSpace({main,directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world,doc:document});
     const sync=hud.installStickViewportSync({world,stick,frame,doc:document,win:window,compactMedia});
     const capture=e=>{sync.sync();const rect=stick.getBoundingClientRect(),geom=hud.readStickGeometry(stick),g=hud.stickFromDelta(e.clientX-rect.left-geom.radius,e.clientY-rect.top-geom.radius,geom);log.move.push([g.x,g.y]);};
     stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId);capture(e)});
     stick.addEventListener('pointermove',e=>{if(stick.hasPointerCapture(e.pointerId))capture(e)});
     window.__sync=sync.sync;sync.sync();
    },{entry,install,hudURL});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const measured=await page.evaluate(()=>{
     const rect=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,shown:r.width>0&&r.height>0&&getComputedStyle(e).visibility==='visible',text:e.textContent}};
     const hit=(id)=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),samples=[[.5,.5],[.26,.5],[.74,.5],[.5,.26],[.5,.74]];return samples.every(([x,y])=>e.contains(document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)))};
     return {world:rect('game'),pocket:rect('pocket'),gear:rect('equipmentShortcut'),stick:rect('stick'),trip:rect('trip'),vehicle:rect('vehicle'),condition:rect('world63Condition'),values:[...document.querySelectorAll('#world63Condition [data-vital-value]')].map(x=>[x.textContent,x.getBoundingClientRect().width,getComputedStyle(x).visibility]),hits:{pocket:hit('pocket'),gear:hit('equipmentShortcut'),stick:hit('stick')}};
    });
    const checked=new Set();for(const name of ['pocket','gear','trip','vehicle']){const b=measured[name];assert.ok(b.shown&&b.width>=44&&b.height>=38&&b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height,JSON.stringify({width,height,name,b}));if(name==='pocket'||name==='gear'){assert.ok(b.height>=44&&measured.hits[name],JSON.stringify({width,height,name,b,hits:measured.hits}));checked.add(name)}}
    assert.ok(measured.stick.width>=72&&measured.stick.height===measured.stick.width&&measured.hits.stick,JSON.stringify({width,height,measured}));
    assert.ok(measured.stick.x>=measured.world.x&&measured.stick.y>=measured.world.y&&measured.stick.x+measured.stick.width<=measured.world.x+measured.world.width&&measured.stick.y+measured.stick.height<=measured.world.y+measured.world.height,'stick outside painted world');
    if(height>=390)assert.ok(measured.stick.width>=96,JSON.stringify({width,height,measured}));
    assert.deepEqual(measured.values.map(a=>a[0]),['100','40','10']);assert.ok(measured.values.every(a=>a[1]>0&&a[2]==='visible'));
    const tap=async b=>{if(touch)await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);else await page.mouse.click(b.x+b.width/2,b.y+b.height/2)};
    for(const [name,kind]of [['pocket','pocket'],['gear','armor']]){
     await tap(measured[name]);assert.equal(await page.locator('#armory').evaluate(e=>e.open),true);
     assert.deepEqual(await page.evaluate(()=>window.__fixture.reads.at(-1)),{active:'owned',kind});
     await page.locator('#armory .armoryHead button').click();assert.equal(await page.locator('#armory').evaluate(e=>e.open),false);
    }
    const r=measured.stick,x=r.x+r.width/2,y=r.y+r.height/2,dx=r.width*.38;
    if(touch){const cdp=await context.newCDPSession(page);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y,id:1}]});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y,{steps:3});await page.mouse.up()}
    const log=await page.evaluate(()=>window.__fixture);assert.ok(log.move.length>=2&&Math.abs(log.move[0][0])<.05&&log.move.at(-1)[0]>.5,JSON.stringify({width,height,log}));assert.equal(log.writes,0);assert.deepEqual(errors,[]);
    report.push({width,height,touch,exactPacked,world:measured.world,stick:measured.stick,pocket:measured.pocket,gear:measured.gear,condition:measured.condition,values:measured.values,hitTargets:measured.hits,readCount:log.reads.length,drag:log.move,networkAttemptsBlocked:network,productionWrites:0});
   }finally{await context.close()}
  }
 }finally{await browser.close()}
 return report;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const dir=process.env.XILE_UI_FIXTURE_DIR;
 const files=Object.fromEntries(assetNames.map(n=>[n,readFileSync(dir?path.join(dir,n):new URL('../site/'+n,import.meta.url),'utf8')]));
 console.log(JSON.stringify(await runDirectGearHudBrowser({files,chromiumExecutable:process.env.XILE_UI_BROWSER,exactPacked:process.env.XILE_UI_EXACT_R833==='1'}),null,2));
}
