// Standalone demo controls. Save only isolated signed candidate receipts;
// no player save key, actual position, role, lease or other state is used.
const BASE='/xl-map-02-c-demo',STORAGE='xl_map_02_c_isolated_candidate_cursor_v1';
export function installCandidateDemoUI(document,{fetchImpl=globalThis.fetch,storage=globalThis.sessionStorage}={}){
 const get=id=>document.getElementById(id);
 const revision=document.body.dataset.revision;
 const el=Object.fromEntries(['districtId','buildingSelect','loadBuildings','openCandidate','floorSelect','floorPreview','preview','roomSelect','startRoute','advanceRoute','returnOutside','status'].map(id=>[id,get(id)]));
 let ctx=null,cursor=null;
 const label=text=>{el.status.textContent=text};
 const opt=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;return o;};
 const select=(node,values)=>{node.replaceChildren(...values.map(v=>opt(v.value,v.label)));if(values.length)node.value=values[0].value;else node.value='';};
 const clear=()=>{cursor=null;try{storage?.removeItem(STORAGE)}catch{}};
 const save=()=>{try{if(cursor?.receipt)storage?.setItem(STORAGE,JSON.stringify({revision,district:ctx.district,building:ctx.building,receipt:cursor.receipt}));}catch{}};
 async function request(path,body=null){
  const response=await fetchImpl(BASE+path,body===null?{credentials:'same-origin'}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({revision,...body}),credentials:'same-origin'});
  const value=await response.json();if(!response.ok||!value.ok)throw Error(value.reason??'candidate-read-failed');return value;
 }
 function fields(){return {district:ctx.district,building:ctx.building,graphDigest:ctx.graphDigest,sourcePinDigest:ctx.sourcePinDigest};}
 async function floorDoors(showSvg=false){
  if(!ctx)return;
  const selected=Number(el.floorSelect.value),prior=el.roomSelect.value,owner=ctx,serial=++ctx.floorRequestSerial;
  select(el.roomSelect,[]);if(!showSvg)el.preview.src='';
  const r=await request('/floor',{...fields(),floor:selected,showSvg});
  if(ctx!==owner||ctx.floorRequestSerial!==serial||Number(el.floorSelect.value)!==selected||r.floor!==selected)return;
  select(el.roomSelect,r.doors.map(d=>({value:d.selector,label:d.roomNumber+'室门（候选）'})));if(r.doors.some(d=>d.selector===prior))el.roomSelect.value=prior;
  if(showSvg&&r.svg)el.preview.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(r.svg);
 }
 function showState(s){
  cursor=s;save();
  label('仅候选 · '+s.currentLabel+' · 层 '+s.candidateFloor+' · 步 '+s.cursor+(s.complete?' · 完成':' · 下一：'+s.nextKind));
 }
 async function loadBuildings(){
  clear();ctx=null;const district=el.districtId.value;
  const r=await request('/district?revision='+encodeURIComponent(revision)+'&district='+encodeURIComponent(district));
  select(el.buildingSelect,r.rows.filter(x=>x.candidateGraphAvailable).map(x=>({value:x.id,label:x.id+' · '+x.candidateFloorCount+'候选层'})));
  select(el.floorSelect,[]);select(el.roomSelect,[]);el.preview.src='';label('公开来源楼栋，仅列可用候选图，未列不代表不存在。');
 }
 async function openCandidate(district=el.districtId.value,building=el.buildingSelect.value,{restore=false}={}){
  if(!restore)clear();const r=await request('/candidate',{district,building});
  ctx={district,building,floors:r.floors,graphDigest:r.graphDigest,sourcePinDigest:r.sourcePinDigest,outside:r.originalOutsideSelector,floorRequestSerial:0};
  el.districtId.value=district;if(restore)select(el.buildingSelect,[{value:building,label:building+' · 已恢复候选'}]);el.buildingSelect.value=building;
  select(el.floorSelect,r.floors.map(f=>({value:String(f.floor),label:f.floor+'层候选'+(f.observedConflict?'（观察冲突）':'（权利/完整路网待核）')})));
  await floorDoors(false);label('隔离候选已打开；旧房号仅门点，不授予入室权。');
 }
 async function previewFloor(){
  if(!ctx)throw Error('candidate-required');
  await floorDoors(true);const f=ctx.floors.find(x=>x.floor===Number(el.floorSelect.value));label('仅候选几何预览，'+(f?.observedConflict?'存在原图观察冲突；':'未观察冲突不等于可建；')+'真实楼梯和正式权利仍未知。');
 }
 async function routeTo(to){
  if(!ctx||!to)throw Error('candidate-selector-required');
  const r=await request('/route',{...fields(),to,receipt:cursor?.receipt??null});showState(r);
 }
 async function advance(){
  if(!ctx||!cursor)throw Error('candidate-cursor-required');const r=await request('/advance',{...fields(),receipt:cursor.receipt,expectedCursor:cursor.cursor});showState(r);
 }
 async function resume(){
  let old;try{old=JSON.parse(storage?.getItem(STORAGE)??'null');}catch{clear();return false;}
  if(!old)return false;if(old.revision!==revision){clear();return false;}
  try{await openCandidate(old.district,old.building,{restore:true});const r=await request('/resume',{...fields(),receipt:old.receipt});showState(r);return true;}catch(e){clear();ctx=null;label('候选刷新恢复拒绝：'+e.message);return false;}
 }
 const bind=(node,event,fn)=>node.addEventListener(event,()=>Promise.resolve().then(fn).catch(e=>label('候选拒绝：'+e.message)));
 bind(el.loadBuildings,'click',loadBuildings);bind(el.openCandidate,'click',()=>openCandidate());bind(el.floorSelect,'change',()=>floorDoors(false));bind(el.floorPreview,'click',previewFloor);
 bind(el.startRoute,'click',()=>routeTo(el.roomSelect.value));bind(el.advanceRoute,'click',advance);bind(el.returnOutside,'click',()=>routeTo(ctx?.outside));
 return {loadBuildings,openCandidate,previewFloor,routeTo,advance,resume,getState:()=>({context:ctx,cursor})};
}
if(typeof document!=='undefined')installCandidateDemoUI(document).resume();
