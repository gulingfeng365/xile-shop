import {openMapSnapshot} from './city2d-map-reader.js';
import {districtScenePolygons} from './city2d-district-infill-polygons.js';
import {territories} from './city2d-territories.js';
import {buildingSpace} from './city2d-map-contract.js';
import {metre,pixelsPerKm,streetRow} from './city2d-grid.js';
import {housingSlots,housingFloor} from './city2d-rebuild-housing.js';
import {serviceFloor} from './city2d-rebuild-services.js';
import {measureFloor} from './city2d-rebuild-area.js';
import {streetGround} from './city2d-rebuild-ground.js';
import {openLinePanel} from './city2d-rebuild-line-panel.js';
import {railYardGeometry} from './city2d-rebuild-yard.js';
import {drawRebuildExterior} from './city2d-rebuild-exterior.js';
import {drawRebuildInterior} from './city2d-rebuild-interior.js';
import {contains} from './city2d-rebuild-block.js';
import {lookupRoute} from './lookup.js';

const $=id=>document.getElementById(id),canvas=$('drawing'),ctx=canvas.getContext('2d');
const fmt=(v,dec=0)=>v.toLocaleString('zh-CN',{maximumFractionDigits:dec});
const area=v=>fmt(v,2)+' ㎡',km=v=>fmt(v/1000,2)+' km';
const journeyTime=ms=>{
  const s=Math.ceil(ms/1000);
  return (s>=60?Math.floor(s/60)+' 分 ':'')+s%60+' 秒';
};
const routeType=id=>district.metro.crossTown?.includes(id)?'市内联络':id.startsWith('xlr-through-')?'贯通线':id.startsWith('xlr-local-')?'区内接驳':({
  xlu:'城市通勤',xlt:'客运枢纽',xlm:'外扩街区',xlr:'城乡接驳'
})[id.slice(0,3)];
const homes={detached:'独立住宅',lowrise:'低层住宅',midrise:'多层公寓',tower:'高层公寓'};
const face={N:'北',S:'南',E:'东',W:'西'};
const label=b=>homes[b.spec.type]??b.spec.label;
const names=new Map(territories.map(a=>[a.id,a.name]));
const name=id=>names.get(id)??id;
const colors=['#d2e6c0','#a6d3ac','#70b799','#398e79','#156050'];
const ink='#163f38',gold='#ffcb67',hot='#eb6c39',blue='#1d7060',paper='#fffdf4';
const {pin,files,examples}=JSON.parse($('payload').textContent);
$('payload').remove();
const read=async key=>{
  const compressed=Uint8Array.from(atob(files[key]),c=>c.charCodeAt(0));
  return new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
async function readAccess(id){
  if(!Object.hasOwn(accessDigests,id))return null;
  const bytes=await read('access/'+id);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    n=>n.toString(16).padStart(2,'0')).join('');
  if(digest!==accessDigests[id])throw Error('购物路线校验失败。');
  return JSON.parse(new TextDecoder().decode(bytes));
}
function node(tag,text,cls){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(cls)e.className=cls;
  return e;
}
function button(text,fn,cls){
  const e=node('button',text,cls);
  e.onclick=()=>fn();
  return e;
}
function options(e,data,value,fn){
  e.replaceChildren(...data.map(([id,title])=>new Option(title,id,false,id===value)));
  e.onchange=()=>fn(e.value);
  return e;
}
const group=(cls,...elements)=>{
  const div=node('div',null,cls);div.append(...elements);return div;
};
const table=(...rows)=>group('table',...rows.filter(Boolean).map(([k,v])=>group('row',node('span',k),node('b',v))));
const hint=message=>node('p',message,'hint');
const signature=s=>s.toLowerCase().replaceAll(/\s+/g,'');
const bounds=pts=>{
  let w=Infinity,e=-Infinity,n=Infinity,s=-Infinity;
  for(const [x,y] of pts){w=Math.min(w,x);e=Math.max(e,x);n=Math.min(n,y);s=Math.max(s,y)}
  return [w,n,e-w,s-n];
};
const center=r=>[r[0]+r[2]/2,r[1]+r[3]/2];
const paths=districtScenePolygons.map(([id,city,type,coords])=>{
  const polygons=type==='Polygon'?[coords]:coords,path=new Path2D();
  for(const polygon of polygons)for(const ring of polygon){
    ring.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));
    path.closePath();
  }
  const shape=bounds(polygons.flat(2));
  return {id,city,path,shape,origin:center(shape)};
});
const country=bounds(paths.flatMap(({shape:[x,y,w,h]})=>[[x,y],[x+w,y+h]]));
let view,all,ref,district,network,lot,level=1,lines,line,plan,block,types,access,origin;
let mode='country',epoch=0,homeRect,zoom=1,ratio=1,width,height,focus,unitsPerM,frame,displayed=[];
const point=([x,y])=>[(x-focus[0])*ratio+width/2,(y-focus[1])*ratio+height/2];
const world=([x,y])=>[(x-width/2)/ratio+focus[0],(y-height/2)/ratio+focus[1]];
const place=r=>[name(r.state),name(r.city),name(r.id)].join(' · ');
const typeSort=(a,b)=>a[1].localeCompare(b[1],'zh');
const heat=n=>colors[n<25000?0:n<40000?1:n<80000?2:n<200000?3:4];
function streetOf(b){return district.at(...b.point)}
function picked(b){lot=b;block=streetOf(b);level=1}
function jumpRow(e,code,key){
  const rows=new Map();
  for(const r of all)if(!key||ref[key]===r[key])rows.set(r[code],r);
  options(e,[...rows.keys()].map(id=>[id,name(id)]),ref[code],id=>select(rows.get(id).id,mode==='floor'?'street':mode));
}

async function select(id,next=mode,door=null,floor=1,unit=null,lineId=null){
  const ticket=++epoch;
  $('matches').hidden=true;
  $('message').textContent='正在核对'+name(id)+'…';
  try{
    const [d,index]=await Promise.all([view.district(id,pin),id===ref?.id?access:readAccess(id)]);
    if(ticket!==epoch)return;
    const chosen=door?d.locate(door):null;
    if(door&&(!chosen||!Number.isSafeInteger(floor)||floor<1||floor>chosen.spec.levels))throw Error('找不到这个门牌或楼层。');
    if(unit&&(chosen.spec.kind!=='housing'||!housingSlots(chosen.spec,floor).some(q=>q.room===unit)))
      throw Error('该楼层没有对应房号。');
    const data=view.ref(id);
    const first=d.blocks().next().value;
    if(!first)throw Error('此区没有可显示的街区。');
    ref=data;district=d;network=streetGround(d);access=index;origin=null;
    lines=[...(d.metro?.lines??[])].sort((a,b)=>b.stations.length-a.stations.length||b.lengthM-a.lengthM);
    line=lineId?lines.find(l=>l.id===lineId):lines[0];
    if(lineId&&!line)throw Error('线路与分区清单不一致。');
    types=null;
    picked(chosen??first.lots.find(b=>b.spec.kind==='housing'&&b.spec.levels>1)??first.lots[0]);
    level=floor;
    jumpRow($('province'),'state');
    jumpRow($('city'),'city','state');
    jumpRow($('district'),'id','city');
    $('message').textContent='';
    show(next==='metro'&&!line?'country':next);
    return ticket===epoch;
  }catch(e){if(ticket===epoch)$('message').textContent='无法读取分区。'+e.message}
}
function boundary(d){
  let choice;
  for(const q of paths)if(contains(q.shape,...d)&&ctx.isPointInPath(q.path,...d,'evenodd')){
    choice=q;break;
  }
  return choice;
}
function inspect(id){
  const b=district.locate(id);
  if(!b){$('message').textContent='对应地面入口由原客运系统管理。';return}
  picked(b);show('street');
}
const entrances=s=>[s,...s.exits??[]];
function inspectGate(g){
  const b=district.locate(g.plotId);
  if(b&&Math.hypot(...g.point.map((v,i)=>v-b.point[i]))<5000)inspect(b.id);
  else{focus=g.point;zoom=8;redraw()}
}
function groupButtons(...items){return group('switches',...items.map(([title,fn,css])=>button(title,fn,css)))}
function retailTrip(b){
  if(b.spec.kind!=='housing')return null;
  if(access){
    const trip=lookupRoute(access,b.id,b.settlementId);
    if(!trip)throw Error('找不到本楼的路线。');
    return {...trip,line:trip.legs[0]?.id};
  }
  const assignment=district.shopping?.doors.find(d=>d[0]===b.id);
  if(assignment){
    const [id,,,targetDoor]=district.shopping.routes[assignment[1]];
    return {line:id,sourceDoor:b.id,targetDoor};
  }
  // A village connection belongs to the whole settlement. Retain the
  // surveyed origin in the record, since other homes can require transfers.
  return district.metro.regional.find(q=>q.kind==='rural'&&q.settlement===b.settlementId&&q.line);
}
function showShop(trip){
  origin=trip.sourceDoor;inspect(trip.targetDoor);
}
function showLeg(id){
  line=lines.find(q=>q.id===id);
  show('metro');
}
function servingYard(){
  const site=district.metro.yards?.find(y=>y.feeds.some(f=>f[0]===line.id));
  return site?railYardGeometry(site,lines):null;
}
function inspectDepot(yard){
  const feed=yard.feeds.find(f=>f.lineId===line.id);
  homeRect=bounds(feed.polygon);
  $('key').replaceChildren(...['绿色 · 停车位','橙色 · 检修位','点线 · 工务通道','复位返回全线'].map(t=>node('span',t)));
  fit();
}
function inspectStop(s){
  homeRect=bounds([s.platform??s.shaft,s.shaft,...entrances(s).map(g=>g.point),
    ...(s.transfers??[]).flatMap(t=>[...t.via??[],t.shaft])]);
  for(let axis=0;axis<2;axis++){
    const padding=Math.max(0,65*metre-homeRect[axis+2])/2;
    homeRect[axis]-=padding;homeRect[axis+2]+=2*padding;
  }
  $('key').replaceChildren(...[s.name,'虚线 · 进出站','橙色 · 站内换乘','复位返回全线'].map(t=>node('span',t)));
  fit();
}
function journeyCard(trip){
  const route=group('journey'),{legs,passages,targetDoor,approachM,exitM,changeM}=trip;
  const metres=n=>fmt(n,2)+' m';
  const heading=legs.length===2?'购物 · 换乘一次':legs.length?'购物 · 直达地铁':'购物 · 全程步行';
  route.append(node('strong',heading),button(district.locate(targetDoor).name+'　›',()=>showShop(trip),'shop'));
  if(!legs.length)route.append(node('div','门到门 '+metres(approachM)));
  else{
    route.append(node('div','住宅至站台 '+metres(approachM)));
    for(const [i,leg] of legs.entries()){
      if(i)route.append(node('div',(trip.internal?'站内换乘 ':'出站换乘 ')+metres(changeM)));
      const link=button('',()=>showLeg(leg.id),'leg');
      link.append(node('span',leg.from+' →'),' ',node('span',leg.to));
      link.append(node('small',(legs.length>1?(i?'第二程 · ':'第一程 · '):'')+'车程 '+journeyTime(leg.rideMs)));
      route.append(link);
    }
    route.append(node('div','站台至商店 '+metres(exitM)));
  }
  if(passages)route.append(node('div','途中使用 '+passages+' 条步行通道'));
  if(legs.length||passages)route.append(node('small',legs.length?
    '接驳距离含升降及通道。车程未计候车时间。':'步行距离含升降及地下通道。'));
  return route;
}
function longestTrip(){
  return button('查看全国最长线路 · '+km(longest.lengthM),()=>{
    $('query').value=longest.id;
    select(longest.district,'metro',null,1,null,longest.id);
  },'longest');
}
function selectType(){
  if(!types){
    types=new Map();
    for(const id of examples[ref.id]){
      const q=district.locate(id);
      types.set(q.spec.type,[label(q),q.id]);
    }
  }
  const e=node('select');e.setAttribute('aria-label','按用途查看');
  return options(e,[...types].map(([k,[name]])=>[k,name]).sort(typeSort),lot.spec.type,id=>inspect(types.get(id)[1]));
}
function listOf(list,current,target){
  return group('list',...list.map(([id,title,ordinal],n)=>{
    const b=button(title,()=>target(id));b.title=title;
    b.setAttribute('aria-pressed',id===current?'true':'false');
    b.prepend(node('span',String(ordinal??n+1).padStart(2,'0')));return b;
  }));
}
function details(){
  const el=$('detail'),key=$('key'),{housing:h,services:s,streets:r}=ref.summary;
  const heading=(pre,text,id)=>[node('div',pre,'eyebrow'),node('h2',text),node('code',id)];
  const legend=(...parts)=>key.replaceChildren(...parts.map(t=>typeof t==='string'?node('span',t):t));
  el.replaceChildren();el.scrollTop=0;
  if(mode==='country'){
    el.append(...heading(name(ref.state)+' / '+name(ref.city),name(ref.id),ref.id),
      groupButtons(['看街区',()=>show('street'),'go'],['查地铁',()=>show('metro')]),
      table(['模型人口',fmt(h.people)+' 人'],['家庭数',fmt(h.households)+' 户'],
        ['住宅',fmt(h.buildings)+' 栋  ·  '+fmt(h.units)+' 套'],['非住宅',fmt(s.buildings)+' 栋'],
        ['街区占地',fmt(r.landM2/1e6,2)+' km²'],['建筑占地',fmt((s.footprintM2+h.footprintM2)/1e6,2)+' km²'],
        ['停车位',fmt(r.parking)+' 个'],['地铁 / 铺轨',fmt(r.metroLines)+' 条  ·  '+km(r.railLengthM)],
        r.railYards&&['车辆段 / 停车检修库',fmt(r.railDepots)+' / '+fmt(r.railWorkshops)+' 座'],
        r.connectionPairs&&['可换乘线路对',fmt(r.connectionPairs)+' 对'],['聚落',fmt(ref.settlements)+' 个']),
      node('h3','公共设施与生产能力'),table(['学校学位',fmt(s.schoolSeats)],['医院床位',fmt(s.hospitalBeds)],
        ['工厂工位',fmt(s.factoryStations)],['商场顾客位',fmt(s.mallCustomerPlaces)],['办公工位',fmt(s.officeWorkstations)]),
      longestTrip());
    const ramp=node('span');
    for(const color of colors){const swatch=node('i',null,'swatch');swatch.style.background=color;ramp.append(swatch)}
    legend('区人口', '少',ramp,'多','点击任一区查看数据');
  }else if(mode==='metro'){
    const [headwayMs,trains,outMs,backMs]=schedule[line.id];
    const selected=retailTrip(lot);
    const trip=selected?.line===line.id||selected?.legs?.some(q=>q.id===line.id)?selected:
      district.metro.regional.find(q=>q.line===line.id);
    const pick=node('select');pick.setAttribute('aria-label','选择地铁线');
    options(pick,lines.map(l=>[l.id,l.name]),line.id,id=>{line=lines.find(q=>q.id===id);show('metro')});
    el.append(node('div',place(ref),'eyebrow'),node('h2','地铁 · '+routeType(line.id)),pick,
      table(['单程长度',km(line.lengthM)],['首末站车程',journeyTime(outMs)],
        ['返程车程',journeyTime(backMs)],['发车间隔',fmt(headwayMs/1000,1)+' 秒'],
        ['配车',fmt(trains)+' 列'],['轨道',line.returnTrack?'双向分轨':'单轨往返'],
        ['停靠站',fmt(line.stations.length)+' 座'],['隧道埋深',fmt(line.depthM,1)+' m']));
    const yard=servingYard(),links=line.stations.flatMap((s,i)=>
      (s.transfers??[]).map(t=>[i+1,s,t]));
    if(yard){
      el.append(groupButtons(['看站表与场站',()=>openLinePanel(document.body,district.metro,
        {lineId:line.id,stationId:line.stations[0].id,reference:true},[],null),'go'],
        ['定位库区',()=>inspectDepot(yard)]),
        hint(yard.name+' · 停车 '+yard.capacity+' 位 · 检修 '+yard.inspection+' 位'+(yard.common?' · 共用工务间':'')));
    }
    if(links.length){
      el.append(node('h3','站内换乘 · '+new Set(links.map(q=>q[1].id)).size+' 站'),
        group('journey',...links.map(([n,s,t])=>button(n+'　'+s.name+' → '+t.lineName,()=>showLeg(t.lineId),'leg'))));
    }
    if(trip)el.append(groupButtons(['起点住宅',()=>inspect(trip.sourceDoor)],['目的商店',()=>showShop(trip),'go']));
    if(trip?.legs?.length===2){
      const first=trip.legs[0].id===line.id;
      el.append(groupButtons([first?'查看第二程':'查看第一程',()=>showLeg(trip.legs[Number(first)].id)]));
    }
    const gates=line.stations.flatMap(entrances);
    const leg=trip?.legs?.find(q=>q.id===line.id);
    el.append(node('h3',gates.length!==line.stations.length?'沿线站点及站口':'沿线站点'),
      listOf(line.stations.flatMap((s,i)=>entrances(s).map((g,j)=>[g.id,
        s.name+(s.exits?.length?(j+1)+'号口':'')+
        (g.id===leg?.enter?' · 进站':g.id===leg?.exit?' · 出站':''),i+1])),
        leg?.enter,id=>inspectGate(gates.find(g=>g.id===id))),
      hint('车程按始发到终点计算，进出站和候车另计。选择站点可查邻近楼栋。'+
        (trip?'购物路线的门牌单独列出。':'同站各出入口共用站序。')),node('code',line.id));
    if(line.id!==longest.id)el.append(longestTrip());
    legend('金色站点 · 换乘','橙色虚线 · 换乘通道','点击站点查出入口','点击线路切换');
  }else{
    const sp=buildingSpace(lot),home=lot.spec.kind==='housing';
    el.append(...heading(place(ref),lot.name,lot.id));
    if(mode==='street'){
      const trip=retailTrip(lot);
      el.append(groupButtons(['查看户型与楼层',()=>show('floor'),'go'],[trip?.line?'购物接驳地铁':'同区地铁',()=>{
        if(trip?.line)line=lines.find(q=>q.id===trip.line);
        show('metro');
      }]));
      if(trip?.legs)el.append(journeyCard(trip));
      else if(trip)el.append(hint((trip.sourceDoor===lot.id?'本楼':'本聚落')+'的购物目的地为'+
        district.locate(trip.targetDoor).name+'。'+(trip.sourceDoor!==lot.id?'各楼进站及换乘路线可能不同。':'')));
      if(origin&&!home&&retailTrip(district.locate(origin))?.targetDoor===lot.id)
        el.append(groupButtons(['返回起点住宅',()=>inspect(origin)]));
      el.append(
        node('h3','按用途换楼'),selectType(),table(['用途',label(lot)],['正门 / 层数',face[lot.facing]+'向 · '+sp.levels+' 层'],
        ['占地面积',area(sp.footprintM2)],['总建筑面积',area(sp.grossM2)],['可用面积',area(sp.usableM2)],
        ['可走面积',area(sp.walkableM2)],['停车位',sp.parkingCapacity+' 个'],
        home?['住宅容量',sp.units+' 套 · '+sp.beds+' 床位']:[sp.designCapacity.label??'设计容量',fmt(sp.designCapacity.amount)],
        home&&['套内面积',area(lot.spec.unitM2)],!home&&sp.workstations&&['工位',fmt(sp.workstations)]),
        node('h3','同一街区的楼栋'),listOf(block.lots.map(b=>[b.id,b.name]),lot.id,inspect));
      legend('金框 · 所选建筑','圆点 · 门前落脚点','点击其他楼栋换楼');
    }else{
      const spec=lot.spec;
      plan=(home?housingFloor:serviceFloor)(spec,level);
      const a=measureFloor(spec,plan),pick=node('select');
      pick.setAttribute('aria-label','楼层');
      options(pick,Array.from({length:spec.levels},(_,n)=>[n+1,'第 '+(n+1)+' 层 / 共 '+spec.levels+' 层']),
        level,value=>{level=Number(value);show('floor')});
      const privateRooms=new Set(plan.rooms.filter(q=>'unit' in q).map(q=>q.unit??'home'));
      el.append(groupButtons(['返回街区',()=>show('street')]),pick,table(['本层建筑面积',area(a.grossM2)],
        ['本层可用面积',area(a.usableM2)],['本层可走面积',area(a.walkableM2)],['全楼层数',sp.levels],
        home&&['本层涉及住宅',privateRooms.size+' 套'],home&&['每套可用面积',area(spec.unitM2)]));
      if(home&&privateRooms.size)el.append(node('h3','所在户型'),node('p',[...privateRooms].map(r=>r==='home'?'原无号住宅':r+' 室').join(' · ')));
      if(!home)el.append(node('h3','功能房间'),node('p',plan.rooms.map(r=>r.label).filter(Boolean).join(' · ')));
      el.append(hint('室内以正门朝下对齐。可用面积按功能房间算，可走面积扣除墙和家具，并计入可通行的公共区域。'));
      legend('室内设计图','正门朝下 · 不含住户数据');
    }
  }
}
function show(next){
  if(!district)return;
  mode=next;
  document.querySelectorAll('[data-mode]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.mode===mode));
  $('tip').hidden=true;
  document.querySelector('.north').hidden=mode==='floor';
  $('matches').hidden=true;
  $('message').textContent='';
  details();
  homeRect=mode==='country'?country:mode==='street'?block.envelope:mode==='floor'?[0,0,lot.spec.frontage,lot.spec.depth]:
    bounds([...line.track,...(line.returnTrack??[]),...line.stations.flatMap(entrances).map(g=>g.point)]);
  unitsPerM=mode==='country'?.001:metre;
  fit();
}
function fit(){zoom=1;focus=center(homeRect);redraw()}
function redraw(){
  if(!homeRect||frame)return;
  frame=requestAnimationFrame(()=>{
    frame=null;
    const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
    width=box.width;height=box.height;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const padding=mode==='country'?.9:mode==='metro'?.78:mode==='street'?.75:.85;
    ratio=zoom*padding*Math.min(width/Math.max(1,homeRect[2]),height/Math.max(1,homeRect[3]));
    const maxM=102/(ratio*unitsPerM),mag=10**Math.floor(Math.log10(maxM));
    const metres=[5,2,1].find(v=>v<=maxM/mag)*mag;
    $('scale').textContent=metres>=1000?fmt(metres/1000,1)+' km':fmt(metres,2)+' m';
    $('scale').style.width=metres*unitsPerM*ratio+'px';
    displayed=[];
    if(mode==='country')drawCountry();
    else if(mode==='street')drawStreet();
    else if(mode==='floor')drawFloor();
    else drawMetro();
    ctx.resetTransform();
    canvas.dataset.ready=ref.id+'/'+mode;
  });
}
function transform(){
  ctx.translate(width/2,height/2);ctx.scale(ratio,ratio);ctx.translate(-focus[0],-focus[1]);
}
function grid(){
  ctx.fillStyle='#d5e7e4';
  for(let x=14;x<width;x+=24)for(let y=14;y<height;y+=24)ctx.fillRect(x,y,1.5,1.5);
}
function dot(p,r,fill,stroke=paper,lw=2){
  ctx.beginPath();ctx.arc(...point(p),r,0,2*Math.PI);
  ctx.fillStyle=fill;ctx.fill();
  ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();
}
function caption(p,text,hot=false,dy=0){
  const [x,y]=point(p);
  ctx.font='600 '+(hot?14:12)+'px "Noto Sans CJK SC",sans-serif';
  const w=ctx.measureText(text).width;
  const u=Math.max(8+w/2,Math.min(width-8-w/2,x)),v=Math.max(16,Math.min(height-16,y+dy));
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(hot){
    ctx.fillStyle=ink;
    ctx.beginPath();ctx.roundRect(u-w/2-7,v-14,w+14,28,7);ctx.fill();ctx.fillStyle='#fff';
  }else{
    ctx.lineWidth=3.5;ctx.strokeStyle='#f4faf2e8';ctx.strokeText(text,u,v);ctx.fillStyle='#133f37';
  }
  ctx.fillText(text,u,v);
}
function drawCountry(){
  grid();
  ctx.save();transform();ctx.lineJoin='round';
  for(const d of paths){
    ctx.fillStyle=d.id===ref.id?gold:heat(view.ref(d.id).summary.housing.people);
    ctx.fill(d.path,'evenodd');ctx.lineWidth=.9/ratio;ctx.strokeStyle='#fcffef';ctx.stroke(d.path);
  }
  const chosen=paths.find(d=>d.id===ref.id);
  ctx.strokeStyle=ink;ctx.lineWidth=2.1/ratio;ctx.stroke(chosen.path);
  ctx.restore();
  const anchors=[];
  const centroids=new Map();
  for(const d of paths){
    const r=view.ref(d.id),id=zoom>2?r.city:r.state,s=centroids.get(id)??[0,0,0];
    const w=Math.sqrt(d.shape[2]*d.shape[3]);
    s[0]+=d.origin[0]*w;s[1]+=d.origin[1]*w;s[2]+=w;centroids.set(id,s);
  }
  const [u,v]=point(chosen.origin);
  for(const [k,[a,b,n]] of centroids){
    const p=[a/n,b/n],[x,y]=point(p);
    if(x<18||x>width-18||y<16||y>height-18||Math.abs(x-u)<65&&Math.abs(y-v+26)<30||
      anchors.some(([i,j])=>Math.abs(i-x)<58&&Math.abs(j-y)<22))continue;
    caption(p,name(k));anchors.push([x,y]);
  }
  if(u>=0&&u<=width&&v>=0&&v<=height){
    dot(chosen.origin,4.5,ink,gold);
    caption(chosen.origin,name(ref.id),true,-25);
  }
}
function drawStreet(){
  const [x,y]=world([0,0]),w=width/ratio,h=height/ratio;
  const rect=[x,y,w,h],blocks=district.around([x-192,y-192,w+384,h+384]),segments=[];
  displayed=blocks.flatMap(b=>b.lots);
  for(let j=streetRow(y)-1;j<=streetRow(y+h)+1;j++)for(let i=Math.floor(x/840)-1;i<=Math.floor((x+w)/840)+1;i++)
    for(const a of [0,1])segments.push(network.segment(i,j,a));
  ctx.save();transform();
  drawRebuildExterior(ctx,{blocks,segments,bounds:rect});
  ctx.restore();
  const [a,b,c,d]=lot.rect,[u,v]=point([a,b]);
  ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.strokeRect(u,v,c*ratio,d*ratio);
  ctx.strokeStyle=gold;ctx.lineWidth=3;ctx.strokeRect(u,v,c*ratio,d*ratio);
  dot(lot.point,5,gold,ink);
}
function drawFloor(){
  const {spec}=lot;
  grid();ctx.save();transform();
  const visibleUnits=spec.kind==='housing'?housingSlots(spec,spec.type==='detached'?1:level).map(q=>q.room??'home'):[];
  drawRebuildInterior(ctx,{spec,plan,level,visibleUnits});
  ctx.restore();
  if(level===1)dot(plan.entry,5,gold,ink);
}
function track(points,color,lw,dash=[]){
  if(!points?.length)return;
  ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.setLineDash(dash);ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...point(p)):ctx.moveTo(...point(p)));ctx.stroke();ctx.setLineDash([]);
}
function drawMetro(){
  grid();
  const shape=paths.find(d=>d.id===ref.id);
  ctx.save();transform();ctx.scale(pixelsPerKm,pixelsPerKm);
  ctx.fillStyle='#dcebdd';ctx.fill(shape.path,'evenodd');ctx.restore();
  const connects=new Set(line.stations.flatMap(s=>(s.transfers??[]).map(t=>t.lineId)));
  for(const l of lines)if(l!==line)track(l.track,connects.has(l.id)?'#8297ab':'#adc9c1',connects.has(l.id)?3:2);
  const yard=servingYard();
  if(yard){
    const feed=yard.feeds.find(f=>f.lineId===line.id);
    const outline=(points,color,w)=>track(points.concat([points[0]]),color,w);
    ctx.fillStyle='#fff4dfbb';outline(feed.polygon,'#9b6012',1.4);ctx.fill();
    for(const t of feed.tracks)track(t.points,'#985226',2.2);
    for(const b of feed.bays){
      const repair=b.kind==='inspection';
      outline(b.polygon,repair?hot:blue,1.8);
      ctx.fillStyle=repair?'#fec28b':'#9ad6c5';ctx.fill();
      if(b.pit)track(b.pit,'#a34720',1.6);
    }
    track(feed.staff.walk,'#465379',1.7,[2,3]);
    for(const coords of [feed.staff.spine,...feed.staff.aisles])track(coords,'#465379',1.2,[2,3]);
  }
  track(line.track,paper,10);track(line.track,blue,6);
  track(line.returnTrack,blue,2);
  const labels=[],fixed=[],extras=[],scores=new Map();
  const stations=line.stations;
  const numbered=stations.length>2;
  for(const [index,s] of stations.entries()){
    const a=s.platform??s.shaft;
    for(const t of s.transfers??[])track([a,s.shaft,...t.via??[],t.shaft],hot,2.6,[5,3]);
    const [x,y]=point(a);
    fixed.push([x,y]);
    for(const g of entrances(s)){
      const [u,v]=point(g.point);
      if(Math.hypot(x-u,y-v)>(numbered?20:10)){
        fixed.push([u,v]);
        track(g.access??[a,g.point],ink,1.7,[4,4]);
        dot(g.point,4.7,paper,blue,2);
        extras.push([u,v,(entrances(s).indexOf(g)+1)+'号口']);
      }
    }
    const close=[stations[index-1],stations[index+1]].some(q=>q&&
      Math.hypot(...point(q.platform??q.shaft).map((p,i)=>p-[x,y][i]))<22);
    const large=numbered&&!close;
    dot(a,large?10:5.8,slot(s)?gold:paper,ink,large?2:2.5);
    if(large){
      ctx.font='bold 11px system-ui';ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(index+1,x,y+.2);
    }
    scores.set(s,{x,y,a});
  }
  const middle=stations.slice(1,-1);
  const ordered=[stations[0],stations.at(-1),...middle.filter(slot),...middle.filter(s=>!slot(s))];
  const vertical=homeRect[2]<homeRect[3]*.65;
  function placeLabel(x,y,text,hot,sign,side){
    if(x<-8||x>width+8||y<-8||y>height+8)return;
    ctx.font='600 '+(hot?14:12)+'px "Noto Sans CJK SC",sans-serif';
    const half=ctx.measureText(text).width/2+8,h=hot?14:9;
    const across=[[x+sign*(half+16),y],[x-sign*(half+16),y]];
    const above=[[x,y+sign*31],[x,y-sign*31]];
    for(const [a,b] of side?[...across,...above]:[...above,...across]){
      const u=Math.max(half,Math.min(width-half,a)),v=Math.max(17,Math.min(height-17,b));
      if(fixed.some(([p,q])=>Math.abs(p-u)<half+10&&Math.abs(q-v)<h+11))continue;
      if(labels.some(([p,q,w,d])=>Math.abs(p-u)<half+w+4&&Math.abs(q-v)<h+d+4))continue;
      caption(world([u,v]),text,hot);
      labels.push([u,v,half,h]);
      return;
    }
  }
  // A secondary lift may be on another plot. Reserve the space of every
  // platform and gate before placing station names or exit numbers.
  for(const [i,s] of ordered.entries()){
    const {x,y}=scores.get(s);
    if(i<2||slot(s)||stations.length<=8||ratio*metre>.11)
      placeLabel(x,y,s.name,i<2,i%2?1:-1,vertical||numbered);
  }
  for(const [x,y,text] of extras)placeLabel(x,y,text,false,1,true);
  function slot(s){return s.transfers?.length||s.hub&&district.metro.city?.stations.find(r=>r.id===s.hub)?.lines?.length>1}
}
const pxy=e=>{
  const rect=canvas.getBoundingClientRect();
  return [e.clientX-rect.left,e.clientY-rect.top];
};
let drag;
function hit(p){
  const xy=world(p);
  if(mode==='country'){
    const d=boundary(xy);
    if(d)return {title:place(view.ref(d.id)),click:()=>select(d.id,'country')};
  }else if(mode==='street'){
    const b=displayed.find(l=>contains(l.rect,...xy)||contains(l.approach,...xy)||l.bays.some(r=>contains(r,...xy)));
    if(b)return {title:b.name,click:()=>inspect(b.id)};
  }else if(mode==='floor'){
    const r=plan.rooms.find(q=>contains(q.rect,...xy));
    const rooms={living:'起居室',kitchen:'厨房',bedroom:'卧室',bathroom:'卫生间',lobby:'门厅',lounge:'公共空间',study:'书房',garden:'花园'};
    if(r)return {title:(r.unit?r.unit+' 室 · ':'')+(r.label??rooms[r.kind]??'功能区')+'　'+area(r.rect[2]*r.rect[3]/metre**2)};
  }else{
    for(const s of line.stations){
      const [x,y]=point(s.platform??s.shaft);
      if(Math.hypot(x-p[0],y-p[1])<=11)return {title:s.name+' · 查看站口',click:()=>inspectStop(s)};
    }
    for(const g of line.stations.flatMap(entrances)){
      const [x,y]=point(g.point);
      if(Math.hypot(x-p[0],y-p[1])<=7)return {title:g.name,click:()=>inspectGate(g)};
    }
    let min=11,best;
    for(const l of lines)for(let j=1;j<l.track.length;j++){
      const [x,y]=point(l.track[j-1]),[u,v]=point(l.track[j]);
      const a=u-x,b=v-y,t=Math.max(0,Math.min(1,((p[0]-x)*a+(p[1]-y)*b)/(a*a+b*b||1)));
      const d=Math.hypot(x+t*a-p[0],y+t*b-p[1]);
      if(d<min){best=l;min=d}
    }
    if(best)return {title:best.name,click:()=>{line=best;show('metro')}};
  }
}
function changeZoom(mult,p=[width/2,height/2]){
  if(!focus||!width)return;
  const next=Math.max(mode==='street'?.65:.7,Math.min(zoom*mult,mode==='country'?45:18));
  const fixed=world(p);
  focus=focus.map((u,i)=>fixed[i]-(fixed[i]-u)*zoom/next);
  zoom=next;redraw();
}
function move(e){
  const p=pxy(e),tip=$('tip');
  if(drag){
    if(drag.id!==e.pointerId)return;
    drag.distance=Math.hypot(p[0]-drag.from[0],p[1]-drag.from[1]);
    if(drag.distance>3){focus=p.map((x,i)=>drag.at[i]-(x-drag.from[i])/ratio);redraw()}
    return;
  }
  if(!view||!district)return;
  const item=hit(p);
  tip.hidden=!item;
  canvas.style.cursor=item?.click?'pointer':'grab';
  if(!item)return;
  tip.textContent=item.title;
  tip.style.left=Math.max(6,Math.min(width-tip.offsetWidth-5,p[0]+11))+'px';
  tip.style.top=Math.max(5,p[1]-tip.offsetHeight-10)+'px';
}
canvas.onpointerdown=e=>{
  if(!district||drag)return;
  $('tip').hidden=true;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,from:pxy(e),at:focus,distance:0};
};
canvas.onpointermove=move;
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const click=drag.distance<5;
  drag=null;
  if(click){
    const target=hit(pxy(e));
    if(target?.click)target.click();
    else if(target)move(e);
  }
};
canvas.onpointerleave=()=>$('tip').hidden=true;
canvas.onpointercancel=()=>{drag=null};
canvas.onwheel=e=>{if(district){e.preventDefault();changeZoom(Math.exp(-e.deltaY*.0015),pxy(e))}};
$('in').onclick=()=>changeZoom(1.4);$('out').onclick=()=>changeZoom(1/1.4);
$('fit').onclick=()=>mode==='metro'?show('metro'):fit();
$('about').onclick=()=>$('method').showModal();
for(const b of document.querySelectorAll('button[data-mode]'))b.onclick=()=>show(b.dataset.mode);
new ResizeObserver(redraw).observe(canvas);
function search(){
  const term=signature($('query').value),matches=$('matches');
  matches.hidden=true;matches.replaceChildren();$('message').textContent='';
  if(!term||!view||!ref)return;
  const rail=all.find(row=>row.lines.includes(term));
  if(rail)return select(rail.id,'metro',null,1,null,term);
  const review=view.manifest.stationReview;
  const replacement=review?.through?.find(q=>q.members.includes(term));
  if(replacement)return select(replacement.district,'metro',null,1,null,replacement.id);
  const closure=review?.decisions.find(q=>q.line===term);
  if(closure){
    const {line:next,targetDoor}=closure.service;
    return select(closure.district,next?'metro':'street',next?null:targetDoor,1,null,next).then(ok=>{
      if(!ok)return;
      $('message').textContent=next?'旧线已撤，显示接续线路。':'旧线已撤，显示替代步行路线所到的商店。';
    });
  }
  const exact=term.match(/^([^:#]+)(?:(?:#([1-9]\d{0,2})0([1-4]))|(?::([1-9]\d{0,2})))?$/);
  const id=exact?.[1],region=view.districtFor(id);
  if(region){
    const floor=Number(exact[2]??exact[4]??1);
    return select(region,exact[2]||exact[4]?'floor':'street',id,floor,exact[2]?exact[2]+'0'+exact[3]:null);
  }
  const results=[];
  for(const row of all){
    const title=place(row);
    if(signature(name(row.id))===term||signature(row.id)===term)results.unshift([title,()=>select(row.id,'country')]);
    else if(signature(title).includes(term)||signature(row.id).includes(term))results.push([title,()=>select(row.id,'country')]);
  }
  // Search all lines, not only those in the currently displayed district.
  const exactRail=[],otherRail=[];
  for(const [id,lineId,title,yard,stops] of railSearch){
    const atYard=yard&&signature(yard)===term;
    const byName=signature(title),byLine=byName.includes(term);
    const same=s=>s.some(v=>v&&signature(v)===term);
    const exactStop=stops.find(same);
    const stop=exactStop??(!byLine&&stops.find(s=>signature(s[0]).includes(term)));
    if(!byLine&&!atYard&&!stop)continue;
    const order=stop?stops.indexOf(stop):-1;
    const label=name(id)+' · '+title+(atYard?' · 场站':stop?' · '+(order+1)+' '+stop[0]:'');
    const bucket=atYard||exactStop||byName===term?exactRail:otherRail;
    bucket.push([label,async()=>{
      if(!await select(id,'metro',null,1,null,lineId))return;
      if(atYard)inspectDepot(servingYard());
      else if(stop)inspectStop(line.stations[order]);
    }]);
  }
  if(exactRail.length)results.unshift(...exactRail);
  else results.push(...otherRail);
  if(!results.length)outer:for(const b of district.blocks())for(const q of b.lots){
    if(signature(q.name+' '+label(q)+' '+q.id).includes(term)){
      results.push([q.name,()=>inspect(q.id)]);
      if(results.length>=31)break outer;
    }
  }
  if(!results.length){$('message').textContent='没有找到。可输入完整门牌 ID，或先选区再搜楼名。';return}
  if(results.length===1)return results[0][1]();
  matches.append(...results.slice(0,30).map(([title,go])=>button(title,go)),button('收起',()=>{matches.hidden=true}));
  matches.hidden=false;
  if(results.length>30)$('message').textContent='显示前 30 项，请缩小查找范围。';
}
$('search').onsubmit=e=>{e.preventDefault();search()};
async function init(){
  if(!globalThis.crypto?.subtle||!globalThis.DecompressionStream)throw Error('请下载文件后用新版 Chrome 或 Edge 打开。');
  view=await openMapSnapshot({pin,read,acceptCandidate:true,limit:3});
  all=view.manifest.districts;
  const {streets,housing,services}=view.manifest.summary;
  const totals=[['全国建筑 · 栋',streets.buildings],['住宅单元 · 套',housing.units],['地铁线路 · 条',streets.metroLines],
    ['非住宅 · 栋',services.buildings],['停车位 · 个',streets.parking]];
  $('totals').append(...totals.map(([k,n])=>group('',node('small',k),node('strong',fmt(n)))));
  $('version').textContent=pin.revision;
  $('pin').textContent='清单 SHA-256　'+pin.manifestDigest;
  await select('YD-XL-XLC-YX');
}
init().catch(err=>{$('message').textContent='无法读取地图。'+err.message;console.error(err)});
