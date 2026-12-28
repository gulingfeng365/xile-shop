// Isolated F candidate manager UI. It needs an explicit local handler;
// opening this HTML outside that handler cannot issue candidate operations.
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {createVisualLayerPackage} from './xl-map-02-f-visual-layer.mjs';
const encode=x=>JSON.stringify(x).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export function fDraftUIData({a,b}={}){
 const p=buildQinglanPlan(),v=createVisualLayerPackage({a,b});
 return {scope:'f-local-candidate-only',aPin:v.aPin,districts:p.rows.map(r=>({id:r.districtId,name:r.name,
  blocks:r.localNeighborhood.blocks.map(b=>b.geometry),objects:v.layers.find(l=>l.districtId===r.districtId).objects,
  segments:v.layers.find(l=>l.districtId===r.districtId).segments,sourceBlocks:v.layers.find(l=>l.districtId===r.districtId).sourceBlocks,sourceDigest:v.layers.find(l=>l.districtId===r.districtId).sourceDigest}))};
}
export function renderFVisualDraftUI(data){
 if(data?.scope!=='f-local-candidate-only'||data.districts?.length!==6)throw Error('local candidate UI data required');
 const publicIndex={scope:data.scope,aPin:data.aPin,districts:data.districts.map(d=>({id:d.id,name:d.name}))};
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';connect-src 'self';base-uri 'none';form-action 'none'">
<title>青岚候选视觉层管理</title><style>
*{box-sizing:border-box}body{margin:0;background:#f5f4eb;color:#263e37;font:15px/1.5 system-ui,sans-serif}main{max-width:1300px;margin:auto;padding:20px}h1{font-size:clamp(22px,4vw,34px)}.notice{padding:12px;background:#fff0c9;border:1px solid #b7a578;border-radius:7px}.controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}button,select,input{font:inherit;padding:6px;min-height:34px}input[type=color]{width:45px;padding:1px}input[type=password]{max-width:240px}.buttons button{background:#e3eee6;border:1px solid #8baba0;border-radius:4px}button:disabled{opacity:.5}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.panel{padding:10px;background:white;border:1px solid #bbc8bb;border-radius:8px}svg{display:block;width:100%;height:auto;background:#eee9dc}.status{min-height:2em;background:#edf2e8;border-radius:5px;padding:8px;overflow-wrap:anywhere}.pending{background:#f2e3b7;padding:8px;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}details{padding:9px;background:white;border:1px solid #bbc8bb;margin-top:10px}ul{padding-left:20px;overflow-wrap:anywhere}@media(max-width:650px){main{padding:12px}.grid{grid-template-columns:1fr}}
</style></head><body><main><h1>青岚候选视觉层管理</h1><p class="notice">仅本地影子候选。先预览、再生成实际A候选计划/验证，另行点击确认才暂存；没有发布、占位、施工或正式激活入口。不要输入正式账号密码。原建筑、车路、门与产权保持不变。</p>
<div class="controls"><label for="token">本地测试授权标记</label><input id="token" type="password" autocomplete="off"><button id="load" type="button">读取候选状态</button><label for="district">区</label><select id="district"></select></div>
<div id="status" class="status" role="status" aria-live="polite">等待本地授权读取。</div><div id="pins"></div>
<div class="controls"><span>立面配色</span><input aria-label="立面色一" id="facade0" type="color"><input aria-label="立面色二" id="facade1" type="color"><input aria-label="立面色三" id="facade2" type="color"><label>道路示意色<input id="surface" type="color"></label><label>视觉铺装<input id="paving" type="color"></label><label><input id="visible" type="checkbox" checked>显示候选视觉层</label></div>
<div class="controls buttons"><button id="prepare-style" disabled>生成配色计划并验证</button><button id="prepare-visibility" disabled>生成显隐计划并验证</button><button id="confirm" disabled>确认暂存已验证候选</button><button id="cancel" disabled>取消计划</button><button id="rollback" disabled>回退上一个本地候选引用</button><button id="handoff" disabled>读取本地恢复包与外部摘要</button></div>
<div id="pending" class="pending" aria-live="polite">无待确认计划。</div><details><summary>恢复包（不含授权标记；自行独立保管摘要）</summary><pre id="handoff-pin"></pre><textarea id="handoff-text" readonly rows="5" style="width:100%"></textarea></details>
<div class="controls"><label><input type="checkbox" id="original">左侧原图几何（不显示候选）</label><label><input type="checkbox" id="diff" checked>高亮视觉差异</label><label>放大 <input id="zoom" type="range" min="1" max="3" step=".25" value="1"></label><button id="fit" type="button">完整街区</button><span id="diff-summary"></span><span id="loaded-label"></span><span>每街块35×30米；缩放仅改变视口</span></div><div class="grid"><div class="panel"><h2>当前本地候选</h2><svg id="current" role="img" aria-label="当前候选"></svg></div><div class="panel"><h2>尚未暂存的新视觉预览</h2><svg id="draft" role="img" aria-label="计划预览"></svg></div></div>
<details><summary>物理候选拒绝与待核证据（不可操作）</summary><p id="physical"></p><ul id="rejected"></ul></details><p>候选回退仅恢复本地视觉引用；所有实际物理对象与正式资源不写入。</p></main>
<script id="draft-data" type="application/json">${encode(publicIndex)}</script><script>
'use strict';
const data=JSON.parse(document.getElementById('draft-data').textContent),$=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
let state=null,pending=null,busy=false,seq=0,loaded=null;const cache=new Map();
const nextId=()=> 'f-ui-'+Date.now().toString(36)+'-'+(++seq)+'-'+Math.random().toString(36).slice(2,8);
function el(tag,attrs={}){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
function text(tag,s){const e=document.createElement(tag);e.textContent=s;return e;}
for(const d of data.districts){const o=text('option',d.name+' '+d.id);o.value=d.id;$('district').append(o);}
function selected(){return state?.districts.find(d=>d.districtId===$('district').value);}
function geometry(){const s=selected();return loaded?.districtId===s?.districtId&&loaded?.reference===state?.reference?loaded.sourceGeometry:null;}
function clearGeometry(){loaded=null;$('current').replaceChildren();$('draft').replaceChildren();$('rejected').replaceChildren();$('loaded-label').textContent='未加载本区几何';}
const fields=['facade0','facade1','facade2','surface','paving','visible'];
const draftStyle=()=>({facadePalette:[$('facade0').value,$('facade1').value,$('facade2').value],surfacePalette:$('surface').value,pavingColor:$('paving').value});
function currentPin(){return {expectedReference:state.reference,expectedPackageDigest:state.packageDigest,expectedSnapshotDigest:state.snapshotDigest};}
function renderMap(svg,d,style,visible,rejected=[],diff={}){
 svg.replaceChildren();if(!d)return;
 const minX=Math.min(...d.blocks.map(g=>g.x)),minY=Math.min(...d.blocks.map(g=>g.y)),X=v=>v-minX,Y=v=>v-minY;
 const z=Math.max(1,Math.min(3,Number($('zoom').value)||1)),w=2520/z,h=2160/z;svg.setAttribute('viewBox',[(2520-w)/2,(2160-h)/2,w,h].join(' '));
 for(const g of d.blocks){
  svg.append(el('rect',{x:X(g.x),y:Y(g.y),width:840,height:720,fill:'#eee9db',stroke:'#a3a69c','data-block':g.key}));
  for(const line of [g.horizontal,g.centerline])svg.append(el('polyline',{points:line.map(([u,v])=>X(u)+','+Y(v)).join(' '),stroke:visible?style.surfacePalette:'#a7aaa1','stroke-width':52,fill:'none',...(diff.surface?{'data-changed-surface':'true','stroke-dasharray':'25 8'}:{})}));
  if(visible){for(const o of d.objects.filter(q=>q.blockKey===g.key&&q.kind==='paving-visual-only')){const [u,v,w,h]=o.localBounds;svg.append(el('rect',{x:X(g.x+u),y:Y(g.y+v),width:w,height:h,fill:style.pavingColor,'data-visual':o.id,...(diff.paving?{'data-changed-visual':'true',stroke:'#a56713','stroke-width':5}:{})}));}
   for(const s of d.segments.filter(q=>q.blockKey===g.key))svg.append(el('polygon',{points:s.candidatePolygon.map(([u,v])=>X(g.x+u)+','+Y(g.y+v)).join(' '),fill:style.pavingColor,stroke:diff.paving?'#a56713':'#315c53','stroke-width':diff.paving?6:3,'data-visual':s.id,...(diff.paving?{'data-changed-visual':'true'}:{})}));
   for(const o of d.objects.filter(q=>q.blockKey===g.key&&q.kind==='tree-review-point-not-planted')){const isRejected=rejected.some(r=>r.candidateSlotId===o.id&&r.alternativeKind==='tree-square');const n=el('rect',{x:X(g.x+o.localPoint[0]-12),y:Y(g.y+o.localPoint[1]-12),width:24,height:24,fill:'none',stroke:isRejected?'#b32124':'#a06e26','stroke-dasharray':'6 4','stroke-width':5,'data-visual':o.id,'data-review-only':'true',...(isRejected?{'data-rejected-physical':'true'}:{})});const title=el('title');title.textContent=isRejected?'假设实体已拒；仅审查符号，未安放':'需审核的候选符号，未安放';n.append(title);svg.append(n);}}
  for(const [i,[u,v,w,h]] of g.boxes.entries())svg.append(el('rect',{x:X(g.x+u),y:Y(g.y+v),width:w,height:h,fill:visible?style.facadePalette[i%3]:'#c9c1ad',stroke:diff.facade?.includes(i%3)?'#b77b1d':'#777','stroke-width':diff.facade?.includes(i%3)?8:3,...(diff.facade?.includes(i%3)?{'data-changed-facade':'true'}:{})}));
  for(const lot of g.lots)svg.append(el('circle',{cx:X(lot.door[0]),cy:Y(lot.door[1]),r:12,fill:'#ad2924','data-door':lot.id}));
 }
}
function draw(){
 const s=selected(),g=geometry();if(!s||!g){clearGeometry();return;}
 const d=draftStyle(),visible=$('visible').checked,visibilityChanged=visible!==s.visible;
 const changed={facade:d.facadePalette.map((c,i)=>c!==s.style.facadePalette[i]?i:null).filter(i=>i!==null),surface:d.surfacePalette!==s.style.surfacePalette,paving:d.pavingColor!==s.style.pavingColor};
 const marks=$('diff').checked?{...changed,paving:changed.paving||visibilityChanged,surface:changed.surface||visibilityChanged,facade:visibilityChanged?[0,1,2]:changed.facade}:{};
 const rejected=loaded.rejectedPhysical;
 renderMap($('current'),g,s.style,s.visible&&!$('original').checked,rejected,visibilityChanged?marks:{});
 renderMap($('draft'),g,d,visible,rejected,marks);
 $('diff-summary').textContent=visibilityChanged?'显隐变化 '+(g.objects.length+g.segments.length)+'个视觉候选，原几何不变':
  '配色变化：立面 '+changed.facade.length+'组，路面 '+(changed.surface?'是':'否')+'，铺装 '+(changed.paving?'是':'否')+'。原几何不变。';
}

function controls(){
 const s=selected(),locked=busy||!!pending;
 for(const id of fields)$(id).disabled=locked||!s||!geometry();
 $('district').disabled=locked;
 $('prepare-style').disabled=locked||!s||!geometry()||!s.visible;$('prepare-visibility').disabled=locked||!s||!geometry();
 $('confirm').disabled=busy||!pending;$('cancel').disabled=busy||!pending;$('rollback').disabled=locked||!state?.parentReference;
 $('load').disabled=busy;$('handoff').disabled=busy||!state?.durableJournal;
}
function sync(){
 const s=selected();if(!s){controls();return;}
 s.style.facadePalette.forEach((c,i)=>$('facade'+i).value=c);$('surface').value=s.style.surfacePalette;$('paving').value=s.style.pavingColor;$('visible').checked=s.visible;
 $('pins').textContent='候选修订 '+s.revision+' | 当前视觉 '+s.visualCount+' | 固定物理 '+state.physicalObjectCount+' | 层 '+s.layerDigest.slice(0,12)+' | 本地引用 '+state.reference.slice(0,12);
 $('physical').textContent='几何样本通过的长凳替代 '+s.geometryOnlyBenchCount+'；拒绝/未验证 '+s.rejectedPhysicalCount+'；正式安放 0。';
 const list=$('rejected');list.replaceChildren();if(geometry())for(const p of loaded.rejectedPhysical)list.append(text('li',p.candidateSlotId+' / '+p.alternativeKind+' / '+p.reasons.join('；')));
 draw();controls();
}
function loadProposal(){if(!pending)return;$('district').value=pending.districtId;sync();pending.proposedStyle.facadePalette.forEach((c,i)=>$('facade'+i).value=c);$('surface').value=pending.proposedStyle.surfacePalette;$('paving').value=pending.proposedStyle.pavingColor;$('visible').checked=pending.proposedVisible;draw();}
function pendingView(){ $('pending').textContent=pending?'A候选已计划/验证：'+pending.districtId+'，'+pending.operation+'，'+pending.changedObjects+'个对象，未暂存。Plan '+pending.planId.slice(0,12)+'。请另行确认。':'无待确认计划。';controls(); }
async function request(path,cmd){
 if(!$('token').value)throw Error('请提供本地测试授权标记');
 const headers={authorization:'Bearer '+$('token').value};let options={headers};
 if(cmd){options={method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(cmd)};}
 const response=await fetch(path,options);const result=await response.json();if(!response.ok){const e=Error(result.error??'候选请求失败');e.status=response.status;throw e;}return result;
}
async function loadGeometry(){
 const s=selected();clearGeometry();if(!s)return;
 const q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest});
 const path='/f-draft/geometry?'+q,old=cache.get(path);
 const headers={authorization:'Bearer '+$('token').value,...(old?.etag?{'if-none-match':old.etag}:{})};
 try{
  const res=await fetch(path,{headers});let result;
  if(res.status===304){if(!old)throw Error('缺少匹配缓存');result=old.result;}
  else{result=await res.json();if(!res.ok)throw Error(result.error??'分区读取失败');}
  if(result.districtId!==s.districtId||result.reference!==state.reference||result.layerDigest!==s.layerDigest||result.activationEligible!==false)
    throw Error('分区版本不符');
  loaded=result;cache.set(path,{etag:res.headers.get('etag')??old?.etag,result});
  while(cache.size>6)cache.delete(cache.keys().next().value);
  $('loaded-label').textContent='当前仅加载 '+s.districtId+' 九街块；'+(res.status===304?'本页条件缓存命中':'授权冷读取');
 }catch(e){cache.clear();clearGeometry();throw e;}
}
async function work(fn){
 if(busy)return;busy=true;controls();
 try{await fn();$('status').textContent='本地候选操作完成。无正式写入或发布。';}
 catch(error){$('status').textContent='未完成：'+error.message;}
 finally{busy=false;controls();}
}
$('load').addEventListener('click',()=>work(async()=>{try{state=await request('/f-draft/state');}catch(e){state=null;pending=null;cache.clear();clearGeometry();throw e;}pending=state.pendingProposal??null;if(pending)$('district').value=pending.districtId;await loadGeometry();sync();loadProposal();pendingView();}));
$('district').addEventListener('change',()=>work(async()=>{await loadGeometry();sync();}));for(const id of fields)$(id).addEventListener('input',draw);
for(const id of ['original','diff','zoom'])$(id).addEventListener('input',draw);$('fit').addEventListener('click',()=>{$('zoom').value='1';draw();});$('token').addEventListener('input',()=>{cache.clear();clearGeometry();state=null;pending=null;controls();});
async function prepare(kind){
 const s=selected();if(!s||pending)return;
 const payload={kind,requestId:nextId(),districtId:s.districtId,...currentPin(),expectedLayerDigest:s.layerDigest,
  ...(kind==='style'?{style:draftStyle()}:{visible:$('visible').checked})};
 const result=await request('/f-draft/candidate',payload);
 if(result.proposal){pending=result.proposal;state=result.state;pendingView();}
 else{state=result;await loadGeometry();sync();}
}
$('prepare-style').addEventListener('click',()=>work(()=>prepare('style')));
$('prepare-visibility').addEventListener('click',()=>work(()=>prepare('visibility')));
$('confirm').addEventListener('click',()=>work(async()=>{
 if(!pending)return;state=await request('/f-draft/candidate',{kind:'confirm',requestId:nextId(),...currentPin(),proposalId:pending.proposalId,expectedPlanId:pending.planId,expectedValidationDigest:pending.validationDigest});pending=null;await loadGeometry();sync();pendingView();
}));
$('cancel').addEventListener('click',()=>work(async()=>{
 if(!pending)return;state=await request('/f-draft/candidate',{kind:'cancel',requestId:nextId(),...currentPin(),proposalId:pending.proposalId});pending=null;await loadGeometry();sync();pendingView();
}));
$('rollback').addEventListener('click',()=>work(async()=>{
 if(!state?.parentReference)return;state=await request('/f-draft/candidate',{kind:'rollback',requestId:nextId(),...currentPin(),rollbackReference:state.parentReference});await loadGeometry();sync();pendingView();
}));
$('handoff').addEventListener('click',()=>work(async()=>{const h=await request('/f-draft/handoff'+(pending?'?proposalId='+encodeURIComponent(pending.proposalId):''));$('handoff-pin').textContent=h.handoffDigest;$('handoff-text').value=JSON.stringify(h,null,2);}));
controls();
</script></body></html>`;
}
