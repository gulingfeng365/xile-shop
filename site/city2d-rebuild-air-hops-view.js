// Airport-independent public training routes. This is a north-up chart
// of actual roof centres. The badges and selectable list are not pads.
import {metre} from './city2d-grid.js';
import {airSite,helicopterSites} from './city2d-rebuild-air-sites.js';
import {airCity,airLocality} from './city2d-rebuild-air-place.js';
import {rotorGuide} from './city2d-rebuild-air-hops.js';
import {maxRotorM} from './city2d-rebuild-air-space.js';
import {countdown} from './city2d-rebuild-air-board.js';
import {box,line,dot,type,poly,fade,storm,ink,gold,jade,mist,ivory,distanceText} from './city2d-rebuild-air-art.js';

const name=site=>airCity(site)+site.name;
const offers=reply=>reply.actions.filter(q=>q.id==='practice'&&!q.disabled&&q.fields?.siteId)
  .map(q=>q.fields.siteId);

export function canFindHops(reply){
  return !!(reply?.ok&&!reply.blocked&&!reply.paused&&reply.training?.lessons>0&&
    (!reply.pose||reply.pose.kind==='helicopter'&&reply.pose.stage==='desk'&&offers(reply).length));
}
function bearing(v){return String(v).padStart(3,'0')+'°'}
const chartWidth=360;
const chartHeight=plan=>126+plan.legs.length*12;

// Keep the map metric and the badge labels readable even when two
// consecutive sites project into fewer than twenty display pixels.
function marker(points,prior,index,w,h){
  const [x,y]=points[index];
  const free=(a,b)=>a>=13&&a<=w-31&&b>32&&b<h-28&&
    prior.every(([i,j])=>Math.hypot(a-i,b-j)>=22)&&
    points.every(([i,j],k)=>k===index||Math.hypot(a-i,b-j)>=11);
  if(free(x,y))return [x,y];
  for(let r=13;r<=52;r+=7){
    for(let k=0;k<16;k++){
      const u=x+r*Math.cos(k*Math.PI/8),v=y+r*Math.sin(k*Math.PI/8);
      if(free(u,v))return [u,v];
    }
  }
  return [x,y];
}
export function drawHops(c,plan){
  const w=chartWidth,h=chartHeight(plan);
  const path=[plan.from,...plan.legs.map(q=>q.to)],x=path.map(s=>s.center[0]),y=path.map(s=>s.center[1]);
  const l=Math.min(...x),r=Math.max(...x),u=Math.min(...y),d=Math.max(...y);
  const scale=Math.min((w-64)/(r-l),(h-76)/(d-u));
  const xy=site=>[(site.center[0]-(l+r)/2)*scale+(w-15)/2,(site.center[1]-(u+d)/2)*scale+h/2+1];
  const points=path.map(xy),pins=[];
  c.save();
  try{
    c.beginPath();c.rect(0,0,w,h);c.clip();
    box(c,fade(c,0,0,w,h,'#153c40','#1c5751','#143743'),0,0,w,h);
    const km=scale*metre*1000;
    const length=[.01,.025,.05,.1,.25,.5,1,2,5,10,20,50,100,200].find(n=>n*km>=28)??200;
    const pitch=length*km;
    for(let i=14;i<w;i+=pitch)line(c,'#b5ebda18',1,i,0,i,h);
    for(let j=h-14;j>=0;j-=pitch)line(c,'#b5ebda18',1,0,j,w,j);
    for(const site of helicopterSites){
      const [a,b]=xy(site);
      if(a>2&&a<w-28&&b>27&&b<h-25)dot(c,'#b9f6e457',a,b,1.8);
    }
    c.lineCap='round';c.lineJoin='round';
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,y]=points[i];
      const color=i===1?gold:jade;
      line(c,storm,6,a,b,x,y);line(c,color,3,a,b,x,y);
      if(Math.hypot(x-a,y-b)>40){
        c.save();
        c.translate((a+x)/2,(b+y)/2);c.rotate(Math.atan2(y-b,x-a));
        poly(c,color,-3,-5,6,0,-3,5);c.restore();
      }
    }
    for(const [i,[x,y]] of points.entries()){
      const [a,b]=marker(points,pins,i,w,h);
      const color=i===1?gold:i?jade:ivory;
      pins.push([a,b]);
      if(a!==x||b!==y){line(c,color,1.1,x,y,a,b);dot(c,color,x,y,3)}
      dot(c,ink,a,b,11);dot(c,color,a,b,9.5);
      type(c,i?String(i):'起',a,b,11,storm,'center',16);
    }
    type(c,airLocality(plan.from),12,14,12,ivory,'left',w*.415);
    type(c,airLocality(plan.to),w-12,14,12,jade,'right',w*.415);
    line(c,mist,1.25,w/2-11,14,w/2+9,14,w/2+5,10);
    line(c,mist,1.25,w/2+9,14,w/2+5,18);
    type(c,'北',w-14,37,10,ivory);
    poly(c,jade,w-14,46,w-20,62,w-14,58);
    poly(c,ivory,w-14,46,w-8,62,w-14,58);
    line(c,mist,1.5,14,h-15,14,h-10,14+pitch,h-10,14+pitch,h-15);
    type(c,distanceText(length*1000),22+pitch,h-12,10,mist,'left',82);
    type(c,'黄色为下一段',w-12,h-12,10,gold,'right',105);
  }finally{c.restore()}
}

export function createHopPane({doc,tag,button,reply,origin,destination,choose,changed}){
  const door=!reply.pose,node=tag(doc,'section','xl-air-routes');
  const bar=tag(doc,'div','xl-air-route-fields xl-air-hop-fields');
  let ids=door?null:offers(reply),guide=rotorGuide(origin,ids);
  let locked=false,version=0;
  function field(label,id){
    const box=tag(doc,'label','xl-air-route-field');
    const select=tag(doc,'select','xl-air-route-select');
    select.dataset.airPlace=id;select.setAttribute('aria-label',label);
    box.append(tag(doc,'span','',label),select);bar.append(box);return select;
  }
  function option(select,site,extra=''){
    const option=tag(doc,'option','',name(site)+extra);
    option.value=site.id;select.append(option);
  }
  const from=field('出发点','from');
  for(const site of door?helicopterSites:[guide.origin])option(from,site);
  from.value=origin;from.disabled=!door;
  const search=tag(doc,'input','xl-air-search');
  search.type='search';search.maxLength=64;
  search.placeholder='搜索目的地城市、区名或通航点';
  search.setAttribute('aria-label',search.placeholder);
  bar.append(search);
  const to=field('目的地','to');
  const results=tag(doc,'p','xl-air-note');results.setAttribute('aria-live','polite');
  const pane=tag(doc,'div','xl-air-hop-plan');
  const intro=tag(doc,'p','xl-air-note','优先少停靠，同样段数选航程更短的路线。单段最多 '+
    (maxRotorM/1000)+' 公里，逐段申请，需在蓝绿色通航坪起降。');
  node.append(bar,results,pane,intro);

  function refresh(){
    const place=airSite(to.value);
    const route=place?guide.path(place.id):null;
    const shown=++version;
    pane.replaceChildren();
    changed?.(from.value,route?.to.id??null);
    if(!route)return;
    const {legs}=route,first=legs[0].to;
    const chart=tag(doc,'canvas','xl-air-hop-chart');
    chart.width=2*chartWidth;chart.height=2*chartHeight(route);
    chart.setAttribute('aria-hidden','true');
    const c=chart.getContext('2d');
    if(c){c.scale(2,2);drawHops(c,route);pane.append(chart)}
    const summary=tag(doc,'div','xl-air-section');
    const kind=legs.length>1?legs.length+' 段':'直飞';
    summary.append(tag(doc,'h3','xl-air-name',kind+' · '+distanceText(route.distanceM)),
      tag(doc,'span','xl-air-time','约 '+countdown(route.durationMs)));
    pane.append(summary);
    const text='仅作带飞参考。按立即登机、启停、起降、教练领航和离机计时，未计地面通行和操作等待。';
    pane.append(tag(doc,'p','xl-air-note',text));
    if(!door){
      const chooseLeg=button(doc,'hop-pick','选定下一段 · '+airLocality(first),()=>{
        if(shown!==version||locked||!ids?.includes(first.id))return;
        choose(route);
      },'xl-air-main');
      chooseLeg.dataset.airSite=first.id;
      chooseLeg.disabled=locked;
      pane.append(chooseLeg);
    }
    if(route.from.reserve||legs.some(q=>q.to.reserve))
      pane.append(tag(doc,'p','xl-air-caution','途经医院时，救援优先。仅使用独立通航坪，请勿进入救援专用区。'));
    const list=tag(doc,'ol','xl-air-hop-stops');
    let prior=route.from;
    for(const [i,leg] of legs.entries()){
      const stop=tag(doc,'li','xl-air-hop-stop');
      const number=tag(doc,'span','xl-air-hop-n',String(i+1));
      const body=tag(doc,'div');
      const details=bearing(leg.heading)+' · 高度 '+leg.levelM+' 米 · '+distanceText(leg.distanceM);
      body.append(tag(doc,'strong','',name(leg.to)),tag(doc,'small','',details));
      stop.setAttribute('aria-label','从'+name(prior)+'飞往'+name(leg.to)+'，航向 '+details+'，约 '+countdown(leg.durationMs));
      stop.append(number,body,tag(doc,'span','xl-air-time',countdown(leg.durationMs)));
      list.append(stop);prior=leg.to;
    }
    pane.append(list);
  }
  function targets(selected){
    const term=search.value.trim().toLowerCase();
    const rows=[];
    for(const site of helicopterSites){
      const item=guide.summary(site.id);
      if(!item||term&&![name(site),site.district,site.door,site.doorName]
        .some(v=>v.toLowerCase().includes(term)))continue;
      rows.push({site,...item});
    }
    rows.sort((a,b)=>a.hops-b.hops||a.distanceM-b.distanceM);
    to.replaceChildren();
    for(const item of rows)option(to,item.site,item.hops===1?' · 直飞':' · '+item.hops+' 段');
    to.disabled=!rows.length;
    to.value=rows.find(r=>r.site.id===selected)?.site.id??rows[0]?.site.id??'';
    results.textContent=rows.length?rows.length+' 个目的地 · 已按段数和航程排列':
      '没有匹配的其它通航点，请换一个区名。';
    refresh();
  }
  from.onchange=()=>{
    if(!door||!airSite(from.value))return;
    guide=rotorGuide(from.value);targets(to.value);
  };
  to.onchange=refresh;
  search.oninput=event=>{if(!event?.isComposing)targets(to.value)};
  search.addEventListener('compositionend',()=>targets(to.value));
  function update(next){
    const offered=offers(next);
    if(ids.join('|')===offered.join('|'))return;
    ids=offered;guide=rotorGuide(from.value,ids);targets(to.value);
  }
  function lock(value){
    locked=value;
    for(const b of pane.querySelectorAll('button'))b.disabled=locked;
  }
  targets(destination);
  return {node,origin:()=>from.value,destination:()=>to.value,update,lock};
}
