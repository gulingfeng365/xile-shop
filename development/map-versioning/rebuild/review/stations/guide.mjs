// Offline passenger guide. Geometry and all tabular data come from the same
// signed public network, with no browser network access or game credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,hash} from '../../artifact.mjs';
import {railYardGeometry} from '../../../../../site/city2d-rebuild-yard.js';

const [root,proof,register,output]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)('playwright');
const json=path=>JSON.parse(readFileSync(path));
const src=key=>json(join(proof,key+'.json'));
const book=json(register),{pin,counts,totals}=book,network=readArtifact(root,pin);
const result=src('service-reach');
assert.deepEqual(src('pin'),pin);
assert.deepEqual(result.pin,pin);
assert.equal(hash(counts),src('rail-register').hash);
const {lines,stations,interchanges,depots,samples}=counts;
const [main,joined]=lines;
const district=key=>network.district(key).metro;
const area=district(main[3]);
const line=area.lines.find(q=>q.id===main[20]);
const branch=district(joined[3]).lines.find(q=>q.id===joined[20]);
const depot=railYardGeometry(area.yards.find(q=>q.id===main[21]),area.lines);
const feed=depot.feeds.find(f=>f.lineId===line.id);
const num=(n,k=0)=>n.toLocaleString('en-US',{minimumFractionDigits:k,maximumFractionDigits:k});
const sec=t=>Math.floor(Math.round(t)/60)+'分'+String(Math.round(t)%60).padStart(2,'0')+'秒';
const label=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const table=(header,rows,cls='')=>'<table class="'+cls+'"><thead><tr>'+header.map(v=>'<th>'+label(v)+'</th>').join('')+
 '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+label(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const stats=rows=>'<div class="stats">'+rows.map(([v,k])=>'<div><strong>'+v+'</strong><span>'+k+'</span></div>').join('')+'</div>';
const page=(n,section,title,summary,content)=>'<article><header><span><i></i>原耽国　/　地铁出行指南</span><span>'+section+'　　 '+n+' / 4</span></header>'+
 '<h1>'+title+'</h1><p class="lead">'+summary+'</p>'+content+
 '<footer><span>喜乐世界　 ·　 24 游戏单位 = 1 米　 ·　 时间按游戏交通时钟计算</span><code>'+pin.revision+'</code></footer></article>';
const dot=(x,y,r,fill,stroke='#143f39',sw=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
const text=(x,y,s,color='#143f39',size=14,anchor='middle')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="700" text-anchor="'+anchor+'" dominant-baseline="middle" fill="'+color+'">'+label(s)+'</text>';
function drawing(points,w,h,pad=38){
 const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]);
 const west=Math.min(...xs),north=Math.min(...ys),dx=Math.max(...xs)-west,dy=Math.max(...ys)-north;
 const scale=Math.min((w-pad*2)/dx,(h-pad*2)/dy);
 const map=([x,y])=>[w/2+(x-west-dx/2)*scale,h/2+(y-north-dy/2)*scale];
 function path(points,stroke,weight,fill='none',other=''){
  return '<polyline points="'+points.map(p=>map(p).map(n=>n.toFixed(2)).join(',')).join(' ')+
    '" stroke="'+stroke+'" stroke-width="'+weight+'" stroke-linejoin="round" stroke-linecap="round" fill="'+fill+'" '+other+'/>';
 }
 const start='<svg width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg">';
 return {start,map,path,scale};
}
const end='</svg>';
const linesOf=track=>new Set(track.stations.flatMap(s=>(s.transfers??[]).map(t=>t.lineId)));
const orange='#cb572e',teal='#00796b',ink='#123d38',gold='#ffc85e',light='#eef5ec';
function mapLine(m,l,w,h){
 const {start,path,map,scale}=drawing(l.track,w,h,53);
 let svg=start+'<rect width="100%" height="100%" rx="17" fill="'+light+'"/>';
 const connected=linesOf(l);
 for(const other of m.lines)if(connected.has(other.id))svg+=path(other.track,'#93b7b5',3);
 svg+=path(l.track,'#fff',13)+path(l.track,teal,7);
 for(const [i,s] of l.stations.entries()){
  const p=l.track[s.trackIndex],[x,y]=map(p),swap=s.transfers?.length;
  for(const t of s.transfers??[])svg+=path([p,s.shaft,...(t.via??[]),t.shaft],orange,3);
  const tip=!i||i===l.stations.length-1;
  svg+=dot(x,y,swap?13:11,swap?gold:tip?ink:'#fff',ink)+text(x,y+.8,i+1,tip&&!swap?'#fff':ink,12);
 }
 svg+=text(25,22,'北',ink,13)+'<path d="M25 34l-6 16 6-4 6 4Z" fill="'+ink+'"/>';
 const bar=scale*24*1000;
 svg+='<path d="M24 '+(h-24)+' h'+bar+'" stroke="'+ink+'" stroke-width="3"/>'+text(24,h-39,'1 km',ink,12,'start');
 svg+=text(w-20,h-26,'金色为换乘站',ink,13,'end');
 return svg+end;
}
const xlRows=stations.filter(r=>r[18]===line.id&&r[9]===1);
const xlLinks=interchanges.filter(r=>r[12]===line.id||r[14]===line.id).map(r=>{
 const left=r[12]===line.id,order=1+line.stations.findIndex(s=>s.id===r[left?13:15]);
 assert(order>0);
 return [order,r[left?6:4].replace('喜乐城',''),r[left?7:5],num(r[9],1)+' m',sec(r[11])];
}).sort((a,b)=>a[0]-b[0]);
assert.deepEqual(xlLinks.map(q=>q[0]),[3,6,10,13,19]);
const p1=page(1,'喜乐城　·　银杏区',line.name+'　<span>'+main[6]+' 站</span>',
 '从喜乐城北到喜乐城西，沿东侧和南侧绕行。全线可以在五座车站换乘，两个端点之间没有直接连轨。',
 '<div class="cols"><div>'+mapLine(area,line,488,490)+'</div><div>'+
 stats([[num(main[9],2)+' km','单程长度'],[sec(main[12]),'首末站车程'],[main[8]+' 个','地面出入口']])+
 '<h2>沿线换乘</h2>'+table(['站序','换乘线路','到达站台','通道平距','换乘用时'],xlLinks)+
 '<p class="note">通道平距沿地下联络通道计算。换乘用时包括升降和站内步行，乘坐下一班车的等候时间另计。</p>'+
 '<div class="tip"><b>上车前选好下车站</b>在站台打开「线路与场站」，查看站表和出入口方向。选择目的站后候车，等车门开启再上车。</div></div></div>');
const trip=samples.find(r=>r[18]===line.id&&r[3]==='去程');
const rowData=xlRows.map(r=>[String(r[5]).padStart(2,'0'),r[6].replace('喜乐城',''),num(r[7],2),r[8]?num(r[8]):'起点',stations.filter(g=>g[18]===r[18]&&g[5]===r[5]).length]);
const head=['站序','站名 · 喜乐城','累计 / km','前站距 / m','口数'];
const p2=page(2,'喜乐城　·　全线站表','每站相隔多远',
 '按轨道累计里程排列。同站多个地面口共用站序，平均站距 '+num(main[10])+' 米。沿线最短一段 '+num(Math.min(...xlRows.slice(1).map(q=>q[8])))+' 米，最长一段 '+num(Math.max(...xlRows.slice(1).map(q=>q[8])))+' 米。',
 '<div class="halves">'+table(head,rowData.slice(0,10),'stops')+table(head,rowData.slice(10),'stops')+'</div>'+
 '<div class="tip trip"><b>连续换乘示例　 ·　 '+trip[5]+' 到 '+trip[11]+'　 ·　 共 '+sec(trip[17])+'</b>'+
 '搭乘'+trip[4]+'至'+trip[6]+'，在第 10 站换入外缘联络线，坐到第 13 站，再从'+trip[9]+'搭乘'+trip[10]+'。'+
 '这次重放包含 '+sec(trip[13])+' 候车、'+sec(trip[14])+' 换乘，以及进出站和上下车时间。其他班次用时会变化。</div>');
const big=lines.filter(l=>l[6]>11);
const largeRows=big.map(q=>[q[1],q[4]==='贯通线'?q[2]+'贯通线':q[5].replace(q[1],''),q[6],num(q[9],2),q[7]]);
const {s}=totals,th=result.through;
const p3=page(3,'全国　·　贯通与接驳','全国有 '+big.length+' 条线超过 11 站',
 '里程、目的地和换乘需求共同决定线路规模。全国 '+num(th.members)+' 条原线接成 '+num(th.lines)+' 条贯通线，原有 '+num(th.members*2)+' 个地面口都留在原址。',
 '<div class="cols"><div>'+table(['城市','线路简称','车站','单程 / km','换乘站'],largeRows,'national')+
 '<p class="note">表中换乘站数按沿线可以换乘的站序去重。</p></div><div>'+
 '<h2 class="first">'+joined[1]+' · '+joined[2]+'的 '+joined[6]+' 站贯通线</h2>'+
 '<p>'+joined[16]+' 条原线接成 '+num(joined[9],2)+' 公里，设 '+joined[7]+' 座换乘站。站站停全程约 '+sec(joined[12])+'。沿线 '+num(joined[18])+' 套规划住房的原购物行程，平均每程增加 '+num(joined[19],1)+' 秒。全国贯通线的加权平均则缩短 '+num(-th.weightedSeconds,1)+' 秒。</p>'+
 '<h2>哪些近站能撤</h2><p>对相距不足一公里的实体站，逐项检查换乘、替代去向、步行距离和新增用时。'+
 '最终撤下 '+totals.withdrawals.retired+' 条两站线，涉及 '+num(totals.withdrawals.doors)+' 栋住宅。'+
 num(result.entranceChanges['改乘邻线']/2)+' 条改乘邻线，'+num(result.entranceChanges['改为步行']/2)+' 条改走步行路线。</p>'+
 '<div class="tip"><b>两站也可能相隔很远</b>保留的 '+num(counts.pairs.length)+' 条两站线中，'+num(result.linesByType['城乡接驳'])+' 条承担城乡接驳。最长一条单程 '+num(counts.pairs.at(-1)[6]/1000,2)+' 公里。全网尚无跨市地铁。</div>'+
 '<p class="note">以上时间变化按规划住房和时刻表估算。暂无实际刷卡、票款或运营成本数据。</p></div></div>');
function drawYard(f){
 const w=1024,h=252,[a,b]=[f.origin,f.rear];
 const theta=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(theta),s=Math.sin(theta);
 const turn=pts=>pts.map(([x,y])=>[(x-a[0])*c+(y-a[1])*s,(y-a[1])*c-(x-a[0])*s]);
 const {start,path,map,scale}=drawing(turn(f.polygon),w,h,36);
 const outline=(poly,stroke,lw,fill)=>path(turn([...poly,poly[0]]),stroke,lw,fill);
 let svg=start+'<rect width="100%" height="100%" rx="16" fill="'+light+'"/>'+outline(f.polygon,'#96b1a8',1.8,'#fdfcf3');
 for(const t of f.tracks)svg+=path(turn(t.points),'#304e56',5)+path(turn(t.points),'#faf9f1',1.6);
 let bay=0,work=0;
 for(const b of f.bays){
  const park=b.kind==='storage';
  svg+=outline(b.polygon,park?teal:orange,1.5,park?'#c2e7d7':'#ffd69d');
  const [x,y]=map(turn([b.carCenter])[0]);
  svg+=text(x,y+.7,(park?'P':'M')+String(park?++bay:++work).padStart(2,'0'),park?ink:'#7e381d',11);
 }
 for(const p of [f.staff.walk,f.staff.spine,...f.staff.aisles])
  svg+=path(turn(p),'#6573a7',1.8,'none','stroke-dasharray="4 4"');
 svg+=text(28,22,'出入段方向　→',ink,14,'start');
 svg+=text(w-28,22,'P  停车位　　 M  检修位　　 点线  工务通道',ink,13,'end');
 const bar=scale*24*20;
 svg+='<path d="M28 '+(h-23)+' h'+bar+'" stroke="'+ink+'" stroke-width="3"/>'+text(40+bar,h-23,'20 m',ink,12,'start');
 return svg+text(w-28,h-22,'按实际轨道等比旋转绘制',ink,12,'end')+end;
}
const p4=page(4,'全国　·　车辆场站','列车在哪里停放和检修',
 '全国 '+num(s.railYards)+' 座地下场站服务 '+num(s.metroLines)+' 条线。'+s.yardShared+' 处由两线共用工务间，进出段轨道各自独立。停车和检修容量分开统计。',
 stats([[num(s.railDepots),'车辆段 / 座'],[num(s.railWorkshops),'停车检修库 / 座'],[num(s.yardStorage),'停车位 / 个'],[num(s.yardInspection),'检修位 / 个']])+
 '<h2>'+label(depot.name)+'　 ·　 地下 '+feed.depthM+' 米</h2>'+drawYard(feed)+
 '<div class="halves bottom"><div><b>串列停车</b><p>本线 '+feed.tracks.length+' 股道、'+main[14]+' 个停车位，另设 '+feed.inspection+' 个检修位。车从左侧进出，进最深处检修位前，需先腾空同股道前方的车位。</p></div>'+
 '<div><b>在游戏里查看</b><p>站台打开「线路与场站」，选择「车辆段与停车库」。可选库位、拖动里程、演示出入段。演示时钟独立，不占用运营车辆。</p></div></div>');
const style=`
@page{size:1136px 802px;margin:0}
*{box-sizing:border-box}html,body{margin:0;background:white;color:#123d38;font:16px/1.6 "Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact}
article{position:relative;width:1136px;height:802px;background:#fcfcf8;padding:32px 56px 0;break-after:page}
article:last-of-type{break-after:auto}
header,footer{display:flex;justify-content:space-between;align-items:center;font-size:15px;color:#366558;font-weight:700}
header{padding-bottom:14px;border-bottom:2px solid #164b40}
header i{display:inline-block;background:#d87542;height:11px;width:11px;margin-right:12px;border-radius:100%}
footer{position:absolute;bottom:23px;left:56px;right:56px;border-top:1px solid #aac3b8;padding-top:10px;color:#527269;font-size:13px;font-weight:400}
code{font:13px ui-monospace,monospace}
h1{margin:16px 0 0;font-size:36px;line-height:1.45;letter-spacing:1px}h1 span{color:#b74d26}
h2{font-size:20px;margin:17px 0 9px;line-height:1.45}h2.first{margin-top:0}
p{margin:6px 0 10px;color:#355853}p.lead{margin:6px 0 20px;font-size:16px}
.cols,.halves{display:grid;grid-template-columns:488px 1fr;gap:30px;align-items:start}
.halves{grid-template-columns:1fr 1fr;gap:24px}
.stats{display:flex;border-radius:13px;background:#123d38;color:white;padding:14px 0}
.stats div{flex:1;display:grid;gap:0;text-align:center;border-left:1px solid #578479}
.stats div:first-child{border:0}.stats strong{font-size:22px;line-height:1.5}.stats span{color:#cee9d9;font-size:13px}
table{width:100%;border-spacing:0;font-size:14px;text-align:center;line-height:1.4}
th,td{padding:8px 5px;white-space:nowrap}
th{background:#166854;color:white;font-weight:600;font-size:13px}
th:first-child{border-radius:8px 0 0 0}th:last-child{border-radius:0 8px 0 0}
td{border-bottom:1px solid #dbe8df}td:first-child{font-weight:700}
tr:nth-child(2n) td{background:#eef5ef}
td:nth-child(2){text-align:left;padding-left:9px}
.stops td{padding:8px 6px}.stops td:first-child{color:#b74d26}
.national td{padding:7px 6px}
p.note{color:#4e6f64;font-size:14px;margin:10px 0 0}
.tip{background:#fbecd9;border-radius:13px;padding:14px 18px;font-size:15px;line-height:1.65;color:#674529;margin-top:14px}
b{font-size:17px;font-weight:700}
.tip b{display:block;color:#88431c;margin-bottom:3px}
.trip{margin-top:22px;padding:16px 21px}
.bottom{margin-top:14px;gap:40px}.bottom p{font-size:15px}
svg{display:block}.cols>div,.halves>div{min-width:0}
`;
const html='<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><title>喜乐世界 · 全国地铁出行指南</title><style>'+style+'</style><body>'+p1+p2+p3+p4+'</body></html>';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
try{
 const page=await browser.newPage({viewport:{width:1136,height:802},offline:true});
 await page.setContent(html);
 await page.evaluate(()=>document.fonts.ready);
 const edges=await page.locator('article').evaluateAll(nodes=>nodes.map(n=>({
   margin:Math.round(n.lastElementChild.getBoundingClientRect().top-n.lastElementChild.previousElementSibling.getBoundingClientRect().bottom),
   overflow:n.scrollWidth-n.clientWidth
 })));
 console.log(JSON.stringify(edges));
 await page.pdf({path:output,preferCSSPageSize:true,printBackground:true,tagged:true});
 assert.ok(edges.every(q=>q.margin>=8&&q.overflow===0),'page overlap');
}finally{await browser.close()}
