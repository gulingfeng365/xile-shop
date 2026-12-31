import assert from 'node:assert/strict';

// Use the official, non-persistent driving exercise via its actual menu.
export async function verifyAutomaticDrive(page){
 const url=new URL(page.url());
 assert.equal(url.origin,'https://xn--fjqs1p.shop');assert.equal(url.pathname,'/open-world');
 await page.locator('#trip').tap({timeout:5000});
 const travel=page.locator('#travel'),guide=travel.locator('#roadGuide');
 if(!await guide.isVisible())await travel.locator('summary').filter({hasText:'高速公路'}).tap({timeout:5000});
 await guide.getByRole('button',{name:/驾驶练习/}).tap({timeout:5000});
 const d=page.getByRole('dialog',{name:'驾驶练习'}),pad=d.getByRole('group',{name:'练习方向摇杆'});
 const speed=d.locator('strong'),cdp=await page.context().newCDPSession(page);
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const read=async()=>await speed.innerText();
 const expect=async re=>{
  const end=Date.now()+6500;
  while(Date.now()<end){const value=await read();if(re.test(value))return value;await page.waitForTimeout(60)}
  assert.match(await read(),re)
 };
 const point=async(dir)=>{
  const r=await pad.boundingBox();return {id:1,x:r.x+r.width/2,y:r.y+r.height*(.5+.34*dir)}
 };
 const results={};
 try{
  await pad.waitFor({timeout:5000});
  results.initial=await expect(/^D · 0 /);
  await touch('touchStart',[await point(1)]);
  results.reverse=await expect(/^R · [1-9]/);
  await touch('touchMove',[await point(-1)]);
  results.forward=await expect(/^D · [1-9]/);
  await touch('touchEnd',[]);
  const b=await d.getByRole('button',{name:'刹车'}).boundingBox();
  await touch('touchStart',[{id:1,x:b.x+b.width/2,y:b.y+b.height/2}]);
  await expect(/^D · 0 /);await page.waitForTimeout(540);
  results.brake=await read();assert.match(results.brake,/^D · 0 /);
  await touch('touchEnd',[]);
  await touch('touchStart',[await point(1)]);
  await touch('touchCancel',[]);await page.waitForTimeout(500);
  results.cancel=await read();assert.match(results.cancel,/^D · 0 /);
  await page.keyboard.down('s');
  results.keyboard=await expect(/^R · [1-9]/);
  return results
 }finally{
  await page.keyboard.up('s');await touch('touchCancel',[]).catch(()=>{});await cdp.detach();
  await d.getByRole('button',{name:'返回'}).tap({timeout:3000});await page.keyboard.press('Escape')
 }
}
