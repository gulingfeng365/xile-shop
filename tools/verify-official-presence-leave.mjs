// Use a fresh, dedicated ordinary QA browser context. Its native visibility
// must change on tab switches. Only the original keepalive is briefly held.
// No response substitution, new commands, credentials or receipt logging.
const site='https://xn--fjqs1p.shop';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function check(value,label){if(!value)throw Error('Presence acceptance: '+label)}
export async function verifyOfficialPresenceLeave(p,{dedicated=false,log=()=>{}}={}){
 check(dedicated&&p.url()===site+'/open-world','dedicated official street required');
 const ctx=p.context(),sessions=[];

 const isPresence=r=>new URL(r.url()).origin===site&&new URL(r.url()).pathname==='/api/world/world63/society/presence'&&r.method()==='POST';
 const isLeave=r=>isPresence(r)&&r.postDataJSON()?.leave===true;
 const tick=async page=>{
  const r=await page.waitForResponse(r=>isPresence(r.request())&&!isLeave(r.request())&&r.status()===200,{timeout:18000});
  const body=await r.json();
  check(body.alias&&!body.paused,'expected active presence');
  return body.leaveIf;
 };
 let delay=false,release,hit,held,timedOut=false;
 const gate=new Promise(r=>release=r),intercepted=new Promise(r=>hit=r);
 const resolvers=new Map();
 async function listen(page){
  const c=await ctx.newCDPSession(page);sessions.push(c);
  await c.send('Fetch.enable',{patterns:['Request','Response'].map(requestStage=>({requestStage,urlPattern:site+'/api/world/world63/society/presence'}))});
  c.on('Fetch.requestPaused',async event=>{
   const {requestId,request,responseStatusCode:code}=event;
   try{
    const body=JSON.parse(request.postData||'{}');
    if(body.leave===true&&code){
     let outcome=null;
     try{
      const data=await c.send('Fetch.getResponseBody',{requestId});
      const result=JSON.parse(data.base64Encoded?Buffer.from(data.body,'base64').toString():data.body);
      outcome=result.leaveOutcome??'legacy';
     }catch{log('no exit body',code)}
     const info={code,outcome,protected:!!body.leaveIf};
     resolvers.get(page)?.(info);resolvers.delete(page);
    }
    if(body.leave===true&&!code&&delay&&page===p){
     delay=false;held=body.leaveIf;hit(true);
     timedOut=await Promise.race([gate.then(()=>false),wait(3800).then(()=>true)]);
    }
   }finally{await c.send('Fetch.continueRequest',{requestId}).catch(()=>{})}
  });
 }
 const outcome=page=>new Promise(resolve=>{
  const timer=setTimeout(()=>{resolvers.delete(page);resolve({code:0,outcome:'no exit observed'})},14000);
  resolvers.set(page,result=>{clearTimeout(timer);resolve(result)});
 });
 try{
  await listen(p);
  log('street',await p.locator('#game').getAttribute('data-map-scene'));
  const first=await tick(p);log('first receipt',!!first);
  check(!!first,'missing active receipt');
  await wait(60);

  const normal=outcome(p);
  const b=await ctx.newPage();await listen(b);
  const left=await normal;
  log('normal leave',JSON.stringify(left));
  check(left.code===200&&left.protected&&left.outcome==='left','normal leave failed');

  await b.goto(site+'/');await b.locator('a[href="/open-world"]:visible').first().click();
  await b.locator('body:not([data-world63-map-loading]) #game:visible').waitFor({timeout:59000});
  check(await b.locator('#game').getAttribute('data-map-scene')==='street','street2');
  await tick(b);log('second heartbeat');

  const resume=tick(p),other=outcome(b);
  await p.bringToFront();await resume;
  const otherResult=await other;log('second leave',JSON.stringify(otherResult));const a=await tick(p);await wait(65);
  check(await p.evaluate(()=>document.visibilityState)==='visible','first not visible');

  delay=true;
  const hidden=outcome(p),restored=tick(b);
  await b.bringToFront();
  const got=await Promise.race([intercepted,wait(3200).then(()=>false)]);
  const newer=await restored;
  log('newer heartbeat before delayed leave',got,'same old receipt',!!held&&held===a,'new receipt differs',!!newer&&held!==newer);
  release();
  const stale=await hidden;
  log('old tab leave',JSON.stringify(stale));
  check(got&&!timedOut&&stale.code===200&&(stale.outcome==='superseded'&&!!held&&!!newer&&held!==newer),'stale exit');

  await tick(b);log('continued heartbeat',await b.locator('#game').getAttribute('data-presence-sync'));
  await b.reload({waitUntil:'domcontentloaded'});
  await b.locator('body:not([data-world63-map-loading]) #game:visible').waitFor({timeout:59000});
  check(await b.locator('#game').getAttribute('data-map-scene')==='street'&&!!await tick(b),'refresh');
  log('refreshed street confirmed');
  return {ok:true,normal:left.outcome,stale:stale.outcome,refreshed:true};
 }finally{
  release();
  for(const c of sessions)await c.detach().catch(()=>{});
 }
}
