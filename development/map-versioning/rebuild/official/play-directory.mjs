// Real browser controls against a disposable authenticated entry on loopback.
import assert from 'node:assert/strict';
export async function playDirectory({page,click,shot,scene,pin,desktop}){
 await scene('street');
 const sign=page.locator('#xlStreetSign');
 await sign.waitFor({state:'visible'});
 const name=await sign.locator('.xl-sign-title').textContent();
 assert(name);
 const pos=()=>page.locator('#game').evaluate(n=>[n.dataset.x,n.dataset.y,n.dataset.mapRevision]);
 const before=await pos();assert.equal(before[2],pin.revision);
 const hit=async selector=>{
  const ok=await page.locator(selector).evaluate(q=>{
   const r=q.getBoundingClientRect(),target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
   return r.width>=30&&r.height>=30&&r.top>=0&&r.right<=innerWidth&&q.contains(target);
  });
  assert(ok,'unreachable control '+selector);
 };
 await hit('#xlStreetSign');await shot('sign');await click(sign);
 const panel=page.locator('#xlCityGuide');
 await panel.waitFor({state:'visible'});
 const tab=i=>click(panel.locator('[data-place-action="tab-'+i+'"]'));
 const fit=async()=>assert(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
 const doors=panel.locator('[data-place-action="door"]');
 await doors.first().waitFor({state:'visible'});
 const field=await panel.locator('input[type=search]').boundingBox();
 assert(field.width>155&&field.height>=40,'search box too narrow or too short');
 const chips=await panel.locator('.xl-chips').boundingBox();
 assert(chips.height<90,'quick links should occupy no more than two rows');
 const q=doors.first(),label=await q.locator('small').innerText();
 const term=label.split(' · ')[0],door=await q.getAttribute('data-destination');
 assert(term.includes('号'));
 await fit();await shot('near');
 await panel.locator('input[type=search]').fill(term);
 await click(panel.locator('.xl-search'));
 await panel.locator('[data-place-action="more"]').waitFor({state:'visible',timeout:30000});
 assert.equal(await doors.first().getAttribute('data-destination'),door);
 await shot('address');
 const lookup=async label=>{
  await click(panel.locator('.xl-chip',{hasText:label}));
  await panel.locator('[data-place-action="more"]').waitFor({state:'visible',timeout:30000});
  assert(await doors.count()>0,'no results for '+label);
  await fit();
 };
 await lookup('商店');
 await lookup('商务中心');
 assert.equal(await doors.first().getAttribute('data-place-kind'),'business');
 assert.match(await doors.first().textContent(),/办公楼 .+ 栋 · 商务工位 .+ 个/);
 await shot('business');
 await tab(1);await fit();
 assert.equal(await panel.locator('[data-place-action="pad"]').count(),3);
 await shot('travel');
 await tab(2);await fit();
 await panel.locator('select').selectOption('hsr');await panel.locator('input').fill('300');
 assert.match(await panel.locator('output').textContent(),/30 币/);
 await panel.locator('select').selectOption('air');
 assert.match(await panel.locator('output').textContent(),/85 币/);
 await shot('airfare');
 await tab(3);await fit();
 assert.deepEqual(await panel.locator('a').evaluateAll(items=>items.map(l=>l.getAttribute('href'))),['/city-hall','/elections']);
 await panel.locator('[data-place-kind="municipal"]').waitFor({state:'visible',timeout:30000});
 assert.equal(await panel.locator('[data-place-kind="municipal"]').count(),1);
 assert(await panel.locator('[data-place-kind="reception"]').count()>0);
 await fit();
 await shot('civic');
 await click(panel.locator('[data-place-action="close"]'));
 assert.deepEqual(await pos(),before);
 await hit('#xlMapStation');
 return {name,door,term,desktop,actions:['sign','address','shop','business','travel','fare','civic'],stationReady:true};
}
