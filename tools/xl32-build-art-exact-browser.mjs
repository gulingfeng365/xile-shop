// Offline Chromium reads actual static HTTP responses from a local candidate Worker.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {sandbox} from '../development/society/preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const [path,sha,mode='fixed']=process.argv.slice(2);
assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha);
const {default:app}=await import(pathToFileURL(path));
const env=sandbox();Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
const origin='https://art-qa.invalid';
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--disable-dev-shm-usage','--disable-background-networking','--disable-gpu']});
try{
 for(const [width,height] of [[390,844],[1280,800]]){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
  let assets=0;
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   assert.equal(url.origin,origin);assert.equal(req.method(),'GET');
   if(url.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:'<canvas width="840" height="540" style="max-width:100%;height:auto"></canvas>'});
   assert.ok(url.pathname.startsWith('/world63-assets/'));
   const r=await app.fetch(new Request(url),env);assert.equal(r.status,200,url.pathname);assets++;
   return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  });
  await page.goto(origin+'/fixture');
  const result=await page.evaluate(async()=>{
   const {paintHome}=await import('/world63-assets/city2d-build-art.js');
   const {generate}=await import('/world63-assets/city2d-build-model.js');
   const plan=generate('art-0');plan.labels={'30_90':'卧室','288_90':'会客与用餐','30_308':'阅读角'};
   const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),labels=[],lights=[];
   const fillText=ctx.fillText.bind(ctx),gradient=ctx.createRadialGradient.bind(ctx);
   ctx.fillText=(s,...a)=>{labels.push(s);return fillText(s,...a)};
   ctx.createRadialGradient=(...a)=>{lights.push(a);return gradient(...a)};
   try{
    const lamp=plan.items.find(x=>x.kind==='lamp');
    lamp.r=2;paintHome(ctx,plan);const first=[...labels],lit=lights.map(a=>a.slice()),on=canvas.toDataURL();
    labels.length=0;lights.length=0;ctx.clearRect(0,0,840,540);paintHome(ctx,plan,new Set([lamp.id]));
    return {labels:first,lit,off:lights.length,pixelChange:on!==canvas.toDataURL(),lamp:{x:lamp.x,y:lamp.y}};
   }catch(e){return {error:e.message}}
  });
  if(mode==='old')assert.match(result.error,/suite is not defined/);
  else{
   assert.deepEqual(result.labels.filter(s=>s!=='出 门 ↓'),['卧室','会客与用餐','阅读角']);
   assert.deepEqual(result.lit,[[result.lamp.x+8,result.lamp.y+16,2,result.lamp.x+8,result.lamp.y+16,66]]);
   assert.equal(result.off,0);assert.ok(result.pixelChange);
  }
  assert.ok(assets>=2);
  console.log(JSON.stringify({viewport:[width,height],assetResponses:assets,mode,result}));await page.close();
 }
}finally{await browser.close();env.db.close()}
