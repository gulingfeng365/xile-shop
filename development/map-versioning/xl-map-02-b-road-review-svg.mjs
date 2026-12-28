// Read-only source-map review diagrams, no runtime UI framework, no external
// resources, no activation control. Road fill is sampled for readability;
// candidate rows retain the exact checked coordinates and evidence status.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyRoadShadowCandidates} from './xl-map-02-b-road-shadow.mjs';
import {pedestrianRoadPlace,localFootwaySpan,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {width} from '../../site/city2d-region.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const n=x=>{if(!Number.isFinite(x))throw new Error('invalid SVG coordinate');return Number(x.toFixed(3))};
const coords=p=>p.map(n).join(',');
const statusLabel={
 'alternate-facade-review-required':'外立面候选，未证原门洞',
 'existing-marked-route-candidate':'已有标线路径，静态候选',
 'shadow-crossing-only-route-unverified':'标线预览，完整路径未证',
 'shadow-paint-route-review-required':'标线静态候选，动态通行未证',
 'blocked':'未证实 / 阻塞'
};
function paintKind(tile,x,y){
 const p=pedestrianRoadPlace(tile,x,y);
 if(p==='road'||p==='zebra')return p;
 const u=x-tile.x,v=y-tile.y;
 for(const [axis,a,b] of [['horizontal',u,v],['vertical',v,u]])for(const side of [-1,1]){
  const span=localFootwaySpan(tile,axis,a,side);
  if(span&&b>=span[0]&&b<=span[1]&&pedestrianWalkingPenalty(tile,x,y)===0)return 'footway';
 }
 return null;
}
function viewTiles(world,row){
 const points=[row.prior,row.originalEndpoints?.from?.point,row.originalEndpoints?.to?.point,row.geometry?.approach].filter(xy);
 if(row.geometry?.rectangle){const [x,y,w,h]=row.geometry.rectangle;points.push([x+w/2,y+h/2])}
 const tiles=new Map();
 for(const p of points){const t=world.at(...p);if(t)tiles.set(t.key,t)}
 if(!tiles.size||tiles.size>4)throw new Error('actual mapped review tile required');
 return [...tiles.values()];
}
function drawTile(tile){
 const colors={road:'#798493',zebra:'#e8eef3',footway:'#c4a671'};
 const parts=[`<rect x="${n(tile.x)}" y="${n(tile.y)}" width="840" height="${n(560+tile.dy)}" fill="#e4e7df"/>`];
 // 12-unit (0.5m) display sampling, compressed into horizontal runs.
 const draw=(x,y,w,h,kind)=>{if(kind)parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${colors[kind]}"/>`)};
 for(let v=0;v<560+tile.dy;v+=12){
  let begin=0,kind=null;
  for(let u=0;u<=width;u+=12){
   const next=u===width?null:paintKind(tile,tile.x+u+6,tile.y+v+Math.min(6,(560+tile.dy-v)/2));
   if(next!==kind){draw(tile.x+begin,tile.y+v,u-begin,Math.min(12,560+tile.dy-v),kind);begin=u;kind=next}
  }
 }
 for(const b of tile.boxes??[]){
  if(!Array.isArray(b)||b.length<4||!b.slice(0,4).every(Number.isFinite))continue;
  parts.push(`<rect x="${n(tile.x+b[0])}" y="${n(tile.y+b[1])}" width="${n(b[2])}" height="${n(b[3])}" fill="#77786e" fill-opacity=".68"><title>原碰撞盒 ${esc(b.slice(0,4).join(','))}</title></rect>`);
 }
 parts.push(`<rect x="${n(tile.x)}" y="${n(tile.y)}" width="840" height="${n(560+tile.dy)}" fill="none" stroke="#82929d" stroke-width="1"/>`);
 return parts.join('');
}
function label(point,kind,text,size){
 const color={old:'#b43b35',candidate:'#cf7a13',verified:'#16737d'}[kind],r=5/size;
 return `<g tabindex="0"><title>${esc(text)} · ${esc(coords(point))}</title><circle cx="${n(point[0])}" cy="${n(point[1])}" r="${n(r)}" fill="${color}" stroke="#fff" stroke-width="${n(1.7/size)}"/></g>`;
}
export function renderRoadReviewSvg(world,row){
 const tiles=viewTiles(world,row),left=Math.min(...tiles.map(t=>t.x)),top=Math.min(...tiles.map(t=>t.y)),right=Math.max(...tiles.map(t=>t.x+840)),bottom=Math.max(...tiles.map(t=>t.y+560+t.dy));
 const scale=Math.min(880/(right-left),510/(bottom-top)),x=20+(880-(right-left)*scale)/2,y=118+(510-(bottom-top)*scale)/2;
 const heading=statusLabel[row.status]??row.status,ids=row.id?[row.id]:(row.exactOriginalDoorIds??[row.originalEndpoints?.from?.id,row.originalEndpoints?.to?.id]).filter(Boolean);
 const subtitle=ids.join(' → ')||'原门标识未证';
 const tag='review-'+createHash('sha256').update(JSON.stringify([ids,row.status,row.direction,row.geometry?.rectangle])).digest('hex').slice(0,16);
 const notes=[row.reason?('审核状态：'+row.reason):'仅静态原地图证据；动态通行未证。',
  row.geometry?.existingRoadWidthMetres?('原道路采样宽 '+row.geometry.existingRoadWidthMetres.toFixed(2)+'m · 影子标线净宽 '+row.geometry.proposedNetWidthMetres+'m · 原公交车身 '+row.geometry.retainsStaticBusWidthMetres.toFixed(2)+'m'):
    row.geometry?.clearWidthMetres?('外立面候选净宽 '+row.geometry.clearWidthMetres+'m；原物理门洞未证。'):'原门坐标保留；不修改各道路或建筑碰撞。'];
 const parts=tiles.map(drawTile);
 for(const tile of tiles)for(const [id,s] of Object.entries(tile.stops??{}))if(Array.isArray(s)&&xy(s.slice(0,2))){
  parts.push(`<circle cx="${n(s[0])}" cy="${n(s[1])}" r="${n(2.7/scale)}" fill="#fff" stroke="#647a83" stroke-width="${n(1.3/scale)}"><title>原门/站点 ${esc(id)}：${esc(s[2])} · ${esc(s.slice(0,2).join(','))}</title></circle>`);
 }
 if(row.geometry?.rectangle){
  const [a,b,w,h]=row.geometry.rectangle;
  parts.push(`<rect x="${n(a)}" y="${n(b)}" width="${n(w)}" height="${n(h)}" fill="#f5ae3d" fill-opacity=".33" stroke="#c5790b" stroke-width="${n(2/scale)}" stroke-dasharray="${n(6/scale)} ${n(3/scale)}"><title>影子候选矩形：${esc(row.geometry.rectangle.join(','))}；非正式施工</title></rect>`);
 }
 if(row.route?.path){
  const points=row.route.path.filter(xy).map(coords).join(' ');
  parts.push(`<polyline points="${points}" fill="none" stroke="#16737d" stroke-linecap="round" stroke-linejoin="round" stroke-width="${n(3/scale)}"><title>静态路径 · 原门坐标不变 · 非动态路线许可</title></polyline>`);
 }
 if(xy(row.prior))parts.push(label(row.prior,'old','原门 '+row.id,scale));
 for(const d of [row.originalEndpoints?.from,row.originalEndpoints?.to])if(xy(d?.point))parts.push(label(d.point,'old','原门 '+d.id,scale));
 for(const p of [row.geometry?.approach,...(row.geometry?.footwayEnds??[])])if(xy(p))parts.push(label(p,'candidate','候选外部接近点（非正式入口）',scale));
 const bar=10*24*scale;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 750" width="920" height="750" role="img" aria-labelledby="${tag}-title ${tag}-desc"><title id="${tag}-title">${esc(heading)}</title><desc id="${tag}-desc">由原源码地图渲染的影子候选；不具备正式通行权、未发布。</desc><rect width="920" height="750" rx="16" fill="#f8fafb"/><g font-family="Noto Sans CJK SC, sans-serif" fill="#24323b"><text x="22" y="36" font-size="22" font-weight="bold">XL-MAP-02 B · ${esc(heading)}</text><text x="22" y="63" font-size="13">${esc(subtitle)}</text><text x="22" y="86" font-size="13">原区 ${esc(row.districtId??row.geometry?.districtId)} · R850 df9f7d64 · 候选不可激活</text><rect x="20" y="114" width="880" height="518" rx="8" fill="#edf0ed" stroke="#c5ccc9"/><g transform="translate(${n(x)} ${n(y)}) scale(${n(scale)}) translate(${n(-left)} ${n(-top)})">${parts.join('')}</g><path d="M24 650h${n(bar)}" stroke="#24323b" stroke-width="2"/><text x="24" y="667" font-size="12">10m</text><g font-size="12"><rect x="125" y="640" width="14" height="14" fill="#798493"/><text x="145" y="651">原道路</text><rect x="225" y="640" width="14" height="14" fill="#c4a671"/><text x="244" y="651">原铺装</text><rect x="325" y="640" width="14" height="14" fill="#77786e"/><text x="345" y="651">原碰撞盒</text><circle cx="445" cy="647" r="7" fill="#b43b35"/><text x="458" y="651">原门</text><rect x="520" y="640" width="14" height="14" fill="#f5ae3d"/><text x="540" y="651">候选几何</text><path d="M635 647h22" stroke="#16737d" stroke-width="3"/><text x="663" y="651">原静态路径</text></g><text x="22" y="690" font-size="13">${esc(notes[0])}</text><text x="22" y="712" font-size="13">${esc(notes[1])}</text><text x="22" y="734" font-size="12" fill="#6b7780">0.5m示意采样仅供审阅。悬停原门/矩形可查来源；不改正式数据，不是实际驾驶或过街许可。</text></g></svg>`;
}
// Small, self-contained review HTML uses browser-native details disclosure,
// not a new application, network resource, or published UI.
export function renderRoadReviewGallery(world,report){
 const samples=[report.facades.find(x=>x.geometry),report.crossings.find(x=>x.status==='existing-marked-route-candidate'),report.crossings.find(x=>x.geometry),report.crossings.find(x=>x.status==='blocked')].filter(Boolean);
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>B组原道路候选审阅</title><style>body{max-width:960px;margin:auto;padding:12px;background:#eef1f2;font:16px system-ui,sans-serif;color:#24323b}details{margin:10px 0;background:white;border-radius:8px;padding:8px}summary{font-weight:bold;cursor:pointer}svg{width:100%;height:auto}p{line-height:1.5}</style><h1>全国道路影子候选 · R850</h1><p>实际样本代表项，全部仅静态候选，不修改原地图、正式门或交通状态。展开审阅并悬停标记查看原门标识。</p>'+samples.map((r,i)=>'<details'+(i===2?' open':'')+'><summary>'+esc(statusLabel[r.status]??r.status)+'</summary>'+renderRoadReviewSvg(world,r)+'</details>').join('')+'</html>';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const world=createAccessMap(),report=surveyRoadShadowCandidates(world);
 const svg=report.crossings.find(x=>x.geometry);
 if(process.argv.includes('--svg')){if(!svg)throw new Error('no actual crossing candidate');console.log(renderRoadReviewSvg(world,svg))}
 else console.log(renderRoadReviewGallery(world,report));
}
