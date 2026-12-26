// Dedicated synthetic manufacturing control panel. All facts come from protected owner GET.
// Pending mutations are retried with the original id, never repeated as a new request.
const path='/api/world/world63/pop-manufacturing-pilot',storageKey='xile:private-mfg:request:v1';
const operator='local-10633-10690-0',inspector='local-10631-10691-0';
const known=[operator,inspector], labels={'seek-work':'申请岗位','start-commute':'从住所出发','advance-commute':'继续通勤','wait-for-shift':'等候上班','check-in':'到岗签到','receive':'采购并接收小麦','mill':'磨制面粉','inspect':'独立质量检验','ship':'交付已付款订单'};
const fields=['rev','supplier_stock','supplier_cash','factory_cash','fees','buyer_cash','buyer_flour','order_remaining','raw','pending','flour','cost','revenue'];
const el=(doc,tag,text)=>{const x=doc.createElement(tag);if(text!==undefined)x.textContent=text;return x};
function view(raw){
 if(raw?.ok!==true||raw.formal!==false||raw.currency!=='联邦币'||raw.paidWages!==0||raw.shiftCompleted!==false||
  !raw.unit||fields.some(k=>!Number.isSafeInteger(raw.unit[k])||raw.unit[k]<0)||!Array.isArray(raw.workers)||raw.workers.length!==2||
  raw.workers.some((w,i)=>w.selection!==known[i]||typeof w.appointed!=='boolean'||(w.scene&&(!w.appointed||!Number.isFinite(w.scene.walkedMetres)||w.scene.walkedMetres<0||!Number.isInteger(w.scene.crossedDoors)||w.scene.crossedDoors<0))))return null;
 return raw;
}
export function mountManufacturingPanel(container,{fetcher=(...args)=>globalThis.fetch(...args),storage=globalThis.sessionStorage}={}){
 const doc=container.ownerDocument,box=el(doc,'section'),status=el(doc,'p','正在读取独立制造试点…'),rows=el(doc,'div'),controls=el(doc,'div'),refresh=el(doc,'button','刷新服务端状态');
 box.setAttribute('aria-label','独立工业制造试点');status.setAttribute('aria-live','polite');refresh.type='button';box.append(el(doc,'h1','松泽市面粉厂 · 工业制造试点'),el(doc,'p','本试点仅使用合成居民、隔离联邦币和离散测试时钟；不会修改正式玩家和正式人口。'),status,rows,controls,refresh);container.append(box);
 let busy=false,state=null,pending=null;try{const p=JSON.parse(storage.getItem(storageKey)||'null');if(p&&known.includes(p.selection)&&Object.hasOwn(labels,p.action)&&typeof p.requestId==='string'&&/^[a-zA-Z0-9_-]{16,96}$/.test(p.requestId))pending=p}catch{}
 const store=p=>{pending=p;try{p?storage.setItem(storageKey,JSON.stringify(p)):storage.removeItem(storageKey)}catch{}};
 const line=(parent,t)=>parent.append(el(doc,'p',t));
 function button(parent,action,id){const b=el(doc,'button',labels[action]);b.type='button';b.dataset.action=action;b.dataset.selection=id;b.disabled=busy||!!pending;b.onclick=()=>run(action,id);parent.append(b)}
 function render(){
  rows.replaceChildren();controls.replaceChildren();refresh.disabled=busy;
  if(pending){const b=el(doc,'button','继续核实上次操作（同一请求）');b.type='button';b.disabled=busy;b.dataset.action='retry';b.onclick=()=>run(pending.action,pending.selection);controls.append(b);}
  if(!state)return;
  const u=state.unit;rows.dataset.revision=String(u.rev);
  for(const w of state.workers){const card=el(doc,'article');card.className='worker';card.dataset.worker=w.selection;card.append(el(doc,'h2',w.role));line(card,w.appointed?'已录用':'尚未录用');const p=w.scene;
   if(p)line(card,'通勤 '+p.walkedMetres.toFixed(2)+' 米，已通过 '+p.crossedDoors+' 道门 · '+(p.confirmedOnDuty?'已签到':p.atMachine?'已到机器工位':p.waitingForShift?'等候上班':p.phase==='arrived'?'已到岗':'步行中'));
   if(!w.appointed)button(card,'seek-work',w.selection);else if(!p&&(w.selection===operator||u.rev>=1))button(card,'start-commute',w.selection);else if(p&&p.phase!=='arrived')button(card,'advance-commute',w.selection);else if(p?.waitingForShift)button(card,'wait-for-shift',w.selection);else if(p&&!p.atMachine&&!p.confirmedOnDuty)button(card,'check-in',w.selection);
   rows.append(card);
  }
  const ledger=el(doc,'article');ledger.className='ledger';ledger.append(el(doc,'h2','真实试点工序与账目'));
  for(const [k,label] of Object.entries({supplier_stock:'供应商小麦',raw:'待磨小麦',pending:'待质检面粉',flour:'已质检可售面粉',buyer_flour:'已交付面粉',order_remaining:'剩余已付款订单',factory_cash:'工厂流动资金 · 联邦币',supplier_cash:'供应商收入 · 联邦币',buyer_cash:'买方余额 · 联邦币',fees:'费用 · 联邦币',cost:'工厂已发生成本 · 联邦币',revenue:'工厂实际到账收入 · 联邦币'})){
   const node=el(doc,'p',label+'：'+u[k]);node.dataset.metric=k;node.dataset.value=String(u[k]);ledger.append(node);
  }
  line(ledger,'本次实际工作凭证 '+u.rev+'，未完成全班次，实发工资 0 联邦币。');
  const op=state.workers[0].scene,a=op&&(op.confirmedOnDuty||(op.atMachine&&op.scheduledNow)),b=state.workers[1].scene?.confirmedOnDuty;
  if(a&&u.supplier_stock>0&&u.factory_cash>=32&&!u.raw&&!u.pending)button(ledger,'receive',operator);
  if(a&&u.raw>0&&u.factory_cash>=2)button(ledger,'mill',operator);
  if(b&&u.pending>=2)button(ledger,'inspect',inspector);
  if(a&&u.flour>0&&u.buyer_cash>=32&&u.order_remaining>0)button(ledger,'ship',operator);
  if(u.flour>0&&u.order_remaining===0)line(ledger,'剩余商品入库。没有已付款订单，不自动生成收入。');
  rows.append(ledger);
 }
 async function call(op){
  const options={credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}};
  if(op){options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify(op)}
  const r=await fetcher(path,options);if(!r.ok)throw Error('HTTP '+r.status);const b=await r.json();return b.pilot;
 }
 async function run(action,selection){
  if(busy)return;busy=true;render();status.textContent='正在核对服务端…';
  try{let message='已读取服务端状态';
   if(action){if(!pending)store({action,selection,requestId:crypto.randomUUID()});
    if(pending.action!==action||pending.selection!==selection)throw Error('请先核实上次操作');
    const r=await call(pending);if(typeof r?.ok!=='boolean'||r.formal!==false)throw Error('响应未核实');
    store(null);message=r.ok?(r.replayed?'已验证原操作，不重复':'操作已确认'):'操作未执行：'+String(r.reason||'条件不满足').slice(0,100);
   }
   state=view(await call());if(!state)throw Error('未读取到真实试点');status.textContent=message;
  }catch(e){state=null;status.textContent=(pending?'操作结果未知，须以原请求核实。':'试点读取失败，请刷新。')+' '+String(e.message).slice(0,120)}
  finally{busy=false;render()}
 }
 refresh.onclick=()=>run();run();return {refresh:()=>run(),remove:()=>box.remove()};
}
const root=document.getElementById('mfg-pilot-root');if(root)mountManufacturingPanel(root);
