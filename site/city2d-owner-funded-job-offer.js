// Owner-only existing enterprise panel. No direct network or client authority.
const DOMAIN='world63-owner-funded-job-offer-v1';
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
export function mountOwnerFundedJobOffer(host,{firm,firmState:f,worldNow,shiftMs,jobAt,sync,active=()=>true,paused=false}={}){
 if(f?.mine!==true||f.ownerFundedJobOfferAvailable!==true||!N(firm)||!N(worldNow)||!N(shiftMs)||!shiftMs||typeof sync!=='function'||!active())return null;
 const doc=host.ownerDocument,make=(p,tag,label)=>{const n=doc.createElement(tag);if(label!==undefined)n.textContent=label;p.append(n);return n};
 const box=make(host,'details');box.dataset.ownerFundedJobOffer='1';make(box,'summary','企业出资招聘');
 make(box,'p','只预留服务器核实的企业可用资金，不扣个人存款，不自动录用、发薪或确认实际空缺。当前岗位报价不含未来候选人个人技能加成。');
 const status=make(box,'p','');status.setAttribute('role','status');
 const offer=f.fundedJobOffer;let pending=false;
 const current=()=>host.isConnected!==false&&box.isConnected!==false&&active();
 async function send(button,command,verify){
  if(pending||paused||!current()||button.disabled)return;
  pending=true;button.disabled=true;status.textContent='等待原企业交易服务器确认…';
  try{const r=await sync(command);if(!current())return;status.textContent=verify(r?.firms?.[firm])?'原企业服务器已确认。':'本次尚未确认；以刷新后的原企业记录为准。'}
  catch{if(current())status.textContent='本次尚未确认；刷新核对后再试。'}
  finally{pending=false;if(current())button.disabled=paused;}
 }
 if(offer!=null){
  if(offer.source!==DOMAIN||!N(offer.approvedReservedBudget)||!offer.approvedReservedBudget||!K(offer.offerId)||offer.canCancel!==true||offer.actualVacancy!==null||offer.authorizesHire!==false||offer.authorizesPay!==false){status.textContent='现有招聘资金记录待核对，暂不操作。';return box;}
  const job=f.ownerFundedJobOfferQuotes?.find?.(q=>q.role===offer.role);make(box,'p',(job?.title??'本岗位')+' · 已经锁定 '+offer.approvedReservedBudget+' 联邦币 · 实际空岗待核实');
  const b=make(box,'button','撤回招聘并退回企业资金');b.type='button';b.disabled=paused;
  b.onclick=()=>send(b,{type:'jobOffer',op:'cancel',firm,offerId:offer.offerId},x=>x?.mine===true&&x.ownerFundedJobOfferAvailable===true&&x.fundedJobOffer==null);
  return box;
 }
 if(!f.open||f.sealed||!f.hiring||!Array.isArray(f.staff)||!Array.isArray(f.ownerFundedJobOfferQuotes)||!N(f.cash)||!N(worldNow+shiftMs)){status.textContent='当前企业或招聘状态不可发布。';return box}
 const rows=[];for(const q of f.ownerFundedJobOfferQuotes){if(!q||!N(q.role)||q.role>4||f.staff.includes(q.role)||rows.some(r=>r.role===q.role)||!['original-role-quote-v1','linked-nonpersonal-role-quote-v1'].includes(q.source)||!['original-firm-cash-v1','linked-operating-cash-v1'].includes(q.cashBasis)||q.source==='linked-nonpersonal-role-quote-v1'&&q.cashBasis!=='linked-operating-cash-v1'||typeof q.title!=='string'||!N(q.quote)||!q.quote||!N(q.operatingCash)||q.operatingCash>f.cash||q.canFund!==(q.operatingCash>=q.quote)||q.actualVacancy!==null||q.authorizesPay!==false||q.individualQualificationAndWageUnknown!==true)continue;rows.push({role:q.role,pay:q.quote,title:q.title,source:q.source,cashBasis:q.cashBasis,canFund:q.canFund})}
 if(!rows.length){status.textContent='没有可提出的岗位；不是全国实际空缺统计。';return box}
 const label=make(box,'label','选择岗位 '),select=make(label,'select');select.setAttribute('aria-label','企业出资招聘岗位');
 for(const j of rows){const opt=make(select,'option',j.title+' · '+j.pay+' 联邦币/班');opt.value=String(j.role)}
 select.value=String(rows[0].role);
 const b=make(box,'button','');b.type='button';
 const picked=()=>rows.find(j=>String(j.role)===select.value);
 const update=()=>{const j=picked();b.textContent=j?'确认发布并锁定 '+j.pay+' 联邦币':'选择岗位';b.disabled=paused||!j||!j.canFund||pending;status.textContent='计划从当前服务器记录经过一个班次后开始；未确认正式录用前，到期自动退回原企业。'};
 select.onchange=update;update();
 b.onclick=()=>{const j=picked();if(!j||!j.canFund)return;return send(b,{type:'jobOffer',op:'publish',firm,role:j.role,shiftStart:worldNow+shiftMs,quote:j.pay},x=>x?.mine===true&&x.fundedJobOffer?.source===DOMAIN&&x.fundedJobOffer.role===j.role&&x.fundedJobOffer.approvedReservedBudget===j.pay&&x.fundedJobOffer.quoteBasis===j.source&&x.fundedJobOffer.cashBasis===j.cashBasis&&x.fundedJobOffer.authorizesPay===false)};
 return box;
}
