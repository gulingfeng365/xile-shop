// Dedicated, unassigned ordinary QA account on the official street only.
// Observe the original click, request initiator and native visibility events.
// No response interception, submitted job, credential or player data logging.
const site='https://xn--fjqs1p.shop';
const ensure=(v,msg)=>{if(!v)throw Error('Appointment verification failed: '+msg)};
export async function verifyAppointmentProgress(page,{dedicated=false,log=()=>{}}={}){
 ensure(dedicated&&page.url()===site+'/open-world','expected official street');
 const overview=url=>{
  const u=new URL(url);
  return u.origin===site&&u.pathname==='/api/world/world63/society'&&u.searchParams.has('crew')&&!u.searchParams.has('feed');
 };
 const ctx=page.context(),cdp=await ctx.newCDPSession(page);
 let writes=0,manualReads=0;
 const guard=r=>{if(new URL(r.url()).pathname.endsWith('/world63/society')&&r.method()==='POST')writes++};
 page.on('request',guard);
 const dialog=page.locator('#society');
 const click=name=>dialog.getByRole('button',{name,exact:true}).click({timeout:12000});
 const lines=dialog.locator('[data-appointment-progress]');
 const verified=dialog.locator('[data-appointment-progress][data-verified=true]');
 const refresh=dialog.locator('[data-appointment-refresh]');
 const cards=dialog.locator('article[data-recruitment-role]').filter({hasText:'任命需'});
 const read=()=>page.waitForResponse(r=>overview(r.url())&&r.request().method()==='GET'&&r.ok(),{timeout:20000});
 const business=dialog.locator('section > select').filter({has:page.locator('option',{hasText:'政府行政 · '})});
 async function inspect(response){
  const snapshot=await response.json(),me=snapshot.me;
  ensure(snapshot.preview===false&&snapshot.readOnly===true&&Number.isSafeInteger(snapshot.worldVersion)&&
   snapshot.worldVersion>0&&me?.cid&&me.generation>0&&me.firm===null&&!!snapshot.visualReturnScope,'official overview');
  await verified.first().waitFor({timeout:17000});
  const id=Number(await business.inputValue()),f=snapshot.firms[id];
  ensure(f?.sector===0&&Number.isFinite(f.reputation)&&Array.isArray(f.staff),'current firm');
  const rows=await cards.evaluateAll(nodes=>nodes.map(n=>({
   role:Number(n.dataset.recruitmentRole),need:Number(n.textContent.match(/任命需 (\d+) 班/)?.[1]),
   text:n.querySelector('[data-appointment-progress]')?.textContent,
   action:[...n.querySelectorAll('button')].filter(b=>['申请任命','在职'].includes(b.textContent)).map(b=>[b.textContent,b.disabled])
  })));
  ensure(rows.length===3&&rows.length===await verified.count(),'all municipal roles');
  for(const {role,need,text,action} of rows){
   const xp=me.xp[id]??0,credit=me.training?.[id]??0,gap=need-xp-credit;
   ensure(need>0&&gap>0&&text?.includes('内部任命')&&text.includes('本单位履历 '+xp+' 班')&&
    text.includes('计入 '+credit+' 班')&&text.includes('单位信誉 '+f.reputation+'，')&&text.includes('还差 '+gap+' 班'),'appointment values');
   ensure(action.length===1&&action[0][0]===(f.staff.includes(role)?'在职':'申请任命')&&action[0][1],'disabled original controls');
  }
  return rows.length;
 }
 async function cleared(n){
  const texts=await lines.allTextContents();
  ensure(texts.length===n&&texts.every(t=>t==='任命资历待核实')&&await verified.count()===0&&await refresh.isDisabled(),'private fields cleared');
 }
 try{
  await cdp.send('Network.enable');
  await cdp.send('Debugger.enable');
  await cdp.send('Debugger.setAsyncCallStackDepth',{maxDepth:8});
  cdp.on('Network.requestWillBeSent',({request,initiator})=>{
   if(request.method!=='GET'||!overview(request.url))return;
   for(let s=initiator.stack;s;s=s.parent){
    if(s.callFrames.some(x=>x.functionName==='refreshAppointmentProgress'&&x.url.includes('/city2d-society.js'))){manualReads++;break}
   }
  });
  await page.locator('#civic').click();
  await click('我的');await click('去应聘');
  await business.selectOption({index:0});
  await refresh.waitFor({timeout:15000});
  const [response]=await Promise.all([read(),refresh.click({timeout:12000})]);
  const count=await inspect(response);
  ensure(manualReads===1,'refresh must initiate exactly one original GET');
  log('verified appointment rows',count);
  const blank=await ctx.newPage();
  try{
   await blank.bringToFront();
   await page.waitForFunction(()=>document.hidden,null,{polling:100,timeout:6000});
   await cleared(count);log('cleared on hide');
   const [resumed]=await Promise.all([read(),page.bringToFront()]);
   ensure(await inspect(resumed)===count,'return');
  }finally{await blank.close()}
  await click('我的');ensure(await lines.count()===0,'personal tab');
  await click('去应聘');await refresh.waitFor();
  await click('关闭');
  await page.waitForFunction(()=>!document.querySelector('#society').open&&document.querySelector('[data-appointment-refresh]')?.disabled);
  await cleared(count);
  ensure(writes===0,'unexpected command');
  return {count,writes,manualReads,restored:true,cleared:true};
 }finally{page.off('request',guard);await cdp.detach()}
}
