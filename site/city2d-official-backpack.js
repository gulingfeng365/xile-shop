// The authenticated route derives the owner from the current website session.
// The game equipment panel and these shop items use different inventories.
export const officialBackpackURL='/api/world/world63/society/official-backpack';
export async function fetchOfficialBackpack({fetcher=fetch,signal,sku=null}={}){
 if(sku!==null&&sku!=='notes')throw Error('不支持单件查询。');
 const r=await fetcher(sku===null?officialBackpackURL:officialBackpackURL+'?sku='+sku,{cache:'no-store',credentials:'same-origin',signal});
 if(!r.ok){
  const e=new Error(r.status===401?'请先登录官网账号。':'暂时无法读取官网商品，请重试。');
  e.status=r.status;throw e
 }
 const d=await r.json();
 if(d?.source!=='official-owned-sku'||d.access!=='read-only'||
    typeof d.truncated!=='boolean'||!Array.isArray(d.items)||d.items.length>100)
  throw new Error('官网背包返回的数据不完整，请重试。');
 const ids=new Set();
 const items=d.items.map(({id,name,quantity}={})=>{
  if(typeof id!=='string'||!id||ids.has(id)||typeof name!=='string'||!name||
     !Number.isSafeInteger(quantity)||quantity<1)throw new Error('官网背包返回的数据不完整，请重试。');
  ids.add(id);return {id,name,quantity}
 });
 if(sku!==null&&(d.truncated||items.some(row=>row.id!==sku)))throw new Error('单件归属记录不完整。');
 const ownerCollection=sku===null?officialDisplayCollection(d.ownerCollection):null;
 return {items,truncated:d.truncated,...(sku!==null?{actorScope:accountScope(d.actorScope)?d.actorScope:null}:{}),
  ...(ownerCollection?{ownerCollection}:{})}
}
export function mapBackpackRows(snapshot,products,basketGoods=[]){
 const bag=snapshot?.me?.bag;
 const rows=bag&&typeof bag==='object'&&!Array.isArray(bag)?Object.entries(bag).flatMap(([id,qty])=>{
  const n=Number(id),product=String(n)===id&&Number.isSafeInteger(n)&&n>=0?products[n]?.product:null;
  return product&&Number.isSafeInteger(qty)&&qty>0?[{name:product,quantity:qty}]:[]
 }):[];
 // The market's produce and farm harvest already share a separate persisted
 // basket. Present it distinctly; do not merge counts, create assets or
 // attach the ordinary bag's consumption controls to these ingredient rows.
 const basket=snapshot?.me?.basket;
 if(basket&&typeof basket==='object'&&!Array.isArray(basket)){
  const allowed=new Set(basketGoods);
  for(const [name,quantity] of Object.entries(basket)){
   if(allowed.has(name)&&Number.isSafeInteger(quantity)&&quantity>0)
    rows.push({name:'菜篮 · '+name,quantity})
  }
 }
 return rows
}


export const officialNutritionURL='/api/nutrition';
const sku=/^[a-z0-9][a-z0-9-]{0,79}$/;
const kindOK=kind=>kind==='food'||kind==='drink';
const valueOK=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
const authenticStatus=s=>s&&valueOK(s.satiation)&&valueOK(s.thirst)&&
 (s.updatedAt===null||typeof s.updatedAt==='string');
const accountScope=scope=>typeof scope==='string'&&/^[0-9a-f]{64}$/.test(scope);

export async function readOfficialNutrition({fetcher=fetch,signal}={}){
 const response=await fetcher(officialNutritionURL,{cache:'no-store',credentials:'same-origin',signal});
 if(!response.ok)throw new Error('官网饮食状态暂不可读。');
 const value=await response.json();
 if(!authenticStatus(value?.status)||!value.rules||Array.isArray(value.rules)||typeof value.rules!=='object'||
    Object.keys(value.rules).length>150)throw new Error('官网饮食状态暂不可读。');
 const kinds=Object.create(null);
 for(const [product,rule] of Object.entries(value.rules)){
  if(sku.test(product)&&kindOK(rule?.kind))kinds[product]=rule.kind;
 }
 return {status:value.status,kinds};
}

// One explicit use at a time. Network/5xx/unknown responses leave a single
// retryable operation with exactly the same requestId in this page instance.
// Neither reopening the bag nor retrying makes another incidence of use.
export function createOfficialBackpackUse({fetcher=fetch,makeId=()=>crypto.randomUUID()}={}){
 // 每个角色只保留一笔未确认操作。切换角色不能重放或抹去上一人的请求编号。
 const unresolved=new Map(),busy=new Set();
 return {
  pending(scope){
   const pending=unresolved.get(scope);
   return pending?{productId:pending.productId,kind:pending.kind}:null
  },
  busy:scope=>scope===undefined?busy.size>0:busy.has(scope),
  async use({scope,productId,kind,retry=false,allowed=false}){
   if(busy.has(scope))return {state:'busy'};
   if(!allowed||!accountScope(scope))return {state:'unavailable'};
   let pending=unresolved.get(scope);
   if(pending&&!retry)return {state:'ambiguous'};
   if(retry&&!pending)return {state:'unavailable'};
   if(!pending){
    if(typeof productId!=='string'||!sku.test(productId)||!kindOK(kind))return {state:'unavailable'};
    pending={productId,kind,requestId:makeId()};
    unresolved.set(scope,pending);
   }
   const {requestId,productId:id,kind:expectedKind}=pending;
   busy.add(scope);
   try{
    const response=await fetcher(officialNutritionURL,{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:id,quantity:1,requestId}),
     signal:AbortSignal.timeout(8000)});
    const data=await response.json();
    const known={not_authenticated:401,invalid_origin:403,invalid_consumption:400,
     invalid_body:response.status,insufficient_inventory:409,request_conflict:409,not_consumable:422};
    if(!response.ok&&response.status>=400&&response.status<500&&Object.hasOwn(known,data?.code)&&
       known[data.code]===response.status){
     unresolved.delete(scope);return {state:'rejected',code:data.code};
    }
    const c=data?.consumption;
    if(!response.ok||![200,201].includes(response.status)||!authenticStatus(data?.status)||
       !c||c.requestId!==requestId||c.productId!==id||c.kind!==expectedKind||c.quantity!==1||
       typeof data.replayed!=='boolean')return {state:'ambiguous'};
    unresolved.delete(scope);return {state:'used',productId:id,kind:c.kind,status:data.status,replayed:data.replayed};
   }catch{return {state:'ambiguous'}}
   finally{busy.delete(scope)}
  }
 }
}

// 正式入口把随身用品移到背包面板。读取和持用只属于当前打开的一次面板，
// 关闭、切后台或更换角色后，即使旧请求晚到也不能更新下一次的界面。
export function bindOfficialBackpackView({sheet,identity,clear,refresh,suspend,renew,
 doc=sheet.ownerDocument,win=doc.defaultView}){
 let view=null;
 const visible=()=>sheet.open&&!doc.hidden;
 const valid=token=>!!token&&view===token&&visible()&&token.scope===identity();
 const current=token=>valid(token)&&token.ready;
 function reset(){
  view=null;
  clear()
 }
 function reconcile(){
  if(!view||valid(view))return;
  // 首屏在角色快照前已经可操作，首次确认时换一轮读取，保留用户打开的背包。
  if(view.ready&&view.scope==null&&accountScope(identity())&&visible()){open();return}
  if(view.scope!==identity()&&sheet.open)sheet.close();
  reset()
 }
 function open(){
  reset();
  if(!visible())return;
  view={scope:identity(),ready:true};
  refresh()
 }
 function sleep(){
  suspend();
  reset()
 }
 async function resume(){
  if(!visible()||view)return;
  // 恢复时先拿到新角色快照，不能把前一页的库存或装备闪给新角色。
  const token=view={scope:identity(),ready:false};
  let result;
  try{result=await renew()}catch{}
  if(view!==token)return;
  if(!valid(token)||!result||result.error||result.visualReturnScope!==token.scope){
   reset();
   if(sheet.open)sheet.close();
   return
  }
  token.ready=true;refresh()
 }
 sheet.addEventListener('close',()=>{if(!sheet.open)reset()});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)sleep();else void resume()});
 win.addEventListener('pagehide',sleep);
 win.addEventListener('pageshow',event=>{if(event.persisted)void resume()});
 return {open,reconcile,current,token:()=>view}
}

// A website notebook is a non-consumable, read-only ownership projection.
// No second map item, grant, game balance write or local privilege is created.
export function createOfficialNotebook({load=signal=>fetchOfficialBackpack({sku:'notes',signal}),
 identity,eligible,now=()=>performance.now()}){
 // Security freshness uses elapsed browser time, not the accelerated game clock.
 let holding=null,pending=null;
 const validScope=scope=>accountScope(scope)&&scope===identity()&&eligible();
 const current=()=>holding!==null&&validScope(holding.scope)&&now()<holding.expires;
 function reset(){
  holding=null;
  const old=pending;pending=null;old?.abort.abort();
 }
 function verify(needsHeld=false){
  const scope=identity();
  if(!validScope(scope)||needsHeld&&!current()){reset();return Promise.resolve(false)}
  if(pending?.scope===scope)return pending.result;
  if(pending)reset();
  const run={scope,abort:new AbortController()};pending=run;
  run.result=(async()=>{
   try{
    const signal=AbortSignal.any([run.abort.signal,AbortSignal.timeout(4500)]);
    const response=await load(signal);
    if(run!==pending)return false;
    if(signal.aborted){holding=null;return false}
    const owned=validScope(scope)&&(!needsHeld||current())&&response?.actorScope===scope&&
     Array.isArray(response.items)&&response.items.some(row=>row?.id==='notes'&&Number.isSafeInteger(row.quantity)&&row.quantity>0);
    const acceptedAt=now();
    holding=owned?{scope,check:acceptedAt+12000,expires:acceptedAt+17000}:null;
    return owned===true
   }catch{
    if(run===pending)holding=null;
    return false
   }finally{if(run===pending)pending=null}
  })();
  return run.result;
 }
 function refreshIfDue(){
  if(!holding)return null;
  if(!current()){reset();return null}
  return now()>=holding.check?verify(true):null
 }
 return {hold:()=>verify(),use:()=>verify(true),refreshIfDue,current,reset}
}

export const ak47DisplayItem=Object.freeze({id:'cosmetic-ak47-display-v1',name:'AK-47',quantity:1,kind:'display-only'});

function officialDisplayCollection(value){
 if(!accountScope(value?.scope)||!Array.isArray(value.items)||value.items.length!==1)return null;
 const item=value.items[0];
 return item&&Object.keys(ak47DisplayItem).every(k=>item[k]===ak47DisplayItem[k])?
  {scope:value.scope,items:[ak47DisplayItem]}:null
}

// Cosmetic card only: an authored stylized exterior thumbnail, no held pose,
// action, scale in real units, exposed controls, or internal components.
function drawAk47Display(canvas){
 const c=canvas.getContext('2d');
 if(!c)return;
 const backdrop=c.createLinearGradient(0,2,0,68);
 backdrop.addColorStop(0,'#263434');backdrop.addColorStop(1,'#141b20');
 c.fillStyle=backdrop;c.fillRect(0,0,258,68);
 c.fillStyle='#0f1418';c.beginPath();c.ellipse(130,59,102,4.8,0,0,2*Math.PI);c.fill();
 const shape=(points,top,bottom)=>{
  const fill=c.createLinearGradient(0,19,0,55);
  fill.addColorStop(0,top);fill.addColorStop(1,bottom);
  c.fillStyle=fill;c.strokeStyle='#142023';c.lineWidth=1.1;c.lineJoin='round';
  c.beginPath();c.moveTo(...points[0]);for(const point of points.slice(1))c.lineTo(...point);
  c.closePath();c.fill();c.stroke()
 };
 shape([[14,28],[61,25],[78,24],[90,28],[74,36],[51,38],[18,48],[13,44]],'#b67a4f','#67422f');
 shape([[69,22],[105,20],[116,23],[154,23],[166,26],[206,26],[206,18],[217,18],[221,24],[242,24],[244,29],[239,33],[212,33],[206,35],[151,35],[132,40],[98,40],[84,47],[75,49],[77,39],[69,36]],'#758789','#2f393b');
 shape([[116,34],[136,34],[139,44],[147,52],[140,59],[126,54],[119,48]],'#667678','#2b363c');
 shape([[134,23],[160,23],[172,28],[170,33],[147,36],[135,32]],'#ae7653','#774d37');
 c.strokeStyle='#c4c4b1';c.lineWidth=.65;c.beginPath();c.moveTo(73,23);c.lineTo(105,21);c.lineTo(115,24);c.lineTo(134,24);c.stroke()
}

export function bindOwnerDisplayCollection(host,{identity,visible,install}){
 let received=null,displayed='',detach=null;
 function reconcile(){
  const current=identity();
  if(!visible()||!received||received.scope!==current){
   if(received&&received.scope!==current)received=null;
   if(displayed){detach?.();detach=null;host.replaceChildren();host.hidden=true;displayed=''}
   return false
  }
  if(displayed===current)return true;
  const doc=host.ownerDocument,card=doc.createElement('details'),label=doc.createElement('summary');
  const canvas=doc.createElement('canvas'),description=doc.createElement('small'),item=received.items[0];
  card.dataset.cosmeticId=item.id;
  label.textContent=item.name+' × '+item.quantity;
  canvas.width=258;canvas.height=68;canvas.style.cssText='display:block;max-width:100%;height:auto;border-radius:6px;margin:.4rem 0';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','AK-47 游戏收藏外观');
  canvas.textContent='AK-47 游戏收藏外观';
  drawAk47Display(canvas);
  description.textContent='专属游戏外观 · 只能显示脚下光效，无弹道及伤害。';
  card.append(label,canvas,description);
  detach?.();detach=null;
  host.replaceChildren(card);host.hidden=false;displayed=current;
  if(install){const controls=doc.createElement('div');card.append(controls);detach=install(controls,current)}
  return true
 }
 return {set(value){received=officialDisplayCollection(value);return reconcile()},reconcile,
  clear(){received=null;reconcile()}}
}

const ownerFootlightURL='/api/world/world63/society/owner-ak47-display';
const validFootlight=(d,scope)=>d?.source==='owner-ak47-display:v1'&&d.scope===scope&&
 Number.isSafeInteger(d.remaining)&&d.remaining>=0&&d.remaining<=24&&
 typeof d.equipped==='boolean'&&typeof d.available==='boolean'&&
 typeof d.replay==='boolean'&&typeof d.cue==='boolean'&&!(d.replay&&d.cue);

export function createOwnerFootlightMount({identity,visible,onGround,sample,show,notice,fetcher=fetch}){
 let previous=null;
 const common={'X-Xile-Map-Mode':'national-63'};
 const opts=()=>({credentials:'same-origin',cache:'no-store',redirect:'error',headers:common,signal:AbortSignal.timeout(6000)});
 return (host,role)=>{
  let attached=true,busy=false,item=null,message='';
  if(previous&&previous.scope!==role)previous=null;
  const current=()=>attached&&visible()&&identity()===role;
  const status=host.ownerDocument.createElement('p');status.setAttribute('role','status');
  const actions=host.ownerDocument.createElement('div');host.append(status,actions);
  const action=(label,fn,disabled=false)=>{
   const b=host.ownerDocument.createElement('button');b.type='button';b.textContent=label;
   b.disabled=disabled;b.onclick=fn;actions.append(b)
  };
  function render(){
   if(!current())return;
   status.textContent=message||(item?'子弹 '+item.remaining+'/24 · '+(item.equipped?'已装备':'未装备'):'正在读取正式装备状态…');
   actions.replaceChildren();
   if(busy)return;
   if(previous){action('核对上次操作',()=>void send(previous.op,true));return}
   if(!item){if(message)action('重新读取',()=>void read());return}
   if(!item.available){action('刷新装备状态',()=>void read());return}
   if(item.equipped){
    action('触发脚下光效',()=>void send('cue'),item.remaining===0);
    action('收起',()=>void send('stow'))
   }else action('装备',()=>void send('equip'));
  }
  async function read(){
   if(busy||!current())return;
   busy=true;message='';render();
   try{
    const r=await fetcher(ownerFootlightURL,opts()),d=await r.json();
    if(!current())return;
    if(!r.ok||!validFootlight(d,role))throw Error('display unavailable');
    item=d;
   }catch{if(current()){item=null;message='暂时无法核对正式装备状态。'}}
   finally{busy=false;render()}
  }
  async function send(op,retry=false){
   if(busy||!current()||!retry&&(!item?.available||!!previous))return;
   if(op==='cue'&&!retry&&!onGround()){notice('请从车上下来，到干燥地面再试。');return}
   busy=true;message='正在核对操作…';render();
   try{
    if(op==='cue'&&!retry)await sample();
    if(!current())return;
    if(op==='cue'&&!retry&&!onGround()){message='当前位置已经变化，未使用子弹。';return}
    previous??={op,scope:role,requestId:crypto.randomUUID()};
    const pending=previous,req=opts();
    const r=await fetcher(ownerFootlightURL,{...req,method:'POST',
     headers:{...req.headers,'Content-Type':'application/json'},body:JSON.stringify(pending)});
    const d=await r.json();
    if(!current())return;
    if(!r.ok||!validFootlight(d,role)){
     if(r.status>=400&&r.status<500){previous=null;item=null;message=d?.error==='尚未装备或光效次数已用完。'?'尚未装备或子弹已用完。':d?.error||'不能在当前状态使用。'}
     else message='未收到确认，请点击「核对上次操作」，不会重复扣除。';
     return
    }
    previous=null;item=d;message='';
    if(op==='cue'&&d.cue&&onGround())show(role);
    else if(op==='cue'&&d.replay)notice('上次操作已核对，未重复扣除或播放。');
   }catch{if(current())message='未收到确认，请点击「核对上次操作」，不会重复扣除。'}
   finally{busy=false;render()}
  }
  void read();
  return ()=>{attached=false}
 }
}
