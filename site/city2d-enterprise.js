import {address,frontage,industries,isMarketStock,towns} from './city2d-jobs.js';

export function shopDoorNotice(lot,id,firms){
 if(!lot||lot.plotId!==id||lot.site||lot.use!=='retail'||!isMarketStock(lot.sector)||
    !Number.isSafeInteger(lot.city)||!towns[lot.city])return null;
 const standard=address(lot.city,lot.sector).id===id;
 const index=standard?lot.city*industries.length+lot.sector:lot.firm;
 if(!Number.isSafeInteger(index)||index<0)return null;
 const firm=firms?.[index];
 if(!firm||firm.city!==lot.city||firm.sector!==lot.sector)return null;
 if(!standard&&!(firm.sites||[]).some(n=>Number.isSafeInteger(n)&&n>=0&&frontage(lot.city,n).id===id))return null;
 return {id,index,city:lot.city,sector:lot.sector,name:lot.name,open:firm.open===true&&!firm.sealed,
  sealed:!!firm.sealed,product:industries[lot.sector].product,
  stock:Number.isSafeInteger(firm.stock)&&firm.stock>=0?firm.stock:null,
  price:Number.isSafeInteger(firm.price)&&firm.price>=0?firm.price:null};
}

// Only registered, open and supplied peers of the same retail trade are
// considered. A generated slot is not enough: resolve the actual door and
// compare it with the same firm's current licence snapshot again.
export function similarShopDestinations(source,firms,{x,y,locate}){
 if(!source||typeof locate!=='function'||![x,y].every(Number.isFinite))return [];
 const locations=[];
 const primary=address(source.city,source.sector);
 if(towns[source.city])locations.push(primary);
 for(const firm of firms||[]){
  if(!firm||firm.city!==source.city||firm.sector!==source.sector||firm.open!==true||firm.sealed||!(firm.stock>0))continue;
  for(const i of firm.sites||[])if(Number.isSafeInteger(i)&&i>=0)locations.push(frontage(source.city,i));
 }
 const seen=new Set([source.id]);
 return locations.flatMap(entry=>{
  if(seen.has(entry.id))return [];
  seen.add(entry.id);
  const destination=locate(entry);
  const shop=shopDoorNotice(destination?.lot,entry.id,firms);
  if(!shop?.open||!(shop.stock>0)||!destination?.point?.slice(0,2).every(Number.isFinite))return [];
  const [u,v]=destination.point,distance=Math.hypot(x-u,y-v);
  return [{...shop,x:u,y:v,distance}];
 }).sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
}

// View-only menu for an existing registered grocery/retail worker desk. No
// supplier lookup, stock allocation, checkout or write-capable callback.
export function showRetailServicePreview(shop,{title,body,actions,button,back}){
 if(!shop)return false;
 title.textContent=shop.name+' · 营业信息';
 const status=shop.sealed?'查封中，暂停营业':shop.open?'营业中':'店铺停业';
 const stock=shop.stock===0?'当前售罄':shop.stock==null?'余量未核实':'余 '+shop.stock+' 份';
 const price=shop.open&&shop.stock>0&&shop.price>0?' · 当前标价 '+shop.price+' 联邦币':'';
 body.textContent=status+'。供应：'+shop.product+' · '+stock+price+'。此处仅查看，不购买或扣费。';
 actions.replaceChildren(button('返回服务台',back));
 return true
}

// National service licences. Sector indexes point into the existing suppliers.
export const licences=[
 {office:'housing',desk:'住房登记',service:'短租一晚',item:'住宿',input:9,price:32,benefit:'恢复 24 体力'},
 {office:'market',desk:'食品经营登记',service:'购买简餐',item:'简餐',input:6,price:18,benefit:'恢复 12 体力'},
 {office:'health',desk:'诊所执业登记',service:'预约康复',item:'康复',input:4,price:36,benefit:'恢复 12 健康'},
 {office:'education',desk:'办学登记',service:'参加补习',item:'补习',input:5,price:26,benefit:'每游戏日一次，增加 1 学分'}
];
export const orderCost=48,openingCapital=120;

export function shopCounter({id,kind,society,button,title,body,actions,modal}){
 const licence=licences[kind];
 function show(data,notice=''){
  if(!data)return;
  const shop=data.enterprises?.[id];
  const text=[notice,'个人存款 '+(data.account?.deposit??'—')+' 元'];
  title.textContent=licence.desk+' · '+(shop?shop.open?'营业中':'休息中':'待登记');
  actions.replaceChildren();
  function add(label,op,price){
   const b=button(label,async()=>{
    for(const child of actions.children)child.disabled=true;
    const reply=await society.compete(op?{type:'enterprise',id,op,price}:undefined);
    if(!modal.open||!actions.contains(b))return;
    show(reply?.me?reply:data,reply?.error||(!reply?'同步中，请稍后重试':op?reply.me.history[0]:'已刷新'))
   });
   actions.append(b)
  }
  if(!shop){
   text.push('本址公开招募经营者。登记后个人存款转入独立经营账户，已建成的公共楼仍可进入。');
   add('登记经营 · 注资 '+openingCapital+' 元','register')
  }else{
   text.push(shop.number,licence.benefit+' · 库存 '+shop.stock+' 份');
   if(shop.open&&shop.stock)add(licence.service+' · '+shop.price+' 元','buy',shop.price);
   if(shop.mine){
    text.push('企业余额 '+shop.cash+' 元 · 累计成交 '+shop.sales+' 次');
    if(shop.localBookings||shop.remoteBookings)
     text.push('街坊订单 · 本市 '+(shop.localBookings||0)+' 笔 · 异地预约 '+(shop.remoteBookings||0)+' 笔');
    const d=shop.delivery;
    if(d)text.push(d.source+' → '+d.carrier+' · '+d.km+' km · 约 '+Math.max(0,Math.ceil((d.due-data.now)/50000))+' 秒后到货');
    else if(shop.stock<=18)add('进货 6 份 · 含运费 '+orderCost+' 元','order');
    add(shop.open?'暂停营业':'开始营业',shop.open?'close':'open');
    if(shop.price>licence.price-8)add('降价至 '+(shop.price-2)+' 元','price',shop.price-2);
    if(shop.price<licence.price+8)add('提价至 '+(shop.price+2)+' 元','price',shop.price+2);
    add('追加 60 元','deposit');
    if(shop.cash>=orderCost+30)add('取回 30 元','withdraw');
    text.push(...shop.journal.slice(0,3))
   }
  }
  add('刷新账目');body.textContent=text.filter(Boolean).join('\n')
 }
 show(society.tradeSnapshot())
}

// Public exhibit lighting for one existing ground-floor mall, never a shop,
// bank transaction, or in-stock SKU. Other generated buildings keep their own uses.
export const sunnyMallId='road-965959729';
export const sunnyShowcase=Object.freeze({x:166,y:234,front:24,fixture:0});
export function sunnyMallFloor(lot,floor){
 return floor===1&&lot?.plotId===sunnyMallId&&lot.name==='晴日商场'&&lot.use==='retail'&&
  !lot.site&&!lot.closed&&lot.firm==null&&lot.sector==null;
}
export function showcaseLight(){
 let lit=null;
 function same(ctx,t){
  return lit&&ctx?.scope===lit.scope&&ctx.room===lit.room&&Number.isFinite(t)&&t<lit.until;
 }
 return {
  current(ctx,t){
   if(!same(ctx,t))lit=null;
   return !!lit
  },
  toggle(ctx,t){
   if(!ctx?.scope||ctx.room!==sunnyMallId+':1'||!Number.isFinite(t))return null;
   if(same(ctx,t)){lit=null;return false}
   lit={scope:ctx.scope,room:ctx.room,until:t+15000};return true
  }
 };
}
export function paintSunnyShowcaseLight(ctx,box){
 const [x,y,w,h]=box;
 ctx.save();ctx.globalCompositeOperation='screen';
 const beam=ctx.createRadialGradient(x+w/2,y+h/2,5,x+w/2,y+h/2,w*.64);
 beam.addColorStop(0,'#fff2bbbd');beam.addColorStop(.48,'#ffe1a84f');beam.addColorStop(1,'#ffe1a800');
 ctx.fillStyle=beam;ctx.fillRect(x-10,y-13,w+20,h+29);
 ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='#fff0b5';ctx.fillRect(x+8,y-12,w-16,3);
 ctx.restore()
}
