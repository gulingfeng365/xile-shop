// Browser-only regression check. Call with a fresh, dedicated QA context on
// the official home page and a callback for the ordinary UI login + street.
// Never intercept responses, inspect user data or change server connectivity.
import assert from 'node:assert/strict';

const origin='https://xn--fjqs1p.shop';
export async function verifyStartupReconnect(page,enter,{dedicated=false,after='manifest',offlineMs=4500}={}){
  assert.equal(dedicated,true,'dedicated QA context required');
  assert.equal(new URL(page.url()).origin,origin);
  const context=page.context();
  assert.deepEqual(context.pages().map(p=>p===page),[true]);
  assert.ok(['manifest','directory'].includes(after));
  assert.ok(Number.isInteger(offlineMs)&&offlineMs>=2000&&offlineMs<=35000);
  assert.equal(await page.evaluate(()=>navigator.onLine),true);

  const output={after,offlineMs,interrupted:0,recovered:0,poseOK:0,poseReads:0,writes:0,navigations:0};
  let wake,started=false,restored=false,networkError=false;
  const key=req=>{
    const u=new URL(req.url());
    if(u.origin!==origin||!u.pathname.startsWith('/world63-map/'))return '';
    if(u.pathname.endsWith('/scene/pose'))return 'pose';
    if(u.pathname.includes('/districts/'))return 'district';
    if(u.pathname.endsWith('/directory.json'))return 'directory';
    if(u.pathname.endsWith('/manifest.json'))return 'manifest';
    return 'other';
  };
  const target=after==='manifest'?'directory':'district';
  const request=req=>{
    const u=new URL(req.url());
    if(u.origin!==origin)return;
    if(req.isNavigationRequest()&&req.frame()===page.mainFrame()&&u.pathname==='/open-world')output.navigations++;
    if(key(req)==='pose'&&req.method()==='GET')output.poseReads++;
    if((key(req)||u.pathname.startsWith('/api/world/'))&&req.method()==='POST')output.writes++;
  };
  const response=res=>{
    const req=res.request();
    if(res.status()!==200||req.method()!=='GET')return;
    if(key(req)==='pose')output.poseOK++;
    if(restored&&key(req)===target)output.recovered++;
  };
  const failed=req=>{
    if(started&&!restored&&req.method()==='GET'&&key(req)===target&&
       req.failure()?.errorText?.includes('INTERNET_DISCONNECTED'))output.interrupted++;
  };
  const finished=req=>{
    if(started||key(req)!==after||req.method()!=='GET')return;
    started=true;
    wake=(async()=>{
      try{
        await context.setOffline(true);
        await new Promise(done=>setTimeout(done,offlineMs));
      }finally{
        await context.setOffline(false);
        restored=true;
      }
    })().catch(()=>{networkError=true});
  };
  const events={request,response,requestfinished:finished,requestfailed:failed};
  for(const [name,fn] of Object.entries(events))page.on(name,fn);
  try{
    await enter();
    assert.ok(started);
    await wake;
    assert.ok(restored&&!networkError);
    assert.equal(page.url(),origin+'/open-world');
    const game=page.locator('body:not([data-world63-map-loading]) #game:visible');
    await game.waitFor({timeout:50000});
    assert.equal(await game.getAttribute('data-map-scene'),'street');
    assert.equal(output.navigations,1);
    assert.equal(output.poseOK,1);
    assert.equal(output.poseReads,1);
    assert.equal(output.writes,0);
    assert.ok(output.interrupted>=1&&output.interrupted<=2);
    assert.ok(output.recovered>=1);
    return output;
  }finally{
    for(const [name,fn] of Object.entries(events))page.off(name,fn);
    await wake;
    if(started&&!restored)await context.setOffline(false);
  }
}
