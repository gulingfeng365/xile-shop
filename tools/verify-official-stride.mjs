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
