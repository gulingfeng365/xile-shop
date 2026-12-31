// Chromium only. Dedicated regular QA account, fresh browser context.
// Pause once before the first role overview to take this browser offline.
// Do not intercept requests, supply responses, or read login state.
import assert from 'node:assert/strict';
const origin='https://xn--fjqs1p.shop';

export async function verifyFirstOverviewReconnect(page,enter,{
 dedicated=false,fetchLine,offlineMs=1500
}={}){
 const context=page.context();
 assert.equal(dedicated,true);
 assert.equal(page.url(),origin+'/');
 assert.deepEqual(context.pages().map(p=>p===page),[true]);
 assert.ok(Number.isInteger(fetchLine)&&fetchLine>0);
 // Leave several seconds before the normal six-second recovery tick.
 assert.ok([1500,7100].includes(offlineMs));
 assert.ok(await page.evaluate(()=>navigator.onLine));
 const cdp=await context.newCDPSession(page);
 const out={offlineMs,paused:0,admitted:0,poses:0,poseOK:0,failed:0,recovered:0,earlyPosts:0,retryMs:null};
 let wake,restored=false,bad=false,restoringAt=null;
 let initialURL,retry,firstAt;
 const failures=new Set();
 const endpoint=origin+'/api/world/world63/society';
 const target=r=>r.method()==='GET'&&r.url().split('?')[0]===endpoint&&!new URL(r.url()).searchParams.has('feed');
 const request=req=>{
  if(!out.admitted||new URL(req.url()).origin!==origin)return;
  const path=new URL(req.url()).pathname;
  if(path.endsWith('/scene/pose')&&req.method()==='GET')out.poses++;
  if(req.method()==='POST'&&(!out.recovered||path.endsWith('/scene/pose')||path.endsWith('/society')))out.earlyPosts++;
  if(target(req)){
   if(!out.paused||!out.poseOK)bad=true;
   initialURL??=req.url();
   firstAt??=performance.now();
   if(req.url()!==initialURL)bad=true;
   if(restoringAt===null)failures.add(req);
   if(restoringAt!==null){
    if(retry)bad=true;
    retry=req;
    // The periodic retry cannot qualify even after a delayed wake.
    if(performance.now()-firstAt>=(offlineMs===1500?4000:10000))bad=true;
    out.retryMs??=Math.round(performance.now()-restoringAt);
   }
  }
 };
 const response=res=>{
  const req=res.request();
  if(req.method()!=='GET'||new URL(req.url()).origin!==origin)return;
  if(req.isNavigationRequest()&&res.frame()===page.mainFrame()&&res.url()===origin+'/open-world'&&res.status()===200)out.admitted++;
  if(!out.admitted)return;
  if(new URL(req.url()).pathname.endsWith('/scene/pose')&&res.status()===200)out.poseOK++;
  if(target(req)){
   if(req!==retry||restoringAt===null||res.status()!==200)bad=true;
   else out.recovered++;
  }
 };
 const requestfailed=req=>{
  if(out.admitted&&target(req)){
   if(failures.delete(req)&&restoringAt===null&&req.failure()?.errorText?.includes('INTERNET_DISCONNECTED'))out.failed++;
   else bad=true;
  }
 };
 const events={request,response,requestfailed};
 for(const [name,fn] of Object.entries(events))page.on(name,fn);
 try{
  await cdp.send('Debugger.enable');
  const {breakpointId}=await cdp.send('Debugger.setBreakpointByUrl',{
   urlRegex:'^https://xn--fjqs1p\\.shop/world63-assets/(?:national/[^/]+/)?city2d-society\\.js(?:[?]|$)',lineNumber:fetchLine-1
  });
  cdp.on('Debugger.paused',event=>{
   const top=event.callFrames[0];
   if(!out.admitted||out.paused||!event.hitBreakpoints?.includes(breakpointId)||
      top?.functionName!=='sync'||top.location.lineNumber!==fetchLine-1){
    void cdp.send('Debugger.resume').catch(()=>{bad=true});
    return;
   }
   out.paused++;
   wake=(async()=>{
    try{
     await context.setOffline(true);
     await cdp.send('Debugger.removeBreakpoint',{breakpointId});
     await cdp.send('Debugger.resume');
     await new Promise(resolve=>setTimeout(resolve,offlineMs));
    }finally{
     // The browser can dispatch online before the protocol call resolves.
     restoringAt=performance.now();
     await context.setOffline(false);
     restored=true;
    }
   })().catch(()=>{bad=true;void cdp.send('Debugger.resume').catch(()=>{});});
  });
  await enter();

  const street=page.locator('body:not([data-world63-map-loading]) #game:visible');
  await street.waitFor({timeout:50000});
  assert.equal(await street.getAttribute('data-map-scene'),'street');
  await wake;
  assert.equal(page.url(),origin+'/open-world');
  assert.ok(restored&&!bad&&failures.size===0);
  assert.ok(out.failed===(offlineMs===1500?1:2)&&out.retryMs!==null&&out.retryMs>=0&&out.retryMs<1500);
  assert.equal(out.paused,1);assert.equal(out.admitted,1);
  assert.equal(out.poses,1);assert.equal(out.poseOK,1);
  assert.equal(out.recovered,1);assert.equal(out.earlyPosts,0);
  return out;
 }catch(error){
  throw new Error('First overview reconnect failed: '+JSON.stringify(out),{cause:error});
 }finally{
  for(const [name,fn] of Object.entries(events))page.off(name,fn);
  await wake;
  await cdp.detach().catch(()=>{});
  if(out.paused&&!restored)await context.setOffline(false);
 }
}
