import {renderFamilyMobility} from './world63-family-mobility-panel.mjs';

// No purchase parameters are derived from DOM text. Retries use the
// original opaque quote reference until a fresh summary is received.
export function renderFamilyCheckout(root,summary,decision,post){
 const q=decision?.quote;
 const eligible=decision?.type==='purchase-candidate'&&typeof post==='function'&&typeof q?.name==='string'&&
  typeof q.ref==='string'&&/^[a-f0-9]{64}$/.test(q.ref)&&Number.isSafeInteger(q.total)&&q.total>0&&
  Number.isSafeInteger(q.monthlyCost)&&q.monthlyCost>=0;
 const ref=eligible?q.ref:null;
 renderFamilyMobility(root,{...summary,quote:eligible?{name:q.name,total:q.total}:null},
  ref?()=>post({quoteRef:ref}):null);
 const info=root.ownerDocument.createElement('p');
 info.style.cssText='margin:.75rem 0;font-size:.95rem;line-height:1.6;overflow-wrap:anywhere';
 const section=root.firstElementChild;
 if(eligible){
  info.textContent='预计每月用车 '+q.monthlyCost.toLocaleString('zh-CN')+
   ' 联邦币，含停车、能源和保险保养预留。确认后一次付清车款，车辆留在车行交车位。';
  section.insertBefore(info,section.querySelector('button'));
 }else if(decision?.type==='no-purchase'){
  const reason=decision.reason;
  info.textContent=reason==='existing-travel-alternatives'?'公共交通等现有方式已能满足出行，全年费用不高于购车和用车成本。':
   reason==='existing-fleet-covers-need'?'现有车辆已满足这次出行需求。':
   reason==='already-settled'?'该项购车授权已经使用，请查看原订单。':'当前没有可确认的家庭购车报价。';
  section.append(info);
 }
}
