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

  const output={after,offlineMs,interrupted:0,recovered:0,poseOK:0,poseReads:0,writes:0,presence:0,crowd:0,earlyPosts:0,navigations:0};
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
  let admitted=false;
  const request=req=>{
    const u=new URL(req.url());
    if(u.origin!==origin)return;
    if(!admitted)return;
    if(key(req)==='pose'&&req.method()==='GET')output.poseReads++;
    // Normal street startup also publishes presence and reads the crowd
    // via POST. Count these separately and never allow them during recovery.
    if(req.method()!=='POST'||(!key(req)&&!u.pathname.startsWith('/api/world/')))return;
    if(!output.recovered)output.earlyPosts++;
    if(u.pathname==='/api/world/world63/society/presence')output.presence++;
    else if(key(req)&&u.pathname.endsWith('/scene/crowd'))output.crowd++;
    else output.writes++;
  };
  const response=res=>{
    const req=res.request();
    if(res.status()!==200||req.method()!=='GET')return;
    // The first home-page link can redirect an unsigned visitor to /account.
    // Count successful game documents and track only their subsequent traffic.
    if(req.isNavigationRequest()&&req.frame()===page.mainFrame()&&req.url()===origin+'/open-world'){
      admitted=true;
      output.navigations++;
    }
    if(!admitted)return;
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
    assert.equal(output.earlyPosts,0);
    assert.equal(output.writes,0);
    // Presence has its own 1.2 s cadence. A slow first paint can include
    // several samples. The exact single-read constraint applies to pose.
    assert.ok(output.crowd<=1);
    assert.ok(output.interrupted>=1&&output.interrupted<=2);
    assert.ok(output.recovered>=1);
    return output;
  }catch(error){
    throw new Error('Startup reconnect check failed: '+JSON.stringify(output),{cause:error});
  }finally{
    for(const [name,fn] of Object.entries(events))page.off(name,fn);
    await wake;
    if(started&&!restored)await context.setOffline(false);
  }
}
