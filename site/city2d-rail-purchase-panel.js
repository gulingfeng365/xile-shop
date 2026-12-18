import {connections} from './city2d-hubs.js';

// A read-only drawer for the existing railway wayfinding board.
// The drawer never navigates, boards, quotes a fare or submits a purchase.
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

export function attachRailPurchasePreview({choices,station,rows,modal,current,send=globalThis.fetch}){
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
   body.replaceChildren(status,routes,explanation,path)
  }catch{
   if(valid())body.textContent=unavailable
  }finally{if(pending===controller)pending=null}
 }
 draw.addEventListener('toggle',()=>{if(draw.open)void read();else cancel()});
 return draw
}
