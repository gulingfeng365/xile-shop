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
 return {items,truncated:d.truncated,...(sku!==null?{actorScope:accountScope(d.actorScope)?d.actorScope:null}:{})}
}
export function mapBackpackRows(snapshot,products){
 const bag=snapshot?.me?.bag;
 if(!bag||typeof bag!=='object'||Array.isArray(bag))return [];
 return Object.entries(bag).flatMap(([id,qty])=>{
  const n=Number(id),product=String(n)===id&&Number.isSafeInteger(n)&&n>=0?products[n]?.product:null;
  return product&&Number.isSafeInteger(qty)&&qty>0?[{name:product,quantity:qty}]:[]
 })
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
 let pending=null,busy=false;
 return {
  pending(scope){return pending?.scope===scope?{productId:pending.productId,kind:pending.kind}:null},
  busy:()=>busy,
  async use({scope,productId,kind,retry=false,allowed=false}){
   if(busy)return {state:'busy'};
   if(!allowed||!accountScope(scope))return {state:'unavailable'};
   if(pending&&pending.scope!==scope){
    pending=null;
    if(retry)return {state:'unavailable'}
   }
   if(pending&&!retry)return {state:'ambiguous'};
   if(retry&&!pending)return {state:'unavailable'};
   if(!pending){
    if(typeof productId!=='string'||!sku.test(productId)||!kindOK(kind))return {state:'unavailable'};
    pending={scope,productId,kind,requestId:makeId()};
   }
   const {requestId,productId:id,kind:expectedKind}=pending;
   busy=true;
   try{
    const response=await fetcher(officialNutritionURL,{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:id,quantity:1,requestId}),
     signal:AbortSignal.timeout(8000)});
    const data=await response.json();
    const known={not_authenticated:401,invalid_origin:403,invalid_consumption:400,
     invalid_body:response.status,insufficient_inventory:409,request_conflict:409,not_consumable:422};
    if(!response.ok&&response.status>=400&&response.status<500&&Object.hasOwn(known,data?.code)&&
       known[data.code]===response.status){
     pending=null;return {state:'rejected',code:data.code};
    }
    const c=data?.consumption;
    if(!response.ok||![200,201].includes(response.status)||!authenticStatus(data?.status)||
       !c||c.requestId!==requestId||c.productId!==id||c.kind!==expectedKind||c.quantity!==1||
       typeof data.replayed!=='boolean')return {state:'ambiguous'};
    pending=null;return {state:'used',productId:id,kind:c.kind,status:data.status,replayed:data.replayed};
   }catch{return {state:'ambiguous'}}
   finally{busy=false}
  }
 }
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
    const response=await load(AbortSignal.any([run.abort.signal,AbortSignal.timeout(4500)]));
    if(run!==pending)return false;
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
