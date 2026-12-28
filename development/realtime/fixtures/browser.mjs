// No listening ports. All browser traffic is intercepted and served by a
// single original loopback-only world63PlayFixture shared by the contexts.
import {build,decode,encode} from './packed.mjs';
import {meter} from './instrument.mjs';

const origin='http://127.0.0.1:41631';
export async function sharedBrowser({patch=null,expose=null,observe=null,localWebSocket=false}={}){
 process.env.CITY_NATIONAL='1';
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
 const {world63PlayFixture}=await import('../../society/world63-play-fixture.mjs');
 const owner=build(true),trial=build();
 if(owner.trace.online!==trial.trace.online)throw Error('different built presence');
 const files=trial.files;
 if(patch)patch(files);
 // Only test telemetry in the actual draw callback. Neither the movement
 // formula nor the network payloads are changed by this probe.
 const signature='if(tram)peerTram(ctx,';
 const client=decode(files,'/city2d.js');
 if(client.split(signature).length!==2)throw Error('peer draw hook changed');
 files['/city2d.js']=encode(client.replace(signature,
  'globalThis.__xlrt.drew(p);'+signature)+`
globalThis.__xlrt={
 last:null,frames:[],count:0,
 drew(p){
  const a=performance.timeOrigin+performance.now();
  const q=[a,p.x,p.y,p.actualX,p.actualY,!!p.vehicle,roomKey()];
  this.last=q;this.count++;this.frames.push(q);
  if(this.frames.length>600)this.frames.shift();
 },
 view(){return {x,y,room:roomKey(),vehicle:!!car,nearby:online.nearby().length,ack:online.confirmedFooting(),
   live:!!society?.live(),presence:canvas.dataset.presenceSync,
   width:canvas.width,height:canvas.height,count:this.count,peer:this.last}},
 refresh:()=>online.refresh()
};
`);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 const stats=meter(),fixture=world63PlayFixture(files,{origin});
 let phase='initial';
 const faults=[],pages=[],offline=new Set();
 async function open(index){
  const context=await browser.newContext({viewport:{width:860,height:640},deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();pages.push(page);
  const r=await fixture.fetch(new Request(origin+'/fixture-login'));
  const cookie=r.headers.get('set-cookie').split(';')[0];
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>faults.push([index,e.message.slice(0,130)]));
  page.on('console',m=>{if(!offline.has(index)&&m.type()==='error'&&!m.text().includes('favicon'))faults.push([index,m.text().slice(0,125)])});
  if(expose)await expose({page,index,context});
  await context.route('**/*',async route=>{
   try{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin){faults.push([index,'non-fixture resource']);return route.abort()}
    const headers={...req.headers(),cookie};
    if(offline.has(index))return await route.abort('internetdisconnected');
    const request=new Request(req.url(),{method:req.method(),headers,body:req.postDataBuffer()??undefined});
    const dispatch=()=>u.pathname.endsWith('/presence')?
     stats.measure(index,request,q=>fixture.fetch(q),phase):fixture.fetch(request);
    const response=observe&&u.pathname.startsWith('/api/world/')?
     await observe({index,request,phase,dispatch,fixture}):await dispatch();
    const reply=Object.fromEntries(response.headers);
    if(localWebSocket&&u.pathname==='/open-world'){
     const csp=reply['content-security-policy'];
     if(!csp.includes('connect-src '+origin+'/api/world/'))throw Error('unexpected map CSP');
     reply['content-security-policy']=csp.replace('connect-src ','connect-src ws://'+u.host+'/api/world/world63/realtime ');
    }
    return await route.fulfill({status:response.status,headers:reply,
      body:Buffer.from(await response.arrayBuffer())});
   }catch(e){
    if(!page.isClosed())faults.push([index,e.message.slice(0,120)]);
    await route.abort().catch(()=>{});
   }
  });
  await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded',timeout:60000});
  try{await page.waitForFunction(()=>!!globalThis.__xlrt?.view().live,null,{timeout:30000})}
  catch(e){throw Error('isolated map unavailable '+JSON.stringify({faults:faults.slice(0,4),
   state:await page.evaluate(()=>[window.__xlrt?.view(),document.body.innerText.slice(0,150)])}),{cause:e})}
  return page;
 }
 return {open,pages,stats,faults,offline,version:browser.version(),traces:[owner.trace,trial.trace],phase:p=>phase=p,
  audit:()=>fixture.audit(),async close(){
   try{await browser.close()}finally{fixture.close();stats.close()}
  }};
}
export const view=page=>page.evaluate(()=>window.__xlrt.view());
export const refresh=page=>page.evaluate(()=>window.__xlrt.refresh());
