// Mount only via explicit, server-authenticated page admission.
export function mountNamedMarketPilot(container,{admitted=false,fetcher=globalThis.fetch}={}){
 if(admitted!==true||!container?.appendChild||typeof fetcher!=='function')return null;
 const doc=container.ownerDocument,box=doc.createElement('section');box.setAttribute('aria-label','独立劳动市场试点');
 const title=doc.createElement('h3');title.textContent='独立劳动市场试点';box.append(title);
 const detail=doc.createElement('div');detail.setAttribute('aria-live','polite');detail.textContent='正在读取独立劳动市场…';box.append(detail);
 const buttons=doc.createElement('div');box.append(buttons);container.append(box);
 const labels={'hire-a':'居民甲求职','hire-b':'居民乙求职','exit-a':'居民甲自愿离职','transfer-b':'居民乙转岗','rehire-a':'居民甲重新求职'};
 let busy=false;
 function render(v){
  buttons.replaceChildren();detail.replaceChildren();
  if(!v?.ok||v.formal!==false||v.synthetic!==true){detail.textContent='试点暂不可用';return}
  const line=t=>{const p=doc.createElement('p');p.textContent=t;detail.append(p)};
  line('独立合成人口试验，不影响正式玩家资产；进度 '+v.stage+'/5');
  for(const w of v.workers)line(w.label+'：'+(w.employer?w.employer+'，每班报价 '+w.wage+' 联邦币':'未任用'));
  for(const a of v.offers)line(a.door+'：报价 '+a.wage+' 联邦币；空缺 '+a.vacancies+'；可负担班次 '+a.affordableShifts);
  line('人口 '+v.population+'；失业 '+v.unemployed+'；已支付工资 '+v.wagesPaid+' 联邦币');
  for(const action of v.capabilities){if(!Object.hasOwn(labels,action))continue;const b=doc.createElement('button');b.type='button';b.textContent=labels[action];b.onclick=()=>run(action);buttons.append(b)}
  if(v.stage===5)line('已完成录用、离职、转岗及再录用；未发放工资。');
 }
 const refresh=doc.createElement('button');refresh.type='button';refresh.textContent='刷新劳动市场';refresh.onclick=()=>run();box.append(refresh);
 async function run(action){
  if(busy)return;busy=true;refresh.disabled=true;for(const b of buttons.children)b.disabled=true;
  try{const options={credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'}};
   if(action){options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify({action,requestId:globalThis.crypto.randomUUID()})}
   const response=await fetcher('/api/world/world63/pop-named-market',options);
   if(!response.ok)throw Error();render((await response.json()).pilot);
  }catch{detail.textContent='试点请求失败，请刷新重试。';buttons.replaceChildren()}
  finally{busy=false;refresh.disabled=false;for(const b of buttons.children)b.disabled=false}
 }
 run();return {refresh:()=>run(),remove:()=>box.remove()};
}
