// The authenticated host supplies only a redacted summary. No titles or account IDs.
export function renderFamilyMobility(root,{registered,rentals,parked,mapVehicles,modes,quote},confirmPurchase){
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
 const labels={walk:'步行',cycle:'骑行',bus:'公交',taxi:'出租车',car:'驾车'};
 add('p',modes.length?modes.map(m=>labels[m]).join(' · '):'暂无已核验的出行方式');
 if(quote&&typeof confirmPurchase==='function'&&typeof quote.name==='string'&&
  Number.isSafeInteger(quote.total)&&quote.total>0){
  const label=add('p',quote.name+' · 含税费与保险 '+quote.total.toLocaleString('zh-CN')+' 元');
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
