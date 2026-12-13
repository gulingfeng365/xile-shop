'use strict';
const creditBy=id=>document.getElementById(id), money=new Intl.NumberFormat('zh-CN');
const formatTime=iso=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso))+'（UTC+8）';
let creditState=null,busy=false,pending=null;
function say(message){creditBy('credit-status').textContent=message;}
function enabled(){creditBy('refresh-credit').disabled=busy;creditBy('apply-credit').disabled=busy;creditBy('repay-button').disabled=busy||!creditState?.card?.debt;}
function render(data){
 creditState=data;creditBy('credit-apply-section').hidden=!!data.card;creditBy('credit-card-section').hidden=!data.card;
 if(!data.card){say('还没有申领信用卡。');return;}
 const c=data.card;creditBy('credit-number').textContent='虚拟信用卡 ···· '+c.last4;
 for(const k of ['limit','available','debt'])creditBy('credit-'+k).textContent=money.format(c[k])+' 联邦币';
 creditBy('credit-next').textContent=formatTime(c.nextReview);
 const history=creditBy('credit-history');history.replaceChildren();
 for(const row of data.history){const li=document.createElement('li');li.textContent=(row.kind==='repay'?'还款':'信用卡消费')+' '+money.format(row.amount)+' 联邦币 · '+formatTime(row.createdAt);history.append(li);}
 if(!history.childElementCount){const li=document.createElement('li');li.textContent='暂无账单。';history.append(li);}
 say('钱包可用 '+money.format(data.wallet)+' 联邦币。');
}
async function creditRequest(action,amount){
 if(busy)return;busy=true;enabled();
 if(pending&&action&&(pending.action!==action||pending.amount!==amount)){say('上一笔操作结果未知，请按原操作重试；也可刷新查看账单。');busy=false;enabled();return;}
 const payload=action?(pending||{action,amount,requestId:crypto.randomUUID()}):null;
 if(payload)pending=payload;
 try{
  const res=await fetch('/api/credit',{credentials:'same-origin',cache:'no-store',...(payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});
  const data=await res.json();
  if(!res.ok){if(res.status<500)pending=null;if(res.status===401){creditState=null;creditBy('credit-apply-section').hidden=true;creditBy('credit-card-section').hidden=true;}throw new Error(data.error);}
  if(payload)pending=null;
  render(data);
  if(action==='repay'){creditBy('repay-amount').value='';say('已还款 '+money.format(amount)+' 联邦币。');}
 }catch(error){say((error.message||'暂时无法读取信用卡')+(payload&&pending?'。连接中断时请保持金额不变，重试不会重复扣款。':''));}
 finally{busy=false;enabled();}
}
creditBy('refresh-credit').addEventListener('click',()=>creditRequest());
creditBy('apply-credit').addEventListener('click',()=>creditRequest('apply'));
creditBy('repay-credit').addEventListener('submit',e=>{e.preventDefault();const amount=creditBy('repay-amount').valueAsNumber;if(Number.isSafeInteger(amount)&&amount>0)creditRequest('repay',amount);});
creditRequest();
