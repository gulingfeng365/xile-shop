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
