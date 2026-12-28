const BASE='/xl-map-02-c-deficient-demo',STORAGE='xl_map_02_c_deficit_compare_v1';
export function installDeficitDemoUI(doc,{fetchImpl=globalThis.fetch,storage=globalThis.sessionStorage}={}){
 const e=Object.fromEntries(['district','load','building','open','floor','room','mode','compare','review','svg','status'].map(k=>[k,doc.getElementById(k)])),revision=doc.body.dataset.revision;let ctx=null,n=0;
 const label=x=>{e.status.textContent=x;},select=(el,rows)=>{el.replaceChildren(...rows.map(v=>{const o=doc.createElement('option');o.value=String(v.value);o.textContent=v.label;return o;}));el.value=String(rows[0]?.value??'');};
 const clear=()=>{ctx=null;e.svg.src='';try{storage?.removeItem(STORAGE)}catch{}};
 async function request(path,b){const r=await fetchImpl(BASE+path,b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({revision,...b})}:{credentials:'same-origin'}),x=await r.json();if(!r.ok||!x.ok)throw Object.assign(Error(x.reason??'candidate-read-failed'),{status:r.status});return x;}
 async function load(){clear();const k=++n,r=await request('/district?revision='+encodeURIComponent(revision)+'&district='+encodeURIComponent(e.district.value));if(k!==n)return;select(e.building,r.rows.map(x=>({value:x.id,label:x.id+' 原楼栋'})));label('公开不足层原楼栋 '+r.rows.length+'；未列不代表不存在。');}
 async function show(r){ctx={ticket:r.ticket};select(e.floor,r.floors.map(f=>({value:f,label:f+'原层'})));await floor();label('保持原四房号，候选未放置。');}
 async function open(){clear();const k=++n,r=await request('/open',{district:e.district.value,building:e.building.value});if(k!==n)return;await show(r);}
 async function floor(){if(!ctx)return;const owner=ctx,f=Number(e.floor.value),k=++n;e.svg.src='';const r=await request('/floor',{ticket:ctx.ticket,floor:f});if(ctx!==owner||k!==n||Number(e.floor.value)!==f)return;select(e.room,r.rooms.map(x=>({value:x.selector,label:x.label})));}
 function args(){return {ticket:ctx.ticket,floor:Number(e.floor.value),selector:e.room.value,mode:e.mode.value};}
 async function compare(){if(!ctx)throw Error('candidate-required');const owner=ctx,b=args(),r=await request('/compare',b);if(ctx!==owner||b.floor!==Number(e.floor.value)||b.selector!==e.room.value||b.mode!==e.mode.value)return;e.svg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(r.svg);label(r.oldRoomLabel+'原房号 · 原矩形 '+r.sourceRectangleM2.toFixed(2)+'㎡ / 候选 '+r.candidateGrossM2.toFixed(2)+'㎡ · '+r.candidateBedPlaces+'候选床 · '+(r.observedConflict?'原图观察冲突；':'原图观察未核或无观察冲突；')+' 原室内部及家庭人数未知，未放置。');
  try{storage?.setItem(STORAGE,JSON.stringify({revision,district:e.district.value,building:e.building.value,ticket:ctx.ticket,floor:b.floor,selector:b.selector,mode:b.mode}));}catch{}}
 async function review(){if(!ctx)throw Error('candidate-required');const r=await request('/review',args());label('候选地权审核：'+r.status+' · '+r.reason+'；未正式安放。');}
 async function resume(){let p;try{p=JSON.parse(storage?.getItem(STORAGE)??'null');}catch{}if(!p)return;try{if(p.revision!==revision)throw Error('source-changed');const r=await request('/resume',{ticket:p.ticket});e.district.value=p.district;select(e.building,[{value:p.building,label:p.building+' 原楼栋'}]);await show(r);e.floor.value=String(p.floor);await floor();e.room.value=p.selector;e.mode.value=p.mode;await compare();}catch(x){clear();label('候选恢复拒绝：'+x.message);}}
 const bind=(k,event,f)=>e[k].addEventListener(event,()=>Promise.resolve().then(f).catch(x=>{if(x.status===403||x.status===409)clear();label('候选拒绝：'+x.message);}));
 bind('load','click',load);bind('open','click',open);bind('floor','change',floor);bind('compare','click',compare);bind('review','click',review);return {load,open,floor,compare,review,resume};
}
if(typeof document!=='undefined')installDeficitDemoUI(document).resume();
