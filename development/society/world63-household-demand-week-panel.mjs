// Local, opt-in view. No network client, account selector, production mount,
// browser storage or timer. The original host supplies a private session.
const labels={
 walk:'沿原路继续步行',declinePurchase:'空手回家',return:'步行回家',consume:'吃掉自己的一份',
 giftOffer:'送一份餐给家人',giftAccept:'收下这份餐',giftDecline:'谢绝',giftWithdraw:'撤回赠送',
 eatMeal:'享用收到的餐食',invite:'邀请家人下棋',accept:'一起下棋',decline:'婉拒',withdraw:'撤回邀请',
 nextMorning:'到明早看招工信息',
 approveLease:'同意继续同住',revokeLease:'撤回同住意愿',checkVacancy:'到期查看原房'
};
const stop={
 idle:'住宅',shopping:'购物途中',commuting:'上班途中',returning:'回家途中','at-work':'面包房 · 工位',
 'at-counter':'面包房 · 柜台',purchased:'面包房 · 已取餐',home:'已到家',consumed:'家中 · 已用餐',
 expired:'原租约已到期',renewed:'原住所 · 租住已确认'
};
const money=n=>n+' 联邦币';
const hhmm=n=>[Math.floor(n/60)%24,n%60].map(x=>String(x).padStart(2,'0')).join(':');
const role=q=>q.who==='holder'?'户主':'退休成员';
function title(q,op){
 const price=money(q.price);
 if(op==='apply')return '申请面包房'+q.shift.title;
 if(op==='clockIn')return hhmm(q.shift.start)+' 到岗接班';
 if(op==='performDuty')return q.shift.duty;
 if(op==='attend')return '继续在岗 '+Math.min(q.shift.duration/2,q.shift.duration-q.shift.elapsed)+' 分钟';
 if(op==='collectPay')return '确认领薪 · '+money(q.wageOffer);
 if(op==='depart')return q.day===6?'步行去上班':'步行去面包房';
 if(op==='checkout')return '买一份餐 · '+price;
 if(op==='buyMeal')return '帮家人买一份 · '+price;
 if(op==='rentAgain')return '确认租住 · '+price;
 return labels[op];
}
function guide(q){
 const me=q.who==='holder',op=q.actions[0];
 if(q.phase==='expired'&&me&&q.housingStatus==='preserve-household-budget')
  return '原房租金为 '+money(q.price)+'，超过本人可用预算。本次未扣款，原房仍未租下。';
 if(q.phase==='expired')return me?
  (op?'原房仍空置，四人均已确认。你可以按当前报价再租七天。':'原房目前不能租住。请重新核实房源和租金。'):
  '到期后暂停进入住宅。由户主核实原房，确认付款后才可继续居住。';
 if(q.phase==='renewed')return '四人继续住在原房。租金已付，下一期仍需本人确认。';
 if(op==='walk')return '上次的步行位置已保留。到达目的地后才能继续办理。';
 if(q.day===6){
  if(op==='apply')return q.work.matched+' 人符合要求，只有 '+q.work.distinctOpenings+' 个空位。每班 '+money(q.wageOffer)+'，结薪后才计入收入。';
  if(op==='depart')return '已录用为'+q.shift.title+'。今天 '+hhmm(q.shift.start)+' 至 '+hhmm(q.shift.start+q.shift.duration)+' 在面包房工作。';
  if(op==='clockIn')return '已经到达工位。接班后再完成今天的任务「'+q.shift.duty+'」。';
  if(op==='performDuty')return '已接班。完成任务会使用原材料，产出的餐食进入面包房库存。';
  if(op==='attend')return q.shift.duty+'已完成。实际出勤 '+q.shift.elapsed+' / '+q.shift.duration+' 分钟，工资尚未入账。';
  if(op==='collectPay')return '已经完成本班任务并出勤 '+q.shift.elapsed+' 分钟。确认领薪后再核对家庭收入。';
  if(op==='return')return '本班工资 '+money(q.shift.paid)+' 已到账。现在可以回家。';
  if(op==='checkVacancy')return '同住意愿已集齐。到期时重查空房和报价，不会自动扣租金。';
  return '租住意愿已确认 '+q.approvals+' / '+q.housing.people+' 人。每人只决定自己是否继续同住。';
 }
 if(op==='declinePurchase')return '每份 '+money(q.price)+'。由你选择付费，或撤回这次购买授权。';
 if(op==='depart')return me?'家人已回家。去柜台查看今天的实际库存。':'家中有 '+q.foodNeeded+' 人需要买餐。先到店里看看。';
 if(op==='checkout')return '先为自己买一份。柜台按当前实物库存结算。';
 if(op==='buyMeal')return '自己的一份已在背包。多买一份由你付款，家人可以谢绝。';
 if(op==='return'&&q.visit==='preserve-household-budget')return '只够买自己的一份。代购会占用生活预留，已停止追加付款。';
 if(op==='return')return '背包里有 '+q.meals+' 份餐。回到住宅后，先吃自己的一份。';
 if(op==='consume')return q.meals>1?'吃完自己的一份，剩余的餐食仍在你的背包里。':'已经到家。用餐会消耗背包里的这一份餐。';
 if(q.visit==='meal-offered')return me?'等家人答复。收下前，这份餐仍在你的背包。':'家人想送你一份餐。你可以收下或谢绝，无需付款。';
 if(q.visit==='meal-in-bag')return me?'家人已收下，等对方用餐。':'收到的餐食已经放进你的背包。';
 if(q.visit==='can-offer')return me?'两人都在家。需要对方在自己的面板上确认接收。':'你已回家，等待家人提出赠餐。';
 if(q.visit==='can-invite')return me?'饭后一起摆一局「'+q.chess+'」吧。':'你们都已用餐，可以等家人发来棋局邀请。';
 if(q.visit==='invited')return me?'棋局邀请已发出，只有对方可以接受。':'家人邀你一起摆一局「'+q.chess+'」。';
 if(q.visit==='practiced-together')return '你们完成了一局「'+q.chess+'」。共同活动已记录。';
 if(q.visit==='meal-cancelled')return '赠送已取消，餐食仍在付款人背包里。';
 if(q.visit==='activity-cancelled')return '邀请已取消。没有登记共同活动。';
 if(op==='nextMorning')return '今天的餐费已记入家庭收支，明早可再查看岗位和库存。';
 if(me&&q.visit==='no-unserved-return')return '退休成员先出发看餐，等对方回家再核对采购需求。';
 if(me&&q.visit==='sold-out-or-closed')return '柜台暂无可售库存。已购买的餐食仍可带回家。';
 return '等待家人完成当前行程。对方操作后，可刷新查看进度。';
}
function demandText(q,key){
 const n=q.needs[key];
 if(key==='housing')return q.housing.renewalReserve?'到期预留 '+money(q.housing.renewalReserve):
  q.housing.people+' 人同住，容量 '+q.housing.capacity+' 人';
 if(key==='leisure'&&q.days.at(-1).sharedActivities)return '已完成 '+q.days.at(-1).sharedActivities+' 次共同活动';
 if(n.needed===0)return '当前没有待办';
 const status=key==='food'?['每份 '+money(q.price)]:[];
 if(n.allocated)status.push('按现价可购 '+n.allocated+' 份');
 if(n.stockGap)status.push('库存不足 '+n.stockGap+' 份');
 if(n.budgetGap)status.push(n.budgetGap+' 人受额度或授权限制');
 if(n.unverified)status.push(n.unverified+' 人待核实供应');
 if(n.deferred)status.push(n.deferred+' 人暂缓');
 return status.join('，');
}

const style=`
:host{display:block;width:100%;min-width:0;box-sizing:border-box;color:#193e32;background:#f6f4e9;
 font:15px/1.55 "Noto Sans CJK SC","PingFang SC",system-ui,sans-serif;font-variant-numeric:tabular-nums;
 border-radius:18px;overflow:hidden;text-align:left;color-scheme:light}
*{box-sizing:border-box}
h2,h3,p,dl,dd,figure{margin:0}
header,.row,figcaption{display:flex;align-items:center;justify-content:space-between;gap:8px}
header{padding:13px 15px;color:#fffbea;background:#154838}
h2{font:700 22px/1.35 "Noto Serif CJK SC",serif;letter-spacing:.07em}
header small{color:#ccdfcd}
small,dt,figcaption{font-size:12px}
button{font:inherit;font-weight:700;line-height:1.35;border:0;min-height:46px;min-width:46px;
 cursor:pointer;background:#16644b;color:#fff;border-radius:12px;padding:11px 13px;touch-action:manipulation}
button:focus-visible,summary:focus-visible{outline:3px solid #cf8e21;outline-offset:2px}
button:disabled{opacity:.68;cursor:wait}
header button{border:1px solid #92ad9e;background:transparent;font-size:14px}
main{padding:12px 14px 15px}
.row strong{font-size:15px;letter-spacing:.02em}
.who{background:#e2ebd9;color:#27593e;font-size:13px;font-weight:700;padding:3px 10px;border-radius:20px}
figure{margin:10px 0;background:#fffdf6;border-radius:12px;overflow:hidden}
canvas{display:block;width:100%;height:auto;aspect-ratio:2.2}
figcaption{padding:7px 9px;color:#456058;font-size:12px}
figcaption b{color:#193e32;font-size:14px}
p{font-size:14px;line-height:1.65}
#actions{display:flex;gap:8px;margin-top:11px}
#actions button:first-child{flex:1}
#actions button+button{background:#e5e7d9;color:#375047;font-size:14px}
#actions.choice button{flex:1;color:#145439;background:#edf1e6;border:1px solid #86a48f}
#actions:empty{margin:0}
#notice{font-size:13px;font-weight:600;color:#8b430e}
#notice:not(:empty){margin-top:8px}
dl{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}
dl div{padding-left:9px;border-left:2px solid #becdb2}
dt,small{color:#50675b}
dd{font-size:16px;font-weight:600}
h3{font-size:15px}
#history{border-top:1px solid #d6d9c9;padding-top:11px}
summary{min-height:44px;display:flex;align-items:center;gap:5px;cursor:pointer;font-size:14px}
summary span{flex:1;text-align:right;color:#146247}
summary b{min-width:64px;text-align:right;color:#994e15}
summary::after{content:'＋';color:#496054}
details[open] summary::after{content:'−'}
details p{font-size:13px;color:#435c4d;padding-bottom:9px}
details{border-bottom:1px solid #e1e1d4}
#history>small{display:block;margin-top:9px}
#expired{background:#fff8dd;color:#87460d;padding:16px 10px;margin:12px 0;border-radius:12px}
@media(max-width:340px){main{padding:10px 11px 13px}header{padding:11px}h2{font-size:20px}
 button{padding:10px;font-size:14px}dd{font-size:15px}}
`;

const mounts=new WeakMap();
export function mountHouseholdWeek(host,{admitted=false,isActive=()=>true,read,act,draw}={}){
 mounts.get(host)?.remove();
 if(admitted!==true||!host?.ownerDocument||[read,act,draw,isActive].some(f=>typeof f!=='function'))return null;
 const add=(parent,tag,text='')=>{
  const element=host.ownerDocument.createElement(tag);
  element.textContent=text;parent.append(element);return element;
 };
 const root=add(host,'section');
 root.setAttribute('aria-label','家庭三日生活');root.dataset.householdWeek='local';
 const shadow=root.attachShadow({mode:'open'});
 add(shadow,'style',style);
 const header=add(shadow,'header'),brand=add(header,'div');
 add(brand,'h2','镜湖人家');add(brand,'small','本机合成 · 不影响正式存档');
 const refresh=add(header,'button','刷新');refresh.type='button';refresh.onclick=()=>update();
 const main=add(shadow,'main'),body=add(main,'div'),notice=add(main,'p'),actions=add(main,'div'),report=add(main,'div');
 notice.id='notice';notice.setAttribute('role','status');actions.id='actions';
 const doc=host.ownerDocument,life=new AbortController(),events={signal:life.signal};
 let session=null,pending=null,current=null;
 const active=()=>!life.signal.aborted&&!doc.hidden&&isActive()&&root.isConnected;
 function clear(){
  current=null;body.replaceChildren();actions.replaceChildren();report.replaceChildren();
  for(const key of ['phase','version','day'])delete root.dataset[key];
 }
 const row=parent=>{const r=add(parent,'div');r.className='row';return r};
 function history(q){
  const id=add(report,'section');id.id='history';
  const bar=row(id);
  add(bar,'h3','家庭收支');add(bar,'small','已确认 · 联邦币');
  for(const d of [...q.days].reverse()){
   const detail=add(id,'details'),summary=add(detail,'summary','第 '+(d.day+1)+' 天');
   add(summary,'span','工资 +'+d.paidWages);add(summary,'b','支出 '+d.paidTotal);
   const items=['餐食 '+d.paid.food,'租房 '+d.paid.housing,'共同活动 '+d.sharedActivities+' 次'];
   for(const [key,label] of Object.entries({education:'教育',medical:'医疗',transport:'交通',leisure:'娱乐'}))
    if(d.paid[key])items.push(label+' '+d.paid[key]);
   if(d.jobStarts)items.push('新入职 '+d.jobStarts+' 人');
   if(d.partial)items.push('部分时段');
   if(d.unconfirmed)items.push('未确认 '+d.unconfirmed+' 笔');
   add(detail,'p',items.join(' · '));
  }
  const demand=add(id,'details');demand.dataset.needs='1';
  add(demand,'summary','六类生活需求');
  for(const [key,name] of Object.entries({food:'食品',housing:'住房',transport:'交通',medical:'医疗',education:'教育',leisure:'娱乐'})){
   const p=add(demand,'p');add(p,'strong',name+'　');p.append(demandText(q,key));
  }
  add(id,'small','仅含成员同意共享的时段。可购数量和工资报价均未入账。');
 }
 function show(q){
  if(q?.ok!==true||q.formal!==false||q.localOnly!==true||!['holder','resident'].includes(q.who)||
    !Object.hasOwn(stop,q.phase)||!Array.isArray(q.actions)||q.actions.some(op=>!title(q,op)))
   throw Error('unavailable');
  body.replaceChildren();actions.replaceChildren();report.replaceChildren();notice.textContent='';
  const top=row(body);
  const clock=new Date(q.worldMs+28800000).toISOString().slice(11,16);
  add(top,'strong','第 '+(q.day+1)+' 天 · '+clock);
  add(top,'span',role(q)).className='who';
  const expired=q.phase==='expired';
  if(expired){
   add(body,'h3',stop.expired).id='expired';
  }else{
   const scene=add(body,'figure'),canvas=add(scene,'canvas');
   canvas.width=660;canvas.height=300;canvas.setAttribute('aria-label',stop[q.phase]);
   draw(canvas,q);
   const caption=add(scene,'figcaption');
   add(caption,'b',stop[q.phase]);
   const j=q.journey;
   add(caption,'span',j&&q.phase!=='renewed'&&!(q.day===6&&j.reason!=='work')?
    j.walkedMetres.toFixed(1)+' 米 · '+j.crossedDoors+' 道门':q.housing.people+' / '+q.housing.capacity+' 人同住');
  }
  add(body,'p',guide(q));
  actions.className=['meal-offered','invited'].includes(q.visit)&&q.actions.length===2?'choice':'';
  for(const op of q.actions){
   const b=add(actions,'button',title(q,op));b.type='button';b.dataset.action=op;b.onclick=()=>{if(current===q)update(op)};
  }
  if(!expired){
   const dl=add(report,'dl');
   const stat=(name,value)=>{const wrap=add(dl,'div');add(wrap,'dt',name);add(wrap,'dd',value)};
   stat('本人背包',q.meals+' 份餐');stat('本人体力',q.energy+' / 100');
   stat('家中待购餐',q.foodNeeded+' 人');stat('面包房库存',q.stock+' 份');
   if(q.day===5){
    stat('餐食单价',money(q.price));stat('本人今日餐费',money(q.paidForFoodToday));
   }else{
    stat('家庭在职',q.employed+' 人');
    stat(q.day===6?'到期需预留':'本次租金',money(q.day===6?q.housing.renewalReserve:q.days.at(-1).paid.housing));
   }
   history(q);
  }
  current=q;
  Object.assign(root.dataset,{phase:q.phase,day:String(q.day),version:String(q.version),state:'ready'});
 }
 async function update(operation){
  if(!session||pending||!active())return;
  const job=pending=session,live=()=>session===job&&active();
  root.dataset.state='loading';root.setAttribute('aria-busy','true');
  for(const b of shadow.querySelectorAll('button'))b.disabled=true;
  notice.textContent=operation?'正在核实本次操作…':'正在读取家庭记录…';
  try{
   const permission=operation==='approveLease'||operation==='revokeLease';
   const q=operation?await act({operation,requestId:permission?current.approvalRequestId:crypto.randomUUID(),expectedVersion:current.version,
    expectedWorldMs:current.worldMs,expectedHouseholdRevision:current.householdRevision,
    expectedLifecycleRevision:current.lifecycleRevision}):await read();
   if(!live())return;
   if(q?.ok===false&&q.code==='personal-presence-required'){
    root.dataset.state='ready';notice.textContent='请保持本人的工作面板处于前台，再核对出勤。';return;
   }
   if(q?.ok===false&&['presence-required','fresh-personal-presence-required'].includes(q.code)){
    root.dataset.state='ready';notice.textContent='请双方打开并刷新家庭面板，再确认这次操作。';return;
   }
   if(q?.ok===false&&['stale-world','action-unavailable'].includes(q.code)){
    const actual=await read();if(!live())return;
    show(actual);notice.textContent='家庭进度已更新，请核对后再操作。';return;
   }
   show(q);
  }catch{
   if(!live())return;
   clear();root.dataset.state='error';
   // A missing acknowledgement never causes a second payment. Only read.
   notice.textContent='未能核实家庭记录。请刷新查看结果。';
  }finally{
   if(pending===job)pending=null;
   if(live()){
    for(const b of shadow.querySelectorAll('button'))b.disabled=false;
    root.removeAttribute('aria-busy');
   }
  }
 }
 function pause(){
  session=pending=null;clear();refresh.disabled=true;
  root.removeAttribute('aria-busy');root.dataset.state='paused';
  notice.textContent='已暂停，返回后重新核对。';
 }
 function resume(){
  if(session||!active())return;
  session={};update();
 }
 const panel=Object.freeze({remove(){
  if(life.signal.aborted)return;
  pause();life.abort();mounts.delete(host);root.remove();
 }});
 mounts.set(host,panel);
 doc.addEventListener('visibilitychange',()=>doc.hidden?pause():resume(),events);
 doc.defaultView.addEventListener('pagehide',pause,events);
 doc.defaultView.addEventListener('pageshow',e=>{if(e.persisted)resume()},events);
 if(doc.hidden)pause();else resume();
 return panel;
}
