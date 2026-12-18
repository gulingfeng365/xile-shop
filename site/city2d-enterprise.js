// National service licences. Sector indexes point into the existing suppliers.
export const licences=[
 {office:'housing',desk:'住房登记',service:'短租一晚',item:'住宿',input:9,price:32,benefit:'恢复 24 体力'},
 {office:'market',desk:'食品经营登记',service:'购买简餐',item:'简餐',input:6,price:18,benefit:'恢复 12 体力'},
 {office:'health',desk:'诊所执业登记',service:'预约康复',item:'康复',input:4,price:36,benefit:'恢复 12 健康'},
 {office:'education',desk:'办学登记',service:'参加补习',item:'补习',input:5,price:26,benefit:'每游戏日一次，增加 1 学分'}
];
export const orderCost=48,openingCapital=120;

// Sandbox report: no storage, no transaction actions, and no official
// visibility. Recheck both the local live view and the response correlation.
const validPeriodScope=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const periodInt=n=>Number.isSafeInteger(n)&&n>=0;
function gamePeriodTime(ms){
 const local=ms+28800000;
 return '第 '+(Math.floor(local/86400000)+1)+' 日 '+[3600000,60000,1000]
  .map((span,i)=>String(Math.floor(local/span)%(i===0?24:60)).padStart(2,'0')).join(':');
}
function addIsolatedEnterprisePeriod({data,id,kind,shop,society,button,body,actions,modal,readPeriod}){
 const scope=data?.enterprisePeriodScope,licence=shop?.number,stamp=data?.enterprisePeriodWindows?.[id]??null;
 const matches=value=>value?.preview===true&&value.enterprisePeriodScope===scope&&
  (value.enterprisePeriodWindows?.[id]??null)===stamp&&value.development?.[id]?.phase==='open'&&value.development?.[id]?.kind===kind&&
  value.enterprises?.[id]?.mine===true&&value.enterprises[id].number===licence;
 if(!validPeriodScope(scope)||typeof licence!=='string'||!licence||!matches(data))return;
 const b=button('查看已封账期间盈亏（隔离）',async()=>{
  if(b.disabled||!modal.open||!actions.contains(b))return;
  const still=()=>modal.open&&actions.contains(b);
  const same=()=>matches(society.tradeSnapshot());
  const doc=body.ownerDocument;
  if(doc?.hidden)return;
  const clear=()=>{
   if(!still())return;
   actions.replaceChildren();body.textContent='账号或柜台已变化，请重新打开柜台。'
  };
  if(!same()){clear();return}
  const base=body.textContent;let dropped=false;
  const hide=()=>{
   dropped=true;
   if(!still())return;
   if(same()){body.textContent=base;b.disabled=false}
   else clear()
  };
  const watch=()=>{
   if(!still()||dropped){clearInterval(timer);doc?.removeEventListener('visibilitychange',page);return}
   if(!same())hide()
  };
  const page=()=>{if(doc.hidden)hide()};
  const timer=setInterval(watch,250);
  doc?.addEventListener('visibilitychange',page);
  b.disabled=true;body.textContent=base+'\n正在读取已封账期间…';
  if(typeof timer.unref==='function')timer.unref();
  let answer,report;
  try{
   answer=await readPeriod('/api/world/society/enterprise-period?site='+encodeURIComponent(id),{
    method:'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(4500)
   });
   if(answer.ok)report=await answer.json();
  }catch{/* No financial data is carried forward from a failed read. */}
  if(dropped||!still())return;
  if(!same()||doc?.hidden||answer?.status===401||answer?.status===404||
    answer?.ok&&answer.headers.get('X-Xile-Isolated-Period-Scope')!==scope){hide();if(still())clear();return}
  const {fromWorldMs:from,toWorldMs:to}=report?.window??{};
  const verified=validPeriodScope(stamp)&&answer?.headers.get('X-Xile-Isolated-Period-Window')===stamp&&report?.site===id&&periodInt(from)&&periodInt(to)&&to>from&&to<=Number.MAX_SAFE_INTEGER-28800000&&
   report.complete===true&&Number.isSafeInteger(report.netProfit)&&
   [report.grossSales,report.salesTax,report.costOfGoodsSold].every(periodInt)&&
   report.netProfit===report.grossSales-report.salesTax-report.costOfGoodsSold;
  body.textContent=base+'\n'+(verified?
   gamePeriodTime(from)+' 至 '+gamePeriodTime(to)+'（游戏时钟） · 营业收入 '+report.grossSales+' 联邦币 · 税 '+report.salesTax+
    ' 联邦币 · 已售成本 '+report.costOfGoodsSold+' 联邦币 · 净额 '+report.netProfit+' 联邦币':
   '期间净额未知：尚未封账，或完整收入、税费与成本尚不能核实。');
  // This is one read per opening of the counter. Refreshing the normal
  // counter or leaving it clears its report and creates a new control.
 });
 actions.append(b)
}

export function shopCounter({id,kind,society,button,title,body,actions,modal,readPeriod=(path,options)=>fetch(path,options)}){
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
    addIsolatedEnterprisePeriod({data,id,kind,shop,society,button,body,actions,modal,readPeriod});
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
