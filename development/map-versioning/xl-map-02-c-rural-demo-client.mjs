// Original rural candidate-only UI; store only signed scoped cursor, not the
// whole-house registration, occupant, or actual game coordinates.
const BASE='/xl-map-02-c-rural-demo',STORAGE='xl_map_02_c_rural_candidate_cursor_v1';
export function installRuralDemoUI(document,{fetchImpl=globalThis.fetch,storage=globalThis.sessionStorage}={}){
 const el=Object.fromEntries(['district','house','load','open','floor','preview','svg','marker','stop','route','advance','outside','status'].map(k=>[k,document.getElementById(k)])),revision=document.body.dataset.revision;
 let ctx=null,cursor=null,serial=0;
 const status=x=>{el.status.textContent=x;},select=(node,options)=>{node.replaceChildren(...options.map(x=>{const o=document.createElement('option');o.value=String(x.value);o.textContent=x.label;return o;}));node.value=String(options[0]?.value??'');};
 const clear=()=>{ctx=null;cursor=null;el.svg.src='';el.marker.hidden=true;select(el.stop,[]);try{storage?.removeItem(STORAGE)}catch{}};
 async function request(path,b){const r=await fetchImpl(BASE+path,b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({revision,...b})}:{credentials:'same-origin'}),v=await r.json();if(!r.ok||!v.ok)throw Object.assign(Error(v.reason??'rural-read-failed'),{status:r.status});return v;}
 const fields=()=>({district:ctx.district,house:ctx.house,sourcePin:ctx.sourcePin,graphDigest:ctx.graphDigest});
 async function load(){clear();const n=++serial,district=el.district.value,r=await request('/district?revision='+encodeURIComponent(revision)+'&district='+encodeURIComponent(district));if(n!==serial)return;select(el.house,r.rows.map(x=>({value:x.id,label:x.id+' 原屋'})));status('公开原屋来源；未列不代表没有房屋。');}
 async function open(district=el.district.value,house=el.house.value,{restore=false}={}){
  if(!restore)clear();const n=++serial,r=await request('/house',{district,house});if(n!==serial)return false;
  ctx={district,house,sourcePin:r.sourcePin,graphDigest:r.graphDigest,outside:r.outside,assets:new Map(),floorSerial:0};el.district.value=district;if(restore)select(el.house,[{value:house,label:house+' 原屋'}]);el.house.value=house;
  select(el.floor,r.floors.map(f=>({value:f,label:f+'层原屋候选'})));await floor(false);status('整屋旧址 '+r.oldWholeHouseKey+'；授权候选不等于正式入户。');return true;
 }
 function marker(){const m=cursor?.marker,show=!!m&&cursor.floor===Number(el.floor.value)&&!!el.svg.src;el.marker.hidden=!show;if(show){el.marker.style.left=m.x+'%';el.marker.style.top=m.y+'%';}}
 async function floor(showSvg=false){
  if(!ctx)return;const owner=ctx,n=++owner.floorSerial,f=Number(el.floor.value),cache=showSvg?owner.assets.get(f):null;el.svg.src='';el.marker.hidden=true;select(el.stop,[]);
  const r=await request('/floor',{...fields(),floor:f,showSvg,ifAssetDigest:cache?.assetDigest});if(ctx!==owner||n!==owner.floorSerial||Number(el.floor.value)!==f||r.floor!==f)return;
  select(el.stop,r.stops.map(s=>({value:s.selector,label:s.label})));
  if(showSvg){const svg=r.notModified&&cache?.assetDigest===r.assetDigest?cache.svg:r.svg;if(typeof svg!=='string')throw Error('rural-preview-digest-unverified');owner.assets.set(f,{svg,assetDigest:r.assetDigest});while(owner.assets.size>2)owner.assets.delete(owner.assets.keys().next().value);el.svg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);marker();}
 }
 function save(){try{storage?.setItem(STORAGE,JSON.stringify({revision,district:ctx.district,house:ctx.house,receipt:cursor.receipt}));}catch{}}
 async function show(s){cursor=s;save();status('候选 '+s.label+' · '+s.floor+'层 · 步 '+s.cursor+(s.complete?' · 完成':' · '+s.nextKind));if(s.floor>0&&Number(el.floor.value)!==s.floor){el.floor.value=String(s.floor);await floor(true);}marker();}
 async function go(target){if(!ctx||!target)throw Error('rural-target-required');const owner=ctx,prior=cursor?.receipt??null,r=await request('/route',{...fields(),target,receipt:prior});if(ctx===owner&&(cursor?.receipt??null)===prior)await show(r);}
 async function advance(){if(!ctx||!cursor)throw Error('rural-cursor-required');const owner=ctx,prior=cursor.receipt,r=await request('/advance',{...fields(),receipt:prior,expectedCursor:cursor.cursor});if(ctx===owner&&cursor?.receipt===prior)await show(r);}
 async function resume(){let old;try{old=JSON.parse(storage?.getItem(STORAGE)??'null');}catch{}if(!old)return false;try{if(old.revision!==revision||!await open(old.district,old.house,{restore:true}))throw Error('rural-source-changed');const r=await request('/resume',{...fields(),receipt:old.receipt});if(r.floor>0){el.floor.value=String(r.floor);await floor(true);}await show(r);return true;}catch(e){clear();status('候选恢复拒绝：'+e.message);return false;}}
 const bind=(node,event,fn)=>node.addEventListener(event,()=>Promise.resolve().then(fn).catch(e=>{if(e.status===403||e.status===409)clear();status('候选拒绝：'+e.message+'；未恢复正式位置。');}));
 bind(el.load,'click',load);bind(el.open,'click',()=>open());bind(el.floor,'change',()=>floor(false));bind(el.preview,'click',async()=>{await floor(true);status('仅原屋候选平面；未正式入户。');});bind(el.route,'click',()=>go(el.stop.value));bind(el.advance,'click',advance);bind(el.outside,'click',()=>go(ctx?.outside));
 return {load,open,floor,go,advance,resume,getState:()=>({ctx,cursor})};
}
if(typeof document!=='undefined')installRuralDemoUI(document).resume();
