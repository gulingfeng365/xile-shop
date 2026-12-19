// Isolated UI-geometry contract ONLY. Do not open the official site.
// Node 24 + installed Chromium + Playwright:
// node tools/qa/world63-shore-practice-coexistence.mjs R139_HTML R139_CSS 9447_PRACTICE_HTML
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
const [source,css,practice]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
assert.ok(source.includes('id="world63LakeAssist"')&&css.includes('#world63Lake:not([hidden])'));
const practiceMarkup=practice.match(/<button id="practiceEntry" hidden disabled>湖边练习<\/button>/)?.[0];
assert.ok(practiceMarkup,'Use the exact 9447 isolated practice button');
const clean=source.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'')
 .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,'');
const skin='<style>'+css+'\n.fixture-practice{margin-top:8px;padding:4px 0}.fixture-practice button{min-height:44px;min-width:44px} .fixture-practice[hidden]{display:none!important}</style>';
const html=clean.replace('</head>',skin+'</head>');
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 const ctx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:1,offline:true});
 const page=await ctx.newPage();
 // Do not allow any resources in input HTML/CSS to reach a server.
 await page.route('**/*',r=>r.abort());
 async function render({candidate,foot,proof}){
  await page.setContent(html);
  await page.evaluate(({candidate,foot,proof,practiceMarkup})=>{
   document.body.setAttribute('data-world63-owner-play','');
   document.body.removeAttribute('data-world63-map-loading');
   document.querySelector('#world63Loading')?.setAttribute('hidden','');
   const scene=document.querySelector('#game').closest('.world');
   scene.removeAttribute('aria-busy');
   const panel=document.querySelector('#world63Lake'), button=document.querySelector('#world63LakeAssist');
   panel.hidden=!foot;button.disabled=false;
   document.querySelector('#world63LakeStatus').textContent=foot==='shore'?'湖边浅水':foot==='deep'?'湖中深水 · 游泳资格未核实，建议回岸':'';
   globalThis.hits={return:0,practice:0};button.addEventListener('click',()=>globalThis.hits.return++);
   // Proposed fixture boundary only; 9447's own network/qualifying service is independent.
   if(candidate&&foot==='shore'&&proof==='current'){
    const holder=document.createElement('section');holder.className='fixture-practice';
    holder.setAttribute('aria-label','可选隔离练习');holder.innerHTML=practiceMarkup;
    scene.closest('.frame').append(holder);
    const entry=holder.querySelector('button');entry.hidden=entry.disabled=false;
    entry.addEventListener('click',()=>globalThis.hits.practice++);
   }
   scrollTo(0,0);
  },{candidate,foot,proof,practiceMarkup});
 }
 async function rectangles(){
  return page.evaluate(()=>{
    const box=e=>{const a=e.getBoundingClientRect();return [a.x,a.y,a.width,a.height]};
    const world=document.querySelector('#game'), returnKey=document.querySelector('#world63LakeAssist');
    return {world:box(world),shore:box(returnKey),returnButtons:document.querySelectorAll('#world63LakeAssist').length,
     hasPractice:!!document.querySelector('#practiceEntry'),hits:globalThis.hits};
  });
 }
 async function touchShore(){
  const shore=page.locator('#world63LakeAssist');
  await shore.scrollIntoViewIfNeeded();
  const touch=await page.evaluate(()=>{
   const e=document.querySelector('#world63LakeAssist'),r=e.getBoundingClientRect();
   let l=Math.max(0,r.left),t=Math.max(0,r.top),rr=Math.min(innerWidth,r.right),bb=Math.min(innerHeight,r.bottom);
   for(let n=e.parentElement;n&&n!==document.documentElement;n=n.parentElement){
    const styles=getComputedStyle(n),a=n.getBoundingClientRect();
    if(/hidden|clip|auto|scroll/.test(styles.overflowX)){l=Math.max(l,a.left);rr=Math.min(rr,a.right)}
    if(/hidden|clip|auto|scroll/.test(styles.overflowY)){t=Math.max(t,a.top);bb=Math.min(bb,a.bottom)}
   }
   const x=(l+rr)/2,y=(t+bb)/2;
   return {x,y,width:rr-l,height:bb-t,id:document.elementFromPoint(x,y)?.closest('button')?.id};
  });
  assert.ok(touch.width>=44&&touch.height>=44,'fully reachable 44px here, else HOLD '+JSON.stringify(touch));
  assert.equal(touch.id,'world63LakeAssist');await page.touchscreen.tap(touch.x,touch.y);
  assert.deepEqual((await rectangles()).hits,{return:1,practice:0});
  return touch;
 }
 await render({candidate:false,foot:'shore',proof:'current'});const A=await rectangles(), touchA=await touchShore();
 await render({candidate:true,foot:'shore',proof:'current'});const B=await rectangles();
 assert.deepEqual(B.world,A.world,'optional practice must not shrink the map');
 assert.deepEqual(B.shore,A.shore,'optional practice must not move return');
 assert.equal(B.returnButtons,1);assert.equal(B.hasPractice,true);assert.deepEqual(B.hits,{return:0,practice:0});
 const touchB=await touchShore();
 for(const [foot,proof] of [['deep','current'],['shore','unknown'],['shore','stale'],[null,'current']]){
  await render({candidate:true,foot,proof});const v=await rectangles();assert.equal(v.hasPractice,false);assert.equal(v.returnButtons,1);
  if(foot==='deep')await touchShore();
 }
 console.log(JSON.stringify({engine:browser.version(),viewport:[320,568],touchA,touchB,geometryOnly:true,official:false}));
}finally{await browser.close()}
