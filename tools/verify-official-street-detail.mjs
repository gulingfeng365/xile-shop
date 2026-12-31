import assert from 'node:assert/strict';
// Official signed-in ordinary session, after entering via the site. No calls,
// messages, purchases, identity applications or synthetic game state.
export async function verifyStreetDetail(page,context){
 const origin='https://xn--fjqs1p.shop';
 assert.equal(new URL(page.url()).origin,origin);
 assert.equal(new URL(page.url()).pathname,'/open-world');
 const clock=page.locator('#wallet.sceneClock'),sheet=page.locator('#streetSceneDetail');
 await clock.waitFor({timeout:15000});
 const results=[];
 for(const [width,height] of [[390,780],[360,640],[320,568],[768,940],[390,780]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(500);
  const check=await page.evaluate(()=>{
   const rect=id=>document.getElementById(id).getBoundingClientRect(),c=rect('wallet');
   const overlap=id=>{const b=rect(id);return Math.min(b.bottom,c.bottom)>Math.max(b.top,c.top)&&Math.min(b.right,c.right)>Math.max(b.left,c.left)};
   return {statusHeight:rect('formalSceneStatus').height,clockWidth:c.width,clockHeight:c.height,
    hit:document.elementFromPoint(c.x+c.width/2,c.y+c.height/2)?.id,overlap:['stick','thumb','trip','pocket','equipmentShortcut'].filter(overlap)};
  });
  assert.equal(check.statusHeight,0);assert.equal(check.hit,'wallet');assert.deepEqual(check.overlap,[]);
  await clock.tap({timeout:4500});await sheet.waitFor({timeout:4000});
  assert.match(await sheet.locator('p').textContent(),/居民日程推演/);
  await sheet.getByRole('button',{name:'关闭'}).tap();await sheet.waitFor({state:'hidden'});
  results.push({width,height,...check});
 }
 await page.locator('#world63PhoneLink').tap();
 const link=page.locator('#streetPhoneDialog a[href="/telecom#telecom-calls-title"]');
 const opened=context.waitForEvent('page',{timeout:8000});await link.tap({timeout:6000});
 const tel=await opened;
 try{
  await tel.waitForURL(origin+'/telecom#telecom-calls-title');
  await tel.locator('#telecom-content:visible').waitFor({timeout:16000});
  // Accounts without an in-game identity are shown the prerequisite first.
  const prereq=tel.getByText('先申领身份证',{exact:true}).first();
  const apply=tel.locator('#telecom-apply-sim:enabled');
  await tel.locator('#telecom-dial-to:visible').or(apply).or(prereq).first().waitFor({timeout:12000});
  const dial=await tel.locator('#telecom-dial-to').isVisible();
  const sim=await apply.isVisible()||await prereq.isVisible()&&await tel.locator('#telecom-apply-sim').isDisabled();
  assert.ok(dial||sim,'no visible dial or SIM guidance');
  return {results,phone:{dial,sim,standalone:tel.frames().length===1}};
 }finally{await tel.close();await page.bringToFront();await page.locator('#streetPhoneDialog form button').first().tap()}
}
