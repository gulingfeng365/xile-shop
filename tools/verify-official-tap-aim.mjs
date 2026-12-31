import assert from 'node:assert/strict';
// The live game's equipment menu owns this practice. It never spends rounds
// or interacts with any character. Only actual screen input and labels here.
export async function verifyTapAim(page){
 const url=new URL(page.url());
 assert.equal(url.origin,'https://xn--fjqs1p.shop');assert.equal(url.pathname,'/open-world');
 await page.locator('#equipmentShortcut').tap({timeout:5000});
 await page.getByRole('button',{name:/射击练习/}).tap({timeout:5000});
 const d=page.getByRole('dialog',{name:'射击练习'}),c=d.locator('canvas');
 await c.waitFor({timeout:8000});
 const count=async()=>Number((await d.locator('strong').textContent()).split('/').at(-1));
 const cdp=await page.context().newCDPSession(page);
 const at=async()=>{const b=await c.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height*132/550,id:1}};
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const press=async(ms,cancel=false)=>{
  await touch('touchStart',[await at()]);await page.waitForTimeout(ms);
  await touch(cancel?'touchCancel':'touchEnd',[]);await page.waitForTimeout(140);
 };
 try{
  assert.equal(await count(),0);await press(40);
  assert.equal(await count(),0);assert.match(await d.locator('[role=status]').innerText(),/已瞄准/);
  await press(40);assert.equal(await count(),1);
  await d.getByRole('button',{name:'重来'}).tap();
  await press(1150);const burst=await count();assert.ok(burst>=2);
  await page.waitForTimeout(480);assert.equal(await count(),burst);
  await press(640,true);const cancelled=await count();
  await page.waitForTimeout(480);assert.equal(await count(),cancelled);
  await d.getByRole('button',{name:'重来'}).tap();
  const a=await at(),b={...a,x:a.x+40,id:2};
  await touch('touchStart',[a]);await touch('touchStart',[a,b]);
  await page.waitForTimeout(520);await touch('touchEnd',[]);assert.equal(await count(),0);
  await d.getByRole('button',{name:'连发',exact:true}).tap();
  await press(750);assert.equal(await count(),0);
  await press(750);assert.equal(await count(),1);
  return {first:0,second:1,burst,cancelled,afterRelease:0,pinch:0,singleHeld:1};
 }finally{
  await cdp.detach();
  await d.getByRole('button',{name:'返回'}).tap({timeout:3000});await page.keyboard.press('Escape')
 }
}
