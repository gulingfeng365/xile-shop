// Mount only via explicit, server-authenticated page admission.
export function mountNamedMarketPilot(container,{admitted=false,fetcher=globalThis.fetch}={}){
 const admittedNow=()=>typeof admitted==='function'?admitted()===true:admitted===true;
 if(!admittedNow()||!container?.appendChild||typeof fetcher!=='function')return null;
 const doc=container.ownerDocument,box=doc.createElement('section');box.setAttribute('aria-label','独立劳动市场试点');
 const title=doc.createElement('h3');title.textContent='独立劳动市场试点';box.append(title);
 const detail=doc.createElement('div');detail.setAttribute('aria-live','polite');detail.textContent='正在读取独立劳动市场…';box.append(detail);
 const buttons=doc.createElement('div');box.append(buttons);container.append(box);
 const labels={'hire-a':'居民甲求职','hire-b':'居民乙求职','exit-a':'居民甲自愿离职','transfer-b':'居民乙转岗','rehire-a':'居民甲重新求职'};
 let busy=false,disposed=false,active=false,view=0,controller=null,allowed=new Set();
 const dlg=container.closest?.('dialog')??null;
 const eligible=()=>!disposed&&admittedNow()&&box.isConnected&&doc.visibilityState!=='hidden'&&(!dlg||dlg.open);
 const valid=token=>eligible()&&active&&token===view;
 const clear=()=>{view++;controller?.abort();controller=null;busy=false;allowed.clear();buttons.replaceChildren();detail.textContent='试点未处于有效会话，重新打开后读取当前状态。';refresh.disabled=true};
 const reconcile=()=>{const next=eligible();if(next===active)return;active=next;if(!active)clear();else{refresh.disabled=false;run()}};
 const observer=typeof MutationObserver==='function'&&dlg?new MutationObserver(reconcile):null;
 function remove(){if(disposed)return;disposed=true;active=false;clear();observer?.disconnect();doc.removeEventListener?.('visibilitychange',reconcile);dlg?.removeEventListener('close',reconcile);refresh.onclick=null;box.remove()}
 function render(v){
  allowed.clear();
  buttons.replaceChildren();detail.replaceChildren();
  if(!v?.ok||v.formal!==false||v.synthetic!==true){detail.textContent='试点暂不可用';return}
  const line=t=>{const p=doc.createElement('p');p.textContent=t;detail.append(p)};
  line('独立合成人口试验，不影响正式玩家资产；进度 '+v.stage+'/5');
  for(const w of v.workers)line(w.label+'：'+(w.employer?w.employer+'，每班报价 '+w.wage+' 联邦币':'未任用'));
  for(const a of v.offers)line(a.door+'：报价 '+a.wage+' 联邦币；空缺 '+a.vacancies+'；可负担班次 '+a.affordableShifts);
  line('人口 '+v.population+'；失业 '+v.unemployed+'；已支付工资 '+v.wagesPaid+' 联邦币');
  for(const action of v.capabilities){if(!Object.hasOwn(labels,action))continue;const b=doc.createElement('button');b.type='button';b.textContent=labels[action];allowed.add(action);const token=view;b.onclick=()=>run(action,token);buttons.append(b)}
  if(v.stage===5)line('已完成录用、离职、转岗及再录用；未发放工资。');
 }
 const refresh=doc.createElement('button');refresh.type='button';refresh.textContent='刷新劳动市场';refresh.onclick=()=>run();box.append(refresh);
 async function run(action,token=view){
  if(!valid(token)||busy||action&&!allowed.has(action))return;
  
  const ctl=new AbortController(),step=++view;controller=ctl;busy=true;allowed.clear();
  refresh.disabled=true;buttons.replaceChildren();detail.textContent='正在核对当前试点…';
  try{const o={credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'},cache:'no-store',signal:ctl.signal};
   if(action){o.method='POST';o.headers['Content-Type']='application/json';o.body=JSON.stringify({action,requestId:globalThis.crypto.randomUUID()})}
   const response=await fetcher('/api/world/world63/pop-named-market',o);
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
