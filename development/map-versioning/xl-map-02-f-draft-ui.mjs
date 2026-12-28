// Isolated F candidate manager UI. It needs an explicit local handler;
// opening this HTML outside that handler cannot issue candidate operations.
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {createVisualLayerPackage} from './xl-map-02-f-visual-layer.mjs';
import {createHash} from 'node:crypto';
import {buildQinglanOverview} from './xl-map-02-f-overview.mjs';
const encode=x=>JSON.stringify(x).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const samePin=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function fDraftUIData({a,b,publicSceneReview=null}={}){
 const p=buildQinglanPlan(),v=createVisualLayerPackage({a,b}),o=buildQinglanOverview(p);
 if(publicSceneReview&&!samePin(publicSceneReview.aPin,v.aPin))throw Error('scene source pin mismatch');
 const navigator={scope:'public-design-centres-not-physical-objects',frame:o.frame,boundsKm:o.boundsKm,sourceDigests:o.sourceDigests,pixelsPerKm:p.units.worldUnitsPerMetre*1000,
  districts:o.districts.map(d=>({id:d.id,name:d.name,role:d.role,boundaryParts:d.boundaryParts,hubPoint:d.hubPoint,settlements:d.settlements.map(s=>{const source=p.rows.find(r=>r.districtId===d.id).settlementCoverage.find(x=>x.settlementId===s.id);return {id:s.id,kind:s.kind,name:s.name,point:s.point,mapBinding:s.mapBinding,coordinateDistrictMatch:s.districtSampleMatch,localBlockKey:s.mapBinding==='exact-settlement-binding'&&s.districtSampleMatch&&d.blocks.some(b=>b.blockKey===source.blockKey)?source.blockKey:null};})})),
  rivers:o.rivers,routes:o.routes};
 return {scope:'f-local-candidate-only',aPin:v.aPin,navigator,districts:p.rows.map(r=>({id:r.districtId,name:r.name,
  blocks:publicSceneReview?.rows.find(q=>q.districtId===r.districtId)?.geometryBlocks??r.localNeighborhood.blocks.map(b=>b.geometry),objects:v.layers.find(l=>l.districtId===r.districtId).objects,
  segments:v.layers.find(l=>l.districtId===r.districtId).segments,sourceBlocks:v.layers.find(l=>l.districtId===r.districtId).sourceBlocks,sourceDigest:v.layers.find(l=>l.districtId===r.districtId).sourceDigest}))};
}
export function renderFVisualDraftUI(data,{initialDistrict=null,initialScene=null}={}){
 if(data?.scope!=='f-local-candidate-only'||data.districts?.length!==6)throw Error('local candidate UI data required');
 const publicIndex={scope:data.scope,aPin:data.aPin,navigatorDigest:data.navigator?createHash('sha256').update(JSON.stringify(data.navigator)).digest('hex'):null,districts:data.districts.map(d=>({id:d.id,name:d.name})),initialDistrict,initialScene};
 return `<!doctype html><html lang="zh-CN" data-nation="63"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline' 'self';img-src data:;connect-src 'self';base-uri 'none';form-action 'none'">
<title>青岚候选视觉层管理</title><style>
*{box-sizing:border-box}body{margin:0;background:#f5f4eb;color:#263e37;font:15px/1.5 system-ui,sans-serif}main{max-width:1300px;margin:auto;padding:20px}h1{font-size:clamp(22px,4vw,34px)}.notice{padding:12px;background:#fff0c9;border:1px solid #b7a578;border-radius:7px}.controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}button,select,input{max-width:100%;min-width:0;font:inherit;padding:6px;min-height:34px}input[type=color]{width:45px;padding:1px}input[type=password]{max-width:240px}.buttons button{background:#e3eee6;border:1px solid #8baba0;border-radius:4px}button:disabled{opacity:.5}.grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}.panel{min-width:0;padding:10px;background:white;border:1px solid #bbc8bb;border-radius:8px}svg{display:block;width:100%;height:auto;background:#eee9dc}.panel canvas{display:block;width:100%;height:auto;background:#d8e5d4}.panel img{display:block;width:100%;height:auto}[hidden]{display:none!important}.status{min-height:2em;background:#edf2e8;border-radius:5px;padding:8px;overflow-wrap:anywhere}.pending{background:#f2e3b7;padding:8px;overflow-wrap:anywhere}pre{min-width:0;max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}details{padding:9px;background:white;border:1px solid #bbc8bb;margin-top:10px}ul{padding-left:20px;overflow-wrap:anywhere}@media(max-width:650px){main{padding:12px}.grid{grid-template-columns:minmax(0,1fr)}#scene-node,#scene-route,#architecture-object,#architecture-option,#architecture-floor,#frontage-building,#frontage-section,#frontage-group{width:100%}#pins,#loaded-label,#diff-summary{overflow-wrap:anywhere;max-width:100%}}
.local-coverage-scroll{max-width:100%;overflow-x:auto}.local-coverage-scroll table{border-collapse:collapse;width:100%;font-size:13px;table-layout:fixed}.local-coverage-scroll th,.local-coverage-scroll td{padding:6px;border:1px solid #c7cdc2;text-align:right;overflow-wrap:anywhere}.local-coverage-scroll th:first-child,.local-coverage-scroll td:first-child{text-align:left}.local-coverage-scroll th{background:#e0e8dc}.local-coverage-scroll tr[data-coverage-changed="true"]{background:#fff0c9}.local-coverage-scroll caption{text-align:left;font-weight:600;padding:4px 0}.local-coverage-matches{display:grid;gap:4px}@media(max-width:500px){.local-coverage-scroll table{font-size:11px}.local-coverage-scroll th,.local-coverage-scroll td{padding:3px}}
</style></head><body><main><h1>青岚候选视觉层管理</h1><p class="notice">仅本地影子候选。先预览、再生成实际A候选计划/验证，另行点击确认才暂存；没有发布、占位、施工或正式激活入口。不要输入正式账号密码。原建筑、车路、门与产权保持不变。</p>
<div class="controls"><label for="token">本地测试授权标记</label><input id="token" type="password" autocomplete="off"><button id="load" type="button">读取候选状态</button><label for="district">区</label><select id="district"></select></div>
<div id="status" class="status" role="status" aria-live="polite">等待本地授权读取。</div><div id="pins"></div>
<div class="controls"><span>立面配色</span><input aria-label="立面色一" id="facade0" type="color"><input aria-label="立面色二" id="facade1" type="color"><input aria-label="立面色三" id="facade2" type="color"><label>道路示意色<input id="surface" type="color"></label><label>视觉铺装<input id="paving" type="color"></label><label><input id="visible" type="checkbox" checked>显示候选视觉层</label></div>
<div class="controls buttons"><button id="prepare-style" disabled>生成配色计划并验证</button><button id="prepare-visibility" disabled>生成显隐计划并验证</button><button id="confirm" disabled>确认暂存已验证候选</button><button id="cancel" disabled>取消计划</button><button id="rollback" disabled>回退上一个本地候选引用</button><button id="handoff" disabled>读取本地恢复包与外部摘要</button><button id="review-pack" disabled>读取六区规划评审包（只读）</button><button id="review-source-visual" disabled>合并六区原景证据（只读）</button><button id="review-source-export" disabled>导出原景HTML（实际截图）</button><button id="review-withdraw" disabled>撤回本页评审包</button></div>
<details id="planning-review-panel"><summary>六区规划评审包与原A发布前置缺口（不签核、不发布）</summary><pre id="review-summary"></pre><textarea id="review-json" readonly rows="7" style="width:100%"></textarea></details><div id="pending" class="pending" aria-live="polite">无待确认计划。</div><details><summary>恢复包（不含授权标记；自行独立保管摘要）</summary><pre id="handoff-pin"></pre><textarea id="handoff-text" readonly rows="5" style="width:100%"></textarea></details>
<div class="controls"><label><input type="checkbox" id="original">左侧原图几何（不显示候选）</label><label><input type="checkbox" id="diff" checked>高亮视觉差异</label><label>放大 <input id="zoom" type="range" min="1" max="3" step=".25" value="1"></label><button id="fit" type="button">完整街区</button><span id="diff-summary"></span><span id="loaded-label"></span><span>每街块35×30米；缩放仅改变视口</span></div><div class="grid"><div class="panel"><h2>当前本地候选</h2><svg id="current" role="img" aria-label="当前候选"></svg></div><div class="panel"><h2>尚未暂存的新视觉预览</h2><svg id="draft" role="img" aria-label="计划预览"></svg></div></div>
<section id="scene-read"><h2>原图公共空间与服务节点（只读）</h2><div class="controls"><label><input type="checkbox" id="scene-overlay" checked>显示开放地面审查矩形与静态路径</label><label for="scene-node">候选节点</label><select id="scene-node"></select><label for="scene-route">静态情景</label><select id="scene-route"></select></div><pre id="scene-route-details"></pre><h3>静态多方案比较（不改变原图）</h3><label for="scene-plan">区级预案</label><select id="scene-plan"></select><pre id="scene-plan-details"></pre><h3>同区E规划容量对照（只读、非节点实际服务）</h3><pre id="scene-capacity"></pre><pre id="scene-details"></pre><section id="frontage-review"><h2>青岚沿街立面与原街道断面（可见视觉方案）</h2><p>参照既有F南京空间组织原则（非南京实景复制）。使用原游戏楼栋渲染轮廓、层数、门向和实际原路面样本；彩绘分格不改变门洞、屋高、建筑、通行或权利。不是实测真实楼高。</p><div class="controls"><button id="frontage-load" disabled>读取本区原立面与断面</button><label for="frontage-building">源沿街楼栋</label><select id="frontage-building"></select><label for="frontage-section">原街段断面</label><select id="frontage-section"></select></div><pre id="frontage-details"></pre><div class="grid"><div class="panel"><h3>原源模型轮廓</h3><svg id="frontage-original" role="img" aria-label="原楼栋立面"></svg></div><div class="panel"><h3>候选沿街配色与分格</h3><svg id="frontage-candidate" role="img" aria-label="纯视觉楼栋立面候选"></svg></div></div><h3>同一原街侧的楼栋序列（统一米尺，保留原间距）</h3><label for="frontage-group">同街侧实际楼栋</label><select id="frontage-group"></select><p id="frontage-group-details"></p><div class="grid"><div class="panel"><h3>原街景投影</h3><svg id="frontage-group-original" role="img" aria-label="原街侧连续楼栋投影"></svg></div><div class="panel"><h3>候选街景投影</h3><svg id="frontage-group-candidate" role="img" aria-label="候选同街侧楼栋投影"></svg></div></div><h3>青岚原规划地理到原游戏街块（只读定位）</h3><p>公共原地理目录和行政边界；436中心仅5个原精确绑定。未绑定中心不得推测原建筑或加载不存在的几何。点区或已核中心选择区，实际九原街块仅在当前授权读取后出现。</p><button id="engine-navigator-load" type="button">读取青岚公共规划概览</button><svg id="engine-city-overview" role="group" aria-label="公共青岚原规划地理"></svg><p id="engine-location-details" aria-live="polite"></p><svg id="engine-local-overview" role="group" aria-label="当前授权原九街块定位"></svg><h3>原游戏绘制器对照（隔离街景，不是正式游戏入口）</h3><p>同一原世界坐标、原相机、原blockArt和streetscape；仅既有地面审查纹理与原引擎支持的立面彩色纹理变化。树位为虚线审查框，不是栽植；未落位楼栋不渲染。原备选审查模式只画已核原地采样点、B原门缘、原开放小矩形及静态原门路径，以及通过当前B原owner逐点核验的青绿色目标点短路径以及紫色独立原足道子段（不连接、非全街段通行），完全独立于A候选；虚线/点符号不代表新道路、可施工占位或权利。</p><div class="controls"><label for="engine-mode">原引擎显示来源</label><select id="engine-mode"><option value="preview">尚未暂存的视觉控制预览</option><option value="stage">实际A当前durable候选快照</option><option value="survey">原备选地面只读审查（未暂存）</option><option value="frontage-pattern">原前脸线形与门向（未暂存）</option></select><label><input id="engine-pattern-visible" type="checkbox" checked>显示线形与原门方向图形</label><label><input id="engine-review-visible" type="checkbox" checked>显示原审查符号</label><label><input id="engine-microspace-design" type="checkbox">原15㎡微空间分格配色（未暂存）</label><label><input id="engine-microspace-focus" type="checkbox">近看当前实际原微空间（无样本则原街块中心）</label><label for="engine-block">原九街块</label><select id="engine-block"></select><label for="engine-angle">原相机方向</label><select id="engine-angle"><option value="45">45°</option><option value="90">90°</option><option value="135">135°</option></select><label for="engine-scale">原相机缩放</label><select id="engine-scale"><option value=".28">远景</option><option value=".45">街区</option><option value=".63" selected>沿街</option><option value=".9">近景</option></select><button id="engine-load" disabled>重核并绘制原游戏场景</button></div><p>原微空间配色仅在已有真实15㎡原地面审查矩形内画0.5m色格，沿原静态门路径1.2m视觉留白（非真实可用净宽、材质或容量证据）；不新增构筑、家具或新道路。关闭配色恢复简单原审查符号，关闭原审查符号显示纯原场景。</p><p>原前脸线形模式按原建筑用途、门朝向、原引擎可绘前脸及原宽度审查六区差异化细缝/竖肋/折线和原门方向图形（非交通导向、无新门牌）。产业规划区不等于实际厂房，未核原前脸或地面净样本保持未知。门向示意图只显示当前原块实际门与用途，箭头不是通行路线或实际地面标识。仅原上部墙像素，不画新楼层门窗，未暂存。</p><p>实际A候选模式每次独立重核当前原A快照和本区原视觉稳定ID；未暂存或仅其它区暂存时只展示原场景，不把原F预索引当成本区durable暂存。回退只影响本地候选引用。</p><p id="engine-source-scale" aria-live="polite"></p><svg id="engine-frontage-direction-map" role="img" aria-label="当前原块的原门方向与原功能示意（非路线）"></svg><pre id="engine-stage-details"></pre><pre id="engine-details"></pre><div class="grid"><div class="panel"><h3>原游戏画面</h3><div id="engine-source"></div></div><div class="panel"><h3>候选原引擎画面</h3><div id="engine-candidate"></div></div></div><h3>同一原街段的断面，路宽不变</h3><svg id="frontage-section-svg" role="img" aria-label="原街道断面"></svg><h3>南京街巷实际公开案例与青岚原样本尺度</h3><p>南京报道的街巷宽幅不等于原游戏车路、步道净宽或法定红线；实际小商业楼层不等于这里的真实楼层。仅并列数值，未核则未知，不移植真实地名、道路组织、物理容量或权利。以下按所选择原断面、原楼、原开放地面分别比较。</p><div class="grid"><div class="panel"><h3>街幅案例与原已核组成宽（m）</h3><svg id="reference-road" aria-label="原道路和步道组成宽与参考报道街幅"></svg></div><div class="panel"><h3>原游戏楼层模型与报道小商业（层）</h3><svg id="reference-building" aria-label="原楼层模型与南京报道层数"></svg></div><div class="panel"><h3>原地面样本与微空间案例（㎡）</h3><svg id="reference-space" aria-label="原开放地面与报道微空间"></svg></div></div><pre id="reference-details"></pre><ul id="reference-sources"></ul><h3>现有其它原街段与开放地面备选（只读、未暂存）</h3><p>原54块逐原道路轴按1m取样，仅宽度数值和现有B当地门缘证据；原全街幅/运营仍未知。实际10–15㎡原地面候选必须原碰撞、原水树、门、原B边缘和A行政位置通过源查询。即便源样本通过亦未获用地权限、不能占位或stage。</p><button id="alternatives-load" disabled>核当前9原街块的其它断面与微空间</button><svg id="alternatives-map" role="group" aria-label="当前区原道路样点和开放地面备选"></svg><pre id="alternatives-details"></pre><pre id="alternatives-summary"></pre><section id="waterfront-review"><h3>青岚滨水与对岸连接（仅原证据）</h3><p>原地理目录河道与原游戏实际水/桥模型不能混同。沿目录100m点及原聚居邻格核原水体标记、行政区、原碰撞。棕虚线仅目录方向，不画水或岸线；原水及两岸交通未证不得生成桥、公园或通路。</p><div class="controls"><button id="waterfront-load" disabled>核本区原滨水源</button><label for="waterfront-witness">原实况点</label><select id="waterfront-witness"></select><label><input type="checkbox" id="waterfront-directory" checked>显示目录方向（非水）</label></div><pre id="waterfront-details"></pre><div class="grid"><div class="panel"><h3>实际原游戏地面</h3><div id="waterfront-source"></div></div><div class="panel"><h3>同地目录方向审查</h3><div id="waterfront-candidate"></div></div></div><pre id="waterfront-render-details"></pre></section></section><section id="source-function-review"><h2>青岚原区公共功能与设施源目录（非完整资产登记）</h2><p>实际原A公共源分页，不重建目录。不将规划区名/原通勤样本当作实际工业、就业、合法用地或运行服务。原F局部样本与A源分母分列；直线距离不是路线，B原门点/子段只覆盖其真实原样本。</p><div class="controls"><button id="source-function-load" disabled>读取本区原A功能</button><label><input id="source-function-owners" type="checkbox">同时核原C/D/E公开owner（原候选非实际）</label><label><input id="source-function-local-coverage" type="checkbox">授权本地登记覆盖对照（仅汇总，不是新增建筑）</label><label for="source-function-kind">原类型</label><select id="source-function-kind"><option value="building">建筑</option><option value="public-entrance">公共源门</option><option value="development-site">原开发标记</option><option value="bus-stop">公交标记</option><option value="metro-station">地铁标记</option><option value="rail-station">铁路标记</option><option value="airport-terminal">机场标记</option><option value="ferry-terminal">渡运标记</option><option value="bus-curb">原公交缘石</option></select><label for="source-function-category">本页用途筛选</label><select id="source-function-category"><option value="">全部</option></select><button id="source-function-prev" disabled>上一原A页</button><button id="source-function-next" disabled>下一原A页</button></div><pre id="source-function-summary"></pre><pre id="source-function-owner-summary"></pre><section aria-label="授权本地登记覆盖对照"><p id="source-function-local-coverage-summary" role="status" aria-live="polite"></p><div id="source-function-local-coverage-counts" class="local-coverage-scroll"></div><div id="source-function-local-coverage-matches" class="local-coverage-matches"></div><p id="source-function-local-coverage-entry"></p></section><svg id="source-function-overview" role="img" aria-label="原规划区边界和当前授权源页概览"></svg><svg id="source-function-map" role="group" aria-label="原区公共源页的真实坐标和原中心关系"></svg><label for="source-function-record">本页所选原对象</label><select id="source-function-record"></select><button id="source-function-link" disabled>查看已匹配F原局部街块</button><pre id="source-function-details"></pre></section><section id="architecture-review"><h2>青岚建筑尺度与街段组织（原对象候选）</h2><p>采用既有南京空间组织参考原则，保留源建筑与原门；未放置方案只画独立候选平面，不画成实际地图对象。两幅图各自适配视口，请以标注米数与面积比较，不以屏幕像素推断尺度。</p><div class="controls"><label for="architecture-object">原建筑</label><select id="architecture-object"></select><label for="architecture-option">候选比较</label><select id="architecture-option"></select><label for="architecture-floor">候选楼层</label><select id="architecture-floor"></select><button id="architecture-link" type="button">查看已核原门/开放节点关联</button></div><pre id="architecture-details"></pre><div class="grid"><div class="panel"><h3>原占地与碰撞范围</h3><svg id="architecture-original" role="img" aria-label="原占地"></svg></div><div class="panel"><h3>原服务/住宅候选平面（不放置）</h3><svg id="architecture-candidate" role="img" aria-label="C公开候选外廓"></svg><img id="architecture-d-svg" alt="D原候选楼层SVG（未放置）" hidden></div></div></section><p>选择绿色开放地面、蓝色服务门或关联街段可双向查看。权利、维护者、实际容量未核；配色仅改变本区视觉层，不新增实体或物理通路。</p></section><details><summary>物理候选拒绝与待核证据（不可操作）</summary><p id="physical"></p><ul id="rejected"></ul></details><p>候选回退仅恢复本地视觉引用；所有实际物理对象与正式资源不写入。</p></main>
<script id="draft-data" type="application/json">${encode(publicIndex)}</script><script>
'use strict';
const data=JSON.parse(document.getElementById('draft-data').textContent),$=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
let state=null,pending=null,busy=false,seq=0,loaded=null,activePlan=null,planLoading=false,routeLoading=false,capacityRefreshing=false,architectureSvg=null,architectureSvgStatus='',reviewPack=null,frontageData=null,engineModule=null,engineBlockSelection=null,cityNavData=null,cityNavDistricts=new Map(),cityNavMarkerLayer=null,alternativeData=null,footwayEvidence=null,sourceFunctionData=null,sourceFunctionOwnerData=null,sourceFunctionCoverageData=null,sourceFunctionSelection=null,sceneSelection=data.initialScene??null;const cache=new Map(),planCache=new Map(),pathCache=new Map(),resolvedPaths=new Map(),architectureFloorCache=new Map(),frontageCache=new Map();
const nextId=()=> 'f-ui-'+Date.now().toString(36)+'-'+(++seq)+'-'+Math.random().toString(36).slice(2,8);
function el(tag,attrs={}){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
function text(tag,s){const e=document.createElement(tag);e.textContent=s;return e;}
for(const d of data.districts){const o=text('option',d.name+' '+d.id);o.value=d.id;$('district').append(o);}if(data.initialDistrict&&data.districts.some(d=>d.id===data.initialDistrict))$('district').value=data.initialDistrict;
function selected(){return state?.districts.find(d=>d.districtId===$('district').value);}
function pathPoints(ref){
 if(!ref?.pathDigest)return null;
 const points=resolvedPaths.get(ref.pathDigest);return points?.length===ref.pointCount?points:null;
}
async function digestText(value){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,'0')).join('');}
const digestJSON=value=>digestText(JSON.stringify(value));
async function installPathTable(table,expected=null){
 const keys=Object.keys(table??{}).sort();if(expected&&JSON.stringify(keys)!==JSON.stringify([...expected].sort()))throw Error('路径集合与请求不符');
 for(const id of keys){
  const points=table[id];if(!Array.isArray(points)||!points.length||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))throw Error('路径坐标无效');
  const digest=await digestJSON(points);
  if(digest!==id)throw Error('实际路径内容摘要不符');
  resolvedPaths.set(id,points);
 }
 while(resolvedPaths.size>64)resolvedPaths.delete(resolvedPaths.keys().next().value);
}
function geometry(){const s=selected();return loaded&&s&&state&&loaded.districtId===s.districtId&&loaded.reference===state.reference?loaded.sourceGeometry:null;}
function updateCapacityContext(next){
 if(reviewPack){
  const bound=reviewPack.rows.find(r=>r.districtId===loaded?.districtId)?.E;
  const sameBound=bound?next?.status==='source-district-planning-context'&&bound.districtDigest===next.sourceDigest&&JSON.stringify(bound.pin)===JSON.stringify(next.pin)&&JSON.stringify(bound.sourceBindings??null)===JSON.stringify(next.sourceBindings??null):next?.status!=='source-district-planning-context';
  if(!sameBound)clearReviewPack('E区级来源或授权发生变化；旧评审包已撤回，请重新读取。');
 }
 loaded={...loaded,publicScene:{...loaded.publicScene,capacityContext:next}};
}
function clearReviewPack(message='尚未读取本页评审包。'){reviewPack=null;$('review-json').value='';$('review-summary').textContent=message;}
function clearReferenceScale(){for(const id of ['reference-road','reference-building','reference-space','reference-sources'])$(id).replaceChildren();$('reference-details').textContent='';}
function clearStreetGroup(){clearReferenceScale();for(const id of ['frontage-group-original','frontage-group-candidate','frontage-group'])$(id).replaceChildren();$('frontage-group-details').textContent='';}
function releaseCanvasChildren(id){const parent=$(id);for(const c of parent.querySelectorAll('canvas')){c.width=0;c.height=0;}parent.replaceChildren();}
function clearEngine(message='待重核当前原世界与视觉参数。'){ $('engine-frontage-direction-map').replaceChildren();$('engine-source-scale').textContent='';releaseCanvasChildren('engine-source');releaseCanvasChildren('engine-candidate');$('engine-details').textContent=message;$('engine-stage-details').textContent='';}
function clearAlternativeSurvey(){alternativeData=null;footwayEvidence=null;$('alternatives-map').replaceChildren();$('alternatives-details').textContent='';$('alternatives-summary').textContent='';}
function clearWaterfront(){releaseCanvasChildren('waterfront-source');releaseCanvasChildren('waterfront-candidate');$('waterfront-witness').replaceChildren();$('waterfront-details').textContent='等待本区原水地理核验';$('waterfront-render-details').textContent='';}
function clearSourceFunctions(){sourceFunctionData=null;sourceFunctionOwnerData=null;sourceFunctionCoverageData=null;sourceFunctionSelection=null;for(const id of ['source-function-map','source-function-overview','source-function-record'])$(id).replaceChildren();const opt=text('option','全部');opt.value='';$('source-function-category').replaceChildren(opt);$('source-function-category').value='';$('source-function-summary').textContent='等待本区原A授权来源';$('source-function-owner-summary').textContent='待显式读取原C/D/E公开owner；候选值不等实际容量。';renderLocalSourceCoverage(null);$('source-function-details').textContent='';$('source-function-link').disabled=true;}
function clearGeometry(){clearSourceFunctions();clearWaterfront();clearReviewPack();clearEngine();clearAlternativeSurvey();engineModule?.clearOriginalEngineResources();engineBlockSelection=null;$('engine-block').replaceChildren();$('engine-local-overview').replaceChildren();cityNavMarkerLayer?.replaceChildren();$('engine-location-details').textContent='等待当前区授权原街块。';frontageData=null;frontageCache.clear();clearStreetGroup();$('frontage-building').replaceChildren();$('frontage-section').replaceChildren();$('frontage-original').replaceChildren();$('frontage-candidate').replaceChildren();$('frontage-section-svg').replaceChildren();$('frontage-details').textContent='等待当前区授权读取原立面与断面。';loaded=null;activePlan=null;planCache.clear();pathCache.clear();resolvedPaths.clear();architectureFloorCache.clear();architectureSvg=null;architectureSvgStatus='';$('architecture-d-svg').hidden=true;planLoading=false;routeLoading=false;$('current').replaceChildren();$('draft').replaceChildren();$('rejected').replaceChildren();$('scene-node').replaceChildren();$('scene-route').replaceChildren();$('scene-plan').replaceChildren();$('scene-plan').value='none';$('scene-plan-details').textContent='';$('scene-route-details').textContent='';$('scene-capacity').textContent='等待当前区授权源读取';$('architecture-object').replaceChildren();$('architecture-option').replaceChildren();$('architecture-floor').replaceChildren();$('architecture-link').disabled=true;$('architecture-original').replaceChildren();$('architecture-candidate').replaceChildren();$('architecture-details').textContent='等待当前区A/C/D授权来源';$('scene-details').textContent='等待当前区场景源证据';$('loaded-label').textContent='未加载本区几何';}
const fields=['facade0','facade1','facade2','surface','paving','visible'];
const draftStyle=()=>({facadePalette:[$('facade0').value,$('facade1').value,$('facade2').value],surfacePalette:$('surface').value,pavingColor:$('paving').value});
function currentPin(){return {expectedReference:state.reference,expectedPackageDigest:state.packageDigest,expectedSnapshotDigest:state.snapshotDigest};}
function sceneCurrent(){return loaded?.publicScene?.candidates?.find(c=>c.id===sceneSelection)??null;}
function capacityDetails(){
 if(capacityRefreshing){$('scene-capacity').textContent='正在重核E原区级版本与授权，暂不显示旧指标。';return;}
 const cap=loaded?.publicScene?.capacityContext,scene=sceneCurrent();
 if(cap?.status!=='source-district-planning-context'){$('scene-capacity').textContent='E区级来源未核 / '+(cap?.reason??'未接入')+'；不推断场景实际容量。';return;}
 const {model:m,mapped:x,candidate:c}=cap.sections,f=n=>n===null?'未知':n;
 const chosenRoute=routeCurrent(),comparison=planCurrent(),alternatives=scene?.primaryClosure?.alternatives?.filter(a=>a.status==='original-static-pedestrian-sample').length??0;
 $('scene-capacity').textContent=['E同区源 '+cap.districtId+' / '+cap.sourceDigest,
  '模型人口 '+f(m.modelPopulation)+'；就业 '+f(m.modelEmployed)+' / 岗位 '+f(m.modelJobs),
  '模型学生需求 '+f(m.modelPupilDemand)+' / 学位 '+f(m.modelSchoolSeats)+'；模型诊疗需求 '+f(m.modelClinicDailyDemand)+' / 容量 '+f(m.modelClinicDailyCapacity)+'人次/日',
  '原图非住样本 '+f(x.mappedNonresidentialBuildings)+'栋；指定校映射学位下界 '+f(x.namedSchoolMappedSeatsLowerBound)+'；已核固定工作场所 '+f(x.mappedFixedWorksitesVerified),
  '面积候选：学位 '+f(c.candidateSchoolAreaPlaces)+'，诊室 '+f(c.candidateClinicAreaConsultRooms)+'，工位 '+f(c.candidateOfficeAreaWorkstations),
  '本节点原门假设封闭时静态替代源门 '+alternatives+'；不是服务可达性/实际容量，不能相加或按门分摊。',
  '当前静态情景 '+(planSelectionInvalid()?'拒绝矛盾输入':comparison?.name??chosenRoute.label)+'；路径 '+(comparison?comparison.metrics.reachableNodeSamples+'/'+comparison.metrics.totalNodes+'节点样本':chosenRoute.route?.status??chosenRoute.status??'源静态基准')+'；距离 '+(comparison?comparison.metrics.knownDistanceSumM??'未知':chosenRoute.route?.distanceM??'未知')+'m（区级预案为已核节点路径距离和）。',
  '正式人口、岗位、教育/医疗容量及节点影响均未知；不操作E。'].join('\\n');
}
function sceneDetails(){
 const c=sceneCurrent(),s=selected(),registry=loaded?.publicScene?.registryEvidence;capacityDetails();
 $('scene-details').textContent=c?['候选ID '+c.id,'原街块 '+c.blockKey,'原地面样本 '+c.groundAreaM2+'㎡ / '+(c.scenery??'无公开景观标签'),
  '服务门 '+c.serviceDoor.id+'（'+c.serviceDoor.use+'；运营未核）','源静态到门 '+(c.doorPath.distanceM??'未知')+'m；街段 '+(c.streetPath.distanceM??'未知')+'m',
  '关联视觉街段 '+(c.targetSegmentId??'未证'),'A公开源目录 '+(registry?registry.pin.registryDigest+'；门记录 '+(registry.records.find(r=>r.kind==='public-entrance'&&r.id===c.serviceDoor.id)?.status??'未证'):'未接入；不推断C/D/B身份'),'公共用地、维护者、实际容量、正式施工：未知 / 禁止安放',
  '当前区视觉层 '+s.layerDigest+'，配色/显隐变更范围为本区视觉候选；原服务门、路径与几何不改。'].join('\\n'):'当前区未选中源场景节点（不推断正式公共空间）。';
}
function planCurrent(){
 const id=$('scene-plan').value;
 if(!id||id==='none')return null;
 const p=loaded?.publicScene?.scenarioPlans?.find(z=>z.id===id);
 return p??null;
}
function planSelectionInvalid(){const id=$('scene-plan').value;return (!!id&&id!=='none'&&!planCurrent())||!!planCurrent()&&$('scene-route').value!=='base';}
function planDetails(){
 const plans=loaded?.publicScene?.scenarioPlans??[],current=planCurrent();
 const summary=plans.map(p=>p.name+'：已核可达节点 '+p.metrics.reachableNodeSamples+'/'+p.metrics.totalNodes+'；已核距离和 '+(p.metrics.knownDistanceSumM??'未知')+'m；最长 '+(p.metrics.longestVerifiedDistanceM??'未知')+'m；未核路径 '+p.metrics.unverifiedPaths+'（假设闭门端点 '+p.metrics.closedDoorPathSamples+'，先前未核 '+p.metrics.earlierUnverifiedPaths+'）；假设封闭原门 '+p.closedDoorCount+'；摘要 '+p.planDigest.slice(0,12));
 const node=current?.nodes.find(n=>n.candidateId===sceneSelection);
 $('scene-plan-details').textContent=planSelectionInvalid()?'拒绝矛盾/不存在的预案选择，不绘制替代路径。':
  [...summary,current?'当前方案 '+current.id+'；所选节点 '+(planLoading?'正在授权读取该预案实际路径':node?.best?'已核 '+node.best.distanceM+'m 到 '+node.best.doorId:'未核，无路线'):'未选择区级方案；个别场景仍可独立审查。','原图/纯视觉基准采用原服务门距离；闭门预案采用已核最短备用路径。假设闭门非真实事件，未知不等于不可达，E区级容量不能按节点分配。'].join('\\n');
 $('scene-route').disabled=!!current;
 capacityDetails();
}
function populatePlans(){
 const node=$('scene-plan'),old=node.value,plans=loaded?.publicScene?.scenarioPlans??[];node.replaceChildren();
 for(const p of [{id:'none',name:'不使用区级预案'},...plans]){const o=text('option',p.name);o.value=p.id;node.append(o);}
 node.value=plans.some(p=>p.id===old)?old:'none';
 if(planCurrent())$('scene-route').value='base';planDetails();
}
function routeOptions(c){
 const out=[{id:'base',label:'原门与街段（无封闭）',route:null,excluded:[]}];
 if(!c?.primaryClosure)return out;
 out.push({id:'closed-primary',label:'假设原门1m范围封闭：原门不可达',route:c.primaryClosure.primaryRoute,excluded:c.primaryClosure.excluded});
 for(const [i,a] of c.primaryClosure.alternatives.entries())out.push({id:'alt-'+i,label:'替代原门 '+a.serviceDoor.id+' · '+a.status,route:a.route,status:a.status,excluded:c.primaryClosure.excluded,door:a.serviceDoor});
 for(const [i,a] of c.continuity.entries()){
  out.push({id:'connection-'+i,label:'节点连通 '+a.targetCandidateId,route:a.baseRoute,excluded:[]});
  out.push({id:'connection-closed-'+i,label:'两原门假设封闭 '+a.targetCandidateId,route:a.bothPrimaryDoorsClosedRoute,excluded:a.excluded});
 }
 return out;
}
function routeCurrent(){return routeOptions(sceneCurrent()).find(q=>q.id===$('scene-route').value)??routeOptions(sceneCurrent())[0];}
function routeDetails(){
 const r=routeCurrent();
 $('scene-route-details').textContent=r.id==='base'?'原门与街段静态原样路径。':r.label+'；'+(r.route?.status??r.status??'未证')+'；'+(r.route?.distanceM??'未知')+'m。仅假设性排斥与源碰撞采样；真实封闭、营业、交通动态、无障碍及权限未知，禁止正式改图。';capacityDetails();
}
function populateRoutes(){
 const node=$('scene-route'),old=node.value,options=routeOptions(sceneCurrent());node.replaceChildren();
 for(const r of options){const o=text('option',r.label);o.value=r.id;node.append(o);}
 node.value=options.some(r=>r.id===old)?old:'base';routeDetails();
}
function chooseScene(id){
 const c=loaded?.publicScene?.candidates?.find(q=>q.id===id);
 if(!c)return;if(sceneSelection!==c.id)$('scene-route').value='base';sceneSelection=c.id;$('scene-node').value=c.id;sceneDetails();populateRoutes();planDetails();draw();if(planCurrent())work(refreshRoutePath);
}
function chooseLinked(key,id){
 const matches=loaded?.publicScene?.candidates?.filter(q=>key==='door'?q.serviceDoor.id===id:q.targetSegmentId===id)??[];
 const c=matches.find(q=>q.id===sceneSelection)??matches[0];if(c)chooseScene(c.id);
}
function actionable(node,action,name){node.setAttribute('role','button');node.setAttribute('tabindex','0');node.setAttribute('aria-label',name);node.addEventListener('click',action);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}});}
function populateScene(){
 const items=loaded?.publicScene?.candidates??[],node=$('scene-node');node.replaceChildren();
 for(const c of items){const o=text('option',c.id+' · '+c.groundAreaM2+'㎡.');o.value=c.id;node.append(o);}
 if(!items.some(c=>c.id===sceneSelection)){sceneSelection=items[0]?.id??null;$('scene-route').value='base';}
 if(sceneSelection)node.value=sceneSelection;sceneDetails();populateRoutes();populatePlans();
}
function engineBlockCurrent(){
 const g=geometry(),key=engineBlockSelection;return g?.blocks.find(b=>String(b.key)===String(key))??null;
}
function selectEngineBlock(key){
 const g=geometry(),block=g?.blocks.find(b=>String(b.key)===String(key));if(!block)return;
 engineBlockSelection=block.key;$('engine-block').value=String(block.key);clearEngine();drawLocalNavigator();drawCityNavigator();if(frontageData)showNanjingReference(frontageCurrent(),sectionCurrent());drawAlternativeSurvey();
 $('engine-location-details').textContent='当前授权原街块 '+block.key+'；源世界坐标 '+block.x+','+block.y+'。点重核并绘制，不暂存。';
}
function drawLocalNavigator(){
 const svg=$('engine-local-overview'),g=geometry();svg.replaceChildren();if(!g)return;
 const minX=Math.min(...g.blocks.map(b=>b.x)),minY=Math.min(...g.blocks.map(b=>b.y)),maxX=Math.max(...g.blocks.map(b=>b.x+840)),maxY=Math.max(...g.blocks.map(b=>b.y+720));
 svg.setAttribute('viewBox',[0,0,maxX-minX,maxY-minY].join(' '));
 for(const b of g.blocks){
  const selected=String(engineBlockSelection)===String(b.key),n=el('rect',{x:b.x-minX,y:b.y-minY,width:840,height:720,fill:selected?'#cde0dc':'#eee9db',stroke:selected?'#2058a3':'#5b706a','stroke-width':selected?18:5,'data-local-engine-block':b.key,...(selected?{'data-selected-engine-block':'true'}:{})});
  actionable(n,()=>selectEngineBlock(b.key),'原街块 '+b.key);svg.append(n);
  for(const line of [b.horizontal,b.centerline])svg.append(el('polyline',{points:line.map(([x,y])=>(x-minX)+','+(y-minY)).join(' '),stroke:'#838a88','stroke-width':18,fill:'none','pointer-events':'none'}));
  const label=el('text',{x:b.x-minX+420,y:b.y-minY+350,'text-anchor':'middle','font-size':62,fill:'#204a46','pointer-events':'none'});label.textContent=String(b.key);svg.append(label);
 }
}
async function loadCityNavigator(){
 if(cityNavData){drawCityNavigator();return;}
 const r=await fetch('/f-engine/design-overview.json');if(!r.ok)throw Error('原公共概览未获得');
 const nav=await r.json();if(nav.scope!=='public-design-centres-not-physical-objects'||nav.frame!=='XL-KM-SE-1'||await digestJSON(nav)!==data.navigatorDigest)throw Error('原公共概览版本不符');
 cityNavData=nav;drawCityNavigator();
}
function drawCityNavigator(){
 const svg=$('engine-city-overview'),nav=cityNavData;if(!nav)return;
 if(!cityNavMarkerLayer){
  svg.replaceChildren();const [x,y,r,b]=nav.boundsKm,pad=5;svg.setAttribute('viewBox',[x-pad,y-pad,r-x+pad*2,b-y+pad*2].join(' '));
  const colors={'old-centre-mixed-use':'#c2a78b','industry-and-logistics-town':'#b4c1c4','wetland-service-town':'#b8ceb7','modern-subcentre':'#abbdd1','rural-service-town':'#d6caa4'};
  const paths=parts=>parts.map(part=>part.map(ring=>'M'+ring.map(p=>p.join(',')).join('L')+'Z').join('')).join('');
  const defs=el('defs'),clip=el('clipPath',{id:'engine-city-border'});for(const d of nav.districts)clip.append(el('path',{d:paths(d.boundaryParts),'fill-rule':'evenodd','clip-rule':'evenodd'}));defs.append(clip);svg.append(defs);
  for(const d of nav.districts){const n=el('path',{d:paths(d.boundaryParts),'fill-rule':'evenodd',fill:colors[d.role]??'#ddd','data-navigator-district':d.id});actionable(n,()=>navigateDistrict(d.id),'选择原规划区 '+d.name);svg.append(n);cityNavDistricts.set(d.id,n);}
  const geo=el('g',{'clip-path':'url(#engine-city-border)'});svg.append(geo);
  for(const river of nav.rivers)geo.append(el('polyline',{points:river.path.map(p=>p.join(',')).join(' '),stroke:'#267c9b','stroke-width':.32,fill:'none','pointer-events':'none'}));
  for(const route of nav.routes)geo.append(el('polyline',{points:route.path.map(p=>p.join(',')).join(' '),stroke:'#826d5d','stroke-width':.15,'stroke-dasharray':'.5 .4',fill:'none','pointer-events':'none'}));
  for(const d of nav.districts)for(const q of d.settlements){
   const exact=q.mapBinding==='exact-settlement-binding',n=el('circle',{cx:q.point[0],cy:q.point[1],r:exact?.52:.23,fill:exact?'#2058a3':'#48564c','data-navigator-centre':q.id,'data-centre-binding':q.mapBinding,'data-centre-district':d.id});
   actionable(n,()=>{if(q.localBlockKey===null){$('engine-location-details').textContent=q.name+' / '+q.id+'：'+(exact?'原中心有绑定，但不在现有54原街块或区坐标未核':'原规划中心未与原地图身份精确绑定（unknown）')+'，不以目录坐标猜原几何。';return;}navigateDistrict(d.id,q.localBlockKey);},'原规划中心 '+q.name);svg.append(n);
  }
  cityNavMarkerLayer=el('g',{'data-current-authorized-only':'true'});svg.append(cityNavMarkerLayer);
 }
 for(const [id,n] of cityNavDistricts){const on=id===$('district').value;n.setAttribute('stroke',on?'#2058a3':'#5b706a');n.setAttribute('stroke-width',on?.7:.25);}
 cityNavMarkerLayer.replaceChildren();const g=geometry();if(g)for(const block of g.blocks){const selected=String(engineBlockSelection)===String(block.key),r=selected?.65:.29;cityNavMarkerLayer.append(el('circle',{cx:(block.x+420)/nav.pixelsPerKm,cy:(block.y+220)/nav.pixelsPerKm,r,fill:'none',stroke:'#2058a3','stroke-width':.15,'pointer-events':'none','data-authorized-city-block':block.key,...(selected?{'data-selected-city-block':'true'}:{})}));}
}
function navigateDistrict(id,key=null){
 if(!state){$('district').value=id;drawCityNavigator();$('engine-location-details').textContent='公共规划区 '+id+'；先读取本地授权，不推测原街块。';return;}
 if(id===$('district').value){if(key!==null)selectEngineBlock(key);return;}
 $('district').value=id;work(async()=>{sceneSelection=null;await loadGeometry();sync();if(key!==null)selectEngineBlock(key);drawCityNavigator();});
}
async function loadAlternatives(){
 if($('engine-mode').value==='survey')clearEngine();clearAlternativeSurvey();const g=geometry(),s=selected(),token=$('token').value,reference=state?.reference,district=s?.districtId;
 if(!g||!s)return;
 const valid=()=>state?.reference===reference&&selected()?.districtId===district&&$('token').value===token&&geometry()===g;
 const q=new URLSearchParams({districtId:district,reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest});
 try{
  const res=await fetch('/f-draft/alternatives?'+q,{headers:{authorization:'Bearer '+token}}),p=await res.json();if(!res.ok){const e=Error(p.error??'其它原地查询未核');e.status=res.status;throw e;}
  const {surveyDigest,...body}=p.survey??{};
  if(!valid()||p.schema!=='xl-map-02-f-selected-alternatives-v1'||p.reference!==reference||p.districtId!==district||p.sourceDigest!==loaded.sourceDigest||
    p.snapshotDigest!==state.snapshotDigest||p.packageDigest!==state.packageDigest||p.layerDigest!==s.layerDigest||p.activationEligible!==false||
    body.sourceDigest!==loaded.sourceDigest||body.activationEligible!==false||body.geometryChanged!==false||JSON.stringify(body.aPin)!==JSON.stringify(state.aPin)||
    await digestJSON(body)!==surveyDigest||!valid())throw Error('原备选调查摘要/版本不符');
  if(p.bFootwayEvidence){const {evidenceDigest,...bBody}=p.bFootwayEvidence;if(bBody.schema!=='xl-map-02-f-b-same-side-point-evidence-v1'||bBody.currentSurveyDigest!==surveyDigest||bBody.sourceDigest!==loaded.sourceDigest||bBody.districtId!==district||bBody.activationEligible!==false||bBody.wholeRunTraversabilityVerified!==false||await digestJSON(bBody)!==evidenceDigest||!valid())throw Error('原B同侧目标点回执摘要/版本不符');}
  alternativeData=p.survey;footwayEvidence=p.bFootwayEvidence??null;drawAlternativeSurvey();
 }catch(e){clearAlternativeSurvey();engineModule?.clearOriginalEngineResources();if(e.status===403||e.status===409){cache.clear();clearGeometry();}throw e;}
}
function drawAlternativeSurvey(){
 const svg=$('alternatives-map'),d=alternativeData,g=geometry();svg.replaceChildren();if(!d||!g)return;
 const minX=Math.min(...g.blocks.map(b=>b.x)),minY=Math.min(...g.blocks.map(b=>b.y)),maxX=Math.max(...g.blocks.map(b=>b.x+840)),maxY=Math.max(...g.blocks.map(b=>b.y+720)),X=x=>x-minX,Y=y=>y-minY;
 svg.setAttribute('viewBox',[0,0,maxX-minX,maxY-minY].join(' '));const selected=engineBlockCurrent()?.key;
 for(const b of g.blocks){
  const n=el('rect',{x:X(b.x),y:Y(b.y),width:840,height:720,fill:'#eee9db',stroke:selected===b.key?'#2058a3':'#86938c','stroke-width':selected===b.key?14:4,'data-alternative-block':b.key});actionable(n,()=>selectEngineBlock(b.key),'选原街块 '+b.key);svg.append(n);
  for(const box of b.boxes)svg.append(el('rect',{x:X(b.x+box[0]),y:Y(b.y+box[1]),width:box[2],height:box[3],fill:'#c4bbae',stroke:'#777','stroke-width':2,'pointer-events':'none'}));
 }
 for(const b of d.blocks){
  for(const axis of b.axes)for(const sample of axis.samples){
   const unknown=sample.sourceRoadWidthM===null, centreUnverified=sample.status==='source-centre-collision-unverified',narrow=!unknown&&sample.sourceRoadWidthM<=10;
   svg.append(el('circle',{cx:X(sample.point[0]),cy:Y(sample.point[1]),r:narrow?10:6,fill:unknown?'#777':centreUnverified?'#a64e49':narrow?'#b27829':'#488678','pointer-events':'none','data-alternative-station':axis.axis,'data-station-status':unknown?'unknown':centreUnverified?'centre-unverified':narrow?'narrow-carriageway-numeric-only':'known-wide'}));
  }
  const node=b.microspace.sample;if(node){const [x,y,w,h]=node.originalRectangleWorld,rect=el('rect',{x:X(x),y:Y(y),width:w,height:h,fill:'#d5ab64','fill-opacity':.35,stroke:'#9d602d','stroke-width':5,'stroke-dasharray':'9 4','data-source-microspace':node.id});actionable(rect,()=>selectEngineBlock(b.blockKey),'原开放地面候选 '+node.id);svg.append(rect);
   const path=node.sourceDoorPath?.path;if(path?.length)svg.append(el('polyline',{points:path.map(([u,v])=>X(u)+','+Y(v)).join(' '),fill:'none',stroke:'#5579a7','stroke-width':5,'stroke-dasharray':'8 4','pointer-events':'none','data-microspace-static-path':node.id}));
  }
 }
 const bEvidence=footwayEvidence?.status==='current-owner-receipts-verified'?footwayEvidence:null;
 if(bEvidence)for(const row of bEvidence.rows.filter(r=>r.status==='static-original-same-side-footway-point-only')){svg.append(el('polyline',{points:row.path.map(([u,v])=>X(u)+','+Y(v)).join(' '),fill:'none',stroke:'#287c68','stroke-width':8,'stroke-dasharray':'9 4','pointer-events':'none','data-b31-point-path':row.proofDigest}));svg.append(el('circle',{cx:X(row.originalTarget.point[0]),cy:Y(row.originalTarget.point[1]),r:15,fill:'none',stroke:'#247b69','stroke-width':5,'pointer-events':'none','data-b31-target':row.proofDigest}));}
 const native=bEvidence?.nativeContinuity;
 if(native)for(const r of native.rows.filter(r=>r.status==='static-original-native-run-chain-observed'))svg.append(el('polyline',{points:r.chain.map(v=>X(v.point[0])+','+Y(v.point[1])).join(' '),fill:'none',stroke:'#7c3698','stroke-width':7,'pointer-events':'none','data-b32-native-chain':r.reviewDigest}));
 const q=d.summary;
 $('alternatives-summary').textContent='原'+q.originalBlocks+'块、'+q.sourceStations+'原1m取样点，原车路已核 '+q.measuredStationCount+'、未知 '+q.unknownStationCount+'，原中心静态样本清 '+q.centreClearStationCount+' / 受阻未核 '+q.centreUnverifiedStationCount+'；原测车路数值范围 '+(q.minSourceCarriagewayM??'未知')+'–'+(q.maxSourceCarriagewayM??'未知')+'m，≤10m车路 '+q.numericNarrowCarriagewayStations+'点（中心静态清 '+q.numericNarrowClearCentreStations+'），原组成宽≤10m仅数值 '+q.numericKnownComponentsAtMost10M+'点；原测窄段 '+q.sampledNarrowRuns+'、兼原B门缘及足道审查 '+q.sourceNarrowVisualReviewRuns+'；原B当地门缘 '+q.sourceBLocalDoorEdges+'，可核服务锚 '+q.originalServiceAnchorBlocks+'块，原微空间样本 '+q.originalMicrospaceSamples+'，搜索上限未核 '+q.sourceMicrospaceBoundedUnknown+'；既有原地样本 '+q.originalReviewSamplesRetained+'保留，备选重合 '+q.alternativeOverlapsOriginalReviewCount+'，不可相加。纯视觉设计 '+(d.microspaceDesign?.profile?.name??'无原核样本')+'，'+(d.microspaceDesign?.sourceSamples??0)+'原矩形 / '+(d.microspaceDesign?.colourCells??0)+'净留白外色格（非实际占地）。完整街幅未知，非实际运营、产权、占位或stage。';
 $('alternatives-summary').textContent+=' '+(bEvidence?'B31当前原owner精确目标点 '+bEvidence.verifiedTargetPoints+'，未核 '+bEvidence.unknownRequests+'；历史首edge组合 '+bEvidence.historicalFirstEdgeCombinedRuns+'不变，完整run仍0证据。':'B31原owner选区回执：'+(footwayEvidence?.status??'未连接')+'，不猜目标路径。');if(native)$('alternatives-summary').textContent+=' B32原足道独立连续子段 '+native.verifiedDisjointSubruns+'，合计 '+native.totalIndependentMetres+'m（各自独立，不连接、不等全街段）；未核 '+native.unknownRequests+'。';const b=d.blocks.find(x=>x.blockKey===selected),node=b?.microspace;
 $('alternatives-details').textContent=b?'原块 '+b.blockKey+'；原B门缘 '+b.bDoorProofs.filter(x=>x.status==='local-road-edge').length+'，原源微空间 '+node.status+'，候选粗查 '+node.coarseCandidates+' / 细核 '+node.checked+'；'+(node.sample?'原地面 '+node.sample.sourceAreaM2+'㎡，原服务门 '+node.sample.sourceServiceDoorId+'，原静态路径 '+node.sample.sourceDoorPath.distanceM+'m，既有原样本重合 '+node.sample.overlappingOriginalReviewIDs.length+'（非公共通行权，样本不相加）。':'无可核微空间样本，不能补足或虚构。')+' 当前引擎仍原已存在视觉候选，调查未进入stage。':'选择原块查看源样本与未知。';
 if(native&&b){const rows=native.rows.filter(r=>r.blockKey===b.blockKey);if(rows.length)$('alternatives-details').textContent+=' B32原负侧独立子段：'+rows.map(r=>r.id+' ['+r.run.join(',')+'] '+(r.chain?r.nativeRunPathDistanceMetres+'m/'+r.layerCount+'源层，最小原足道span '+r.minNativeSpanWidthMetres+'m非净宽':r.reason+' / unknown')).join('；');}
 if(bEvidence&&b){const rows=bEvidence.rows.filter(r=>r.blockKey===b.blockKey);if(rows.length)$('alternatives-details').textContent+=' B31原owner目标点证据：'+rows.map(r=>r.id+' '+r.axis+' '+r.side+' ['+r.run.join(',')+'] '+(r.path?r.distanceMetres.toFixed(3)+'m静态原path，仅目标点，完整run未核':r.reason+' / unknown')).join('；');}
}
function renderLocalSourceCoverage(cov){
 const summary=$('source-function-local-coverage-summary'),counts=$('source-function-local-coverage-counts'),matches=$('source-function-local-coverage-matches'),entry=$('source-function-local-coverage-entry');counts.replaceChildren();matches.replaceChildren();entry.textContent='';
 if(!cov){summary.textContent='未读取授权本地汇总。原公开源页保持不变。';return;}
 if(!cov.comparison){summary.textContent='当前本地来源未核。现版B入口覆盖未知；原公开源页保持不变。';return;}
 summary.textContent='本地授权源登记覆盖：原公开源、上一候选与现候选分列。新增登记是原地图来源新匹配，不是新建或实际服务。';
 const table=text('table',''),caption=text('caption','所选区登记源分母（非正式完整性）'),head=text('thead',''),hr=text('tr',''),body=text('tbody','');
 for(const label of ['来源类型','原公开','上一候选','现候选','新增匹配']){const h=text('th',label);h.scope='col';hr.append(h);}head.append(hr);table.append(caption,head,body);
 const names={'building':'楼栋','public-entrance':'公共入口','development-site':'建设地块','bus-stop':'公交标记','metro-station':'地铁标记','rail-station':'铁路标记','airport-terminal':'机场标记','ferry-terminal':'渡口标记','bus-curb':'公交路缘'};
 for(const r of cov.comparison.counts){const tr=text('tr','');tr.dataset.coverageKind=r.kind;tr.dataset.coverageChanged=String(r.newlyObservedSourceCoverageCount>0);const h=text('th',names[r.kind]??r.kind);h.scope='row';tr.append(h);for(const v of [r.originalPublicViewCount,r.previousLocalCandidateCoverageCount,r.currentLocalCandidateCoverageCount,r.newlyObservedSourceCoverageCount])tr.append(text('td',String(v)));body.append(tr);}
 counts.append(table);
 const c=cov.comparison;for(const [label,n] of [['既有F局部实际视觉模型',c.originalFLocalVisualModelCount],['原公开精确入口匹配',c.originalPublicExactLocalEntranceCount],['上一候选精确入口匹配',c.previousLocalCandidateExactEntranceCount],['现候选精确入口匹配',c.currentLocalCandidateExactEntranceCount],['局部现候选仍未核',c.currentLocalCandidateLocalUnverifiedCount]])matches.append(text('span',label+'：'+n));
 const catNames={residential:'住宅',retail:'零售',office:'办公',civic:'公共',education:'教育',healthcare:'医疗',industrial:'产业',industry:'产业',warehouse:'仓储',factory:'工厂',logistics:'物流',unknown:'未知'};
 const cats=c.counts.find(x=>x.kind==='building')?.newlyObservedSourceCategoryCounts??{};if(Object.keys(cats).length)matches.append(text('span','新增楼栋源用途：'+Object.entries(cats).map(([k,v])=>(catNames[k]??k)+' '+v).join('、')));
 const b=cov.currentB;entry.textContent=b.status==='current-local-owner-new-source-sample-counts-only'?'本地现版B原门样本：受核入口 '+b.newSourceExactPairs+'；点证明 '+b.newSourceDoorsWithPoint+'；原段链 '+b.newSourceDoorsWithNativeRun+'；仅点 '+(b.newSourceDoorsWithPoint-b.newSourceDoorsWithNativeRun)+'；无点证据 '+(b.newSourceExactPairs-b.newSourceDoorsWithPoint)+'；其余旧原门现版未知 '+b.unchangedOldDoorCurrentCoverageUnknown+'。不等于实际通达或权利。':b.status==='current-local-owner-no-new-source-in-selected-district'?'本区现候选无新增源入口需要该次审查；旧原门 '+b.unchangedOldDoorCurrentCoverageUnknown+' 个现版条件仍未知。无新增登记不等于无入口。':'现版B入口覆盖未知。'+(b.previousLocalEvidenceHistorical?'旧候选入口证据仅历史参考。':'')+' 不推断实际通达或服务。';
}
function drawSourceFunctions(){
 const dataF=sourceFunctionData,svg=$('source-function-map'),category=$('source-function-category').value;svg.replaceChildren();$('source-function-record').replaceChildren();if(!dataF)return;
 const rows=dataF.rows.filter(r=>!category||r.category===category),pos=r=>r.geometry.type==='Point'?r.geometry.coordinates:r.geometry.type==='Rectangle'?[r.geometry.coordinates[0]+r.geometry.coordinates[2]/2,r.geometry.coordinates[1]+r.geometry.coordinates[3]/2]:null;
 const overview=$('source-function-overview');overview.replaceChildren();const nav=cityNavData,district=nav?.districts.find(d=>d.id===dataF.districtId);if(district){
  const poly=district.boundaryParts.flat(2),xs=poly.map(q=>q[0]),ys=poly.map(q=>q[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y,m=Math.max(w,h),r=m/120;
  overview.setAttribute('viewBox',[x-r*4,y-r*4,w+r*8,h+r*8].join(' '));const path=district.boundaryParts.map(part=>part.map(ring=>'M'+ring.map(v=>v.join(',')).join('L')+'Z').join('')).join('');
  overview.append(el('path',{d:path,fill:'#c5d0bd','fill-rule':'evenodd',stroke:'#60765e','stroke-width':r*.5,'data-function-overview-original-boundary':district.id}));
  for(const row of rows){const v=pos(row);if(!v)continue;overview.append(el('circle',{cx:v[0]/nav.pixelsPerKm,cy:v[1]/nav.pixelsPerKm,r,fill:'#21666a','data-function-overview-page-object':row.id}));}
  const centre=dataF.hub.designPointWorld;overview.append(el('circle',{cx:centre[0]/nav.pixelsPerKm,cy:centre[1]/nav.pixelsPerKm,r:r*1.6,stroke:'#a16a35',fill:'none','stroke-width':r*.5,'data-function-overview-design-hub':district.id}));
 }

 const points=[dataF.hub.designPointWorld,...rows.flatMap(r=>pos(r)?[pos(r)]:[]),...(dataF.hub.nearestSourceStationMarker?[dataF.hub.nearestSourceStationMarker.point]:[])],minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1])),w=Math.max(100,maxX-minX),h=Math.max(100,maxY-minY),s=Math.min(840/w,500/h),X=x=>60+(x-minX)*s,Y=y=>60+(y-minY)*s;
 svg.setAttribute('viewBox','0 0 960 620');svg.append(el('rect',{x:0,y:0,width:960,height:620,fill:'#eaece4'}));
 const hub=dataF.hub,hubP=hub.designPointWorld;svg.append(el('circle',{cx:X(hubP[0]),cy:Y(hubP[1]),r:10,fill:'none',stroke:hub.exactOriginalCentre?'#245a91':'#9f6d29','stroke-width':3,'data-source-function-hub':hub.sourceIdentityStatus}));
 const hubLabel=el('text',{x:X(hubP[0])+13,y:Y(hubP[1])-7,'font-size':13,fill:'#314c4a'});hubLabel.textContent=hub.exactOriginalCentre?'原中心身份核实':'目录中心·非原身份';svg.append(hubLabel);
 if(hub.nearestSourceStationMarker){const st=hub.nearestSourceStationMarker;svg.append(el('circle',{cx:X(st.point[0]),cy:Y(st.point[1]),r:8,fill:'none',stroke:'#35498d','stroke-width':3,'data-source-function-hub-station':st.id}));const label=el('text',{x:X(st.point[0])+10,y:Y(st.point[1])+13,'font-size':12,fill:'#35498d'});label.textContent='原站标记·非线路';svg.append(label);}
 for(const r of rows){const v=pos(r);if(!v)continue;if(r.geometry.type==='Rectangle'){const [u,vv,ww,hh]=r.geometry.coordinates;svg.append(el('rect',{x:X(u),y:Y(vv),width:ww*s,height:hh*s,fill:'#6f9a8e33',stroke:'#456b61','stroke-width':1,'pointer-events':'none','data-original-function-rectangle':r.id}));}const opts={cx:X(v[0]),cy:Y(v[1]),r:7,fill:r.kind==='building'?'#436d69':r.kind==='public-entrance'?'#9b633b':'#526fa9',stroke:'#243f3c','stroke-width':2,'data-source-function-object':r.id,'data-source-kind':r.kind,'data-source-category':r.category};const dot=el('circle',opts);actionable(dot,()=>{sourceFunctionSelection=r.id;drawSourceFunctions();},'原 '+r.category+' '+r.id);svg.append(dot);
  const o=text('option',r.id+' · '+r.category);o.value=r.id;$('source-function-record').append(o);}
 const chosen=rows.find(r=>r.id===sourceFunctionSelection)??rows[0];sourceFunctionSelection=chosen?.id??null;$('source-function-record').value=sourceFunctionSelection??'';
 if(chosen){const v=pos(chosen);if(v)svg.append(el('circle',{cx:X(v[0]),cy:Y(v[1]),r:13,fill:'none',stroke:'#b34e2d','stroke-width':3,'pointer-events':'none'}));}
 const b=dataF.originalB,proofs=b.rows??[],actualB=proofs.filter(x=>x.pointProofDigest);$('source-function-summary').textContent='原A区 '+dataF.districtId+' ｜ 分片摘要 '+dataF.districtPin.districtDigest.slice(0,12)+' ｜ 原registry '+dataF.registryPin.registryDigest.slice(0,12)+'。原源分母（非全资产） '+JSON.stringify(dataF.totals)+'。当前原 '+dataF.kind+' 全用途 '+JSON.stringify(dataF.categories[dataF.kind])+'。当前A页 '+(dataF.total?dataF.offset+1:0)+'–'+Math.min(dataF.offset+dataF.limit,dataF.total)+' / '+dataF.total+'，本页筛选 '+rows.length+'；原F局部 '+dataF.localVisualSampleCount+'楼，A同ID楼 '+dataF.localRegistryBuildingMatches+' / 门 '+dataF.localRegistryEntranceMatches+' / 原门坐标严格相同 '+dataF.localExactRegistryEntrancePoints+'。原中心目录 '+dataF.designCentreCatalogueCount+' / 原精确绑定 '+dataF.designCentreExactOriginalBindings+'。代表原B '+actualB.length+'回执 / '+new Set(actualB.map(x=>x.id)).size+'独立门，其余未核（不是无通行）。原正式运营/真实就业/用地/容量未知。';
 const own=sourceFunctionOwnerData;
 if(own){const C=own.C,D=own.D,E=own.E,elines=E.status==='source-district-planning-context'?['E 区级模型 '+JSON.stringify(E.sections.model),'E 原地图映射下界 '+JSON.stringify(E.sections.mapped),'E 面积候选容量 '+JSON.stringify(E.sections.candidate),'E 实际/正式 '+JSON.stringify(E.sections.formal)]:['E 原owner '+(E.reason??'未核')];$('source-function-owner-summary').textContent=[
  '原C/D/E 同区公开owner摘要 '+own.ownerContextDigest+'，原A建筑源分母 '+own.sourceBuildingTotal+'。',
  C.status==='unavailable'?'C '+C.reason:'C 原公开楼 '+C.ownerPublicRows+' / 原A ID+矩形+门严格匹配 '+C.exactOriginalSourceMatches+'，原楼层模型 '+C.originalModelFloors+'；候选外廓 '+C.candidateEnvelopeCount+' / 候选层 '+C.candidateFloorCount+' / 冲突层 '+C.candidateConflictFloors+'；实际可用和权益未知。',
  'D 来源独立原建筑 '+own.distinctDExactOriginalBuildings+'，各archive与备选方案不可叠加；C/D匹配同ID '+own.CAndDExactOverlapCount+'（不重计）。',
  ...D.flatMap(v=>['D '+v.archiveKind+' 原索引 '+v.ownerIndexBuildings+' / 原A门与源外廓严格匹配 '+v.exactOriginalPlanMatches+' / 未核 '+v.unknownPlanMatches+'，原owner '+v.sourceCommit.slice(0,12),...v.groups.map(g=>g.placement+' 原候选 '+g.sourceBuildingCount+'栋 / '+g.candidateFloorCount+'层；毛 '+g.grossM2+'㎡、房间净 '+g.roomM2+'㎡、设备 '+g.equipmentM2+'㎡、共同 '+g.commonM2+'㎡，非实际面积/容量。')]),
  ...elines,'C/D/E来源均不向当前原楼或节点分摊实际容量，未获用地/运营。'
 ].join('\\n');}
 else $('source-function-owner-summary').textContent='待显式读取原C/D/E公开owner；候选值不等实际容量。';
 renderLocalSourceCoverage(sourceFunctionCoverageData);
 const label=el('text',{x:18,y:595,'font-size':13,fill:'#314c4a'});label.textContent='原世界位置投影；当前每显示单位约 '+(1/s/24).toFixed(2)+'m；不是路网或服务半径。';svg.append(label);
 $('source-function-details').textContent=chosen?JSON.stringify({id:chosen.id,kind:chosen.kind,sourceCategory:chosen.category,sourceGeometry:chosen.geometry,sourceRecordDigest:chosen.recordDigest,originalMatchingEntrance:chosen.originalMatchingEntrance,originalMatchingBuilding:chosen.originalMatchingBuilding,nearestSourceStationMarker:chosen.nearestSourceStationMarker,straightLineToDesignHubM:chosen.straightLineToDesignHubM,BOriginalEntranceEvidence:chosen.BOriginalEntranceEvidence,localVisualSample:chosen.localVisualSample,C_DExactPublicOwner:own?.currentPage.find(r=>r.id===chosen.id&&r.sourceRecordDigest===chosen.recordDigest)??null,formalRights:null,actualNavigation:null,actualOperations:null,notes:'确切原A公开页；站点直线不是实际交通路线，非正式资产完整性'},null,2):'本A页无匹配用途原记录。不能推断本区没有实际设施。';
 $('source-function-link').disabled=!chosen?.localVisualSample||!geometry()?.blocks.some(v=>v.key===chosen.localVisualSample.blockKey);
 controls();
}
async function loadSourceFunctions(offset=0,keepCategory=false){
 const prior=sourceFunctionData,category=keepCategory?$('source-function-category').value:'',kind=$('source-function-kind').value,owners=$('source-function-owners').checked,coverage=$('source-function-local-coverage').checked,selection=sourceFunctionSelection,g=geometry(),s=selected(),token=$('token').value,reference=state?.reference,district=s?.districtId;clearSourceFunctions();if(!g||!s)return;
 const valid=()=>state?.reference===reference&&selected()?.districtId===district&&$('token').value===token&&geometry()===g&&$('source-function-kind').value===kind&&$('source-function-owners').checked===owners&&$('source-function-local-coverage').checked===coverage;
 try{
  const q=new URLSearchParams({districtId:district,reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest,kind,offset:String(offset),limit:'25'});if(prior?.districtId===district)q.set('registryDigest',prior.registryPin.registryDigest);if(owners)q.set('owners','1');if(coverage)q.set('coverage','1');
  const p=await request('/f-draft/source-functions?'+q),{functionSourceDigest,...body}=p.page??{};
  if(!valid()||p.schema!=='xl-map-02-f-selected-source-functions-v1'||p.reference!==reference||p.districtId!==district||p.sourceDigest!==loaded.sourceDigest||p.snapshotDigest!==state.snapshotDigest||p.packageDigest!==state.packageDigest||p.layerDigest!==s.layerDigest||p.activationEligible!==false||body.sourceDigest!==loaded.sourceDigest||body.registryPin.revision!==state.aPin.sourceRevision||body.registryPin.manifestDigest!==state.aPin.manifestDigest||body.registryPin.registryDigest!==body.districtPin.registryDigest||body.kind!==kind||body.offset!==offset||body.formalCompleteness!==false||body.activationEligible!==false||await digestJSON(body)!==functionSourceDigest||!valid())throw Error('原功能源页摘要/版本不符');
  if(owners){const {ownerContextDigest,...o}=p.ownerContext??{};if(o.schema!=='xl-map-02-f-current-public-function-owner-context-v1'||o.districtId!==district||o.sourceFunctionDigest!==functionSourceDigest||JSON.stringify(o.registryPin)!==JSON.stringify(body.registryPin)||o.activationEligible!==false||o.formalRights!==null||await digestJSON(o)!==ownerContextDigest||!valid())throw Error('原C/D/E owner摘要或版本不符');sourceFunctionOwnerData=p.ownerContext;}if(coverage){const {coverageViewDigest,...v}=p.localCoverage??{};if(v.schema!=='xl-map-02-f-local-source-coverage-view-v1'||v.districtId!==district||v.sourceFunctionDigest!==functionSourceDigest||v.originalSourceRegistryDigest!==body.registryPin.registryDigest||v.rawNewSourceDisclosed!==false||v.activationEligible!==false||v.actualNewBuildings!==null||v.actualCapacity!==null||v.actualLandRights!==null||await digestJSON(v)!==coverageViewDigest||!valid())throw Error('本地授权汇总摘要或版本不符');sourceFunctionCoverageData=p.localCoverage;}await loadCityNavigator();if(!valid())throw Error('原功能区授权已变化');sourceFunctionData=p.page;sourceFunctionSelection=selection;const all=text('option','全部（本页）');all.value='';$('source-function-category').replaceChildren(all);for(const [key,n] of Object.entries(body.categories[kind]??{})){const o=text('option',key+' · 全区原源 '+n);o.value=key;$('source-function-category').append(o);}$('source-function-category').value=Object.hasOwn(body.categories[kind],category)?category:'';drawSourceFunctions();
 }catch(e){clearSourceFunctions();if(e.status===403||e.status===409){cache.clear();clearGeometry();}throw e;}
}
async function loadWaterfront(){
 const prior=$('waterfront-witness').value,showDirectory=$('waterfront-directory').checked,g=geometry(),s=selected(),token=$('token').value,reference=state?.reference,district=s?.districtId;clearWaterfront();
 if(!g||!s)return;
 const valid=()=>state?.reference===reference&&selected()?.districtId===district&&$('token').value===token&&geometry()===g&&$('waterfront-directory').checked===showDirectory;
 try{
  const q=new URLSearchParams({districtId:district,reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest}),res=await fetch('/f-draft/waterfront?'+q,{headers:{authorization:'Bearer '+token}}),p=await res.json();if(!res.ok){const err=Error(p.error??'原水源未核');err.status=res.status;throw err;}
  const {waterfrontDigest,...body}=p.waterfront??{};
  if(!valid()||p.schema!=='xl-map-02-f-selected-waterfront-v1'||p.reference!==reference||p.districtId!==district||p.sourceDigest!==loaded.sourceDigest||p.snapshotDigest!==state.snapshotDigest||p.packageDigest!==state.packageDigest||p.layerDigest!==s.layerDigest||p.activationEligible!==false||body.sourceDigest!==loaded.sourceDigest||JSON.stringify(body.aPin)!==JSON.stringify(state.aPin)||body.geometryChanged!==false||body.activationEligible!==false||await digestJSON(body)!==waterfrontDigest||!valid())throw Error('原滨水证据摘要/版本不符');
  const rows=body.witnesses;if(!rows?.length)throw Error('原地理见证点缺失');
  for(const r of rows){if(await digestJSON(r.source)!==r.sourceDigest||r.originalShoreline!==null||r.verifiedOppositeBankLink!==null)throw Error('原滨水实况源摘要不符');}
  if(!valid())throw Error('原滨水授权或版本已变化');
  const chosen=rows.find(r=>String(r.tileKey)===prior)??rows[0];for(const r of rows){const o=document.createElement('option');o.value=String(r.tileKey);o.textContent=(r.riverId??'无目录河道（原聚居中心）')+' · 原块 '+r.tileKey;$('waterfront-witness').append(o);}$('waterfront-witness').value=String(chosen.tileKey);
  const m=body.summary;$('waterfront-details').textContent='原河道目录 '+(body.declaredRiverIds.join('、')||'本区无目录河道')+'；原目录点 '+m.cataloguePointOccurrences+'（≤100m）；原河邻格 '+m.originalCatalogueNeighbourTiles+'，原聚居目录中心 '+m.settlementCatalogueCentres+' / 邻格 '+m.originalSettlementNeighbourTiles+'，去重实际原块 '+m.originalUniqueSourceTiles+'。原water/canal/port/harbor/lake模型标记 '+m.waterFeatureFlaggedTiles+'、目录实况水碰撞 '+m.sourceWaterCollisionPoints+'，连续可核岸线 '+m.verifiedContinuousShoreline+'、对岸连接 '+m.verifiedOppositeBankConnections+'。未观测≠全区没有水；湿地景观标签不等实水。原岸线、真实权限、运营均未知；不造水或桥。';
  const mod=await import('/f-engine/development/map-versioning/xl-map-02-f-engine-preview.mjs');if(!valid())throw Error('原滨水授权或版本已变化');
  const pair=mod.renderOriginalWaterfrontComparison({witness:chosen,showDirectory});if(!valid())throw Error('原滨水授权或版本已变化');
  $('waterfront-source').replaceChildren(pair.source);$('waterfront-candidate').replaceChildren(pair.proposal);$('waterfront-render-details').textContent=JSON.stringify({...pair.metrics,waterfrontDigest},null,2);
 }catch(e){clearWaterfront();if(e.status===403||e.status===409){cache.clear();clearGeometry();}throw e;}
}
function frontageCurrent(){return frontageData?.facades?.find(o=>o.id===$('frontage-building').value)??null;}
function sectionCurrent(){return frontageData?.sections?.find(o=>o.segmentId===$('frontage-section').value)??null;}
function elevation(svg,f,visual){
 svg.replaceChildren();if(!f)return;
 const w=f.frontWidthM,h=f.sourceModelHeightM,margin=Math.max(.6,w*.08);svg.setAttribute('viewBox',[-margin,-margin,w+2*margin,h+2*margin].join(' '));
 facadeDrawing(svg,f,visual);
}
function facadeDrawing(svg,f,visual){
 const w=f.frontWidthM,h=f.sourceModelHeightM,palette=draftStyle().facadePalette,design=frontageData.design;
 svg.append(el('rect',{x:0,y:0,width:w,height:h,fill:visual?palette[0]:'#c9c3b5',stroke:'#48504a','stroke-width':.10,'data-facade-shell':f.id}));
 if(visual){
  const width=Math.min(.25,w*.04),band=Math.min(.24,h*.035),door=f.doorProjectionM;
  if(design.band==='vertical')for(let x=design.rhythmM/2;x+width<w;x+=design.rhythmM){
   if(door!==null&&Math.abs(x-door)<1)continue;
   svg.append(el('rect',{x,y:band,width,height:Math.max(.03,h-band*2),fill:palette[design.accent],'fill-opacity':.8,'data-painted-band':'true'}));
  }else{
   const bands=design.band==='low-horizontal'?1:Math.max(1,Math.min(f.sourceModelLevels??1,12));
   for(let j=1;j<=bands;j++){const y=design.band==='low-horizontal'?Math.max(0,h*.72-band):h*j/(bands+1);
    for(let x=width;x<w-width;x+=design.rhythmM){const span=Math.min(design.rhythmM-.12,w-width-x);if(span<=0)continue;
     svg.append(el('rect',{x,y,width:span,height:Math.min(band,h-y),fill:palette[design.accent],'data-painted-band':'true'}));}}

  }
  svg.append(el('rect',{x:width,y:.03,width:Math.max(.03,w-2*width),height:band,fill:palette[1],'data-painted-band':'true'}));
 }
 if(f.doorProjectionM!==null){const n=el('circle',{cx:f.doorProjectionM,cy:h,r:Math.min(.18,w*.035),fill:'#2759a0','data-facade-door':f.id});const t=el('title');t.textContent='原门沿立面投影点，不表示门洞尺寸';n.append(t);svg.append(n);}
}
function streetGroupCurrent(){return frontageData?.streetGroups?.find(g=>g.id===$('frontage-group').value)??null;}
function drawStreetGroup(){
 const g=streetGroupCurrent();const a=$('frontage-group-original'),b=$('frontage-group-candidate');a.replaceChildren();b.replaceChildren();
 if(!g){$('frontage-group-details').textContent='此原楼栋无已核同街侧多楼栋投影；不推测相邻建筑。';return;}
 const members=g.members.map(m=>({m,f:frontageData.facades.find(f=>f.id===m.id)})),height=Math.max(...members.map(x=>x.f.sourceModelHeightM)),length=g.lengthM,margin=Math.max(.8,length*.06);
 for(const [svg,visual] of [[a,false],[b,true]]){
  svg.setAttribute('viewBox',[-margin,-margin,length+margin*2,height+margin*2].join(' '));
  svg.append(el('line',{x1:0,y1:height,x2:length,y2:height,stroke:'#48504a','stroke-width':.08,'data-street-ground':g.id}));
  for(const gap of g.gaps){const x=gap.offsetM,w=gap.lengthM;
   svg.append(el('line',{x1:x,y1:height+.2,x2:x+w,y2:height+.2,stroke:'#696f63','stroke-dasharray':'.15 .1','stroke-width':.09,'data-source-gap':w}));}
  for(const {m,f} of members){
   const building=el('g',{transform:'translate('+m.offsetM+' '+(height-f.sourceModelHeightM)+')','data-street-source':f.id,'data-offset-m':m.offsetM,'data-width-m':m.widthM});
   facadeDrawing(building,f,visual);if(f.modelFloorConflict)building.append(el('line',{x1:0,y1:0,x2:f.frontWidthM,y2:0,stroke:'#b24d2d','stroke-width':.16,'stroke-dasharray':'.25 .15','data-model-level-conflict':'true'}));
   if(f.id===$('frontage-building').value)building.append(el('rect',{x:0,y:0,width:f.frontWidthM,height:f.sourceModelHeightM,fill:'none',stroke:'#2858a4','stroke-width':.12,'data-street-selected':'true'}));
   const label=el('title');label.textContent=f.id+' · '+f.use+' · 原门朝向 '+f.facing;building.append(label);svg.append(building);
  }
 }
 $('frontage-group-details').textContent=g.blockKey+' / 原朝向 '+g.facing+' / '+members.length+'实际楼栋 / 投影全长 '+length+'m / 可见源间距 '+(g.gaps.length?g.gaps.map(x=>x.lengthM+'m').join('、'):'无正投影间距')+(g.projectionOverlap?'（原投影有重叠，非同一平面实体）':'')+'；米尺与原楼栋序列相同，空隙不是通行许可，实际连续性尚未核；原使用权不变。';
}
function selectStreetGroupForBuilding(){
 const f=frontageCurrent(),g=frontageData?.streetGroups?.find(g=>g.members.some(m=>m.id===f?.id));$('frontage-group').value=g?.id??'';
}
function sectionDrawing(section){
 const svg=$('frontage-section-svg');svg.replaceChildren();if(!section)return;
 const a=section.footwayWidthM.negative??0,b=section.footwayWidthM.positive??0,w=section.roadWidthM,total=a+w+b,margin=Math.max(1,total*.07),h=1;
 svg.setAttribute('viewBox',[-margin,-.8,total+margin*2,3.8].join(' '));
 const fill=(x,y,w,color,label)=>{if(w>0)svg.append(el('rect',{x,y,width:w,height:h,fill:color,stroke:'#6f776f','stroke-width':.06,...label}));};
 for(const [i,y] of [0,1.7].entries()){
  fill(0,y,a,'#d2d4c8',{'data-section-footway':'negative'});
  fill(a,y,w,'#838a88',{'data-section-road':i?'candidate':'source'});
  fill(a+w,y,b,'#d2d4c8',{'data-section-footway':'positive'});
  if(i){const side=section.visualStripSide,width=section.visualStripWidthM,available=side==='negative'?a:b;
   const x=side==='negative'?(a-width)/2:a+w+(b-width)/2;if(available>=width)svg.append(el('rect',{x,y:y+.1,width,height:.8,fill:draftStyle().pavingColor,'data-existing-visual-strip':'true'}));
  }
 }
 const t=el('title');t.textContent='上原截面，下纯视觉候选。未核侧不画假宽度；机动车道、原足道与实际通行几何不变。';svg.append(t);
}
function scaleRuler(svg,rows){
 svg.replaceChildren();svg.setAttribute('viewBox',[0,0,330,Math.max(70,rows.length*30+10)].join(' '));
 const max=Math.max(1,...rows.flatMap(r=>r.range??[]).filter(Number.isFinite)),X=135,width=185;
 rows.forEach((row,i)=>{
  const y=i*30+17,label=el('text',{x:5,y:y+4,'font-size':11,fill:'#263e37'});label.textContent=row.label;svg.append(label);
  if(!row.range){const t=el('text',{x:X,y:y+4,'font-size':11,fill:'#805329'});t.textContent='未核';svg.append(t);return;}
  const [lo,hi]=row.range,scale=v=>v/max*width;
  svg.append(el('rect',{x:X,y:y-6,width:scale(hi),height:12,fill:row.kind==='original'?'#668e82':'#d7c7ab',stroke:'#5d685e','stroke-width':.5,'data-scale-kind':row.kind,'data-scale-id':row.id,'data-measure-lo':lo,'data-measure-hi':hi}));
  if(lo!==hi)svg.append(el('rect',{x:X+scale(lo),y:y-6,width:Math.max(.6,scale(hi-lo)),height:12,fill:'#ca9a56','data-case-interval':row.id}));
  const t=el('title');t.textContent=row.label+' '+(lo===hi?lo:lo+'–'+hi);svg.append(t);
 });
}
function showNanjingReference(f,s){
 const n=frontageData?.nanjingScale;if(!n){clearReferenceScale();return;}
 const road=n.roads.find(r=>r.id===s?.segmentId),building=n.buildings.find(r=>r.id===f?.id),node=n.sites.find(r=>r.id===sceneSelection);
 const original=(id,label,value)=>({id,label:label+(value===null?' 未核':' '+value),kind:'original',range:value===null?null:[value,value]});
 const reference=(id,label,range)=>({id,label:label+' '+(range[0]===range[1]?range[0]:range.join('–')),kind:'reference',range});
 scaleRuler($('reference-road'),road?[original(road.id,'原车路',road.sourceRoadWidthM),original(road.id+'-components','原组成合计',road.knownComponentSumM),...road.referenceCases.map((r,i)=>reference(r.id,i?'案例B街幅':'案例A街幅',r.rangeM))]:[]);
 scaleRuler($('reference-building'),building?[original(building.id,'原模型层',building.modelLevels),original(building.id+'-source','原地块记录层',building.rawLotLevels),reference(building.referenceCase,'案例A报道层',building.referenceStoreys)]:[]);
 scaleRuler($('reference-space'),node?[original(node.id,'原开放样本',node.originalSampleAreaM2),reference(node.referenceCase,'案例C面积',node.referenceAreaM2)]:[]);
 const relation=v=>({'within-reference-numeric-only':'仅数值落在区间','below-reference-numeric-only':'仅数值低于案例','above-reference-numeric-only':'仅数值高于案例','unknown':'不具备数值比较'})[v]??'未核';
 const currentBlock=engineBlockCurrent()?.key,match=b=>currentBlock===b?'（当前原引擎块）':'（与当前原引擎选择分开）';
 $('reference-details').textContent=[
  '原区 '+n.districtId+'；原'+n.roads.length+'断面、'+n.buildings.length+'模型、'+n.sites.length+'开放矩形；非南京复制、非设计法规/实测验收。',
  road?'原断面 '+road.id+match(road.blockKey)+'，车路 '+(road.sourceRoadWidthM??'未知')+'m，两侧样本 '+(road.sourceFootwayNegativeM??'未知')+' / '+(road.sourceFootwayPositiveM??'未知')+'m，原车路+两侧足道组成宽 '+(road.knownComponentSumM??'未知')+'m；原全街幅与法定红线未知。'+road.referenceCases.map(r=>r.rangeM.join('–')+'m '+relation(r.numericRelation)).join('；')+'。现有 '+road.existingVisualStripWidthM+'m为纯视觉条带，原道路几何不改。':'未选原断面。',
  building?'原楼 '+building.id+match(building.blockKey)+'，原用途 '+building.sourceUse+'；渲染模型 '+(building.modelLevels??'未知')+'层、原地块层 '+(building.rawLotLevels??'未知')+' / '+building.levelBasis+'，'+relation(building.modelLevelRelation)+'；案例A仅两栋实际小商业4–5层，原实际楼层、小商业尺度等价性及法定高度仍未知。':'未选原楼。',
  node?'原开放地面 '+node.id+match(node.blockKey)+'，原矩形样本 '+(node.originalSampleAreaM2??'未知')+'㎡；案例C约10–15㎡ '+relation(node.numericRelation)+'，实际合法公共面积、产权、维护与设置权利均未核。':'未选已核开放地面。',
  '案例D的1100m绿道、1800㎡透水铺装和729㎡下凹绿地为现实项目尺度，不能与单原样本或原视觉铺装等价。南京原案例曲率/树距未提供，保留青岚原几何与原树；不生成假河道或假栽植。'
 ].join('\\n');
 const ul=$('reference-sources');ul.replaceChildren();for(const r of n.references){const li=text('li','');const a=text('a',r.sourceCase+' · '+r.publisher+' · '+r.published);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';li.append(a,text('span','；'+r.metricScope));ul.append(li);}
}
function drawFrontage(){
 const data=frontageData,f=frontageCurrent(),s=sectionCurrent();
 if(!data)return;
 elevation($('frontage-original'),f,false);elevation($('frontage-candidate'),f,true);sectionDrawing(s);drawStreetGroup();showNanjingReference(f,s);
 const owner=loaded?.publicScene?.architecture?.objects?.find(o=>o.source.id===f?.id&&o.source.localScene);
 const lines=['本区 '+data.districtId+' / '+data.design.zh+'；源楼栋 '+data.coverage.originalFacades+'，原朝向对道路 '+data.coverage.roadAlignedFacades+'，原可关联F视觉街段 '+data.coverage.facadesWithExistingVisualSegment+'，原视觉铺装关联 '+data.coverage.facadesWithExistingVisualPaving+'，层数口径冲突 '+data.coverage.modelFloorConflicts+'，实际断面 '+data.coverage.sourceSections,
  f?'原ID '+f.id+' / '+f.use+' / 原朝向 '+(f.facing??'未知')+'；模型立面 '+f.frontWidthM+'m × '+f.sourceModelHeightM+'m，模型层 '+f.sourceModelLevels+'，源层 '+(f.sourceLotLevels??'未知')+(f.modelFloorConflict?'（模型层与原记录冲突，不作实际层数）':'')+'；原门 '+f.sourceDoorWorld.join(','):'未选楼栋',
  f?'原面对道路 '+f.roadFacingStatus+'，B门缘 '+f.sourceDoorRoadEdgeStatus+'，墙至原路缘样本 '+(f.wallToSampledRoadEdgeM??'未知')+'m（非法定退界）；原F视觉铺装关联 '+f.existingVisualPavingIds.length+'、独立街段关联 '+f.existingVisualSegmentIds.length+'；原实际楼高未知。':'',
  owner?'A/C/D公开原占地 '+owner.source.footprintAreaM2+'㎡ / 摘要 '+owner.source.sourceRegistryDigest+'；'+(JSON.stringify(owner.source.footprint)===JSON.stringify(f.sourceFootprintWorld)?'原模型占地精确一致':'同源ID但模型占地口径不同，分列不合并')+'；'+(owner.housing?'C原楼层 '+owner.housing.sourceFloorCount+'；'+owner.housing.candidateGeometryStatus+'；':'')+(owner.dCandidates.length?'D原局部包络 '+owner.dCandidates[0].existingEnvelope.widthM.toFixed(2)+'×'+owner.dCandidates[0].existingEnvelope.depthM.toFixed(2)+'m / '+owner.dCandidates[0].existingEnvelope.face+'；':'')+'D/C未放置候选不在此立面图。':'C/D/A公开精确同楼栋尺度未核或未接入；仅原游戏模型。',
  s?'原街段 '+s.segmentId+'；样本车路 '+s.roadWidthM+'m；两侧足道 '+(s.footwayWidthM.negative??'未知')+' / '+(s.footwayWidthM.positive??'未知')+'m；原已核视觉条带 '+s.visualStripWidthM+'m，未涂宽 '+s.remainingUnpaintedWidthM+'m（未涂不等于占用）。':'未选断面',
  '候选仅同一源模型外墙的分格、颜色与既有F铺装，不改楼高、轮廓、门洞、道路、人行净宽、权限或签署。'];
 $('frontage-details').textContent=lines.join('\\n');
}
async function loadFrontage(){
 const s=selected();frontageData=null;clearStreetGroup();clearEngine();$('frontage-original').replaceChildren();$('frontage-candidate').replaceChildren();$('frontage-section-svg').replaceChildren();$('frontage-details').textContent='等待授权原源读取…';
 if(!s||!loaded)return;
 const token=$('token').value,reference=state.reference,source=loaded.sourceDigest,valid=()=>state?.reference===reference&&selected()?.districtId===s.districtId&&$('token').value===token&&loaded?.sourceDigest===source;
 const q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest});
 const path='/f-draft/frontage?'+q,old=frontageCache.get(path);
 try{
  const res=await fetch(path,{headers:{authorization:'Bearer '+token,...(old?.etag?{'if-none-match':old.etag}:{})}});let r;
  if(res.status===304){if(!old)throw Error('缺少原立面缓存');r=old.result;}else{r=await res.json();if(!res.ok){const error=Error(r.error??'立面源证据未核');error.status=res.status;throw error;}}
  if(!valid())throw Error('原立面授权或选区已变化');const f=r.frontage,{frontageDigest,...core}=f??{};
  if(r.schema!=='xl-map-02-f-selected-frontage-v1'||r.districtId!==s.districtId||r.reference!==state.reference||r.layerDigest!==s.layerDigest||
    r.sourceDigest!==loaded.sourceDigest||r.activationEligible!==false||f.sourceDigest!==loaded.sourceDigest||f.geometryChanged!==false||
    await digestJSON(core)!==frontageDigest)throw Error('立面源摘要或版本不符');
  if(!valid())throw Error('原立面授权或选区已变化');frontageData=f;frontageCache.set(path,{etag:res.headers.get('etag')??old?.etag,result:r});while(frontageCache.size>1)frontageCache.delete(frontageCache.keys().next().value);
  if(r.capacityContext)updateCapacityContext(r.capacityContext);
  const building=$('frontage-building'),section=$('frontage-section');building.replaceChildren();section.replaceChildren();
  for(const o of f.facades){const n=text('option',o.id+' · '+o.use+' · '+o.facing);n.value=o.id;building.append(n);}
  for(const o of f.sections){const n=text('option',o.segmentId+' · '+o.roadWidthM+'m');n.value=o.segmentId;section.append(n);}
  building.value=(f.facades.find(x=>x.roadFacingStatus==='source-facing-road-side'&&!x.modelFloorConflict&&x.existingVisualSegmentIds.length)??f.facades.find(x=>x.roadFacingStatus==='source-facing-road-side'&&!x.modelFloorConflict&&x.existingVisualPavingIds.length)??f.facades[0])?.id??'';
  section.value=f.sections[0]?.segmentId??'';const group=$('frontage-group');const none=text('option','未核同街侧多楼栋');none.value='';group.append(none);for(const g of f.streetGroups){const n=text('option',g.blockKey+' · '+g.facing+' · '+g.members.length+'栋');n.value=g.id;group.append(n);}selectStreetGroupForBuilding();drawFrontage();const blocks=$('engine-block'),keep=String(engineBlockSelection??blocks.value);blocks.replaceChildren();for(const g of geometry().blocks){const o=text('option',String(g.key));o.value=String(g.key);blocks.append(o);}blocks.value=geometry().blocks.some(g=>String(g.key)===keep)?keep:String(frontageCurrent()?.blockKey??geometry().blocks[4].key);engineBlockSelection=geometry().blocks.find(g=>String(g.key)===blocks.value)?.key??null;drawLocalNavigator();drawCityNavigator();
 }catch(e){frontageData=null;frontageCache.clear();engineModule?.clearOriginalEngineResources();if(e.status===403||e.status===409){cache.clear();clearGeometry();}$('frontage-building').replaceChildren();$('frontage-section').replaceChildren();$('frontage-details').textContent='未核原立面：'+e.message;throw e;}
}
function drawPatternDirectionDiagram(pattern,block,frame){
 const svg=$('engine-frontage-direction-map');svg.replaceChildren();if(!pattern)return;
 svg.setAttribute('viewBox','0 0 '+frame.widthWorldUnits+' '+(frame.heightWorldUnits+50));const rows=pattern.rows.filter(r=>r.blockKey===block.key),dirs={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]},xy=p=>[p[0]-block.x,p[1]-block.y];
 const fills={residential:'#e1cfac',retail:'#d9ba87',office:'#b2c4ca',education:'#bdcca0',healthcare:'#c9d0bd',civic:'#cebda9'};
 for(const r of rows){const [x,y,w,h]=r.sourceFootprintWorld,p=xy([x,y]),d=xy(r.sourceDoorWorld),dir=dirs[r.sourceFacing];
  const wall=el('rect',{x:p[0],y:p[1],width:w,height:h,fill:fills[r.sourceUse]??'#dbd3c7',stroke:'#5d584c','stroke-width':3});svg.append(wall);
  if(!dir)continue;
  const [dx,dy]=dir,end=[d[0]+dx*32,d[1]+dy*32],left=[end[0]-dx*10-dy*6,end[1]-dy*10+dx*6],right=[end[0]-dx*10+dy*6,end[1]-dy*10-dx*6];
  const g=el('g',{'data-source-door-direction':r.id,'data-facing':r.sourceFacing,'data-source-use':r.sourceUse});g.append(el('circle',{cx:d[0],cy:d[1],r:5,fill:'#313934'}),el('polyline',{points:[d,end].map(q=>q.join(',')).join(' '),stroke:'#276a6a','stroke-width':4,fill:'none'}),el('polyline',{points:[left,end,right].map(q=>q.join(',')).join(' '),stroke:'#276a6a','stroke-width':4,fill:'none'}));
  const title=el('title');title.textContent=r.id+' / '+r.sourceUse+' / '+r.sourceFacing+'（箭头仅原门朝向示意，不是原道路或地面标识）';g.append(title);svg.append(g);
 }
 const scaleStart=18,scaleY=frame.heightWorldUnits+20,scaleEnd=scaleStart+frame.worldUnitsPerMetre*5,bar=el('g',{'data-original-source-scale-m':'5'});bar.append(el('line',{x1:scaleStart,y1:scaleY,x2:scaleEnd,y2:scaleY,stroke:'#273c38','stroke-width':4}),el('line',{x1:scaleStart,y1:scaleY-6,x2:scaleStart,y2:scaleY+6,stroke:'#273c38','stroke-width':3}),el('line',{x1:scaleEnd,y1:scaleY-6,x2:scaleEnd,y2:scaleY+6,stroke:'#273c38','stroke-width':3}));const label=el('text',{x:scaleEnd+8,y:scaleY+6,'font-size':19,fill:'#273c38'});label.textContent='5 m 原平面尺';bar.append(label);svg.append(bar);
}
async function engineComparison(){
 const begun=performance.now(),prior=String(engineBlockSelection??$('engine-block').value),token=$('token').value,reference=state?.reference,district=selected()?.districtId,mode=$('engine-mode').value,showReview=$('engine-review-visible').checked,showDesign=$('engine-microspace-design').checked,focusMicrospace=$('engine-microspace-focus').checked,showPattern=$('engine-pattern-visible').checked;clearEngine('重核原区授权与原源摘要…');await loadFrontage();const authorizationReadMs=performance.now()-begun;
 const valid=()=>state?.reference===reference&&selected()?.districtId===district&&$('token').value===token&&$('engine-mode').value===mode&&$('engine-review-visible').checked===showReview&&$('engine-microspace-design').checked===showDesign&&$('engine-microspace-focus').checked===focusMicrospace&&$('engine-pattern-visible').checked===showPattern;
 const g=geometry(),f=frontageData;if(!g||!f||!valid())throw Error('原游戏选区未通过授权读取');
 if(g.blocks.some(b=>String(b.key)===prior)){$('engine-block').value=prior;engineBlockSelection=g.blocks.find(b=>String(b.key)===prior).key;}drawLocalNavigator();drawCityNavigator();
 const block=g.blocks.find(b=>String(b.key)===$('engine-block').value);if(!block)throw Error('未选原街块');
 let renderSource=g,renderStyle=draftStyle(),renderVisible=$('visible').checked,stageReadMs=0,stage=null,surveyReview=null,surveySource=null,surveyDesign=false,surveyReadMs=0,frontagePattern=null,patternReadMs=0;
 if(mode==='stage'){
  const t=performance.now(),s=selected(),q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest});
  try{
   const res=await fetch('/f-draft/engine-snapshot?'+q,{headers:{authorization:'Bearer '+token}}),payload=await res.json();if(!res.ok){const e=Error(payload.error??'原A快照未核');e.status=res.status;throw e;}
   if(!valid()||geometry()!==g||frontageData!==f)throw Error('原A视觉stage授权或版本已变化');
   const {canonicalAObjectEvidence,validateEngineStageProjection}=await import('/f-engine/development/map-versioning/xl-map-02-f-engine-stage.mjs');
   const parsed=await validateEngineStageProjection(payload,{source:g,expected:{districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest,sourceDigest:loaded.sourceDigest,aVisualDigest:loaded.aVisualDigest,journalPin:state.journalPin,currentStage:state.currentDurableStage??null,selectedStage:s.durableStage??null},digest:digestJSON,ownerDigest:x=>digestText(canonicalAObjectEvidence(x))});
   if(!valid()||geometry()!==g||frontageData!==f)throw Error('原A视觉stage授权或版本已变化');
   renderSource=parsed.source;renderStyle=parsed.style??renderStyle;renderVisible=parsed.applied;
   stage={status:parsed.status,applied:parsed.applied,currentStageId:payload.currentStage?.stageId??null,selectedStageId:payload.selectedStage?.stageId??null,
    snapshotDigest:payload.snapshotDigest,journalPin:payload.currentStage?.journalPin??null,projectionDigest:payload.projectionDigest,visualDigest:payload.aVisualDigest,physicalDigest:payload.aPhysicalDigest,
    indexCount:parsed.indexCount,actualReadRecords:parsed.recordCount,sourceIDs:payload.refs.map(r=>r.id),actualSelectedStyle:parsed.style};
   stageReadMs=performance.now()-t;
  }catch(e){engineModule?.clearOriginalEngineResources();if(e.status===403||e.status===409){cache.clear();clearGeometry();}throw e;}
 }else if(mode==='frontage-pattern'){
  const t=performance.now(),s=selected(),q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest});
  try{
   const res=await fetch('/f-draft/frontage-pattern?'+q,{headers:{authorization:'Bearer '+token}}),p=await res.json();if(!res.ok){const e=Error(p.error??'原前脸线形未核');e.status=res.status;throw e;}
   const {patternDigest,...body}=p.pattern??{};
   if(!valid()||p.schema!=='xl-map-02-f-selected-frontage-pattern-v1'||p.reference!==reference||p.districtId!==district||p.sourceDigest!==loaded.sourceDigest||p.snapshotDigest!==state.snapshotDigest||p.packageDigest!==state.packageDigest||p.layerDigest!==s.layerDigest||p.activationEligible!==false||body.frontageDigest!==f.frontageDigest||body.sourceDigest!==loaded.sourceDigest||body.geometryChanged!==false||body.activationEligible!==false||await digestJSON(body)!==patternDigest||!valid())throw Error('原前脸线形摘要/版本不符');
   frontagePattern=p.pattern;patternReadMs=performance.now()-t;renderVisible=false;
  }catch(e){engineModule?.clearOriginalEngineResources();if(e.status===403||e.status===409){cache.clear();clearGeometry();}throw e;}
 }else if(mode==='survey'){
  const t=performance.now();await loadAlternatives();if(!valid()||geometry()!==g||frontageData!==f||!alternativeData)throw Error('原备选调查授权或版本已变化');
  surveySource=alternativeData;surveyReview=surveySource;surveyDesign=showReview&&showDesign;surveyReadMs=performance.now()-t;renderVisible=false;
 }
 const start=performance.now(),mod=await import('/f-engine/development/map-versioning/xl-map-02-f-engine-preview.mjs'),importMs=performance.now()-start;
 if(!valid()||geometry()!==g||frontageData!==f){mod.clearOriginalEngineResources();throw Error('原游戏选区或授权已变化');}engineModule=mod;const angle=Number($('engine-angle').value)*Math.PI/180;
 let pair;try{pair=mod.renderOriginalEngineComparison({geometry:renderSource,frontage:f,blockKey:block.key,angle,scale:Number($('engine-scale').value),style:renderStyle,visible:renderVisible,surveyReview,surveyDesign,bFootwayEvidence:mode==='survey'?footwayEvidence:null,surveyMarkersVisible:mode==='survey'?showReview:true,focusMicrospace:mode==='survey'&&focusMicrospace,frontagePattern:mode==='frontage-pattern'&&showPattern?frontagePattern:null});}catch(e){mod.clearOriginalEngineResources();clearEngine();throw e;}
 pair.source.setAttribute('aria-label','原游戏真实源渲染');pair.proposal.setAttribute('aria-label','原游戏视觉候选渲染');
 if(!valid())throw Error('原游戏授权已变化');drawPatternDirectionDiagram(mode==='frontage-pattern'&&showPattern?frontagePattern:null,block,pair.metrics.sourceBlockFrame);$('engine-source').replaceChildren(pair.source);$('engine-candidate').replaceChildren(pair.proposal);
 const m=pair.metrics,fr=m.sourceBlockFrame;$('engine-source-scale').textContent='原区 '+district+' / 原块 '+block.key+' / 原世界格原点 '+fr.origin.join(', ')+'；原平面 '+(fr.widthWorldUnits/fr.worldUnitsPerMetre).toFixed(2)+' × '+(fr.heightWorldUnits/fr.worldUnitsPerMetre).toFixed(2)+'m；'+fr.worldUnitsPerMetre+'世界单位/m。相机源坐标 '+m.x+', '+m.y+'（斜投影不是屏幕米尺）。';$('engine-details').textContent=JSON.stringify({...m,mode,authorizationReadMs,stageReadMs,surveyReadMs,patternReadMs,importMs,comparisonTotalMs:performance.now()-begun},null,2);
 $('engine-stage-details').textContent=stage?JSON.stringify(stage,null,2):surveySource?JSON.stringify({status:showReview?'original-source-review-only-not-stage':'original-source-review-hidden-not-stage',surveyDigest:surveySource.surveyDigest,completeNarrowVisualRuns:surveySource.summary.sourceNarrowVisualReviewRuns,sourceMicrospaceSamples:surveySource.summary.originalMicrospaceSamples,overlapsPriorOpenSamples:surveySource.summary.alternativeOverlapsOriginalReviewCount,microspaceColourDesignShown:surveyDesign,actualPlacements:0},null,2):frontagePattern?JSON.stringify({status:showPattern?'original-front-face-pattern-review-only-not-stage':'original-front-face-pattern-hidden-not-stage',patternDigest:frontagePattern.patternDigest,profile:frontagePattern.profile,summary:frontagePattern.summary,selectedBlock:frontagePattern.rows.filter(r=>r.blockKey===block.key).map(r=>({id:r.id,sourceUse:r.sourceUse,sourceFacing:r.sourceFacing,frontWidthM:r.frontWidthM,stampSupported:r.originalStampSupported,unsupportedReason:r.stampUnsupportedReason,bayCount:r.bayCount,visualBayWidthM:r.visualBayWidthM,directionMarkStatus:r.directionMarkStatus})),actualNewSigns:0},null,2):'当前为尚未暂存的视觉控制预览；不声称原A durable stage。';
}
function architectureObject(){return loaded?.publicScene?.architecture?.objects?.find(o=>o.source.id===$('architecture-object').value)??null;}
function architectureOptions(obj){
 const options=(obj?.dCandidates??[]).map((p,i)=>({id:'D-'+i,label:p.programme+' / '+(p.placement==='existing-envelope'?'既有包络候选':'未放置候选'),kind:'D',value:p}));
 if(obj?.housing)options.push({id:'C',label:'C住宅公开候选（无私号）',kind:'C',value:obj.housing});
 return options;
}
function architectureDetails(){
 const review=loaded?.publicScene?.architecture,obj=architectureObject(),option=architectureOptions(obj).find(o=>o.id===$('architecture-option').value);
 const original=$('architecture-original'),candidate=$('architecture-candidate'),image=$('architecture-d-svg');original.replaceChildren();candidate.replaceChildren();candidate.hidden=false;image.hidden=true;
 if(!obj){$('architecture-details').textContent='当前区暂无A精确原建筑候选连接：'+(review?.reason??'来源待核')+'。不推断产权或实际容量。';return;}
 $('architecture-link').disabled=!obj.linkedNodes.some(x=>x.status==='original-static-pedestrian-sample');
 const s=obj.source,c=obj.reviewConditions,r=s.footprint,b=s.collisionRectangle,unit=24,X=u=>(u-r[0])/unit,Y=v=>(v-r[1])/unit;
 const w=r[2]/unit,h=r[3]/unit,left=b?Math.min(0,X(b[0]),X(s.door[0])):Math.min(0,X(s.door[0])),top=b?Math.min(0,Y(b[1]),Y(s.door[1])):Math.min(0,Y(s.door[1]));
 const right=b?Math.max(w,X(b[0]+b[2]),X(s.door[0])):Math.max(w,X(s.door[0])),bottom=b?Math.max(h,Y(b[1]+b[3]),Y(s.door[1])):Math.max(h,Y(s.door[1]));
 original.setAttribute('viewBox',[left-1,top-1,right-left+2,bottom-top+2].join(' '));
 if(b)original.append(el('rect',{x:X(b[0]),y:Y(b[1]),width:b[2]/unit,height:b[3]/unit,fill:'none',stroke:'#a56c38','stroke-width':.13,'stroke-dasharray':'.5 .3','data-source-collision':'true'}));
 original.append(el('rect',{x:0,y:0,width:w,height:h,fill:'#d4cbb6',stroke:'#575d56','stroke-width':.12,'data-source-footprint':'true'}));
 original.append(el('circle',{cx:X(s.door[0]),cy:Y(s.door[1]),r:.26,fill:'#2759a0','data-source-architecture-door':'true'}));
 const roleNames={'old-centre-mixed-use':'老城混合使用：短街区服务与原街巷连续','modern-subcentre':'现代次中心：服务节点与换乘街段衔接','wetland-service-town':'滨水敏感小镇：保留水体与现有公共地面','industry-and-logistics-town':'产业物流镇：保留既有交通与社区门点','rural-service-town':'乡村服务镇：近邻服务与原有住宅门点'};
 const lines=['原建筑 '+s.id+' / '+s.use+' / '+(s.name??'区级C源候选（不在局部窗口）'),'A原占地 '+s.footprintAreaM2+'㎡；尺寸 '+w.toFixed(2)+'×'+h.toFixed(2)+'m；源楼层 '+(s.sourceLevels??'未知')+'；原门B边缘 '+s.sourceDoorRoadEdgeStatus,
  'A记录 '+s.sourceRegistryDigest+'；原门目录 '+(s.entranceRegistryExact?'精确':'未核')+'；原占地在旧碰撞盒内 '+(s.insideCollision?'是':'未核'),
  '区型 '+(roleNames[review.role]??review.role)+'；原建筑记录 '+review.coverage.registryBuildings+'/'+review.coverage.sourceLots+'；D候选栋 '+review.coverage.dCandidateBuildings+'；C源匹配 '+review.coverage.cSourceRows+'；C候选栋 '+review.coverage.cCandidateBuildings+'；局部窗外真实候选 '+review.coverage.outsideWindowCandidates+'；未核记录 '+review.unknown.length,
  '择优：保留原占地、碰撞、门和静态街段；'+(c.visualEnvelopeReviewEligible?'既有包络具备视觉审查前提，仍未授权实际改造':'既有包络/门/候选功能未齐，保留原建筑')+'；未放置须另核用地、权利、管线和通达。'];
 if(option?.kind==='D'){
  const p=option.value,f=p.floors.find(q=>String(q.level)===$('architecture-floor').value)??p.floors[0],unplaced=p.placement==='unplaced-alternative';
  lines.push('D '+p.programme+' / '+(unplaced?'未放置，非地图建筑':'既有包络候选，未正式改造')+'；候选楼层 '+p.floors.length+'；第 '+f.level+' 层 '+f.widthM+'×'+f.depthM+'m，楼面 '+f.grossM2+'㎡，房间 '+f.roomM2+'㎡，设备 '+f.equipmentM2+'㎡，公共/保留 '+f.commonM2+'㎡。各候选层面积合计 '+p.floors.reduce((n,x)=>n+x.grossM2,0).toFixed(2)+'㎡（不是既成楼面）。'+(p.unplacedDimensions?'未放置首层 '+p.unplacedDimensions.areaM2+'㎡，原地面 '+s.footprintAreaM2+'㎡，未经法权决定坐标。':''));
  lines.push('D原局部包络 '+p.existingEnvelope.widthM.toFixed(2)+'×'+p.existingEnvelope.depthM.toFixed(2)+'m，朝向 '+p.existingEnvelope.face+'，已与A世界轴矩形按原朝向核对。D原档摘要 '+p.archiveDigest+'；未核/冲突 '+p.sourceFailures.map(x=>x.reason).join('、')+'；实际服务容量未知。');
  candidate.hidden=true;
  if(architectureSvg?.buildingId===s.id&&architectureSvg?.level===f.level&&architectureSvg?.placement===p.placement&&architectureSvg?.archiveDigest===p.archiveDigest){
   image.hidden=false;image.setAttribute('src','data:image/svg+xml;charset=utf-8,'+encodeURIComponent(architectureSvg.svg));image.setAttribute('data-owner-d-floor',String(f.level));
   image.setAttribute('data-owner-d-placement',p.placement);lines.push('D原按需SVG摘要 '+architectureSvg.svgDigest+'；未落地、未核实际经营。');
  }else lines.push('D原SVG：'+(architectureSvgStatus||'等待授权按需读取')+'；不另造楼层图。');
 }else if(option?.kind==='C'){
  const p=option.value,cr=p.candidateRectangle;lines.push('C公共外廓投影 '+p.projectionDigest+'；'+p.candidateGeometryStatus+'；原楼层 '+p.sourceFloorCount+'；已核候选楼层记录 '+(p.candidateFloorCount??'未知')+'（0条不代表无住宅）'+'；冲突楼层 '+(p.geometryConflictFloors??'未知')+'；候选外廓 '+(cr?(cr[2]*cr[3]/unit**2).toFixed(2)+'㎡，非落地':'未核')+'；不显示私号/住户/正式供给。');
  if(cr){candidate.setAttribute('viewBox',[-1,-1,cr[2]/unit+2,cr[3]/unit+2].join(' '));candidate.append(el('rect',{x:0,y:0,width:cr[2]/unit,height:cr[3]/unit,fill:'none',stroke:'#a56c38','stroke-width':.14,'stroke-dasharray':'.5 .3','data-unplaced-only':'true'}));}
 }else lines.push('C/D候选平面未核，原源对象不改变。');
 lines.push('原开放节点关联 '+obj.linkedNodes.map(x=>x.candidateId+' / '+x.status+' / '+(x.distanceM??'未知')+'m').join('；')+'；同区E下方模型仅区级，不分摊至此建筑。','实际用途、容量、地权、维修责任和正式建设均未知。');
 $('architecture-details').textContent=lines.join('\\n');
}
async function loadArchitectureFloor(){
 const obj=architectureObject(),option=architectureOptions(obj).find(o=>o.id===$('architecture-option').value),s=selected();
 architectureSvg=null;architectureSvgStatus='';architectureDetails();
 if(!s||option?.kind!=='D')return;
 const p=option.value,level=Number($('architecture-floor').value),q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,
  packageDigest:state.packageDigest,layerDigest:s.layerDigest,buildingId:obj.source.id,registryRecordDigest:obj.source.sourceRegistryDigest,
  archiveManifestDigest:p.archiveManifestDigest,archiveDigest:p.archiveDigest,placement:p.placement,level:String(level)});
 const path='/f-draft/architecture-floor?'+q,old=architectureFloorCache.get(path);
 architectureSvgStatus='正在核对D原候选楼层';architectureDetails();
 try{
  const res=await fetch(path,{headers:{authorization:'Bearer '+$('token').value,...(old?.etag?{'if-none-match':old.etag}:{})}});let result;
  if(res.status===304){if(!old)throw Error('缺少原楼层缓存');result=old.result;}else{result=await res.json();if(!res.ok)throw Error(result.error??'D原候选层未核');}
  const f=result.floor;
  if(result.schema!=='xl-map-02-f-selected-architecture-floor-v1'||result.districtId!==s.districtId||result.reference!==state.reference||result.layerDigest!==s.layerDigest||result.sourceDigest!==loaded.sourceDigest||
   result.reviewDigest!==loaded.publicScene.reviewDigest||result.activationEligible!==false||f?.scope!=='F-D-owner-floor-svg-v1'||f.buildingId!==obj.source.id||f.registryRecordDigest!==obj.source.sourceRegistryDigest||
   f.archiveManifestDigest!==p.archiveManifestDigest||f.archiveDigest!==p.archiveDigest||f.placement!==p.placement||f.level!==level||
   f.placedInActualMap!==false||f.formalCapacity!==null||f.activationEligible!==false||await digestText(f.svg)!==f.svgDigest||
   architectureObject()?.source.id!==obj.source.id||Number($('architecture-floor').value)!==level)throw Error('D原SVG内容或版本不符');
  architectureSvg=f;architectureFloorCache.set(path,{etag:res.headers.get('etag')??old?.etag,result});while(architectureFloorCache.size>4)architectureFloorCache.delete(architectureFloorCache.keys().next().value);
  updateCapacityContext(result.capacityContext);capacityDetails();
 }catch(e){architectureSvg=null;architectureFloorCache.clear();architectureSvgStatus='读取未核，'+e.message;}
 finally{architectureDetails();draw();}
}
async function architectureFloors(){
 const option=architectureOptions(architectureObject()).find(o=>o.id===$('architecture-option').value),select=$('architecture-floor');
 select.replaceChildren();if(option?.kind==='D')for(const f of option.value.floors){const n=text('option','候选第 '+f.level+' 层');n.value=String(f.level);select.append(n);}
 if(select.children.length)select.value=select.children[0].value;select.disabled=!select.children.length;architectureDetails();draw();await loadArchitectureFloor();
}
async function linkArchitecture(){
 const obj=architectureObject(),link=obj?.linkedNodes.find(x=>x.status==='original-static-pedestrian-sample');if(!link)return;
 $('scene-plan').value='none';activePlan=null;chooseScene(link.candidateId);
 if(link.scenario==='hypothetical-primary-closure'){
  const c=sceneCurrent(),idx=c?.primaryClosure?.alternatives?.findIndex(a=>a.serviceDoor.id===obj.source.id&&a.status==='original-static-pedestrian-sample');
  if(idx>=0){$('scene-route').value='alt-'+idx;routeDetails();planDetails();await work(refreshRoutePath);}
 }else{$('scene-route').value='base';routeDetails();planDetails();draw();}
}
async function chooseArchitecture(){
 const obj=architectureObject(),select=$('architecture-option');select.replaceChildren();
 for(const p of architectureOptions(obj)){const o=text('option',p.label);o.value=p.id;select.append(o);}
 if(select.children.length)select.value=select.children[0].value;await architectureFloors();
}
async function populateArchitecture(){
 const review=loaded?.publicScene?.architecture,objects=review?.objects??[],select=$('architecture-object');select.replaceChildren();
 for(const o of objects){const n=text('option',o.source.id+' · '+o.source.use+' · '+o.source.footprintAreaM2+'㎡'+(o.source.localScene?'':' · 区级窗外'));n.value=o.source.id;select.append(n);}
 const selected=objects.find(o=>o.dCandidates.length)??objects.find(o=>o.housing)??objects[0];if(selected)select.value=selected.source.id;
 await chooseArchitecture();
}
function renderMap(svg,d,style,visible,rejected=[],diff={}){
 svg.replaceChildren();if(!d)return;
 const minX=Math.min(...d.blocks.map(g=>g.x)),minY=Math.min(...d.blocks.map(g=>g.y)),X=v=>v-minX,Y=v=>v-minY;
 const z=Math.max(1,Math.min(3,Number($('zoom').value)||1)),w=2520/z,h=2160/z;svg.setAttribute('viewBox',[(2520-w)/2,(2160-h)/2,w,h].join(' '));
 for(const g of d.blocks){
  svg.append(el('rect',{x:X(g.x),y:Y(g.y),width:840,height:720,fill:'#eee9db',stroke:'#a3a69c','data-block':g.key}));
  for(const line of [g.horizontal,g.centerline])svg.append(el('polyline',{points:line.map(([u,v])=>X(u)+','+Y(v)).join(' '),stroke:visible?style.surfacePalette:'#a7aaa1','stroke-width':52,fill:'none',...(diff.surface?{'data-changed-surface':'true','stroke-dasharray':'25 8'}:{})}));
  if(visible){for(const o of d.objects.filter(q=>q.blockKey===g.key&&q.kind==='paving-visual-only')){const [u,v,w,h]=o.localBounds;svg.append(el('rect',{x:X(g.x+u),y:Y(g.y+v),width:w,height:h,fill:style.pavingColor,'data-visual':o.id,...(diff.paving?{'data-changed-visual':'true',stroke:'#a56713','stroke-width':5}:{})}));}
   for(const s of d.segments.filter(q=>q.blockKey===g.key)){const linked=sceneCurrent()?.targetSegmentId===s.id,n=el('polygon',{points:s.candidatePolygon.map(([u,v])=>X(g.x+u)+','+Y(g.y+v)).join(' '),fill:style.pavingColor,stroke:linked?'#1c60b0':diff.paving?'#a56713':'#315c53','stroke-width':linked?12:diff.paving?6:3,'data-visual':s.id,'data-linked-segment':s.id,...(linked?{'data-selected-link':'true'}:{}),...(diff.paving?{'data-changed-visual':'true'}:{})});actionable(n,()=>chooseLinked('segment',s.id),'关联街段 '+s.id);svg.append(n);}
   for(const o of d.objects.filter(q=>q.blockKey===g.key&&q.kind==='tree-review-point-not-planted')){const isRejected=rejected.some(r=>r.candidateSlotId===o.id&&r.alternativeKind==='tree-square');const n=el('rect',{x:X(g.x+o.localPoint[0]-12),y:Y(g.y+o.localPoint[1]-12),width:24,height:24,fill:'none',stroke:isRejected?'#b32124':'#a06e26','stroke-dasharray':'6 4','stroke-width':5,'data-visual':o.id,'data-review-only':'true',...(isRejected?{'data-rejected-physical':'true'}:{})});const title=el('title');title.textContent=isRejected?'假设实体已拒；仅审查符号，未安放':'需审核的候选符号，未安放';n.append(title);svg.append(n);}}
  for(const [i,[u,v,w,h]] of g.boxes.entries())svg.append(el('rect',{x:X(g.x+u),y:Y(g.y+v),width:w,height:h,fill:visible?style.facadePalette[i%3]:'#c9c1ad',stroke:diff.facade?.includes(i%3)?'#b77b1d':'#777','stroke-width':diff.facade?.includes(i%3)?8:3,...(diff.facade?.includes(i%3)?{'data-changed-facade':'true'}:{})}));
  for(const lot of g.lots){const linked=sceneCurrent()?.serviceDoor.id===lot.id,n=el('circle',{cx:X(lot.door[0]),cy:Y(lot.door[1]),r:linked?18:12,fill:linked?'#2759a0':'#ad2924','data-door':lot.id,...(linked?{'data-selected-link':'true'}:{})});actionable(n,()=>chooseLinked('door',lot.id),'原门 '+lot.id);svg.append(n);}
 }
 const architecture=architectureObject();if(architecture?.source.localScene){const [x,y,w,h]=architecture.source.footprint;svg.append(el('rect',{x:X(x),y:Y(y),width:w,height:h,fill:'none',stroke:'#8659a2','stroke-width':8,'data-architecture-original-footprint':architecture.source.id,'pointer-events':'none'}));}
 if($('scene-overlay').checked){
  const selected=sceneCurrent(),nodes=loaded?.publicScene?.candidates??[],scenario=routeCurrent(),plan=planCurrent(),bad=planSelectionInvalid();
  if(selected){
   const readyPlan=plan&&!planLoading&&activePlan?.id===plan.id&&activePlan?.planDigest===plan.planDigest?activePlan:null;
   const best=readyPlan?.nodes.find(n=>n.candidateId===selected.id)?.best;
   const paths=bad||routeLoading?[]:plan?[[pathPoints(best?.route.path),'#176963']]:scenario.id==='base'?[[pathPoints(selected.doorPath.path),'#2759a0'],[pathPoints(selected.streetPath.path),'#b47140']]:[[scenario.route?.status==='original-static-pedestrian-sample'?pathPoints(scenario.route.path):null,'#7846a5']];
   for(const [path,color] of paths)if(path)svg.append(el('polyline',{points:path.map(([u,v])=>X(u)+','+Y(v)).join(' '),fill:'none',stroke:color,'stroke-width':8,'stroke-dasharray':'14 8','pointer-events':'none','data-scene-path':selected.id}));
   for(const z of bad?[]:plan?(readyPlan?.excluded??[]):scenario.excluded)svg.append(el('circle',{cx:X(z.point[0]),cy:Y(z.point[1]),r:z.radiusWorld,fill:'#d89696','fill-opacity':.45,stroke:'#a12d2d','stroke-width':5,'data-hypothetical-closure':'true','pointer-events':'none'}));
   if(!bad&&!plan&&scenario.door)svg.append(el('circle',{cx:X(scenario.door.door[0]),cy:Y(scenario.door.door[1]),r:20,fill:'none',stroke:'#7846a5','stroke-width':8,'data-alternative-door':scenario.door.id,'pointer-events':'none'}));
  }
  for(const c of nodes){const [u,v,w,h]=c.groundRectangle,chosen=c.id===sceneSelection,n=el('rect',{x:X(u),y:Y(v),width:w,height:h,fill:'#70b688','fill-opacity':.42,stroke:chosen?'#164e9a':'#276446','stroke-width':chosen?9:4,'data-scene-node':c.id,...(chosen?{'data-selected-scene':'true'}:{})});
   actionable(n,()=>chooseScene(c.id),'开放地面审查 '+c.id);svg.append(n);}
 }
}
function draw(){
 const s=selected(),g=geometry();if(!s||!g){clearGeometry();drawCityNavigator();return;}
 const d=draftStyle(),visible=$('visible').checked,visibilityChanged=visible!==s.visible;
 const changed={facade:d.facadePalette.map((c,i)=>c!==s.style.facadePalette[i]?i:null).filter(i=>i!==null),surface:d.surfacePalette!==s.style.surfacePalette,paving:d.pavingColor!==s.style.pavingColor};
 const marks=$('diff').checked?{...changed,paving:changed.paving||visibilityChanged,surface:changed.surface||visibilityChanged,facade:visibilityChanged?[0,1,2]:changed.facade}:{};
 const rejected=loaded.rejectedPhysical;
 drawLocalNavigator();drawCityNavigator();renderMap($('current'),g,s.style,s.visible&&!$('original').checked,rejected,visibilityChanged?marks:{});
 renderMap($('draft'),g,d,visible,rejected,marks);
 drawFrontage();
 $('diff-summary').textContent=visibilityChanged?'显隐变化 '+(g.objects.length+g.segments.length)+'个视觉候选，原几何不变':
  '配色变化：立面 '+changed.facade.length+'组，路面 '+(changed.surface?'是':'否')+'，铺装 '+(changed.paving?'是':'否')+'。原几何不变。';
}

function controls(){
 const s=selected(),locked=busy||!!pending;
 for(const id of fields)$(id).disabled=locked||!s||!geometry();
 $('district').disabled=locked;$('scene-plan').disabled=busy||!geometry();$('scene-node').disabled=busy||!geometry();
 $('prepare-style').disabled=locked||!s||!geometry()||!s.visible;$('prepare-visibility').disabled=locked||!s||!geometry();
 $('confirm').disabled=busy||!pending;$('cancel').disabled=busy||!pending;$('rollback').disabled=locked||!state?.parentReference;
 $('load').disabled=busy;$('handoff').disabled=busy||!state?.durableJournal;$('review-pack').disabled=busy||!state||!geometry();$('review-withdraw').disabled=busy||!reviewPack;$('review-source-visual').disabled=busy||!state||!geometry();$('review-source-export').disabled=busy||!reviewPack?.sourceVisualSummaryDigest;$('frontage-load').disabled=busy||!geometry();$('alternatives-load').disabled=busy||!geometry();$('source-function-load').disabled=busy||!geometry();$('source-function-kind').disabled=busy||!geometry();$('source-function-owners').disabled=busy||!geometry();$('source-function-local-coverage').disabled=busy||!geometry();$('source-function-category').disabled=busy||!sourceFunctionData;$('source-function-record').disabled=busy||!sourceFunctionData;$('source-function-prev').disabled=busy||!sourceFunctionData||sourceFunctionData.offset===0;$('source-function-next').disabled=busy||!sourceFunctionData||sourceFunctionData.nextOffset===null;$('waterfront-load').disabled=busy||!geometry();$('waterfront-witness').disabled=busy||!geometry();$('waterfront-directory').disabled=busy||!geometry();$('engine-load').disabled=busy||!geometry();$('engine-mode').disabled=busy||!geometry();$('engine-pattern-visible').disabled=busy||!geometry()||$('engine-mode').value!=='frontage-pattern';$('engine-review-visible').disabled=busy||!geometry()||$('engine-mode').value!=='survey';$('engine-microspace-design').disabled=busy||!geometry()||$('engine-mode').value!=='survey'||!$('engine-review-visible').checked;$('engine-microspace-focus').disabled=busy||!geometry()||$('engine-mode').value!=='survey';$('engine-navigator-load').disabled=busy;$('engine-block').disabled=busy||!geometry();$('engine-angle').disabled=busy||!geometry();$('engine-scale').disabled=busy||!geometry();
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
  await installPathTable(result.publicScene?.basePaths??{});loaded=result;populateScene();await populateArchitecture();cache.set(path,{etag:res.headers.get('etag')??old?.etag,result});
  while(cache.size>6)cache.delete(cache.keys().next().value);
  $('loaded-label').textContent='当前仅加载 '+s.districtId+' 九街块；'+(res.status===304?'本页条件缓存命中':'授权冷读取');
 }catch(e){cache.clear();clearGeometry();throw e;}
}
async function readPathRefs(refs,plan=null){
 const ids=[...new Set(refs.filter(r=>r?.pathDigest).map(r=>r.pathDigest))].sort(),s=selected();if(!ids.length)return;
 if(!s||!loaded)throw Error('路径分区未授权');
 const q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,
  layerDigest:s.layerDigest,reviewDigest:loaded.publicScene.reviewDigest,pathDigests:ids.join(',')});
 if(plan){q.set('planId',plan.id);q.set('planDigest',plan.planDigest);}
 const path='/f-draft/scene-paths?'+q,old=pathCache.get(path);
 const res=await fetch(path,{headers:{authorization:'Bearer '+$('token').value,...(old?.etag?{'if-none-match':old.etag}:{})}});let result;
 if(res.status===304){if(!old)throw Error('缺少匹配路径缓存');result=old.result;}
 else{result=await res.json();if(!res.ok)throw Error(result.error??'路径读取失败');}
 if(result.schema!=='xl-map-02-f-source-path-read-v1'||result.districtId!==s.districtId||result.reference!==state.reference||
  result.layerDigest!==s.layerDigest||result.sourceDigest!==loaded.sourceDigest||result.reviewDigest!==loaded.publicScene.reviewDigest||
  result.planId!==(plan?.id??null)||result.planDigest!==(plan?.planDigest??null)||result.activationEligible!==false)
  throw Error('源路径版本不符');
 await installPathTable(result.paths,ids);
 for(const ref of refs.filter(r=>r?.pathDigest))if(!pathPoints(ref))throw Error('路径点数与引用不符');
 pathCache.set(path,{etag:res.headers.get('etag')??old?.etag,result});while(pathCache.size>16)pathCache.delete(pathCache.keys().next().value);
 updateCapacityContext(result.capacityContext);
}
async function refreshRoutePath(){
 if(planSelectionInvalid())return;
 const plan=planCurrent(),route=plan?activePlan?.nodes.find(n=>n.candidateId===sceneSelection)?.best?.route:routeCurrent().route;
 if(!route?.path?.pathDigest)return;
 routeLoading=true;capacityRefreshing=true;capacityDetails();draw();
 try{await readPathRefs([route.path],plan);}
 catch(e){cache.clear();clearGeometry();throw e;}
 finally{routeLoading=false;capacityRefreshing=false;planDetails();draw();}
}
async function refreshPlanCapacity(){
 const s=selected(),cap=loaded?.publicScene?.capacityContext,plan=planCurrent();
 activePlan=null;
 if(!s||!loaded||planSelectionInvalid())return;
 if(!plan&&(!cap||cap.reason==='E-owner-not-connected'))return;
 const q=new URLSearchParams({districtId:s.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:s.layerDigest});
 if(plan){q.set('planId',plan.id);q.set('planDigest',plan.planDigest);}
 const path=(plan?'/f-draft/scene-plan?':'/f-draft/geometry?')+q,selectedCache=plan?planCache:cache,old=selectedCache.get(path);
 capacityRefreshing=true;planLoading=!!plan;planDetails();draw();
 try{
  const res=await fetch(path,{headers:{authorization:'Bearer '+$('token').value,...(old?.etag?{'if-none-match':old.etag}:{})}});let result;
  if(res.status===304){if(!old)throw Error('缺少符合版本的预案缓存');result=old.result;}
  else{result=await res.json();if(!res.ok)throw Error(result.error??'分区预案/E上下文读取失败');}
  if(result.districtId!==s.districtId||result.reference!==state.reference||result.layerDigest!==s.layerDigest||result.activationEligible!==false||result.sourceDigest!==loaded.sourceDigest)
   throw Error('分区预案/E上下文版本不符');
  if(plan){
   if(result.schema!=='xl-map-02-f-selected-plan-v1'||result.reviewDigest!==loaded.publicScene.reviewDigest||
    result.planId!==plan.id||result.planDigest!==plan.planDigest||result.planEncoding!=='path-ref-v1'||result.plan?.id!==plan.id||result.plan?.planDigest!==plan.planDigest||
    planCurrent()?.id!==plan.id)throw Error('预案版本不符');
   if(result.planTransportDigest!==plan.transportDigest||await digestJSON(result.plan)!==plan.transportDigest)throw Error('预案内容摘要不符');
   activePlan=result.plan;
   updateCapacityContext(result.capacityContext);
   const best=activePlan.nodes.find(n=>n.candidateId===sceneSelection)?.best?.route;
   // Fresh plan authorization + transport digest binds an already verified
   // same-district path. Only fetch a missing content digest.
   if(best?.path?.pathDigest&&!pathPoints(best.path))await readPathRefs([best.path],plan);
  }else{await installPathTable(result.publicScene?.basePaths??{});if(result.publicScene?.capacityContext)updateCapacityContext(result.publicScene.capacityContext);loaded=result;}
  selectedCache.set(path,{etag:res.headers.get('etag')??old?.etag,result});
  while(planCache.size>4)planCache.delete(planCache.keys().next().value);
 }catch(e){cache.clear();planCache.clear();clearGeometry();throw e;}
 finally{capacityRefreshing=false;planLoading=false;planDetails();draw();}
}
function renderReviewPack(p){
 const a=p.activationReview,i=p.integrationContext,lines=[
  '六区规划评审包 '+p.reviewPackageDigest,'原区/门/路径摘要 '+p.originalSummaryDigest,
  '候选引用 '+p.current.reference+'；源地图 '+p.current.aPin.sourceRevision,
  '读取时集成 '+(i?i.release+' '+i.revision:'未核')+'；正式worker pin '+(i?.workerSha??'缺')+'；制品未签核。',
  'A原发布前置 '+(a.reason??a.status)+'；原stage '+(a.stageId??'尚无可核stage')+'；A原评审包 '+(a.originalAReviewPackageDigest??'未核')+'；报告 '+(a.reportDigest??'未核'),
  ...(a.signedInventory?['A历史签署路径模板 '+a.signedInventory.historicalTemplateCount+'；当前真实raw/gzip pin '+a.signedInventory.currentPinnedCount+'；需publisher '+a.signedInventory.awaitingCurrentPublisherPinCount]:[]),
  ...(a.publisherRequest?.requiredExternalInputs??[]).map(x=>'原publisher所需 '+x),
  ...(a.requirements??[]).map(x=>'A门槛 '+x.authority+' / '+x.scope+' / '+x.receiptStatus+' / '+x.objectCount+'对象'),
  ...(a.blockers??[]).map(x=>'A阻塞 '+x.code+(x.authority?' / '+x.authority:'')),
  'A报告仅覆盖其当前真实视觉stage范围，不替其余区签核。未放置物理对象均未进入正式施工；源权利、服务、交通与容量仍待证。'];
 for(const r of p.rows)lines.push(r.districtId+' ｜ 原门路径 '+r.original.nodes.length+'节点 ｜ 视觉 '+r.visual.visualObjectCount+' ｜ 假设实体拒绝 '+r.physical.rejectedCount+' ｜ 几何长凳待核 '+r.physical.geometryOnlyBenchCount+' ｜ D未放置 '+r.physical.unplacedD.length+' C候选 '+r.physical.unplacedC.length+' ｜ 原E '+(r.E?'同区源摘要已读':'暂无源验证')+' ｜ 原数据 '+r.original.sourceDigest.slice(0,12));
 if(p.sourceVisualSummaryDigest){lines.push('六区原景证据 '+p.sourceVisualSummaryDigest+'（未入A stage）；可显式导出实际本地截图。');for(const r of p.rows){const s=r.sourceVisual;lines.push(r.districtId+' ｜ 原前脸 '+s.frontage.summary.sourceFacades+' / 支持 '+s.frontage.summary.originalFrontStampSupported+' ｜ 工业原model '+s.frontage.summary.actualIndustrialModelCount+' ｜ 原水标记 '+s.waterfront.summary.waterFeatureFlaggedTiles+' / '+s.waterfront.summary.originalUniqueSourceTiles+'样本 ｜ B原点 '+(s.B.pointCount??'未核')+' / 原足道 '+(s.B.nativeContinuity?.subruns??'未核'));}}
 lines.push('仅证据阅读快照。撤回本页包恢复原摘要，A历史本地包仅作来源，不回退候选、无签署、实际发布或正式写。');
 $('review-summary').textContent=lines.join('\\n');$('review-json').value=JSON.stringify(p,null,2);$('planning-review-panel').open=true;
}
async function readReviewPack(sourceVisual=false){
 if(!state)throw Error('请先读取当前候选');
 clearReviewPack('正在核对六区原owner证据…');
 const token=$('token').value,reference=state.reference,q=new URLSearchParams({reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest});if(sourceVisual)q.set('sourceVisual','1');const p=await request('/f-draft/planning-review?'+q);
 const {reviewPackageDigest,...body}=p;
 if($('token').value!==token||state?.reference!==reference||sourceVisual&&!p.sourceVisualSummaryDigest||p.schema!=='xl-map-02-f-six-district-planning-review-v1'||p.current?.reference!==state.reference||p.current?.snapshotDigest!==state.snapshotDigest||
  p.formalPublishAuthorized!==false||p.activationEligible!==false||p.rows?.length!==6||await digestJSON(body)!==reviewPackageDigest)throw Error('六区评审包版本或摘要不符');
 reviewPack=p;renderReviewPack(p);
}
async function exportSourceVisualReview(){
 const p=reviewPack,token=$('token').value,reference=state?.reference;if(!p?.sourceVisualSummaryDigest||p.current.reference!==reference)throw Error('请先读取六区原景证据');
 const valid=()=>reviewPack===p&&state?.reference===reference&&$('token').value===token;
 const read=async(d,kind)=>{if(!valid())throw Error('原景导出授权或候选引用已变化');const q=new URLSearchParams({districtId:d.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:d.layerDigest});const j=await request('/f-draft/'+kind+'?'+q);if(!valid()||j.districtId!==d.districtId||j.reference!==reference||j.snapshotDigest!==state.snapshotDigest||j.packageDigest!==state.packageDigest||j.layerDigest!==d.layerDigest||j.activationEligible!==false)throw Error('原景分区来源已变化');return j;};
 const verified=async(obj,field,expected)=>{const {[field]:digest,...core}=obj??{};if(digest!==expected||await digestJSON(core)!==digest||!valid())throw Error('原景导出源摘要不符');return obj;};
 const mod=await import('/f-engine/development/map-versioning/xl-map-02-f-engine-preview.mjs'),report=await import('/f-engine/development/map-versioning/xl-map-02-f-source-visual-export.mjs'),views=[];
 const figure=async(kind,title,pair)=>{const original=pair.source.toDataURL(),candidate=pair.proposal.toDataURL();pair.source.width=0;pair.source.height=0;pair.proposal.width=0;pair.proposal.height=0;return {kind,title,original,candidate,originalPNGDigest:await digestText(original),candidatePNGDigest:await digestText(candidate),metrics:pair.metrics};};
 try{
  clearEngine('原景导出正在重核实际原渲染源…');mod.clearOriginalEngineResources();
  for(const d of state.districts){
   const bound=p.rows.find(r=>r.districtId===d.districtId),s=bound.sourceVisual;if(!s||!valid())throw Error('原景分区证据缺失');
   const [g,f,pat,sur,wat]=await Promise.all(['geometry','frontage','frontage-pattern','alternatives','waterfront'].map(kind=>read(d,kind)));
   if(![g,f,pat,sur,wat].every(v=>v.sourceDigest===bound.original.sourceDigest)||!g.sourceGeometry?.blocks||g.sourceGeometry.blocks.length!==9)throw Error('原景导出几何来源不符');
   for(const block of g.sourceGeometry.blocks){const b=bound.original.blocks.find(x=>x.blockKey===block.key);if(!b||await digestJSON(block)!==b.geometryDigest||!valid())throw Error('原景导出原块摘要不符');}
   const frontage=await verified(f.frontage,'frontageDigest',s.frontage.originalFrontageDigest),pattern=await verified(pat.pattern,'patternDigest',s.frontage.patternDigest),survey=await verified(sur.survey,'surveyDigest',s.survey.surveyDigest),waterfront=await verified(wat.waterfront,'waterfrontDigest',s.waterfront.waterfrontDigest);
   if(s.B.evidenceDigest){await verified(sur.bFootwayEvidence,'evidenceDigest',s.B.evidenceDigest);}else if(sur.bFootwayEvidence)throw Error('原B evidence版本已变化');
   const rep=s.observed.representative??{blockKey:g.sourceGeometry.blocks[0].key,angle:45};
   const patternPair=mod.renderOriginalEngineComparison({geometry:g.sourceGeometry,frontage,blockKey:rep.blockKey,angle:rep.angle*Math.PI/180,scale:.63,style:d.style,visible:false,frontagePattern:pattern});
   const figs=[await figure('frontage','原功能前脸线形与原门向（未暂存）',patternPair)],reviewBlock=sur.bFootwayEvidence?.rows.find(r=>r.path)?.blockKey??survey.blocks.find(b=>b.microspace.sample)?.blockKey??g.sourceGeometry.blocks[0].key;
   const surveyPair=mod.renderOriginalEngineComparison({geometry:g.sourceGeometry,frontage,blockKey:reviewBlock,angle:Math.PI/4,scale:.63,style:d.style,visible:false,surveyReview:survey,surveyDesign:!!survey.microspaceDesign.profile,bFootwayEvidence:sur.bFootwayEvidence??null});
   figs.push(await figure('survey','原微空间、原门/足道和待核样本（未暂存）',surveyPair));
   for(const w of waterfront.witnesses){if(await digestJSON(w.source)!==w.sourceDigest||!valid())throw Error('原水实况源不符');const pair=mod.renderOriginalWaterfrontComparison({witness:w,showDirectory:true});figs.push(await figure('waterfront',(w.riverId??'本区无目录河道')+' 原水实况/目录方向，非造水或桥',pair));}
   views.push({districtId:d.districtId,name:data.districts.find(r=>r.id===d.districtId).name,sourceVisualDigest:s.sourceVisualDigest,figures:figs});mod.clearOriginalEngineResources();
  }
  if(!valid())throw Error('原景导出授权或候选引用已变化');
  const q=new URLSearchParams({reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,sourceVisual:'1'}),fresh=await request('/f-draft/planning-review?'+q);if(!valid()||fresh.reviewPackageDigest!==p.reviewPackageDigest||await digestJSON((({reviewPackageDigest,...v})=>v)(fresh))!==p.reviewPackageDigest)throw Error('原景导出过程有新owner证据或授权变化；旧包不下载');
  const html=report.renderSourceVisualExportHTML({review:p,views}),blob=new Blob([html],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='青岚六区原景评审-'+p.sourceVisualSummaryDigest.slice(0,12)+'.html';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('review-summary').textContent+='\\n已导出 '+views.reduce((n,v)=>n+v.figures.length,0)+'对当前实际原引擎图，原源、图像摘要、回退引用均在离线HTML；不是正式发布。';
 }catch(e){mod.clearOriginalEngineResources();clearReviewPack('原景来源未核或已变化，旧本页包撤回；不产生下载。');if(e.status===403||e.status===409){cache.clear();clearGeometry();}throw e;}
 finally{mod.clearOriginalEngineResources();}
}
async function withdrawReviewPack(){
 const prior=reviewPack;if(!prior)return;clearReviewPack('正在确认撤回前后的原引用…');
 const fresh=await request('/f-draft/state');
 if(fresh.reference!==prior.current.reference||fresh.snapshotDigest!==prior.current.snapshotDigest)throw Error('候选引用已变化；旧包已撤回，需重新读取');
 clearReviewPack('已撤回本页评审包；原区/门/路径摘要 '+prior.originalSummaryDigest+'；候选引用 '+fresh.reference+' 不变。无暂存、签核或发布。');
}
async function work(fn){
 if(busy)return;busy=true;controls();
 try{await fn();$('status').textContent='本地候选操作完成。无正式写入或发布。';}
 catch(error){$('status').textContent='未完成：'+error.message;}
 finally{busy=false;controls();}
}
$('review-pack').addEventListener('click',()=>work(readReviewPack));$('review-source-visual').addEventListener('click',()=>work(()=>readReviewPack(true)));$('review-source-export').addEventListener('click',()=>work(exportSourceVisualReview));$('review-withdraw').addEventListener('click',()=>work(withdrawReviewPack));$('load').addEventListener('click',()=>work(async()=>{try{state=await request('/f-draft/state');}catch(e){state=null;pending=null;cache.clear();clearGeometry();throw e;}pending=state.pendingProposal??null;if(pending)$('district').value=pending.districtId;await loadGeometry();sync();loadProposal();pendingView();drawCityNavigator();}));
$('district').addEventListener('change',()=>work(async()=>{sceneSelection=null;await loadGeometry();sync();}));
$('engine-navigator-load').addEventListener('click',()=>work(loadCityNavigator));$('alternatives-load').addEventListener('click',()=>work(loadAlternatives));$('source-function-load').addEventListener('click',()=>work(()=>loadSourceFunctions()));$('source-function-kind').addEventListener('change',()=>work(()=>loadSourceFunctions()));$('source-function-owners').addEventListener('change',()=>work(()=>loadSourceFunctions(sourceFunctionData?.offset??0,true)));$('source-function-local-coverage').addEventListener('change',()=>work(()=>loadSourceFunctions(sourceFunctionData?.offset??0,true)));$('source-function-category').addEventListener('change',drawSourceFunctions);$('source-function-prev').addEventListener('click',()=>work(()=>loadSourceFunctions(Math.max(0,sourceFunctionData.offset-25),true)));$('source-function-next').addEventListener('click',()=>work(()=>loadSourceFunctions(sourceFunctionData.nextOffset,true)));$('source-function-record').addEventListener('change',()=>{sourceFunctionSelection=$('source-function-record').value;drawSourceFunctions();});$('source-function-link').addEventListener('click',()=>work(async()=>{const r=sourceFunctionData?.rows.find(x=>x.id===sourceFunctionSelection);if(r?.localVisualSample){await loadFrontage();selectEngineBlock(r.localVisualSample.blockKey);}}));$('waterfront-load').addEventListener('click',()=>work(loadWaterfront));$('waterfront-witness').addEventListener('change',()=>work(loadWaterfront));$('waterfront-directory').addEventListener('change',()=>work(loadWaterfront));$('frontage-load').addEventListener('click',()=>work(loadFrontage));$('engine-load').addEventListener('click',()=>work(engineComparison));$('engine-mode').addEventListener('change',()=>{clearEngine();controls();});$('engine-review-visible').addEventListener('change',()=>{clearEngine();controls();});$('engine-pattern-visible').addEventListener('change',()=>clearEngine());$('engine-microspace-design').addEventListener('change',()=>clearEngine());$('engine-microspace-focus').addEventListener('change',()=>clearEngine());$('engine-block').addEventListener('change',()=>{selectEngineBlock($('engine-block').value);drawCityNavigator();});$('engine-angle').addEventListener('change',()=>clearEngine());$('engine-scale').addEventListener('change',()=>clearEngine());$('frontage-building').addEventListener('change',()=>{selectStreetGroupForBuilding();drawFrontage();});$('frontage-group').addEventListener('change',()=>{const g=streetGroupCurrent();if(g&&!g.members.some(m=>m.id===$('frontage-building').value))$('frontage-building').value=g.members[0].id;drawFrontage();});$('frontage-section').addEventListener('change',drawFrontage);$('architecture-object').addEventListener('change',()=>work(chooseArchitecture));$('architecture-option').addEventListener('change',()=>work(architectureFloors));$('architecture-floor').addEventListener('change',()=>work(loadArchitectureFloor));$('architecture-link').addEventListener('click',linkArchitecture);$('scene-node').addEventListener('change',()=>chooseScene($('scene-node').value));$('scene-overlay').addEventListener('input',draw);$('scene-route').addEventListener('change',()=>work(async()=>{routeDetails();planDetails();await refreshRoutePath();draw();}));$('scene-plan').addEventListener('change',()=>work(async()=>{activePlan=null;if(planCurrent()){$('scene-route').value='base';routeDetails();}planDetails();draw();await refreshPlanCapacity();}));for(const id of fields)$(id).addEventListener('input',()=>{clearEngine();draw();});
for(const id of ['original','diff','zoom'])$(id).addEventListener('input',draw);$('fit').addEventListener('click',()=>{$('zoom').value='1';draw();});$('token').addEventListener('input',()=>{cache.clear();clearGeometry();state=null;pending=null;controls();drawCityNavigator();});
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
controls();drawCityNavigator();
</script></body></html>`;
}
