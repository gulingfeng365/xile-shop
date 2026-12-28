// Protected synthetic cashier/customer UI. No client-supplied price, money,
// identity, location or clock; only the owner-projected allowed action.
export function mountRetailPilot(container,{admitted=false,fetcher=globalThis.fetch}={}){
 const admittedNow=()=>typeof admitted==='function'?admitted()===true:admitted===true;
 if(!admittedNow()||!container?.appendChild||typeof fetcher!=='function')return null;
 const doc=container.ownerDocument,box=doc.createElement('section');box.setAttribute('aria-label','独立收银员试点');
 const title=doc.createElement('h3');title.textContent='云埠市面包房收银员试点';box.append(title);
 const detail=doc.createElement('div');detail.setAttribute('aria-live','polite');detail.textContent='正在读取独立职业试点…';box.append(detail);
 const buttons=doc.createElement('div');box.append(buttons);container.append(box);
 const labels={'seek-work':'申请收银员岗位','start-commute':'从住所出发上班','advance-commute':'继续步行','wait-for-shift':'等候上班时间','check-in':'到岗签到','customer-start':'顾客从住所出发','customer-step':'顾客继续步行','checkout':'收银并交付营养餐'};
 let selection=null;
 let busy=false,disposed=false,active=false,view=0,controller=null,allowed=new Set();
 const dlg=container.closest?.('dialog')??null;
 const eligible=()=>!disposed&&admittedNow()&&box.isConnected&&doc.visibilityState!=='hidden'&&(!dlg||dlg.open);
 const valid=token=>eligible()&&active&&token===view;
 const clear=()=>{view++;controller?.abort();controller=null;busy=false;allowed.clear();selection=null;buttons.replaceChildren();detail.textContent='试点未处于有效会话，重新打开后读取当前状态。';refresh.disabled=true};
 const reconcile=()=>{const next=eligible();if(next===active)return;active=next;if(!active)clear();else{refresh.disabled=false;run()}};
 const observer=typeof MutationObserver==='function'&&dlg?new MutationObserver(reconcile):null;
 function remove(){if(disposed)return;disposed=true;active=false;clear();observer?.disconnect();doc.removeEventListener?.('visibilitychange',reconcile);dlg?.removeEventListener('close',reconcile);refresh.onclick=null;box.remove()}
 const line=t=>{const p=doc.createElement('p');p.textContent=t;detail.append(p)};
 function render(v){
  allowed.clear();selection=null;
  buttons.replaceChildren();detail.replaceChildren();
  if(!v?.ok||v.formal!==false||v.synthetic!==true||v.clock!=='private-discrete-test-clock'){line('试点暂不可用；请刷新。');return}
  selection=v.selection;
  line('独立虚拟居民、试点联邦币及专用时钟，不影响正式玩家。');
  line('职业：'+v.career.roleLabel+' · '+v.career.name+' · '+(v.career.state==='eligible-offer'?'待录用':'已录用'));
  if(v.scene){line('通勤：'+v.scene.walkedMetres.toFixed(1)+' 米 · '+v.scene.crossedDoors+' 道门');line(v.scene.confirmedOnDuty?'已经签到':v.scene.waitingForShift?'已经到岗，等待上班':'正在通勤或等待签到')}
  if(v.retail){const c=v.retail.customer,u=v.retail.unit;line('顾客：'+(c.phase==='arrived'?'已到收银台':c.phase==='not-started'?'仍在家中':'步行中 '+c.walkedMetres.toFixed(1)+' 米'));line('顾客余额 '+c.balance+' 联邦币 · 已购营养餐 '+c.meals);line('每份报价 24 联邦币 · 库存 '+u.stock+' · 门店收入 '+u.cash+' 联邦币');if(u.stock===0)line('两次销售完成，库存已售罄。')}
  line('已发放工资 '+v.career.actualWagesPaid+' 联邦币');
  for(const action of v.capabilities){if(!Object.hasOwn(labels,action))continue;const b=doc.createElement('button');b.type='button';b.textContent=labels[action];b.dataset.retailAction=action;allowed.add(action);const token=view;b.onclick=()=>run(action,token);buttons.append(b)}
 }
 const refresh=doc.createElement('button');refresh.type='button';refresh.textContent='刷新收银试点';refresh.onclick=()=>run();box.append(refresh);
 async function run(action,token=view){
  if(!valid(token)||busy||action&&!allowed.has(action))return;
  const selected=selection;if(action&&typeof selected!=='string')return;
  const ctl=new AbortController(),step=++view;controller=ctl;busy=true;allowed.clear();
  refresh.disabled=true;buttons.replaceChildren();detail.textContent='正在核对当前试点…';selection=null;
  try{const o={credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'},cache:'no-store',signal:ctl.signal};
   if(action){o.method='POST';o.headers['Content-Type']='application/json';o.body=JSON.stringify({action,selection:selected,requestId:globalThis.crypto.randomUUID()})}
   const response=await fetcher('/api/world/world63/pop-retail-pilot',o);
   if(!valid(step))return;
   if(!response.ok)throw Error();
   const result=await response.json();if(!valid(step))return;render(result.pilot);
  }catch{if(valid(step)){allowed.clear();detail.textContent=action?'操作结果未确认，请刷新核对现状，不会自动重发。':'请求失败，请刷新重试。';buttons.replaceChildren()}}
  finally{if(controller===ctl){controller=null;busy=false;if(valid(step))refresh.disabled=false;}}
 }
 doc.addEventListener?.('visibilitychange',reconcile);dlg?.addEventListener('close',reconcile);
 observer?.observe(dlg,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});reconcile();
 return {refresh:()=>run(),remove};
}
