import assert from 'node:assert/strict';
export async function playCombat({page,click,shot,scene,pin,desktop}){
 await scene('street');
 const game=page.locator('#game'),dialog=page.locator('#armory'),fight=page.locator('#combatFire');
 assert.equal(await game.getAttribute('data-map-revision'),pin.revision);
 const state=[];
 const equip=async()=>{
  const control=page.locator('#equipmentShortcut');
  if(!await control.isVisible())await click(page.locator('#mapToolsToggle'));
  await click(control);
  await dialog.waitFor({state:'visible'});
  await click(dialog.locator('[data-armory-tab="catalog"]'));
 };
 const card=id=>dialog.locator('#combatCatalog article[data-model="'+id+'"]');
 async function centre(loc){
  await loc.evaluate(e=>e.scrollIntoView({block:'center'}));
  await loc.waitFor({state:'visible'});
 }
 async function check(id,pattern){
  const loc=card(id);
  await centre(loc);
  await page.waitForFunction(({id,pattern})=>new RegExp(pattern).test(document.querySelector('#combatCatalog article[data-model="'+id+'"]')?.textContent??''),{id,pattern},{timeout:20000});
  const result=await loc.evaluate(el=>{
   const canvas=el.querySelector('canvas'),bounds=el.getBoundingClientRect();
   const colors=new Set(new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer)).size;
   const frame=canvas.getBoundingClientRect();
   const placed=frame.left>=bounds.left&&frame.right<=bounds.right&&frame.top>=bounds.top&&frame.bottom<=bounds.bottom&&frame.height>32;
   return {width:bounds.width,placed,colors,text:el.innerText.replace(/\n/g,' ')};
  });
  assert.ok(result.colors>8&&result.width>109&&result.placed);
  state.push([id,result.text]);
 }
 const close=()=>click(dialog.locator('[aria-label="关闭背包"]'));
 await equip();await check('pt91-twardy','弹药另领');await shot('tanks');
 await click(card('pt91-twardy').locator('button').first());
 await check('pt91-twardy','已装 0');
 await click(card('pt91-twardy').locator('[data-supply="ammo-125mm"]'));
 await check('pt91-twardy','备弹 5');
 await check('ammo-125mm','库存 5');await shot('shells');
 await check('ammo-120mm','库存 0');
 await check('m79','弹药另领');
 await click(card('m79').locator('button').first());
 await check('m79','已装 0');
 await click(card('m79').locator('[data-supply="ammo-40mm"]'));
 await check('m79','备弹 6');await shot('launcher');
 await close();
 const badge=fight.locator('[data-ammo]');
 const ammo=async expected=>{
  await page.waitForFunction(s=>document.querySelector('#combatFire [data-ammo]')?.textContent===s,expected,{timeout:20000});
  assert.equal(await badge.textContent(),expected);
 };
 await fight.waitFor({state:'visible',timeout:15000});
 await ammo('0/6');await click(page.locator('#combatReload'));
 await ammo('1/5');await shot('loaded');
 await click(fight);await ammo('0/5');await shot('impact');
 await page.reload({waitUntil:'domcontentloaded',timeout:55000});await scene('street');
 await equip();await check('m79','已装 0 .*备弹 5');
 await check('pt91-twardy','已装 0 .*备弹 5');
 await shot('restore');await close();
 return {desktop,checked:state.length,ammunition:'125mm × 5, 120mm × 0, 40mm × 5',reloaded:true};
}
