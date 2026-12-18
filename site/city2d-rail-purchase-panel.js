import {connections} from './city2d-hubs.js';

// A read-only drawer for the existing railway wayfinding board.
// The live drawer never navigates, boards, quotes a fare or submits a purchase.
const endpoint='/api/world/world63/society';
const lines=new Set(['G101','G102']);
const isKnownDirection=(line,from,to)=>connections.some(r=>r.mode==='高铁'&&r.name===line&&lines.has(r.name)&&
 r.path.length===2&&r.path.includes(from)&&r.path.includes(to)&&from!==to);
const messages={
 'clock-unavailable':'正式铁路时钟未确认',
 'clock-paused':'正式铁路时钟已暂停',
 'departure-unpublished':'未公布可售班次',
 'fare-unpublished':'未公布正式票价',
 'inventory-unavailable':'未提供正式席位库存'
};
const unavailable='暂时无法查看班次。可继续使用原站厅指引与现场检票口。';

export function attachRailPurchasePreview({choices,station,rows,modal,current,send=globalThis.fetch,isolated}){
 if(station?.mode!=='高铁'||typeof station.name!=='string'||
    !connections.some(r=>r.mode==='高铁'&&lines.has(r.name)&&r.path.includes(station.name))||
    !rows?.some(r=>r.id==='service'&&r.name==='01 高铁检票口'))return null;
 const doc=choices.ownerDocument,draw=doc.createElement('details');
 const summary=doc.createElement('summary'),body=doc.createElement('div');
 draw.dataset.railPurchasePreview='';
 draw.style.gridColumn='1 / -1';
 summary.textContent='查看高铁班次与售票';
 body.setAttribute('aria-live','polite');
 body.textContent='展开后核对正式班次。';
 draw.append(summary,body);choices.append(draw);
 let epoch=0,pending;
 const cancel=()=>{epoch++;pending?.abort();pending=null};
 modal.addEventListener('close',cancel,{once:true});

 async function read(){
  cancel();
  if(!draw.open||!draw.isConnected||!modal.open||!current())return;
  const generation=epoch,controller=new AbortController();
  pending=controller;
  const valid=()=>generation===epoch&&draw.open&&draw.isConnected&&modal.open&&current();
  body.textContent='正在查看本站高铁班次…';
  try{
   const params=new URLSearchParams({feed:'rail-purchase-preview',from:station.name});
   const response=await send(endpoint+'?'+params,{
    method:'GET',credentials:'same-origin',cache:'no-store',
    headers:{'X-Xile-Map-Mode':'national-63'},signal:controller.signal
   });
   if(!response?.ok)throw Error('preview');
   const data=await response.json();
   if(!valid())return;
   if(data?.kind!=='rail-purchase-preview'||data.saleStatus!=='not-on-sale'||
      !Array.isArray(data.departures)||data.departures.length!==0||!Array.isArray(data.routes))throw Error('preview');
   const local=data.routes.filter(r=>r?.from===station.name&&isKnownDirection(r.line,r.from,r.to)&&
    r.entrance?.station===r.from&&r.entrance.onsiteGate==='01 高铁检票口'&&
    r.entrance.onsiteGateIsPurchase===false&&r.entrance.purchase==='not-open');
   if(!local.length)throw Error('routes');
   const knownReasons=Array.isArray(data.reasons)?new Set(data.reasons.map(r=>r?.code)):new Set();
   const required=['departure-unpublished','fare-unpublished','inventory-unavailable'];
   if(required.some(c=>!knownReasons.has(c)))throw Error('availability');
   const status=doc.createElement('p');status.textContent='未开售，本站暂无可购买班次。';
   const routes=doc.createElement('ul');
   for(const r of local){
    const item=doc.createElement('li');
    item.textContent=r.line+' · '+r.from+' → '+r.to;routes.append(item)
   }
   const explanation=doc.createElement('p');
   const clock=data.clock?.state==='current'?'正式运行时钟已确认，不代表已有可售班次。':
    data.clock?.state==='paused'?messages['clock-paused']+'。':messages['clock-unavailable']+'。';
   explanation.textContent=clock+required.map(c=>messages[c]).join('；')+'。';
   const path=doc.createElement('p');
   path.textContent='站厅路径：站内导览牌 → 01 高铁检票口。原现场核验入口不变；现场检票不是购票。';
   body.replaceChildren(status,routes,explanation,path);
   if(isolated?.scope==='isolated-g102-quote-only')await appendIsolatedQuote({body,station,valid,signal:controller.signal,isolated})
  }catch{
   if(valid())body.textContent=unavailable
  }finally{if(pending===controller)pending=null}
 }
 draw.addEventListener('toggle',()=>{if(draw.open)void read();else cancel()});
 return draw
}

const isolatedPath='/__rail_qa/g102-supply',isolatedScope='isolated-g102-quote-only';
const localOrigin=origin=>{try{const u=new URL(origin);return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.origin===origin}catch{return false}};
const blockedText={ 'clock-unverified':'测试运行时钟未确认','schedule-unverified':'无独立登记班次','departure-passed':'已到出发时刻',
 'inventory-unverified':'无一致的登记席位来源','inventory-empty':'没有登记席位可查','fare-policy-unverified':'无匹配的价格规则'};
async function appendIsolatedQuote({body,station,valid,signal,isolated}){
 const origin=body.ownerDocument.location?.origin;
 if(!localOrigin(origin)||typeof isolated.send!=='function')return;
 const doc=body.ownerDocument,url=isolatedPath+'?'+new URLSearchParams({from:station.name});
 const line=doc.createElement('p');line.textContent='隔离测试报价核验中，不是正式售票。';body.append(line);
 const stillHere=()=>valid()&&!signal.aborted;
 try{
  const result=await isolated.send(url,{method:'GET',cache:'no-store',credentials:'same-origin',signal});
  if(!result?.ok)throw Error('qa');
  const reply=await result.json();
  if(!stillHere())return;
  if(reply?.kind!==isolatedScope)throw Error('qa');
  if(reply.state==='not-on-sale'){
   line.textContent='测试班次不可报价：'+(blockedText[reply.reason]??'缺少登记来源')+'。';return
  }
  if(reply.state!=='available'||reply.line!=='G102'||reply.from!==station.name||
     !isKnownDirection(reply.line,reply.from,reply.to)||typeof reply.departure!=='string'||
     !Number.isSafeInteger(reply.fare)||reply.fare<=0||reply.currency!=='联邦币'||
     !Number.isSafeInteger(reply.seatsRegistered)||reply.seatsRegistered<1)throw Error('qa');
  line.textContent='仅隔离登记：'+reply.line+' · '+reply.from+' → '+reply.to+'，测试价 '+reply.fare+' 联邦币。';
  const quote=doc.createElement('button');quote.type='button';quote.textContent='查看模拟报价（不购票）';body.append(quote);
  quote.addEventListener('click',async()=>{
   if(!stillHere()||quote.disabled)return;
   quote.disabled=true;
   try{
    const r=await isolated.send(url,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
     credentials:'same-origin',signal,body:JSON.stringify({op:'quote',id:reply.departure})});
    const q=r.ok?await r.json():null;
    if(!stillHere())return;
    if(!q||q.scope!=='isolated-simulation'||q.departure!==reply.departure||q.line!==reply.line||
       q.from!==reply.from||q.to!==reply.to||q.fare!==reply.fare||q.currency!=='联邦币'||
       !Number.isSafeInteger(q.seatsRemaining)||q.seatsRemaining<0){
     line.textContent='测试来源已变化，模拟报价不可用。';quote.remove();return
    }
    line.textContent='模拟报价：'+q.fare+' 联邦币，剩余 '+q.seatsRemaining+' 个测试席位。未购票或扣费。'
   }catch{if(stillHere()){line.textContent='模拟报价暂不可用。';quote.remove()}}
   finally{if(stillHere())quote.disabled=false}
  })
 }catch{if(stillHere())line.textContent='测试班次不可报价：未核对到隔离登记。'}
}
