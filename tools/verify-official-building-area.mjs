// Read the already visible street directory on the official site only.
// Feed a normal QA page after opening 街区与出行. No login or movement.
import assert from 'node:assert/strict';

export async function checkStreetBuildingAreas(page){
 return (await readStreetAreaCards(page)).length;
}

// Only the public ID and the visible area line leave the page. Combine with
// revision and manifestDigest from the same official map response for
// tools/audit-signed-door-areas.py --cards. Do not export the session.
export async function readStreetAreaCards(page){
 const url=new URL(page.url());
 assert.equal(url.origin,'https://xn--fjqs1p.shop');
 assert.equal(url.pathname,'/open-world');
 const guide=page.locator('#xlCityGuide:visible');
 const signs=guide.locator('[data-place-action="door"] .xl-building-area:visible');
 await signs.first().waitFor({state:'visible',timeout:8000});
 const measurements=await signs.evaluateAll(items=>items.map(item=>{
  const button=item.closest('button'),label=button.querySelector('.xl-cta');
  return {id:button.dataset.destination,text:item.textContent,lines:button.querySelectorAll('.xl-building-area').length,
   navigation:label?.textContent,overflow:button.scrollWidth>button.clientWidth+1||
    item.getBoundingClientRect().right>label.getBoundingClientRect().left+1}
 }));
 assert.ok(measurements.length>0);
 for(const item of measurements){
  assert.ok(item.id&&item.id.length<=256);
  assert.equal(item.lines,1);
  assert.equal(item.navigation,'导航');
  assert.equal(item.overflow,false);
  const match=/^占地 (\d+\.\d) ㎡ · ([1-9]\d*) 层 · 总楼面 (\d+\.\d) ㎡$/.exec(item.text);
  assert.ok(match,'incomplete building area');
  const [foot,levels,total]=match.slice(1).map(Number);
  assert.ok(foot>0&&Number.isSafeInteger(levels)&&total>=foot);
  // Both displayed areas round separately at one decimal place.
  assert.ok(Math.abs(foot*levels-total)<=0.05*(levels+1)+1e-6);
 }
 return measurements.map(({id,text})=>({id,text}));
}

// Run from the same open official guide, with an ordinary dedicated account.
// Inspect the actual result before reading its signed public map on demand.
export async function checkDistantDoor(page,id='xlb-yd-bc-03-main-0001-33'){
 const url=new URL(page.url());
 assert.equal(url.origin,'https://xn--fjqs1p.shop');
 assert.equal(url.pathname,'/open-world');
 const guide=page.locator('#xlCityGuide:visible');
 const search=guide.getByRole('searchbox',{name:'查街道和楼门'});
 await search.fill(id);await search.press('Enter');
 const row=guide.locator('[data-place-action="door"]').first();
 await guide.locator('[data-place-action="more"]').waitFor({timeout:18000});
 assert.equal(await row.getAttribute('data-destination'),id);
 const line=row.locator('.xl-building-area');
 const button=guide.locator('[data-place-action="measure"]').first();
 const point=()=>page.locator('#game').evaluate(c=>[c.dataset.x,c.dataset.y]);
 const before=await point();
 if(!await line.count()){
  await button.waitFor({state:'visible'});
  assert.equal(await guide.evaluate(g=>g.scrollWidth>g.clientWidth+1),false);
  await button.focus();await button.press('Enter');
  await line.waitFor({timeout:18000});
  assert.equal(await button.evaluate(b=>b===document.activeElement&&b.getAttribute('aria-disabled')==='true'),true);
  await page.keyboard.press('Enter');
  assert.equal(await guide.isVisible(),true);
 }
 assert.equal(await line.count(),1);
 await checkStreetBuildingAreas(page);
 assert.deepEqual(await point(),before);
 return line.textContent();
}
