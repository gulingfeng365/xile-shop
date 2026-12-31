// Chromium only. Dedicated regular QA account, fresh browser context.
// Pause once immediately before import to take this browser offline.
// Do not intercept requests, supply responses, or read login state.
import assert from 'node:assert/strict';
const origin='https://xn--fjqs1p.shop';

export async function verifyMapImportReconnect(page,enter,{
 dedicated=false,importLine,offlineMs=4500
}={}){
 const context=page.context();
 assert.equal(dedicated,true);
 assert.equal(page.url(),origin+'/');
 assert.deepEqual(context.pages().map(p=>p===page),[true]);
 assert.ok(Number.isInteger(importLine)&&importLine>0);
 assert.ok(Number.isInteger(offlineMs)&&offlineMs>=2000&&offlineMs<=35000);
 assert.ok(await page.evaluate(()=>navigator.onLine));
 const cdp=await context.newCDPSession(page);
 const out={offlineMs,paused:0,failed:0,requests:0,retries:0,downloaded:0,admitted:0,poses:0,poseOK:0,earlyPosts:0};
 let wake,original,restoring=false,restored=false,bad=false;
 const request=req=>{
  const url=new URL(req.url());
  if(!out.admitted||url.origin!==origin)return;
  if(url.pathname.endsWith('/city2d-rebuild-game.js')){
   out.requests++;
   if(req.method()!=='GET')bad=true;
   if(!original)original=req.url();
   else if(restoring&&req.url()===original+'&retry=1')out.retries++;
  }
  if(url.pathname.endsWith('/scene/pose')&&req.method()==='GET'){
   if(!out.downloaded)bad=true;
   out.poses++;
  }
  if(req.method()==='POST'&&(!out.downloaded||url.pathname.endsWith('/scene/pose')))out.earlyPosts++;
 };
 const response=res=>{
  if(res.status()!==200||res.request().method()!=='GET')return;
  const url=new URL(res.url());
  if(url.origin!==origin)return;
  if(res.request().isNavigationRequest()&&res.frame()===page.mainFrame()&&res.url()===origin+'/open-world')out.admitted++;
  if(!out.admitted)return;
  if(restoring&&res.url()===original+'&retry=1')out.downloaded++;
  if(out.downloaded&&url.pathname.endsWith('/scene/pose'))out.poseOK++;
 };
 const requestfailed=req=>{
  if(!restoring&&req.url()===original&&req.failure()?.errorText?.includes('INTERNET_DISCONNECTED'))out.failed++;
 };
 const events={request,response,requestfailed};
 for(const [name,fn] of Object.entries(events))page.on(name,fn);
 try{
  await cdp.send('Debugger.enable');
  const {breakpointId}=await cdp.send('Debugger.setBreakpointByUrl',{
   urlRegex:'^https://xn--fjqs1p\\.shop/world63-assets/(?:national/[^/]+/)?city2d\\.js(?:[?]|$)',lineNumber:importLine-1
  });
  cdp.on('Debugger.paused',event=>{
   const top=event.callFrames[0];
   if(!out.admitted||out.paused||!event.hitBreakpoints?.includes(breakpointId)||
      top?.functionName!=='loadMapModule'||top.location.lineNumber!==importLine-1){
    void cdp.send('Debugger.resume').catch(()=>{bad=true});
    return;
   }
   out.paused++;
   wake=(async()=>{
    try{
     await context.setOffline(true);
     await cdp.send('Debugger.resume');
     await new Promise(resolve=>setTimeout(resolve,offlineMs));
    }finally{
     // The browser can dispatch online before the protocol call resolves.
     restoring=true;
     await context.setOffline(false);
     restored=true;
    }
   })().catch(()=>{bad=true});
  });
  await enter();
  await wake;
  assert.ok(restored&&!bad);
  assert.equal(page.url(),origin+'/open-world');
  const street=page.locator('body:not([data-world63-map-loading]) #game:visible');
  await street.waitFor({timeout:50000});
  assert.equal(await street.getAttribute('data-map-scene'),'street');
  assert.deepEqual(out,{offlineMs,paused:1,failed:1,requests:2,retries:1,downloaded:1,admitted:1,poses:1,poseOK:1,earlyPosts:0});
  return out;
 }catch(error){
  throw new Error('Map import reconnect failed: '+JSON.stringify(out),{cause:error});
 }finally{
  for(const [name,fn] of Object.entries(events))page.off(name,fn);
  await wake;
  await cdp.detach().catch(()=>{});
  if(out.paused&&!restored)await context.setOffline(false);
 }
}
