// Standalone demo controls. Save only isolated signed candidate receipts;
// no player save key, actual position, role, lease or other state is used.
const BASE='/xl-map-02-c-demo',STORAGE='xl_map_02_c_isolated_candidate_cursor_v1',FURNITURE_STORAGE='xl_map_02_c_isolated_floor_furniture_v1';
export function installCandidateDemoUI(document,{fetchImpl=globalThis.fetch,storage=globalThis.sessionStorage}={}){
 const get=id=>document.getElementById(id);
 const revision=document.body.dataset.revision;
 const el=Object.fromEntries(['districtId','buildingSelect','loadBuildings','openCandidate','floorSelect','floorPreview','preview','doorOverlay','walkMarker','furnitureMarker','furnitureRect','furniturePlan','furnitureRevert','roomSelect','qualification','startRoute','advanceRoute','roomStart','roomAdvance','returnOutside','status'].map(id=>[id,get(id)]));
 let ctx=null,cursor=null,openSerial=0,shadow=null,editSerial=0;
 const label=text=>{el.status.textContent=text};
 const opt=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;return o;};
 const select=(node,values)=>{node.replaceChildren(...values.map(v=>opt(v.value,v.label)));if(values.length)node.value=values[0].value;else node.value='';};
 const clearShadow=()=>{shadow=null;el.furnitureMarker.hidden=true;};
 const clear=()=>{cursor=null;el.walkMarker.hidden=true;clearShadow();try{storage?.removeItem(STORAGE);storage?.removeItem(FURNITURE_STORAGE)}catch{}};
 const save=()=>{try{if(cursor?.receipt)storage?.setItem(STORAGE,JSON.stringify({revision,district:ctx.district,building:ctx.building,receipt:cursor.receipt,...(cursor.roomCursor?{roomCursor:true}:{})}));}catch{}};
 async function request(path,body=null){
  const response=await fetchImpl(BASE+path,body===null?{credentials:'same-origin'}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({revision,...body}),credentials:'same-origin'});
  const value=await response.json();if(!response.ok||!value.ok)throw Object.assign(Error(value.reason??'candidate-read-failed'),{status:response.status});return value;
 }
 function fields(){return {district:ctx.district,building:ctx.building,graphDigest:ctx.graphDigest,sourcePinDigest:ctx.sourcePinDigest};}
 async function floorDoors(showSvg=false){
  if(!ctx)return;
  const selected=Number(el.floorSelect.value),prior=el.roomSelect.value,owner=ctx,serial=++ctx.floorRequestSerial;
  select(el.roomSelect,[]);el.doorOverlay.replaceChildren();el.preview.src='';el.walkMarker.hidden=true;clearShadow();
  const cached=showSvg?owner.assets.get(selected):null;
  const r=await request('/floor',{...fields(),floor:selected,showSvg,ifAssetDigest:cached?.assetDigest});
  if(ctx!==owner||ctx.floorRequestSerial!==serial||Number(el.floorSelect.value)!==selected||r.floor!==selected)return;
  select(el.roomSelect,r.doors.map(d=>({value:d.selector,label:d.roomNumber+'室门（候选）'})));if(r.doors.some(d=>d.selector===prior))el.roomSelect.value=prior;
  if(showSvg){
   if(r.notModified&&cached?.assetDigest!==r.assetDigest)throw Error('candidate-preview-digest-unverified');
   const svg=r.notModified?cached?.svg:r.svg;
   if(typeof svg!=='string'||typeof r.assetDigest!=='string')throw Error('candidate-preview-unavailable');
   owner.assets.delete(selected);owner.assets.set(selected,{assetDigest:r.assetDigest,svg});while(owner.assets.size>2)owner.assets.delete(owner.assets.keys().next().value);
   el.preview.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
   const buttons=r.doors.map(d=>{const b=document.createElement('button');b.type='button';b.textContent=d.roomNumber;b.title='选择候选 '+d.roomNumber+'室门';b.style.left=d.marker.xPercent+'%';b.style.top=d.marker.yPercent+'%';b.addEventListener('click',()=>{if(ctx!==owner||Number(el.floorSelect.value)!==selected)return;clearShadow();el.roomSelect.value=d.selector;label('已选择候选 '+d.roomNumber+'室门，未进入。');});return b;});
   el.doorOverlay.replaceChildren(...buttons);marker();
  }
 }
 function marker(){const m=cursor?.candidateMarker,visible=!!m&&Number(el.floorSelect.value)===cursor.candidateFloor&&!!el.preview.src;el.walkMarker.hidden=!visible;if(visible){el.walkMarker.style.left=m.xPercent+'%';el.walkMarker.style.top=m.yPercent+'%';}}
 function showState(s){
  clearShadow();cursor=s;save();marker();
  label('仅候选 · '+s.currentLabel+' · 层 '+s.candidateFloor+' · 步 '+s.cursor+(s.complete?' · 完成':' · 下一：'+s.nextKind));
 }
 async function loadBuildings(){
  clear();ctx=null;const serial=++openSerial,district=el.districtId.value;
  const r=await request('/district?revision='+encodeURIComponent(revision)+'&district='+encodeURIComponent(district));if(serial!==openSerial)return;
  select(el.buildingSelect,r.rows.filter(x=>x.candidateGraphAvailable).map(x=>({value:x.id,label:x.id+' · '+x.candidateFloorCount+'候选层'})));
  select(el.floorSelect,[]);select(el.roomSelect,[]);el.preview.src='';el.doorOverlay.replaceChildren();label('公开来源楼栋，仅列可用候选图，未列不代表不存在。');
 }
 async function openCandidate(district=el.districtId.value,building=el.buildingSelect.value,{restore=false}={}){
  const serial=++openSerial;if(!restore){clear();ctx=null;}const r=await request('/candidate',{district,building});if(serial!==openSerial)return false;
  ctx={district,building,floors:r.floors,graphDigest:r.graphDigest,sourcePinDigest:r.sourcePinDigest,outside:r.originalOutsideSelector,floorRequestSerial:0,assets:new Map(),furnitureSessions:new Map()};
  el.districtId.value=district;if(restore)select(el.buildingSelect,[{value:building,label:building+' · 已恢复候选'}]);el.buildingSelect.value=building;
  select(el.floorSelect,r.floors.map(f=>({value:String(f.floor),label:f.floor+'层候选'+(f.observedConflict?'（观察冲突）':'（权利/完整路网待核）')})));
  await floorDoors(false);if(serial!==openSerial)return false;label('隔离候选已打开；旧房号仅门点，不授予入室权。');return true;
 }
 async function previewFloor(){
  if(!ctx)throw Error('candidate-required');
  const owner=ctx;await floorDoors(true);if(ctx!==owner)return;const f=ctx.floors.find(x=>x.floor===Number(el.floorSelect.value));label('仅候选几何预览，'+(f?.observedConflict?'存在原图观察冲突；':'未观察冲突不等于可建；')+'真实楼梯和正式权利仍未知。');
 }
 async function qualification(){
  if(!ctx||!el.roomSelect.value)throw Error('candidate-selector-required');
  const owner=ctx,selector=el.roomSelect.value,r=await request('/qualification',{...fields(),selector});if(ctx!==owner||el.roomSelect.value!==selector)return;
  const q=r.rentalQualification,labels={'own-native-lease-binding-verified':'已核自身原租约绑定','own-native-title-binding-verified':'已核自身原产权绑定','own-native-binding-not-selected-address':'自身原住房绑定不匹配所选门','own-native-binding-expired':'自身原租约已过期','legacy-address-binding-unverified':'旧地址记录待精确核验','owner-evidence-changed':'原住房权威快照已变化'};
  label((labels[q.status]??'原住房权威未核')+'；本候选仍不授予正式进入或租购权。');
 }
 async function routeTo(to){
  if(!ctx||!to)throw Error('candidate-selector-required');
  if(cursor?.roomCursor&&!cursor.complete)throw Error('candidate-room-exit-required');
  const owner=ctx,receipt=cursor?.receipt??null,r=await request('/route',{...fields(),to,receipt});if(ctx===owner&&(cursor?.receipt??null)===receipt)showState(r);
 }
 async function advance(){
  if(!ctx||!cursor||cursor.roomCursor)throw Error('candidate-cursor-required');const owner=ctx,receipt=cursor.receipt,r=await request('/advance',{...fields(),receipt,expectedCursor:cursor.cursor});if(ctx===owner&&cursor?.receipt===receipt)showState(r);
 }
 function saveFurniture(){
  try{storage?.setItem(FURNITURE_STORAGE,JSON.stringify({revision,district:ctx.district,building:ctx.building,sourcePinDigest:ctx.sourcePinDigest,sessions:[...ctx.furnitureSessions]}));}catch{}
 }
 function applyFurnitureView(r,restore=false){
  ctx.furnitureSessions.delete(r.floor);ctx.furnitureSessions.set(r.floor,{receipt:r.sessionReceipt,revision:r.revision});while(ctx.furnitureSessions.size>2)ctx.furnitureSessions.delete(ctx.furnitureSessions.keys().next().value);
  saveFurniture();clearShadow();if(r.marker){for(const key of ['left','top','width','height'])el.furnitureMarker.style[key]=r.marker[key]+'%';el.furnitureMarker.hidden=!el.preview.src;shadow={candidateId:r.selected?.candidateId};}
  if(restore)label('候选家具已恢复 · '+r.editedUnitCount+'室编辑 · 版本 '+r.revision+' · 非正式资产。');
 }
 async function furnitureEdit(operation){
  if(!ctx||!cursor?.complete||cursor.roomCursor)throw Error('candidate-room-door-required');
  const relative=el.furnitureRect.value.split(',').map(x=>Number(x.trim())),owner=ctx,receipt=cursor.receipt,selector=el.roomSelect.value,floor=Number(el.floorSelect.value);let session=ctx.furnitureSessions.get(floor);
  if(!session){const current=await request('/floor-furniture-read',{...fields(),floor,receipt,selector});if(ctx!==owner||cursor?.receipt!==receipt||el.roomSelect.value!==selector)return;applyFurnitureView(current);session=ctx.furnitureSessions.get(floor);}
  if(operation==='undo'&&!session)throw Error('candidate-furniture-shadow-required');
  const requestId=globalThis.crypto?.randomUUID?.()??'isolated-'+Date.now()+'-'+(++editSerial);let r;
  try{r=await request('/floor-furniture-edit',{...fields(),receipt,selector,floor,sessionReceipt:session?.receipt,expectedRevision:session?.revision??0,requestId,operation,...(operation==='set'?{relative}:{})});}
  catch(e){if(e.message!=='candidate-furniture-revision-changed')throw e;const current=await request('/floor-furniture-read',{...fields(),floor,receipt,selector,sessionReceipt:session?.receipt});if(ctx===owner&&cursor?.receipt===receipt&&el.roomSelect.value===selector){applyFurnitureView(current);label('另一候选编辑已更新，已重读 '+current.editedUnitCount+'室编辑 · 版本 '+current.revision+'，未自动提交；请重新核验。');}return;}
  if(ctx!==owner||cursor?.receipt!==receipt||el.roomSelect.value!==selector||ctx.furnitureSessions.get(floor)!==session)return;
  applyFurnitureView(r);label((operation==='set'?'候选家具可保原门和床/卫浴侧路径；':'候选家具已回退；')+' '+r.editedUnitCount+'室编辑 · 版本 '+r.revision+' · 真实消防未知，未写正式资产。');
 }
 async function restoreFurniture(){
  let prior;try{prior=JSON.parse(storage?.getItem(FURNITURE_STORAGE)??'null');}catch{}
  if(!prior||prior.revision!==revision||prior.district!==ctx.district||prior.building!==ctx.building||prior.sourcePinDigest!==ctx.sourcePinDigest){try{storage?.removeItem(FURNITURE_STORAGE)}catch{};return;}
  const owner=ctx;
  for(const [floor,v] of (Array.isArray(prior.sessions)?prior.sessions.slice(0,2):[])){
   if(!ctx.floors.some(f=>f.floor===floor))continue;
   const current=cursor?.complete&&!cursor.roomCursor&&cursor.candidateFloor===floor&&el.roomSelect.value;
   const r=await request('/floor-furniture-read',{...fields(),floor,sessionReceipt:v.receipt,...(current?{receipt:cursor.receipt,selector:el.roomSelect.value}:{})});
   if(ctx!==owner)return;applyFurnitureView(r,!!current);
  }
 }
 async function furniturePlan(){return furnitureEdit('set');}
 async function furnitureRevert(){return furnitureEdit('undo');}
 async function roomStart(){
  if(!ctx||!cursor?.complete||cursor.roomCursor)throw Error('candidate-room-door-required');
  const owner=ctx,receipt=cursor.receipt,r=await request('/room-start',{...fields(),receipt,selector:el.roomSelect.value});if(ctx===owner&&cursor?.receipt===receipt)showState(r);
 }
 async function roomAdvance(){
  if(!ctx||!cursor?.roomCursor||cursor.complete)throw Error('candidate-room-cursor-required');
  const owner=ctx,receipt=cursor.receipt,r=await request('/room-advance',{...fields(),receipt,expectedCursor:cursor.cursor});if(ctx===owner&&cursor?.receipt===receipt)showState(r);
 }
 async function resume(){
  let old;try{old=JSON.parse(storage?.getItem(STORAGE)??'null');}catch{clear();return false;}
  if(!old)return false;if(old.revision!==revision){clear();return false;}
  try{if(!await openCandidate(old.district,old.building,{restore:true}))return false;const owner=ctx,r=await request(old.roomCursor?'/room-resume':'/resume',{...fields(),receipt:old.receipt});if(ctx!==owner)return false;showState(r);if(r.roomCursor||r.complete&&r.currentLabel.endsWith('室门')){el.floorSelect.value=String(r.candidateFloor);await floorDoors(true);if(!r.roomCursor){const selected=[...el.roomSelect.children].find(o=>o.textContent.startsWith(r.currentLabel+'（'));if(selected)el.roomSelect.value=selected.value;}}await restoreFurniture();return true;}catch(e){clear();ctx=null;label('候选刷新恢复拒绝：'+e.message);return false;}
 }
 const bind=(node,event,fn)=>node.addEventListener(event,()=>{let pending;try{pending=fn();}catch(e){pending=Promise.reject(e);}const serial=openSerial;return Promise.resolve(pending).catch(e=>{if(serial!==openSerial)return;if(e.status===403||e.status===409){clear();ctx=null;openSerial++;el.preview.src='';el.doorOverlay.replaceChildren();select(el.roomSelect,[]);}label('候选拒绝：'+e.message+'；未恢复正式位置。');});});
 bind(el.loadBuildings,'click',loadBuildings);bind(el.openCandidate,'click',()=>openCandidate());bind(el.floorSelect,'change',()=>floorDoors(false));bind(el.roomSelect,'change',clearShadow);bind(el.floorPreview,'click',previewFloor);
 bind(el.qualification,'click',qualification);bind(el.startRoute,'click',()=>routeTo(el.roomSelect.value));bind(el.advanceRoute,'click',advance);bind(el.furniturePlan,'click',furniturePlan);bind(el.furnitureRevert,'click',furnitureRevert);bind(el.roomStart,'click',roomStart);bind(el.roomAdvance,'click',roomAdvance);bind(el.returnOutside,'click',()=>routeTo(ctx?.outside));
 return {loadBuildings,openCandidate,previewFloor,qualification,routeTo,advance,roomStart,roomAdvance,resume,getState:()=>({context:ctx,cursor})};
}
if(typeof document!=='undefined')installCandidateDemoUI(document).resume();
