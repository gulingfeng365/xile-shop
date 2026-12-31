// Compare images read from the actual fleet quote canvases. No scene, isolated
// renderer, credentials, or vehicle purchase. Capture once per official build.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const origin='https://xn--fjqs1p.shop';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const models=['海蓝轿车','云雀小车','山野越野车','远行旅行车','松果面包车','云埠小货车',
 '豆苗双座','小巢三门','棉糖电动','云雀长续航','柠檬双门','风筝敞篷'];
export async function readOfficialLenses(page,{dedicated=false}={}){
 assert.ok(dedicated===true&&page.url()===origin+'/open-world');
 const panel=page.locator('#society');
 const select=panel.locator('select[aria-label="营运车型分类"]');
 const images=[];
 for(const [i,name] of models.entries()){
  if(i===0||i===6)await select.selectOption({label:i===0?'常用六款':'城市小车'});
  const row=panel.locator('[data-listing="'+i+'"]');
  const canvas=row.locator('canvas.dealerCar');
  await canvas.waitFor({state:'attached',timeout:7000});
  assert.equal((await row.locator('b').first().textContent()).split(' · ')[0],name);
  const bytes=Buffer.from(await canvas.evaluate(c=>{
   if(c.width!==360||c.height!==244)throw Error('Unexpected fleet canvas size');
   return c.toDataURL('image/png').split(',')[1];
  }),'base64');
  images.push({name,hash:hash(bytes),bytes});
 }
 return images;
}
export function compareOfficialLenses(before,after){
 assert.equal(before.length,models.length);
 assert.equal(after.length,models.length);
 const changed=[];
 for(const [i,name] of models.entries()){
  for(const image of [before[i],after[i]]){
   assert.equal(image.name,name);
   assert.equal(image.hash,hash(image.bytes));
  }
  if(before[i].hash!==after[i].hash)changed.push(i);
 }
 // The 35-wide car has a narrower cone only. No beam is drawn in quotes.
 assert.deepEqual(changed,[1,6,7,8,10,11]);
 return changed.map(i=>models[i]);
}
