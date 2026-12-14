const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const origin='https://stations.invalid',base=process.env.BASE_SITE;
(async()=>{
const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
try{
const evidence=[];
for (const edited of (base?[false,true]:[true])){
 const page=await browser.newPage({viewport:{width:320,height:700}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const root=edited?path.resolve(__dirname,'../../../site'):base;
 await page.route('**/*',r=>{
   const u=new URL(r.request().url()),p=u.pathname;
   if(u.origin===origin&&p==='/official-civic-entry-ballot.js')return r.fulfill({path:root+p});
   if(u.origin!==origin || !/^\/referendum-count\.(?:html|css|js)$/.test(p))return r.abort();
   if(p.endsWith('.html'))return r.fulfill({contentType:'text/html;charset=utf-8',body:fs.readFileSync(root+p,'utf8').replace('<main id="count-view"','<main data-manual="true" id="count-view"')});
   return r.fulfill({path:root+p});
 });
 await page.goto(origin+'/referendum-count.html');
 const stats=await page.evaluate(async()=>{
  const {createStationView}=await import(document.querySelector('script[src*="referendum-count.js"]').src);
  const data=Array.from({length:1024},(_,i)=>({id:i===0?'S'.repeat(64):'A'+String(i+1).padStart(4,'0'),turnoutBp:6500,yesShareBp:5300,noShareBp:4700,valid:18000,cast:19000}));
  const id='synthetic-audit';
  const samples=[];
  const list=document.querySelector('#station-list');
  for(let i=0;i<5;i++){
   list.replaceChildren();
   void list.offsetHeight;
   const t=performance.now();
   const stop=createStationView({id,load:async()=>({id,source:'official',phase:'counting',available:true,stations:{total:1024,completed:1024,results:data}})});
   await Promise.resolve();await Promise.resolve();
   void list.offsetHeight;
   samples.push(Number((performance.now()-t).toFixed(2)));
   if(i<4)stop();
  }
  return {samples,median:samples.slice().sort((a,b)=>a-b)[2],cards:list.children.length,descendants:list.querySelectorAll('*').length,scrollWidth:document.documentElement.scrollWidth,height:list.offsetHeight};
 });
 evidence.push({edited,...stats});
 if(edited){
   assert.equal(stats.scrollWidth,320);assert.equal(stats.cards,24);
   const query=page.getByRole('searchbox',{name:'投票站编号'}),prev=page.getByRole('button',{name:'上一页'}),next=page.getByRole('button',{name:'下一页'});
   assert(await prev.isDisabled());assert(await next.isEnabled());
   await query.focus();await page.keyboard.press('Tab');await page.keyboard.press('Enter');
   await page.getByText('投票站 A0025',{exact:true}).waitFor({timeout:2000});
   await query.fill('a1024');assert.equal(await page.locator('#station-list li').count(),1);assert.equal(await page.locator('#station-list h3').innerText(),'投票站 A1024');
   await query.fill('absent');assert.equal(await page.locator('#station-list li').count(),0);assert.match(await page.locator('#station-range').innerText(),/没有匹配/);
   await query.fill('');assert.equal(await page.locator('#station-list li').count(),24);assert(await prev.isDisabled());
   assert.match(await page.locator('#count-status').innerText(),/1,024 \/ 1,024/);
   const stale=await page.evaluate(async()=>{
     window.dispatchEvent(new Event('pagehide'));
     const {createStationView}=await import(document.querySelector('script[src*="referendum-count.js"]').src);
     const id='synthetic-audit';
     const data=Array.from({length:1024},(_,i)=>({id:'A'+String(i+1).padStart(4,'0'),turnoutBp:6900,yesShareBp:6200,noShareBp:3800,valid:18000,cast:19000}));
     let current={id,source:'official',phase:'counting',available:true,stations:{total:1024,completed:1023,results:data.slice(0,-1)}};
     const stop=createStationView({id,load:async()=>current});
     const flush=()=>new Promise(r=>setTimeout(r,0));
     const next=async changes=>{current={...current,...changes};document.dispatchEvent(new Event('visibilitychange'));await flush();};
     await flush();
     const query=document.getElementById('station-query'),list=document.getElementById('station-list');
     query.value='a10';query.dispatchEvent(new Event('input'));query.focus();
     const first=list.firstElementChild;
     await next({stations:{total:1024,completed:1024,results:data}});
     const preserved=query===document.activeElement&&query.value==='a10'&&list.firstElementChild===first&&list.children.length===24;
     await next({stations:{total:1024,completed:1,results:data.slice(0,1)}});
     const oldRejected=list.firstElementChild===first&&document.getElementById('count-meter').value===1024;
     await next({stations:{total:1024,completed:1024,results:[...data.slice(0,-1),data[0]]}});
     const duplicateRejected=list.firstElementChild===first&&document.getElementById('count-status').textContent.includes('暂时无法更新');
     await next({phase:'cancelled',stations:null});
     const cleared=document.getElementById('station-controls').hidden&&query.value===''&&list.children.length===0;
     stop();return {preserved,oldRejected,duplicateRejected,cleared};
   });
   assert(Object.values(stale).every(Boolean),JSON.stringify(stale));
   evidence.push(stale);
   await page.setViewportSize({width:1440,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),1440);

 }
 assert.deepEqual(errors,[]);
 await page.close();
}
console.log(JSON.stringify({browser:browser.version(),test:'Synthetic, 320px; 5 JS DOM + forced layout measurements in ms; no network or server cost measured',evidence},null,2));
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
