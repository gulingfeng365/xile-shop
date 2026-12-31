// The authenticated host supplies only a redacted summary. No titles or account IDs.
export function renderFamilyMobility(root,{registered,rentals,parked,mapVehicles,modes,quote,licenceRemainingMs},confirmPurchase){
 const doc=root.ownerDocument;
 const section=doc.createElement('section');
 section.lang='zh-CN';
 section.style.cssText='padding:1rem;overflow-wrap:anywhere;color:#173f38;background:#f3f8f5;border-radius:12px';
 const add=(tag,text)=>{
  const node=doc.createElement(tag);
  node.textContent=text;section.append(node);
  return node;
 };
 add('h2','家庭出行');
 const count=n=>Number.isSafeInteger(n)&&n>=0?n+' 辆':'待核验';
 add('p','自有 '+count(registered)+' · 租用 '+count(rentals));
 add('p','已核验停放 '+count(parked));
 add('p','地图实车 '+count(mapVehicles));
 if(licenceRemainingMs!==undefined){
  const status=add('div','');
  status.style.cssText='padding:.75rem;background:white;border-radius:8px;line-height:1.65';
  if(Number.isSafeInteger(licenceRemainingMs)&&licenceRemainingMs>0){
   const minutes=Math.floor(licenceRemainingMs/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;
   const left=[days&&days+' 天',hours&&hours+' 小时',minutes%60&&minutes%60+' 分钟'].filter(Boolean).join(' ')||'不足一分钟';
   status.textContent='本人驾驶资格已核验。按当前游戏时间，剩余 '+left+'。'+
    (modes.includes('car')?'本次用车已获授权，详情见“用车”。':'暂无可用的车辆授权，详情见“用车”。');
  }else status.textContent='本人驾驶资格待核验，暂时不能驾驶。';
 }
 const labels={walk:'步行',cycle:'骑行',bus:'公交',taxi:'出租车',car:'驾车'};
 add('p',modes.length?modes.map(m=>labels[m]).join(' · '):'暂无已核验的出行方式');
 if(quote&&typeof confirmPurchase==='function'&&typeof quote.name==='string'&&
  Number.isSafeInteger(quote.total)&&quote.total>0){
  const label=add('p',quote.name+' · 含税费与保险 '+quote.total.toLocaleString('zh-CN')+' 联邦币');
  label.style.fontWeight='bold';
  const buy=add('button','确认购车');
  buy.type='button';
  buy.style.cssText='min-height:44px;padding:.6rem 1rem;background:#136051;color:white;border:0;border-radius:8px;font:inherit;cursor:pointer';
  const message=add('p','请先到车行或交车位');
  message.setAttribute('role','status');
  buy.addEventListener('click',async()=>{
   if(buy.disabled)return;
   buy.disabled=true;
   message.textContent='正在核验车位和付款结果…';
   try{
    const next=await confirmPurchase();
    if(!Number.isSafeInteger(next?.registered)||next.registered<=registered)throw Error();
    if(section.parentNode===root)renderFamilyMobility(root,next);
   }catch{
    message.textContent='未能确认成交。请核对账单，重试将使用原订单。';
    buy.disabled=false;
   }
  });
 }
 root.replaceChildren(section);
}
