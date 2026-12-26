// Protected synthetic cashier/customer UI. No client-supplied price, money,
// identity, location or clock; only the owner-projected allowed action.
export function mountRetailPilot(container,{admitted=false,fetcher=globalThis.fetch}={}){
 if(admitted!==true||!container?.appendChild||typeof fetcher!=='function')return null;
 const doc=container.ownerDocument,box=doc.createElement('section');box.setAttribute('aria-label','独立收银员试点');
 const title=doc.createElement('h3');title.textContent='云埠市面包房收银员试点';box.append(title);
 const detail=doc.createElement('div');detail.setAttribute('aria-live','polite');detail.textContent='正在读取独立职业试点…';box.append(detail);
 const buttons=doc.createElement('div');box.append(buttons);container.append(box);
 const labels={'seek-work':'申请收银员岗位','start-commute':'从住所出发上班','advance-commute':'继续步行','wait-for-shift':'等候上班时间','check-in':'到岗签到','customer-start':'顾客从住所出发','customer-step':'顾客继续步行','checkout':'收银并交付营养餐'};
 let busy=false,selection=null;
 const line=t=>{const p=doc.createElement('p');p.textContent=t;detail.append(p)};
 function render(v){
  buttons.replaceChildren();detail.replaceChildren();
  if(!v?.ok||v.formal!==false||v.synthetic!==true||v.clock!=='private-discrete-test-clock'){line('试点暂不可用；请刷新。');return}
  selection=v.selection;
  line('独立虚拟居民、试点联邦币及专用时钟，不影响正式玩家。');
  line('职业：'+v.career.roleLabel+' · '+v.career.name+' · '+(v.career.state==='eligible-offer'?'待录用':'已录用'));
  if(v.scene){line('通勤：'+v.scene.walkedMetres.toFixed(1)+' 米 · '+v.scene.crossedDoors+' 道门');line(v.scene.confirmedOnDuty?'已经签到':v.scene.waitingForShift?'已经到岗，等待上班':'正在通勤或等待签到')}
  if(v.retail){const c=v.retail.customer,u=v.retail.unit;line('顾客：'+(c.phase==='arrived'?'已到收银台':c.phase==='not-started'?'仍在家中':'步行中 '+c.walkedMetres.toFixed(1)+' 米'));line('顾客余额 '+c.balance+' 联邦币 · 已购营养餐 '+c.meals);line('每份报价 24 联邦币 · 库存 '+u.stock+' · 门店收入 '+u.cash+' 联邦币');if(u.stock===0)line('两次销售完成，库存已售罄。')}
  line('已发放工资 '+v.career.actualWagesPaid+' 联邦币');
  for(const action of v.capabilities){if(!Object.hasOwn(labels,action))continue;const b=doc.createElement('button');b.type='button';b.textContent=labels[action];b.dataset.retailAction=action;b.onclick=()=>run(action);buttons.append(b)}
 }
 const refresh=doc.createElement('button');refresh.type='button';refresh.textContent='刷新收银试点';refresh.onclick=()=>run();box.append(refresh);
 async function run(action){
  if(busy)return;busy=true;refresh.disabled=true;for(const b of buttons.children)b.disabled=true;
  try{const o={credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'}};
   if(action){o.method='POST';o.headers['Content-Type']='application/json';o.body=JSON.stringify({action,selection,requestId:globalThis.crypto.randomUUID()})}
   const response=await fetcher('/api/world/world63/pop-retail-pilot',o);if(!response.ok)throw Error();render((await response.json()).pilot)
  }catch{detail.textContent='请求失败，请刷新重试。';buttons.replaceChildren()}
  finally{busy=false;refresh.disabled=false;for(const b of buttons.children)b.disabled=false}
 }
 run();return {refresh:()=>run(),remove:()=>box.remove()};
}
