import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const oldCSS=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
async function main(){
 const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']});
 try{
 const page=await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:"zh-CN"});
 await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+oldCSS+'</style><body data-world63-owner-play><dialog id="inventory" aria-label="随身物品"><header class="inventoryHeading"><h2>随身物品</h2><form method="dialog"><button aria-label="关闭背包">×</button></form></header><p>装备后按 J，或用屏幕右侧的操作盘。</p><div id="personalMapBackpack"><h3>人物随身物品</h3><ul><li>分餐 × 2</li></ul><div id="mapKitCatalogue"><section><button id="copy-pos" type="button"><canvas class="cabinetThumbnail" width="112" height="96"></canvas><span>陶笛<small>大学图书角</small></span></button><button id="second" type="button"><canvas class="cabinetThumbnail" width="112" height="96"></canvas><span>纸灯笼<small>市政厅便民柜</small></span></button></section></div></div><div id="officialMapBackpack"><h3>官网商品</h3><p role="status">当前有效商品</p><p data-nutrition-status>官网饮食状态 · 饱腹 100/100 · 口渴 100/100</p><ul><li id="count">旅行笔记本 × 1<button id="notes" type="button">拿出旅行笔记本</button></li><li id="foodCount">全麦面包 × 9999<button id="food" type="button">吃一份</button></li><li>雨伞 × 1<small> · 仅查看</small></li></ul><div data-official-actions></div><button data-shelf-refresh id="refresh" type="button">刷新官网商品</button></div></dialog></body>');
 await page.locator('#inventory').evaluate(el=>el.showModal());
 await page.route('**/*',route=>route.abort());
 const info=await page.locator('#inventory').evaluate(el=>{
  const a=e=>{const q=e.getBoundingClientRect();const r=document.createRange();if(e.firstChild)r.selectNode(e.firstChild);return {left:q.left,top:q.top,width:q.width,height:q.height,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,content:[...r.getClientRects()].map(k=>[k.left,k.top,k.right,k.bottom])};};
  return {viewport:[innerWidth,innerHeight],body:a(el),catalogue:a(el.querySelector('#copy-pos')),notes:a(el.querySelector('#notes')),notesRow:a(el.querySelector('#count')),foodRow:a(el.querySelector('#foodCount')),food:a(el.querySelector('#food')),close:a(el.querySelector('.inventoryHeading button')),refresh:a(el.querySelector('#refresh')),nutrition:a(el.querySelector('[data-nutrition-status]'))};
 });
 assert.deepEqual(info.viewport,[320,568]);
 const rowWidths=['notesRow','foodRow','nutrition'].map(key=>[key,info[key].clientWidth,info[key].scrollWidth]);
 const measureHit=async id=>{
  const node=page.locator('#'+id);await node.scrollIntoViewIfNeeded();
  return node.evaluate(el=>{
   const r=el.getBoundingClientRect(),dx=r.x+r.width/2,dy=r.y+r.height/2;
   return {w:r.width,h:r.height,hit:document.elementFromPoint(dx,dy)?.closest('button')===el};
  });
 };
 const notesHit=await measureHit('notes'),foodHit=await measureHit('food'),refreshHit=await measureHit('refresh');
 const close=page.getByRole('button',{name:'关闭背包'});const closeReach=await close.evaluate(el=>{
  const r=el.getBoundingClientRect();
  return {w:r.width,h:r.height,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el};
 });
 // Counts, food, equipment and browser inventory are fixture text and no onClick writes any records.
 console.log(JSON.stringify({info,rowWidths,notesHit,foodHit,refreshHit,closeReach,
  overflowing:rowWidths.filter(([,client,scroll])=>scroll>client+1)},null,2));
 if(closeReach.hit)await close.tap();
 assert.equal(await page.locator('#inventory').evaluate(e=>e.open),!closeReach.hit);
 }finally {await browser.close();}
}main().catch(e=>{console.error(String(e.message).split('\n').filter(l=>!l.includes('<launching>')).slice(-12).join('\n'));process.exitCode=1});
