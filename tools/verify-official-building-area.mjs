// Read the already visible street directory on the official site only.
// Feed a normal QA page after opening 街区与出行. No login or movement.
import assert from 'node:assert/strict';

export async function checkStreetBuildingAreas(page){
 const url=new URL(page.url());
 assert.equal(url.origin,'https://xn--fjqs1p.shop');
 assert.equal(url.pathname,'/open-world');
 const guide=page.locator('#xlCityGuide:visible');
 const signs=guide.locator('[data-place-action="door"] .xl-building-area');
 await signs.first().waitFor({state:'visible',timeout:8000});
 const measurements=await signs.evaluateAll(items=>items.map(item=>{
  const button=item.closest('button'),label=button.querySelector('.xl-cta');
  return {text:item.textContent,lines:button.querySelectorAll('.xl-building-area').length,
   navigation:label?.textContent,overflow:button.scrollWidth>button.clientWidth+1||
    item.getBoundingClientRect().right>label.getBoundingClientRect().left+1}
 }));
 assert.ok(measurements.length>0);
 for(const item of measurements){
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
 return measurements.length;
}
