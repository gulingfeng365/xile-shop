// Dedicated ordinary Chromium QA on the official site only. Simulate loss
// on one immutable map download, keeping navigator.onLine true. No routes,
// synthetic responses, scripted positions, stored cookies or player data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const origin='https://xn--fjqs1p.shop';
export async function observeOfficialMapOutage(page,enter,{dedicated=false,target='directory',offlineMs=4800}={}){
  const ctx=page.context();
  assert.equal(dedicated,true);
  assert.equal(page.url(),origin+'/');
  assert.equal(ctx.pages().length,1);
  assert.ok(['manifest','directory','district','normal'].includes(target));
  assert.ok(Number.isInteger(offlineMs)&&offlineMs>=2000&&offlineMs<=12000);
  const cdp=await ctx.newCDPSession(page);
  const output={target,offlineMs:target==='normal'?0:offlineMs,failed:[],attempts:[],restored:null,success:0,
    poseReads:0,poseOK:0,earlyPosts:0,navigations:0,errors:0,sessionHash:null,street:false};
  const now=()=>Math.round(performance.now());
  let first=null,admitted=false,wake,asset,failedUrl;
  const completed=new WeakSet(),retried=new WeakSet();
  output.sameFileRecovered=0;
  const match=url=>url.origin===origin&&url.pathname.startsWith('/world63-map/')&&
    (target==='district'?url.pathname.includes('/districts/'):target!=='normal'&&url.pathname.endsWith('/'+target+'.json'));
  const network=offline=>cdp.send('Network.emulateNetworkConditionsByRule',{
    offline,matchedNetworkConditions:[{urlPattern:origin+'/world63-map/*/'+(target==='district'?'districts/*':target+'.json'),
      latency:0,downloadThroughput:-1,uploadThroughput:-1}]
  });
  const onRequest=r=>{
    const url=new URL(r.url());
    if(!admitted||url.origin!==origin)return;
    if(r.method()==='POST'&&!output.success&&target!=='normal'&&
       /^\/(world63-map|api\/world)\//.test(url.pathname))output.earlyPosts++;
    if(r.method()!=='GET')return;
    if(url.pathname.endsWith('/scene/pose'))output.poseReads++;
    if(!match(url))return;
    if(first===null){
      first=now();
      wake=(async()=>{
        output.onlineHint=await page.evaluate(()=>navigator.onLine);
        await new Promise(resolve=>setTimeout(resolve,offlineMs));
        await network(false);
        output.restored=now()-first;
      })();
      wake.catch(()=>{});
    }
    if(output.restored!==null&&failedUrl===r.url())retried.add(r);
    output.attempts.push(now()-first);
  };
  const onResponse=r=>{
    const u=new URL(r.url());
    if(u.origin!==origin||r.request().method()!=='GET'||r.status()!==200)return;
    if(r.request().isNavigationRequest()&&u.pathname==='/open-world'){admitted=true;output.navigations++}
    if(!admitted)return;
    if(u.pathname.endsWith('/scene/pose'))output.poseOK++;
    if(u.pathname.endsWith('/city2d-rebuild-session.js')){
      output.cache=r.headers()['cache-control'];
      asset=r.body().then(data=>{output.sessionHash=createHash('sha256').update(data).digest('hex')});
      asset.catch(()=>{});
    }
    if(match(u))completed.add(r.request());
  };
  const onFinished=r=>{
    if(!completed.has(r))return;
    if(retried.has(r))output.sameFileRecovered++;
    output.success++;
  };
  const onFailure=r=>{
    if(!admitted||r.method()!=='GET'||!match(new URL(r.url())))return;
    failedUrl??=r.url();
    output.failed.push(r.failure()?.errorText);
  };
  const onError=()=>{output.errors++};
  try{
    await cdp.send('Network.enable');
    if(target!=='normal')await network(true);
    page.on('request',onRequest).on('response',onResponse).on('requestfinished',onFinished).on('requestfailed',onFailure).on('pageerror',onError);
    const start=now();
    try{
      await enter();
      const canvas=page.locator('body:not([data-world63-map-loading]) #game:visible');
      output.street=await canvas.getAttribute('data-map-scene',{timeout:2000})==='street';
    }catch(e){
      if(e.name!=='TimeoutError'||!admitted)throw e;
    }
    output.elapsedMs=now()-start;
    await wake;await asset;
    output.rejected=await page.locator('#world63LoadingText').textContent({timeout:2000}).then(s=>s.includes('原存档已保留')).catch(()=>false);
    return output;
  }finally{
    page.off('request',onRequest).off('response',onResponse).off('requestfinished',onFinished).off('requestfailed',onFailure).off('pageerror',onError);
    try{if(target!=='normal')await network(false)}finally{await cdp.detach()}
  }
}

export function assertOfficialMapRecovery(result,expectedSessionHash){
  assert.match(expectedSessionHash,/^[a-f0-9]{64}$/);
  assert.equal(result.sessionHash,expectedSessionHash);
  assert.match(result.cache,/no-store/);
  assert.equal(result.navigations,1);
  assert.equal(result.poseReads,1);
  assert.equal(result.poseOK,1);
  assert.equal(result.errors,0);
  assert.equal(result.street,true);
  assert.equal(result.rejected,false);
  if(result.target==='normal')return;
  assert.equal(result.earlyPosts,0);
  assert.equal(result.onlineHint,true);
  assert.ok(result.restored>=result.offlineMs);
  assert.ok(result.failed.length>=3&&result.failed.every(e=>e==='net::ERR_INTERNET_DISCONNECTED'));
  assert.ok(result.attempts.some(t=>t>=result.restored));
  assert.ok(result.sameFileRecovered>0);
}
