import {address,frontage,industries,isMarketStock,towns} from './city2d-jobs.js';
import {shopDoorNotice} from './city2d-enterprise.js';

// This lists regular licensed map-facing shops, not tenants of the mall.
export function registeredOpenShopDoors(firms,city,{origin,locate,walkable}){
 if(!Array.isArray(firms)||!Number.isSafeInteger(city)||!towns[city]||
    !Array.isArray(origin)||!origin.slice(0,2).every(Number.isFinite)||
    origin.length<2||typeof locate!=='function'||typeof walkable!=='function')return [];
 const candidates=[];
 for(const [index,firm] of firms.entries()){
  if(firm?.city!==city||firm.open!==true||firm.sealed||!isMarketStock(firm.sector)||
     !Number.isSafeInteger(firm.stock)||firm.stock<=0)continue;
  if(index===city*industries.length+firm.sector)candidates.push({index,entry:address(city,firm.sector)});
  for(const n of firm.sites??[]){
   if(Number.isSafeInteger(n)&&n>=0)candidates.push({index,entry:frontage(city,n)});
  }
 }
 const verified=[],seen=new Set();
 for(const {index,entry} of candidates.slice(0,40)){
  if(seen.has(entry.id))continue;
  const door=locate(entry);
  const read=shopDoorNotice(door?.lot,entry.id,firms),point=door?.point;
  if(read?.index!==index||!read?.open||!(read.stock>0)||!Array.isArray(point)||
     point.length<2||!point.slice(0,2).every(Number.isFinite)||!walkable(point[0],point[1]))continue;
  seen.add(entry.id);
  verified.push({id:entry.id,city,index,i:entry.i,j:entry.j,name:read.name,
   product:read.product,stock:read.stock,distance:Math.hypot(origin[0]-point[0],origin[1]-point[1])});
 }
 return verified.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id)).slice(0,5)
}

export async function openMallTradingDirectory({city,origin,locate,walkable,current,read,openFinder,
 button,body,choices,back}){
 async function refresh(){
  try{const value=await read();return value?.me&&Array.isArray(value.firms)?value.firms:null}catch{return null}
 }
 const loading=button('正在核对本市店面…',()=>{});loading.disabled=true;
 choices.replaceChildren(loading);
 body.textContent='只查看本市真实商户，不是本商场的租户目录。';
 const firms=await refresh();
 if(!choices.contains(loading))return;
 if(!current()){
  body.textContent='导览位置或角色已变化，请回导览台再看。';choices.replaceChildren();return
 }
 choices.replaceChildren();
 if(!firms)body.textContent='当前无法核对本市营业状态，没有显示未经确认的店面。';
 else{
  const rows=registeredOpenShopDoors(firms,city,{origin,locate,walkable});
  body.textContent=rows.length?
   '这些是本市已核对营业、有库存且有可用入口的街面店，不是本馆商户。查看地点不会购买或预留商品。':
   '本次核对没有找到仍在营业、有库存且有可用入口的店面。';
  for(const row of rows){
   const b=button('查看地点 · '+row.name+' · '+row.product+'（余 '+row.stock+'）',async()=>{
    if(b.disabled||!current()||!choices.contains(b))return;
    b.disabled=true;
    const latest=await refresh();
    if(!choices.contains(b)||!current())return;
    const chosen=latest&&registeredOpenShopDoors(latest,city,{origin,locate,walkable})
     .find(p=>p.id===row.id&&p.index===row.index);
    if(chosen){openFinder(chosen);return}
    body.textContent='该店的营业、库存或正门状态已变化，请重新查看。';
    b.remove()
   });
   choices.append(b)
  }
 }
 choices.append(button('返回一楼导览',back));
}
