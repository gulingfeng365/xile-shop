// Portable static preview: no server route, network calls, storage or writes.
import {pathToFileURL} from 'node:url';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildStreetscapeCandidate,reviewTreePointsAgainstB} from './xl-map-02-f-streetscape.mjs';
import {composeQinglanRead} from './xl-map-02-f-composition.mjs';
import {buildQinglanOverview} from './xl-map-02-f-overview.mjs';
import {buildStreetSegmentLayouts} from './xl-map-02-f-segments.mjs';
const encode=x=>JSON.stringify(x).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export function previewData({a=null,b=null}={}){
 const plan=buildQinglanPlan(),proof=composeQinglanRead({a,b}),street=reviewTreePointsAgainstB(buildStreetscapeCandidate(plan),proof),segments=buildStreetSegmentLayouts(plan);
 return {scope:'source-only-visual-candidate',sourceRevision:proof.sourceRevision,worldUnitsPerMetre:street.worldUnitsPerMetre,
  references:plan.references,overview:buildQinglanOverview(plan),coverage:{...proof.coverage,...street.coverage},
  formalPopulation:null,formalCapacity:null,activationEligible:false,
  districts:plan.rows.map(r=>({
   id:r.districtId,name:r.name,hub:r.hub,role:r.visualCandidate.role,rolePalette:r.visualCandidate.facadePalette,
   surfacePalette:r.visualCandidate.surfacePalette,planningPopulation:r.planningPopulation,
   originalBlocks:r.localNeighborhood.blocks,edges:r.localNeighborhood.edges,
   streetscape:street.rows.find(s=>s.districtId===r.districtId),streetSegments:segments.rows.find(s=>s.districtId===r.districtId),
   evidence:proof.rows.find(s=>s.districtId===r.districtId),
   settlementCoverage:{sampled:r.settlementCoverage.length,mapped:r.settlementCoverage.filter(s=>s.mapBinding==='exact-settlement-binding').length}
  }))};
}
export function renderQinglanInteractive(data=previewData()){
 if(data.scope!=='source-only-visual-candidate'||data.activationEligible!==false||data.districts.length!==6)throw Error('unexpected preview scope');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>青岚六区 · 原始几何与街景候选</title>
<style>
:root{color-scheme:light;--ink:#163437;--muted:#4d6664;--line:#ced9d1;--bg:#f6f5ed;--accent:#24635b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif}header,main{max-width:1400px;margin:auto;padding:18px 24px}
header{border-bottom:1px solid var(--line)}h1{margin:0;font-size:clamp(22px,4vw,34px)}h2{font-size:19px;margin:.4em 0}h3{font-size:15px;margin:.4em 0}.notice{background:#f5e5c4;border:1px solid #bda26c;padding:10px;border-radius:8px}.muted{color:var(--muted);font-size:13px}
.controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 0}select,button{font:inherit;padding:7px 10px;border:1px solid #8daca3;border-radius:6px;background:#fff;color:var(--ink)}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #c77821}
.controls label{display:flex;gap:5px;align-items:center} .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.panel{border:1px solid var(--line);border-radius:8px;padding:10px;background:white;min-width:0}
svg{display:block;width:100%;height:auto;background:#eae7dc;border:1px solid #c2c3b4}svg [tabindex]:focus{outline:none;stroke:#ffba24;stroke-width:12}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;padding:10px 0} .kpi div{padding:8px;background:#e6eee7;border-radius:6px} .kpi b{display:block;font-size:20px}
details{background:white;border:1px solid var(--line);border-radius:8px;padding:10px;margin:12px 0}summary{cursor:pointer;font-weight:600}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:6px;border-bottom:1px solid var(--line);text-align:left;overflow-wrap:anywhere}th{background:#edf2ed} .tablewrap{overflow:auto}#details{white-space:pre-wrap;font-size:13px;overflow-wrap:anywhere;background:#eff4ee;padding:10px;min-height:6em;} .legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px} .swatch{display:inline-block;width:12px;height:12px;margin-right:4px;vertical-align:middle;border:1px solid #666}.footer{font-size:12px;color:var(--muted)}@media(max-width:680px){header,main{padding:12px}.grid{grid-template-columns:1fr}.controls{gap:8px}.kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head><body><header><h1>青岚 · 六区街景研究</h1><p class="muted">同一原图街块对照 · 局部规划工具 · 只读 R850 源码</p><div class="notice">非正式施工、非官网地图。原始图以碰撞轮廓和道路中心线示意，候选图仅着色、现有步道铺装提案和需审查植树参考点；未改变道路、建筑、权利或容量。图中道路描边不是车道实宽。</div></header>
<main><div class="controls"><label for="district">行政区</label><select id="district"></select><label><input type="checkbox" id="doors" checked>门点</label><label><input type="checkbox" id="seams" checked>接缝</label><label><input type="checkbox" id="paint" checked>候选铺装</label><label><input type="checkbox" id="segments" checked>连续街段提案</label><label><input type="checkbox" id="trees" checked>树木参考</label><button id="reset" type="button">恢复默认图层</button></div>
<details open><summary>青岚全域：六区、聚居点与原规划交通和水系</summary><div class="controls"><label><input type="checkbox" id="overview-settlements" checked>436聚居中心</label><label><input type="checkbox" id="overview-routes" checked>规划交通</label><label><input type="checkbox" id="overview-water" checked>原水系</label></div><svg id="overview" role="group" aria-label="青岚六区原规划地理图"></svg><p class="legend"><span>■ 六区各候选空间角色</span><span>· 未核地图绑定的聚居中心</span><span>● 精确地图绑定中心</span><span>◆ 54个原街块位置（近观）</span><span>━ 河道</span><span>┄ 交通目录（非运营）</span></p><p class="muted">使用原设计坐标、行政边界、道路/河道目录；路径裁剪在原六区边界内。位置标记仅为符号，不按真实建筑尺寸绘制。选行政区可下方查看现有3×3街块。此图不是正式可通行全国地图。</p></details><h2 id="district-name"></h2><p id="district-meta" class="muted"></p><section class="kpi" id="kpi"></section>
<section class="grid"><article class="panel"><h3>原始几何（中性色示意）</h3><svg id="source" role="group" aria-label="原始地图几何"></svg></article><article class="panel"><h3>街景候选（同一几何）</h3><svg id="candidate" role="group" aria-label="候选街景"></svg></article></section>
<p class="legend"><span><i class="swatch" style="background:#b32124"></i>地图门点</span><span><i class="swatch" style="background:#075b6d"></i>局部道路接缝采样</span><span><i class="swatch" style="background:#2a9d8f"></i>铺装候选</span><span><i class="swatch" style="background:#d49b2f"></i>待审查植树点</span><span><i class="swatch" style="background:#486d47"></i>保留原树位</span></p>
<h3>选择门点或街块查看证据（同一原地图 ID）</h3><pre id="details" aria-live="polite"></pre>
<details open><summary>选定街段提案（原地1m视觉带，不占用步道）</summary><p id="segment-role"></p><div class="tablewrap"><table><thead><tr><th>原街块与轴</th><th>长度</th><th>原步道宽</th><th>仅原目录河道距离</th><th>批准边界</th></tr></thead><tbody id="segment-list"></tbody></table></div></details><details><summary>原始街道断面样本（米）</summary><div class="tablewrap"><table><thead><tr><th>街块</th><th>轴与采样位置</th><th>原连续道路宽度</th><th>两侧步道原宽度</th></tr></thead><tbody id="sections"></tbody></table></div></details>
<details><summary>变更范围、来源与未验证事项</summary><p>54街块、原地理与门点不变。铺装采样间隔1世界单位，不采信为实测连续测绘；植树点仍缺用地权利、地下管线和全路径复核。原门点的B道路边缘证据不等于跨道路或正式到场。A行政影子清单不等于正式分片激活。</p><p id="evidence"></p><p class="footer" id="reference"></p></details>
</main><script id="preview-data" type="application/json">${encode(data)}</script><script>
'use strict';
const data=JSON.parse(document.querySelector('#preview-data').textContent),$=id=>document.getElementById(id);
const ns='http://www.w3.org/2000/svg',M=data.worldUnitsPerMetre,labels={'old-centre-mixed-use':'老城混合街区','industry-and-logistics-town':'产业与生活服务','wetland-service-town':'湿地生态服务镇','modern-subcentre':'现代副中心','rural-service-town':'乡镇服务'};
function el(tag,attrs={},text){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;}
function html(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
for(const d of data.districts){const o=html('option',d.name+' · '+d.id);o.value=d.id;$('district').append(o);}
function selected(){return data.districts.find(d=>d.id===$('district').value);}
function summarize(d){const all=d.originalBlocks.flatMap(b=>b.geometry.lots),street=d.streetscape.blocks;return {'街块':d.originalBlocks.length,'地图门点':all.length,'局部几何接缝':d.edges.filter(e=>e.roadGeometryContinuous).length,'铺装候选':street.flatMap(b=>b.paintPatches).length,'待审查树点':street.flatMap(b=>b.treeProposals).length,'B路径暂缓树点':street.flatMap(b=>b.treeProposals).filter(p=>p.knownBPathStatus==='hold-known-path-proximity').length,'B局部门点证据':d.evidence.blocks.flatMap(b=>b.doors).filter(q=>q.status==='local-road-edge').length};}
function selectDoor(d,g,lot){const b=d.evidence.blocks.find(q=>q.blockKey===g.key),e=b?.doors.find(q=>q.id===lot.id);
 $('details').textContent=[lot.id,lot.name,'街块 '+g.key,'门点 '+lot.door.join(', '),'碰撞占地 '+(lot.collisionAreaM2??'未知')+' ㎡','朝向 '+(lot.facing??'未知'),'原层数 '+(lot.levels??'未知'),'原接近点 '+(lot.approachClear===true?'已取样无碰撞':lot.approachClear===false?'受阻':'未知'),'B: '+(e?.status??'unknown')+(e?.evidence?.reason?' / '+e.evidence.reason:''),'正式到场、产权、使用容量：未验证'].join('\\n');
}
function selectBlock(d,g){const b=d.streetscape.blocks.find(q=>q.blockKey===g.key),e=d.evidence.blocks.find(q=>q.blockKey===g.key);
 $('details').textContent=['街块 '+g.key,'原坐标 '+[g.x,g.y].join(', '),'几何摘要 '+b.geometryDigest,'地图门点 '+g.lots.length,'候选铺装 '+b.paintPatches.length,'待审查植树点 '+b.treeProposals.length+'（已知B路径附近暂缓 '+b.treeProposals.filter(p=>p.knownBPathStatus==='hold-known-path-proximity').length+'）','A影子索引 '+(e?.shadowIndexMatch===true?'取样匹配':'未知'),'保留原碰撞边界，扩建不具备资格'].join('\\n');
}
function actionable(node,fn,name){node.setAttribute('tabindex','0');node.setAttribute('role','button');node.setAttribute('aria-label',name);node.addEventListener('click',fn);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});}
function drawOverview(d){
 const svg=$('overview'),o=data.overview;if(!o)return;
 svg.replaceChildren();const [minX,minY,maxX,maxY]=o.boundsKm,pad=5;
 svg.setAttribute('viewBox',[minX-pad,minY-pad,maxX-minX+2*pad,maxY-minY+2*pad+12].join(' '));
 const path=parts=>parts.map(part=>part.map(ring=>'M'+ring.map(([x,y])=>x+','+y).join(' L')+' Z').join(' ')).join(' ');
 const defs=el('defs'),clip=el('clipPath',{id:'city-geography-clip'});for(const q of o.districts)clip.append(el('path',{d:path(q.boundaryParts),'fill-rule':'evenodd','clip-rule':'evenodd'}));defs.append(clip);svg.append(defs);
 for(const q of o.districts){
  const colors={'old-centre-mixed-use':'#b78c68','industry-and-logistics-town':'#b1c5c6','modern-subcentre':'#d0b37c','wetland-service-town':'#99b798','rural-service-town':'#cbc2a1'};
  const n=el('path',{d:path(q.boundaryParts),'fill-rule':'evenodd',fill:colors[q.role]??'#ddd',stroke:q.id===d.id?'#784b22':'#5b706a','stroke-width':q.id===d.id?.85:.35,'data-overview-district':q.id});
  actionable(n,()=>{$('district').value=q.id;render();},'选择 '+q.name);svg.append(n);
 }
 const geography=el('g',{'clip-path':'url(#city-geography-clip)','pointer-events':'none'});
 if($('overview-water').checked)for(const w of o.rivers)geography.append(el('polyline',{points:w.path.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#267c9b','stroke-width':.7,'data-water':w.id}));
 if($('overview-routes').checked)for(const r of o.routes){const color=/铁路|轨道/.test(r.mode)?'#725d8a':r.mode==='航空'?'#aaa':r.mode==='内河航运'?'#286978':'#99674b';const n=el('polyline',{points:r.path.map(p=>p.join(',')).join(' '),fill:'none',stroke:color,'stroke-width':.26,'stroke-dasharray':'1.4 .8','data-planned-route':r.id});geography.append(n);}
 if($('overview-settlements').checked)for(const q of o.districts)for(const s of q.settlements){
  const exact=s.mapBinding==='exact-settlement-binding';geography.append(el('circle',{cx:s.point[0],cy:s.point[1],r:exact?.6:.2,fill:exact?'#153d75':'#46584b','data-model-centre':s.id,'data-centre-binding':s.mapBinding}));
 }
 for(const q of o.districts){
  for(const b of q.blocks)geography.append(el('rect',{x:b.origin[0],y:b.origin[1],width:b.widthKm,height:b.heightKm,fill:'#193e65','data-overview-block':b.blockKey}));
  const [x,y]=q.hubPoint;geography.append(el('path',{d:'M'+x+','+(y-.9)+' L'+(x+.9)+','+y+' L'+x+','+(y+.9)+' L'+(x-.9)+','+y+' Z',fill:'#183d63','data-hub':q.id}));
 }
 svg.append(geography);
 for(const q of o.districts)svg.append(el('text',{x:q.center[0],y:q.center[1]-1,'font-size':2.5,fill:'#163437','text-anchor':'middle','pointer-events':'none'},q.name));
 svg.append(el('path',{d:'M '+minX+' '+(maxY+6)+' h 10',stroke:'#173437','stroke-width':.32}));svg.append(el('text',{x:minX,y:maxY+9,'font-size':2.4},'10 km'));
}
function draw(svg,d,candidate){
 candidate=candidate&&d.pinnedVisualLayer?.visible!==false;
 svg.replaceChildren();const minX=Math.min(...d.originalBlocks.map(b=>b.geometry.x)),minY=Math.min(...d.originalBlocks.map(b=>b.geometry.y)),maxX=Math.max(...d.originalBlocks.map(b=>b.geometry.x+840)),maxY=Math.max(...d.originalBlocks.map(b=>b.geometry.y+720));
 const x=a=>a-minX,y=a=>a-minY,points=a=>a.map(([u,v])=>x(u)+','+y(v)).join(' ');
 svg.setAttribute('viewBox','-25 -25 '+(maxX-minX+50)+' '+(maxY-minY+130));
 for(const {geometry:g} of d.originalBlocks){const street=d.streetscape.blocks.find(b=>b.blockKey===g.key),localX=u=>x(g.x+u),localY=v=>y(g.y+v);
  const block=el('rect',{x:x(g.x),y:y(g.y),width:840,height:720,fill:'#f0eddc',stroke:'#a5ab9b','stroke-width':2,'data-block':g.key});actionable(block,()=>selectBlock(d,g),'街块 '+g.key);svg.append(block);
  for(const line of [g.horizontal,g.centerline])svg.append(el('polyline',{points:points(line),fill:'none',stroke:candidate?d.surfacePalette:'#9b9e93','stroke-width':52,'pointer-events':'none'}));
  if(candidate&&$('paint').checked)for(const p of street.paintPatches){const [u,v,w,h]=p.localBounds;svg.append(el('rect',{x:localX(u),y:localY(v),width:w,height:h,fill:d.pavingColor??'#2a9d8f','data-paving':'true','pointer-events':'none'}));}
  if(candidate&&$('segments').checked)for(const seg of d.streetSegments.selected.filter(s=>s.blockKey===g.key)){const n=el('polygon',{points:seg.candidatePolygon.map(([u,v])=>localX(u)+','+localY(v)).join(' '),fill:d.streetSegments.palette,stroke:'#184b42','stroke-width':4,'data-proposed-segment':seg.blockKey});n.append(el('title',{},'原步道 '+seg.sourceFootwayMinM+'–'+seg.sourceFootwayMaxM+'m / 视觉带1m'));actionable(n,()=>{$('details').textContent=['街段 '+g.key,'候选长度 '+seg.lengthM+'m','原步道 '+seg.sourceFootwayMinM+'–'+seg.sourceFootwayMaxM+'m','1m纯视觉带，无新增实体、碰撞、权利或车行变化','原目录河道：'+(seg.nearestCatalogueRiver?.distanceKm??'未知')+'km（非实测岸线）','不拓宽，施工及用地待审批'].join('\\n');},'候选街段 '+g.key);svg.append(n);}
  for(const [i,[u,v,w,h]] of g.boxes.entries())svg.append(el('rect',{x:localX(u),y:localY(v),width:w,height:h,fill:candidate?d.rolePalette[i%3]:'#d1cbbb',stroke:'#666','stroke-width':2,'pointer-events':'none'}));
  if($('trees').checked){for(const p of street.existingTreeLocations)svg.append(el('circle',{cx:localX(p.localPoint[0]),cy:localY(p.localPoint[1]),r:10,fill:'#486d47','pointer-events':'none'}));
   if(candidate)for(const p of street.treeProposals){const n=el('rect',{x:localX(p.localPoint[0]-12),y:localY(p.localPoint[1]-12),width:24,height:24,stroke:'#ad7011',fill:'#d49b2f','stroke-width':3,'data-tree-review':'true'});n.append(el('title',{},'待审查植树点；非已植树 / '+p.knownBPathStatus));if(p.knownBPathStatus==='hold-known-path-proximity'){n.setAttribute('fill','none');n.setAttribute('stroke','#b32124');n.setAttribute('stroke-dasharray','5 4');}svg.append(n);}}
  if($('doors').checked)for(const lot of g.lots){const dot=el('circle',{cx:x(lot.door[0]),cy:y(lot.door[1]),r:15,fill:'#b32124',stroke:'white','stroke-width':3,'data-door':lot.id});dot.append(el('title',{},lot.name+' '+lot.id));actionable(dot,()=>selectDoor(d,g,lot),'门点 '+lot.id);svg.append(dot);}
 }
 if($('seams').checked)for(const e of d.edges.filter(e=>e.witness)){const [p,q]=e.witness;svg.append(el('circle',{cx:(x(p[0])+x(q[0]))/2,cy:(y(p[1])+y(q[1]))/2,r:12,fill:'#075b6d','data-seam':'true','pointer-events':'none'}));}
 const h=maxY-minY+50;svg.append(el('path',{d:'M 20 '+h+' h '+10*M,stroke:'#173437','stroke-width':6}));svg.append(el('text',{x:20,y:h+34,'font-size':32,fill:'#173437'},'10 米'));
}
function render(){
 const d=selected();drawOverview(d);$('district-name').textContent=d.name+' · '+(labels[d.role]??d.role);$('district-meta').textContent=d.id+' | 原规划人口 '+d.planningPopulation.toLocaleString('zh-CN')+'（非现有入住） | 聚居中心样本 '+d.settlementCoverage.sampled+'，精确绑定 '+d.settlementCoverage.mapped;
 $('kpi').replaceChildren();for(const [k,v] of Object.entries(summarize(d))){const n=html('div','');n.append(html('b',v),html('span',k));$('kpi').append(n);}
 draw($('source'),d,false);draw($('candidate'),d,true);selectBlock(d,d.originalBlocks[4].geometry);
 $('segment-role').textContent=d.streetSegments.principle+' / '+d.streetSegments.feature+'。河道为原规划目录距离，不证明临岸；原有运输路径与建筑保持，拓宽须单独批准。'+(d.pinnedVisualLayer?.visible===false?' 当前视觉层关闭。':'');
 $('segment-list').replaceChildren();for(const s of d.streetSegments.selected){const tr=html('tr','');for(const v of [s.blockKey+' / '+s.axis,s.lengthM+'m',s.sourceFootwayMinM+'–'+s.sourceFootwayMaxM+'m',s.nearestCatalogueRiver?s.nearestCatalogueRiver.distanceKm+'km':'未知','需权利审查，不拓宽'])tr.append(html('td',v));$('segment-list').append(tr);}
 $('sections').replaceChildren();for(const b of d.streetscape.blocks)for(const s of b.sections){const tr=html('tr','');for(const v of [b.blockKey,(s.axis==='horizontal'?'横':'纵')+' / '+s.sampleAlongWorldUnits,s.sampledContinuousRoadWidthM??'未知',(s.footwayWidthM.negative??'未知')+' / '+(s.footwayWidthM.positive??'未知')])tr.append(html('td',v));$('sections').append(tr);}
 $('evidence').textContent='A影子shard：'+(d.evidence.shardId??'未知')+'；导航修订：'+(d.evidence.navRevision??'未知')+'。B未取得局部边缘证据的门点：'+d.evidence.blocks.flatMap(b=>b.doors).filter(q=>q.status!=='local-road-edge').length+'；正式到场均未验证。'+(d.pinnedVisualLayer?' F视觉版本 '+d.pinnedVisualLayer.revision+' / '+d.pinnedVisualLayer.digest+'（'+(d.pinnedVisualLayer.visible?'候选可见':'关闭视觉层，原几何示意')+'）。':' 未绑定F视觉层版本。');
}
for(const id of ['district','doors','seams','paint','segments','trees','overview-settlements','overview-routes','overview-water'])$(id).addEventListener('change',render);
$('reset').addEventListener('click',()=>{for(const id of ['doors','seams','paint','segments','trees','overview-settlements','overview-routes','overview-water'])$(id).checked=true;render();});
$('reference').textContent='参考：南京市总体规划国务院批复（2024-09-18） '+data.references[0].url+'；仅抽象空间组织原则，不复制南京街道、比例或地名。源码基线：'+data.sourceRevision;
render();
</script></body></html>`;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const a=process.env.XL_MAP_A_MODULE?await import(process.env.XL_MAP_A_MODULE):null;
 const b=process.env.XL_MAP_B_MODULE?await import(process.env.XL_MAP_B_MODULE):null;
 console.log(renderQinglanInteractive(previewData({a,b})));
}
