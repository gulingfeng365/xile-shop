// Call on a foreground, dedicated ordinary QA page on clear pedestrian
// ground. Observe ordinary Shift + direction input and its own receipts.
import assert from 'node:assert/strict';

export async function verifyOfficialStride(page,key='ArrowLeft'){
 const u=new URL(page.url());
 assert.equal(u.origin,'https://xn--fjqs1p.shop');
 assert.equal(u.pathname,'/open-world');
 assert.ok(/^Arrow(Left|Right|Up|Down)$/.test(key));
 const canvas=page.locator('#game:visible');
 const locate=()=>canvas.evaluate(c=>[Number(c.dataset.x),Number(c.dataset.y)]);
 assert.equal(await canvas.getAttribute('data-map-scene'),'street');
 assert.equal(await page.locator('dialog[open]').count(),0);
 const origin=await locate(),observed=new Map(),events=[];
 let active=true;
 const sent=req=>{
  if(!active||req.method()!=='POST')return;
  const url=new URL(req.url());
  if(url.origin!==u.origin||!url.pathname.endsWith('/society'))return;
  const op=req.postDataJSON();
  if(op?.type!=='stride')return;
  const item={run:op.run,id:op.request};
  observed.set(req,item);events.push(item);
 };
 page.on('request',sent);
 try{
  await page.keyboard.down('Shift');
  try{
   await page.keyboard.down(key);
   try{await page.waitForTimeout(600)}finally{await page.keyboard.up(key)}
  }finally{await page.keyboard.up('Shift')}
  const end=Date.now()+30000;
  while(Date.now()<end&&!events.some(e=>e.run===false))await page.waitForTimeout(100);
  active=false;
  const stop=events.find(e=>e.run===false);
  assert.ok(events[0]?.run===true&&stop&&events[0].id&&stop.id&&events[0].id!==stop.id);
  const states=[];
  for(const [req,item] of observed){
   const response=await req.response();
   assert.equal(response?.status(),200);
   const result=await response.json();
   assert.equal(result.me?.effort?.running,item.run);
   states.push(item.run);
  }
  const [x,y]=await locate(),moved=Math.hypot(x-origin[0],y-origin[1]);
  assert.ok(moved>0);
  return {states,moved:Math.round(moved)};
 }finally{page.off('request',sent)}
}

// Use a clear public sidewalk under the same ordinary account. Keep a
// one-frame input gap separate from a real stop (which requires a receipt).
export async function verifyOfficialTurn(page,key='ArrowLeft'){
 const u=new URL(page.url());
 assert.equal(u.origin,'https://xn--fjqs1p.shop');
 assert.equal(u.pathname,'/open-world');
 assert.match(key,/^Arrow(Left|Right|Up|Down)$/);
 const meter=page.locator('#breath');
 assert.equal(await page.locator('#game:visible').getAttribute('data-map-scene'),'street');
 assert.equal(await page.locator('dialog[open]').count(),0);
 const events=[];
 let gapMs,resumeMs;
 const sent=req=>{
  const url=new URL(req.url());
  if(req.method()!=='POST'||url.origin!==u.origin||!url.pathname.endsWith('/society'))return;
  const op=req.postDataJSON();
  if(op?.type==='stride')events.push({run:op.run,req});
 };
 page.on('request',sent);
 try{
  await page.keyboard.down('Shift');
  try{
   await page.keyboard.down(key);
   try{
    await page.waitForFunction(()=>{
     const el=document.querySelector('#breath');
     return el&&!el.hidden&&el.textContent.startsWith('跑步');
    },null,{timeout:5000});
    // Wait until listeners are installed before releasing the direction.
    // The handle is an object, so obtaining it does not await its result.
    const trace=await meter.evaluateHandle((el,keyName)=>({result:new Promise(resolve=>{
     const values=[];
     const canvas=document.getElementById('game');
     const pace=()=>Number(canvas.dataset.pace);
     const visible=()=>!el.hidden&&el.getClientRects().length>0;
     let start,end,zero=false,resumed=false,frame,position;
     const positionNow=()=>[canvas.dataset.x,canvas.dataset.y].join('/');
     const movingAtStart=visible()&&pace()>0;
     const sample=()=>{
      const text=visible()?el.textContent.split(' · ')[0]:'hidden';
      if(values.at(-1)!==text)values.push(text);
     };
     const observer=new MutationObserver(sample);
     const released=e=>{if(e.code===keyName&&start===undefined)start=performance.now()};
     const pressed=e=>{
      if(e.code!==keyName||start===undefined||end!==undefined)return;
      end=performance.now();
      position=positionNow();
     };
     function checkFrame(){
      sample();
      if(start!==undefined&&end===undefined&&visible()&&pace()===0)zero=true;
      if(end!==undefined&&visible()&&pace()>0&&position!==positionNow()){
       resumed=true;
       finish();
       return;
      }
      frame=requestAnimationFrame(checkFrame);
     }
     function finish(){
      cancelAnimationFrame(frame);
      observer.disconnect();clearTimeout(timer);
      removeEventListener('keyup',released,true);removeEventListener('keydown',pressed,true);
      resolve({values,gap:end-start,movingAtStart,zero,resumed,delay:performance.now()-end});
     }
     const timer=setTimeout(finish,2500);
     addEventListener('keyup',released,true);addEventListener('keydown',pressed,true);
     observer.observe(el,{attributes:true,attributeFilter:['hidden'],subtree:true,childList:true,characterData:true});
     checkFrame();
    })}),key);
    try{
     await page.keyboard.up(key);
     await page.waitForTimeout(50);
     await page.keyboard.down(key);
     const {values,gap,movingAtStart,zero,resumed,delay}=await trace.evaluate(t=>t.result);
     gapMs=Math.round(gap);resumeMs=Math.round(delay);
     const evidence=JSON.stringify({gapMs,resumeMs,movingAtStart,zero,resumed,values});
     assert.ok(gap>0&&gap<120,'incomplete short key gap '+evidence);
     assert.ok(movingAtStart&&zero&&resumed,'incomplete movement sample '+evidence);
     assert.deepEqual(values,['跑步'],'unexpected caption '+evidence);
    }finally{await trace.dispose()}
   }finally{await page.keyboard.up(key)}
  }finally{await page.keyboard.up('Shift')}
  const until=Date.now()+30000;
  while(Date.now()<until&&events.at(-1)?.run!==false)await page.waitForTimeout(100);
  assert.deepEqual(events.map(e=>e.run),[true,false]);
  for(const {req,run} of events){
   const response=await req.response();
   assert.equal(response?.status(),200);
   assert.equal((await response.json()).me?.effort?.running,run);
  }
  await page.waitForFunction(()=>{
   const el=document.getElementById('breath');
   return el&&(el.hidden||!/^跑步|^停止同步中/.test(el.textContent));
  },null,{timeout:3000});
  return {starts:1,stops:1,visiblePauseFrame:true,resumed:true,gapMs,resumeMs};
 }finally{page.off('request',sent)}
}
