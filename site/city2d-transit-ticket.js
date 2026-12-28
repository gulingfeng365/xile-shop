// Attach only to an authenticated #305 waiting state. The owner calls update
// on each state change, and destroy when changing credentials or scenes.
export function mountTransitTicket(root,{endpoint,onIssued=()=>{},request=fetch}={}){
 const url=new URL(endpoint,location.href);
 if(!endpoint||url.origin!==location.origin||url.protocol!=='https:')throw Error('same-origin ticket service required');
 const doc=root.ownerDocument||document,win=doc.defaultView;
 const box=doc.createElement('section'),text=doc.createElement('p'),button=doc.createElement('button');
 button.type='button';text.setAttribute('role','status');text.setAttribute('aria-live','polite');
 box.setAttribute('aria-label','公交购票');
 box.style.cssText='display:grid;gap:8px;padding:12px;min-width:0;overflow-wrap:anywhere;background:#132c38;color:white;border-radius:12px';
 text.style.cssText='font:500 15px/1.5 system-ui;margin:0';
 button.style.cssText='font:600 15px/1.4 system-ui;min-height:44px;background:#a2f5cf;color:#10332e;border:0;border-radius:9px;white-space:normal';
 box.append(text,button);root.replaceChildren(box);
 let state=null,offer=null,version=0,active=false,done=false,disposed=false;
 const paint=(message,label,disabled=false)=>{
  text.textContent=message;button.textContent=label;button.disabled=disabled;
 };
 // A suspended page may have missed a boarding, a new fare or a change
 // of character. Only the owner's next verified waiting state may reopen it.
 let away=false;
 function pageHide(){away=true;update(null)}
 function pageShow(){away=false}
 function visibility(){if(doc.hidden)update(null)}
 function update(next){
  if(disposed)return;
  const wait=!away&&!doc.hidden&&next?.ok===true&&next.state==='waiting'&&Number.isSafeInteger(next.seq)&&next.seq>0&&
   typeof next.route==='string'&&typeof next.from==='string'&&typeof next.to==='string';
  if(!wait){
   version++;state=null;offer=null;active=false;done=false;box.style.display='none';return;
  }
  if(state&&state.route===next.route&&state.seq===next.seq&&state.from===next.from&&state.to===next.to)return;
  version++;active=false;offer=null;done=false;box.style.display='grid';
  state={route:next.route,seq:next.seq,from:next.from,to:next.to};
  paint(state.from+' → '+state.to+' · 候车中','查询票价');
 }
 async function act(){
  if(!state||disposed||active||done||away||doc.hidden)return;
  const id=version,buy=!!offer,{route,seq:sequence,from,to}=state;
  active=true;paint(from+' → '+to,buy?'核验车门与座位…':'查询中…',true);
  let result;
  try{
   const response=await request(url.href,{method:'POST',mode:'same-origin',redirect:'error',credentials:'same-origin',
    cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(buy?{op:'confirm',route,sequence,offer:offer.offer}:{op:'quote',route,sequence})});
   result=await response.json();
   if(!response.ok&&result.ok)throw Error('invalid ticket response');
  }catch{
   if(version!==id)return;
   active=false;
   paint(buy?'未收到购票回执。请核对乘车状态，重试将使用同一报价。':'票价查询失败。',
    buy?'重试原购票请求':'重新查询');return;
  }
  if(version!==id)return;
  active=false;
  if(!result?.ok){
   if(buy&&result?.code==='no-live-frame'){
    paint('车辆尚未停稳开门，请在站台等候。','确认上车 · '+offer.amount+' 联邦币');return;
   }
   if(buy&&['ticket-unavailable','ticket-not-issued'].includes(result?.code)){
    paint('尚未核实出票结果，请检查座位或重试原请求。','重试原购票请求');return;
   }
   offer=null;
   paint(result?.code==='expired-quote'?'报价已失效，请重新查询后确认。':'当前无法购票，请核对候车位置与班次。','重新查询');return;
  }
  const valid=result.currency==='federal-coins'&&Number.isSafeInteger(result.amount)&&result.amount>0;
  if(!buy&&valid&&result.state==='quoted'&&result.route===route&&result.sequence===sequence&&
     result.from===from&&result.to===to&&typeof result.offer==='string'&&result.offer){
   offer=result;
   paint(from+' → '+to+' · 停稳开门且取得座位后扣款。','确认上车 · '+offer.amount+' 联邦币');return;
  }
  if(buy&&valid&&result.state==='issued'&&result.amount===offer.amount&&typeof result.leaseId==='string'&&result.leaseId){
   done=true;paint(from+' → '+to+' · 已出票 '+result.amount+' 联邦币','已出票',true);
   onIssued(result);return;
  }
  paint('请核对乘车状态，当前回执无法确认。',buy?'重试原购票请求':'重新查询');
 }
 doc.addEventListener?.('visibilitychange',visibility);
 win?.addEventListener('pagehide',pageHide);
 win?.addEventListener('pageshow',pageShow);
 button.addEventListener('click',act);update(null);
 return {update,destroy(){
  if(disposed)return;
  update(null);disposed=true;
  doc.removeEventListener?.('visibilitychange',visibility);
  win?.removeEventListener('pagehide',pageHide);
  win?.removeEventListener('pageshow',pageShow);
  button.removeEventListener('click',act);box.remove()
 }};
}
