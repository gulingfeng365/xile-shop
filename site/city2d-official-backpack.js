// The authenticated route derives the owner from the current website session.
// The game equipment panel and these shop items use different inventories.
export const officialBackpackURL='/api/world/world63/society/official-backpack';
export async function fetchOfficialBackpack({fetcher=fetch,signal}={}){
 const r=await fetcher(officialBackpackURL,{cache:'no-store',credentials:'same-origin',signal});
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
 return {items,truncated:d.truncated}
}
export function mapBackpackRows(snapshot,products){
 const bag=snapshot?.me?.bag;
 if(!bag||typeof bag!=='object'||Array.isArray(bag))return [];
 return Object.entries(bag).flatMap(([id,qty])=>{
  const n=Number(id),product=String(n)===id&&Number.isSafeInteger(n)&&n>=0?products[n]?.product:null;
  return product&&Number.isSafeInteger(qty)&&qty>0?[{name:product,quantity:qty}]:[]
 })
}
