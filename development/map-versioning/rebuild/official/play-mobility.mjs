import assert from 'node:assert/strict';
// Only the original map controls. No synthetic passenger role or input
// moves the player, grants boarding, or skips the street walk.
export async function playMobility({page,click,shot,scene,desktop}){
 await scene('street');
 const hit=async loc=>{
  await loc.waitFor({state:'visible',timeout:25000});
  assert(await loc.evaluate(el=>{
   const r=el.getBoundingClientRect();
   return r.left>=0&&r.right<=innerWidth+1&&r.height>=32&&
    el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  }),await loc.textContent());
 };
 const painted=async name=>{
  await page.waitForFunction(()=>{
   const c=document.getElementById('game');
   const g=c.getContext('2d');
   if(!g||!c.width||!c.height)return false;
   const paints=new Set();
   const pixels=g.getImageData(0,0,c.width,c.height).data;
   for(let j=2;j<c.height-2;j+=5)for(let i=2;i<c.width-2;i+=7){
    const k=4*(j*c.width+i);
    paints.add(pixels[k]+256*pixels[k+1]+65536*pixels[k+2]);
    if(paints.size>=18)return true;
   }
   return false;
  },null,{timeout:15000,polling:400});
  await shot(name);
 };
 const act=id=>page.locator('[data-map-action="'+id+'"]');
 const press=async id=>{const b=act(id);await hit(b);await click(b)};
 const panel=page.locator('#xlCityGuide');
 async function travel(id){
  await click(page.locator('#xlStreetSign'));
  await click(panel.locator('[data-place-action="tab-1"]'));
  await click(panel.locator('[data-place-action="'+id+'"]'));
 }
 const pos=()=>page.locator('#game').evaluate(n=>[n.dataset.x,n.dataset.y,n.dataset.mapRevision]);
 const before=await pos();
 await travel('link');
 await scene('link');
 await page.waitForSelector('[data-map-action="link-inspect"]:enabled',{timeout:35000});
 await hit(act('link-station'));
 const kind=act('link-kind');
 if(await kind.inputValue()!=='1')await kind.selectOption('1');
 const stops=await act('link-station').locator('option').count();
 assert.equal(stops,10);
 await painted('railway');await press('link-inspect');
 await page.waitForSelector('[data-map-action="link-plan"]:enabled',{timeout:25000});
 await hit(act('link-destination'));await painted('trains');await press('link-plan');
 await page.waitForSelector('[data-map-action="link-approach"],[data-map-action="link-wait"]',{timeout:25000});
 await painted('train-fare');await press('link-close');
 await scene('street');assert.deepEqual(await pos(),before);
 await travel('air');
 await hit(act('air-airports'));await shot('pads');await press('air-airports');
 const box=page.locator('#xlAirPanel input');
 await box.fill('XL101');
 assert.equal(await page.locator('.xl-air-card').count(),2);
 await shot('airports');await press('air-close');
 await scene('street');assert.deepEqual(await pos(),before);
 return {desktop,stops,service:'XL101',retained:true};
}
