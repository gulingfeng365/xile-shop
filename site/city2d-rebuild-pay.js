// Show the exact signed offer that will be sent. A background refresh may
// close a gate or reprice a ticket, but cannot approve a different fare.
import {fareKinds} from './city2d-rebuild-fares.js';
const node=(tag,c,t)=>{
 const p=document.createElement(tag);
 if(c)p.className=c;
 if(t!=null)p.textContent=t;
 return p;
};
function control(label,kind,handler){
 const b=node('button',null,label);b.type='button';b.dataset.fareAction=kind;b.onclick=handler;
 return b;
}
const distance=m=>m<1000?m+' 米':(m/1000).toFixed(2)+' 公里';
const money=n=>n.toLocaleString('zh-CN')+' 币';
const sign=n=>(n>0?'+':'')+money(n);
const text=(label,value,cls)=>{
 const row=node('div','xl-fare-item'+(cls?' '+cls:''));
 row.append(node('span',null,label),node('b',null,value));
 return row;
};
export function confirmPrice(viewport,offer){
 if(!offer?.payable||!offer.offer||document.getElementById('xlFareGate'))return Promise.resolve(null);
 return new Promise(resolve=>{
  const panel=node('dialog');panel.id='xlFareGate';
  panel.setAttribute('aria-labelledby','xlFareTitle');
  const title=node('h2',null,'确认乘车');title.id='xlFareTitle';
  const summary=node('section','xl-fee-summary');
  const arrow=node('span','xl-fare-arrow',' → ');
  const place=node('div','xl-fare-route');
  place.append(node('b',null,offer.origin),arrow,node('b',null,offer.destination));
  summary.append(node('span',null,offer.line),place,node('strong',null,money(offer.amount)));
  const list=node('section','xl-fee-details');
  list.append(text('本段里程',distance(offer.metres)));
  if(offer.priorM){
   list.append(text('站内累计',distance(offer.metres+offer.priorM)));
   list.append(text('此前已付',money(offer.priorPaid)));
   list.append(text('本段补差',money(offer.base)));
  }
  if(offer.cap)list.append(text('月封顶减免',sign(-offer.cap)));
  if(offer.transfer)list.append(text('交通卡换乘',sign(-offer.transfer)));
  list.append(node('p',null,offer.notice));
  const actions=node('div','xl-fee-buttons');
  actions.append(control('取消','cancel',()=>panel.close('cancel')),
    control(offer.amount?'支付 '+money(offer.amount)+' 并上车':'免付上车','approve',()=>panel.close('approve')));
  panel.append(title,summary,list,actions);
  panel.addEventListener('keydown',e=>e.stopPropagation());
  panel.addEventListener('close',()=>{panel.remove();resolve(panel.returnValue==='approve'?offer.offer:null)},{once:true});
  viewport.append(panel);panel.showModal();
 });
}

const shortMode=m=>({air:'民航',rail:'普铁',hsr:'高铁'}[m]??fareKinds[m]??'客运');
export function bookSummary(q){
 const box=node('div','xl-transit-book');
 box.append(node('strong',null,q.operator??'承运单位待确认'));
 if(!q.rows.length){
  box.append(node('p',null,'本期尚无结算记录。'));return box;
 }
 const total=k=>q.rows.reduce((s,r)=>s+r[k],0);
 const cost=total('dispatch')+total('maintenance')+total('wages');
 box.append(text('已乘人次',String(total('passengerLegs'))),
  text('实收票款',money(total('fares'))),text('出车及维护',money(cost-total('wages'))));
 if(total('wages'))box.append(text('已付班薪',money(total('wages'))));
 if(total('reserved'))box.append(text('班薪预留变化',sign(total('reserved'))));
 box.append(text('本期客运收支',sign(total('net')),'xl-book-net'));
 if(!q.service)for(const r of q.rows)box.append(text(shortMode(r.mode)+' · '+r.passengerLegs+' 人次',sign(r.net)));
 box.append(node('p',null,'仅统计已确认的班次和乘车记录，免票计人次。'));
 return box;
}
export function cardSummary(q,card){
 const {spent,window,mode,limit}=q.card;
 card.querySelector('.xl-tag').textContent='已启用';
 card.querySelector('strong').textContent='本月 '+spent+' / '+money(limit);
 const bar=node('progress');bar.max=limit;bar.value=spent;
 bar.setAttribute('aria-label','本月交通卡累计消费');card.querySelector('strong').after(bar);
 if(window)card.append(node('p','xl-card-credit',shortMode(mode)+'转其他市内交通，剩余约 '+Math.ceil(window/60000)+' 分钟可减 1 币。'));
 if(spent===limit)card.append(node('p','xl-card-credit','已达月封顶，市内乘车本月免付。'));
 const panel=node('div','xl-transit-book');
 panel.append(node('strong',null,'最近车票'));
 if(!q.tickets.length)panel.append(node('p',null,'买票后会在这里显示里程、承运方和实付金额。'));
 for(const t of q.tickets){
  const lab=t.trial?'试运行免票':t.credit?'换乘优惠':t.capped?'月封顶减免':t.paid?'已支付':'站内换乘';
  const row=text(shortMode(t.mode)+' · '+distance(t.metres),money(t.paid));
  row.append(node('small',null,t.operator+' · '+lab));panel.append(row);
 }
 if(q.pending)panel.append(text('待领取班薪',money(q.pending)));
 return panel;
}
