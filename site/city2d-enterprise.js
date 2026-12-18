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

// National service licences. Sector indexes point into the existing suppliers.
export const licences=[
 {office:'housing',desk:'住房登记',service:'短租一晚',item:'住宿',input:9,price:32,benefit:'恢复 24 体力'},
 {office:'market',desk:'食品经营登记',service:'购买简餐',item:'简餐',input:6,price:18,benefit:'恢复 12 体力'},
 {office:'health',desk:'诊所执业登记',service:'预约康复',item:'康复',input:4,price:36,benefit:'恢复 12 健康'},
 {office:'education',desk:'办学登记',service:'参加补习',item:'补习',input:5,price:26,benefit:'每游戏日一次，增加 1 学分'}
];
export const orderCost=48,openingCapital=120;

function retailCreditLine(value,latestCount){
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 if(!value||![value.sale,value.worldMs,value.gross,value.tax,value.netReceived].every(safe)||
    value.sale<=0||value.sale>latestCount||value.gross<=0||value.tax>value.gross||value.netReceived!==value.gross-value.tax)
  return '暂无可核对的到店实收。不代表利润为零。';
 return '最近一笔已入账到店销售：收款 '+value.gross+' 联邦币 · 本单税费 '+value.tax+
  ' 联邦币 · 入企业账 '+value.netReceived+' 联邦币。未扣进货及工资，不是利润。';
}

export function shopCounter({id,kind,society,button,title,body,actions,modal}){
 const licence=licences[kind];
 if(!licence)return;
 const scopeOf=data=>typeof data?.visualReturnScope==='string'&&/^[a-f0-9]{64}$/.test(data.visualReturnScope)?data.visualReturnScope:null;
 function pending(text,active=false){
  title.textContent=licence.desk+' · 柜台状态';
  body.textContent=text;actions.replaceChildren();
  const marker=button(active?'正在核实…':'刷新账目',refresh);
  marker.disabled=active;actions.append(marker);return marker
 }
 async function refresh(){
  if(!modal.open)return;
  const marker=pending('正在核实本柜台的营业与经营权限。',true);
  const view=await society.compete();
  if(modal.open&&actions.contains(marker))show(view,view?.error);
 }
 function show(data,notice=''){
  if(!data?.me||!data.development||data.enterprises!==undefined&&(!data.enterprises||typeof data.enterprises!=='object'||Array.isArray(data.enterprises))){
   pending('暂不能核实本柜台与当前账号。请刷新后再办理。');return
  }
  const site=data.development[id];
  if(site?.phase!=='open'||site.kind!==kind){
   pending('该处尚未核实为本类已开放的柜台。暂不能办理经营或交易。');return
  }
  const shop=data.enterprises?.[id];
  const text=[notice,'个人存款 '+(data.account?.deposit??'—')+' 元'];
  title.textContent=licence.desk+' · '+(shop?shop.open?'营业中':'已暂停营业':'待登记');
  actions.replaceChildren();
  function add(label,op,price){
   const b=button(label,async()=>{
    if(!modal.open||!actions.contains(b))return;
    if(!op){await refresh();return}
    for(const child of actions.children)child.disabled=true;
    const reply=await society.compete({type:'enterprise',id,op,price});
    if(!modal.open||!actions.contains(b))return;
    if(op==='buy'&&reply?.error==='库存或报价已变化'){
     // Read once, never replay a payment. Even a successful read belongs
     // to the original offer only with the same account, life and licence.
     const marker=pending('库存和报价待刷新，正在重新核实。',true);
     const fresh=await society.compete();
     if(!modal.open||!actions.contains(marker))return;
     const scope=scopeOf(data),number=shop?.number;
     if(!scope||scope!==scopeOf(fresh)||typeof number!=='string'||!number||
        fresh?.enterprises?.[id]?.number!==number){
      pending('库存和报价待刷新。请重新确认当前账号与柜台。');return
     }
     show(fresh,reply.error);return
    }
    if(!reply?.me){
     pending(reply?.error||'暂不能核实此操作是否完成。请刷新账目后再办理。');return
    }
    show(reply,reply.me.history?.[0]||'已同步')
   });
   actions.append(b)
  }
  if(!shop){
   text.push('此处尚未登记经营。登记后个人存款转入独立经营账户，已建成的公共楼仍可进入。');
   add('登记经营 · 注资 '+openingCapital+' 元','register')
  }else{
   text.push(shop.number,licence.benefit+' · '+(shop.open===true&&shop.stock===0?'暂时售罄':'库存 '+shop.stock+' 份'));
   if(shop.open&&shop.stock)add(licence.service+' · '+shop.price+' 元','buy',shop.price);
   if(shop.mine===true){
    text.push('企业余额 '+shop.cash+' 元 · 累计成交 '+shop.sales+' 次');
    text.push(retailCreditLine(shop.latestRetailCredit,shop.sales));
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
   }else text.push('本柜台的改价、进货和经营款项仅登记经营者可办理。')
  }
  add('刷新账目');body.textContent=text.filter(Boolean).join('\n')
 }
 return refresh()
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
