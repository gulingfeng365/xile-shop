// Read the actual measured itinerary. The first on-foot instruction is
// intentionally shorter than this preview and remains the only executable
// action. No route, entitlement or timetable is inferred from a map marker.
import {doorMs,liftMps} from './city2d-rebuild-passage.js';
import {isLinkPoint,samePoint} from './city2d-rebuild-link-motion.js';

const previews=new WeakMap();
const foot=new Set(['walk','passage','enter','exit','transfer']);
const train=['wait','board','ride','alight'];
const ms=n=>Number.isSafeInteger(n)&&n>=0;

function lifts(leg){
  if(leg.kind==='passage')return 2*doorMs+Math.ceil(leg.liftM/liftMps*1000);
  if(!leg.segments)return 0;
  return leg.segments.reduce((sum,s)=>sum+(s.kind==='lift'?s.durationMs:0),0);
}

function project(route){
  if(!route?.legs?.length||!ms(route.durationMs))return null;
  const layers=[],rides=[],rows=[];
  let durationMs=0,walkMs=0,liftMs=0,waitMs=0,rideMs=0,doorTimeMs=0;
  let prior=null,step=0,event;
  let west=Infinity,north=Infinity,east=-Infinity,south=-Infinity;
  for(const leg of route.legs){
    const {kind,points,durationMs:t}=leg;
    if(!points?.length||!ms(t)||!Number.isFinite(leg.distanceM)||
      leg.startMs!==route.startMs+durationMs||leg.endMs!==leg.startMs+t)return null;
    for(const p of points){
      if(!isLinkPoint(p))return null;
      west=Math.min(west,p[0]);east=Math.max(east,p[0]);
      north=Math.min(north,p[1]);south=Math.max(south,p[1]);
    }
    if(prior&&!samePoint(prior,points[0]))return null;
    prior=points.at(-1);
    durationMs+=t;
    if(foot.has(kind)){
      if(step!==0)return null;
      if(event?.kind!=='walk'){
        event={kind:'walk',distanceM:0,durationMs:0,liftMs:0,walkMs:0,transfer:false,passage:false};
        rows.push(event);
      }
      const lift=lifts(leg);
      if(!ms(lift)||lift>t)return null;
      event.distanceM+=leg.distanceM-(leg.liftM??0);
      event.durationMs+=t;event.walkMs+=t-lift;event.liftMs+=lift;
      event.transfer||=kind==='transfer';event.passage||=kind==='passage';
      walkMs+=t-lift;liftMs+=lift;
      layers.push({kind,points});
    }else{
      if(kind!==train[step])return null;
      step=(step+1)%4;
      if(kind==='wait'){
        const {lineName,fromName,toName,runId}=leg;
        event={kind:'metro',lineName,fromName,toName,runId,waitMs:t,rideMs:0,durationMs:0,
          index:rides.length,board:points[0]};
        rides.push(event);rows.push(event);waitMs+=t;
      }
      if(event.runId!==leg.runId)return null;
      if(kind==='ride'){
        event.rideMs=t;rideMs+=t;
      }else if(kind!=='wait')doorTimeMs+=t;
      if(kind==='alight')event.arrive=prior;
      event.durationMs+=t;
      if(kind!=='wait')layers.push({kind:'metro',points,index:event.index});
    }
  }
  if(step!==0||durationMs!==route.durationMs||
    !samePoint(route.from.point,layers[0]?.points?.[0])||!samePoint(route.to.point,prior))return null;
  return {rows,rides,layers,durationMs,walkMs,liftMs,waitMs,rideMs,doorTimeMs,
    bounds:[west,north,east,south],start:route.from.point,end:route.to.point};
}

export function linkPlanSections(route){
  if(!route)return null;
  if(previews.has(route))return previews.get(route);
  const view=project(route);
  if(Object.isFrozen(route))previews.set(route,view);
  return view;
}

const paper='#fffdf4',ink='#10373b',muted='#40615d',walk='#14705b',mint='#d9e9df';
const stripes=['#2166a5','#b65329','#774793','#197e83'];
const color=r=>r.kind==='metro'?stripes[r.index%stripes.length]:walk;
const clock=t=>{
  const s=Math.ceil(t/1000);
  return s<60?s+'秒':s<3600?Math.floor(s/60)+'分'+(s%60?String(s%60).padStart(2,'0')+'秒':''):
    Math.floor(s/3600)+'时'+Math.floor(s/60)%60+'分';
};
const distance=m=>m>=1000?(m/1000).toFixed(2)+'公里':Math.ceil(m)+'米';
const clamp=(n,low,high)=>Math.max(low,Math.min(n,high));

// The bounds include every street bend, underground connecting passage,
// platform door and full track section. When a route is tall we keep the
// geographic map along one side, leaving the text in a parallel column.
function geography(c,chart,w,h,ui){
  const {rect,line,text,dot}=ui;
  const [west,north,east,south]=chart.bounds;
  const s=Math.min(Math.max(1,w-30)/Math.max(480,east-west),
    Math.max(1,h-52)/Math.max(480,south-north));
  const xy=p=>[w/2+(p[0]-(west+east)/2)*s,h/2+(p[1]-(north+south)/2)*s];
  rect(c,0,0,w,h,'#e2ecdf');
  const pitch=10**Math.floor(Math.log10(135/(24*s)))*24*s;
  for(let i=w/2%pitch;i<w;i+=pitch)line(c,i,0,i,h,'#d1dfd1');
  for(let j=h/2%pitch;j<h;j+=pitch)line(c,0,j,w,j,'#d1dfd1');
  c.save();
  c.lineJoin='round';c.lineCap='round';
  for(const outline of [true,false])for(const layer of chart.layers){
    const track=layer.kind==='metro',thick=track?5:3;
    c.beginPath();c.moveTo(...xy(layer.points[0]));
    for(let i=1;i<layer.points.length;i++)c.lineTo(...xy(layer.points[i]));
    c.strokeStyle=outline?paper:color(layer);c.lineWidth=thick+(outline?3:0);
    c.setLineDash(!outline&&!track&&layer.kind!=='walk'?[3,3]:[]);
    c.stroke();
  }
  c.restore();
  for(const q of chart.rides)for(const p of [q.board,q.arrive]){
    const [x,y]=xy(p);
    dot(c,x,y,5,color(q));dot(c,x,y,2.65,paper);
  }
  const markers=[chart.start,chart.end].map(xy);
  // Numbered metro keys sit on the matching sampled track, never on an
  // unrelated street. Suppress the badge when two short legs overlap.
  for(const q of chart.rides){
    const rows=chart.layers.filter(l=>l.kind==='metro'&&l.index===q.index);
    const points=rows.find(r=>r.points.length>3)?.points??rows[1]?.points;
    if(!points)continue;
    const k=Math.floor((points.length-1)/2),p=points[k],z=points[k+1]??p;
    const [x,y]=xy([(p[0]+z[0])/2,(p[1]+z[1])/2]);
    if(markers.some(([a,b])=>Math.hypot(x-a,y-b)<24))continue;
    markers.push([x,y]);
    dot(c,x,y,11,paper);dot(c,x,y,9,color(q));text(c,q.index+1+'',x,y,11,paper,13,'center');
  }
  for(const [i,[x,y]] of markers.slice(0,2).entries()){
    dot(c,x,y,12,paper);dot(c,x,y,10,i?walk:ink);
    text(c,i?'站':'起',x,y,11,paper,16,'center');
  }
  text(c,'北 ↑',w-7,10,10,muted,33,'right');
  if(h>=102&&w>=64){
    const m=10**Math.floor(Math.log10(w*.48/s/24)),bar=m*24*s;
    rect(c,3,h-20,Math.min(w-6,bar+51),17,'#fffef2de',4);
    line(c,7,h-11,7+bar,h-11,muted,1.7);
    text(c,distance(m),11+bar,h-11,10,muted,Math.min(42,w-13-bar));
  }
}

function steps(c,chart,dest,w,h,ui){
  const {rect,text,line,dot}=ui;
  const rows=chart.rows,head=clamp(h*.18,24,60),scope=h-head;
  const margin=clamp(w*.05,8,22),right=w-margin;
  const slot=scope/rows.length,small=w<299;
  const title=clamp(Math.min(w*.056,slot*.28),10,17);
  rect(c,0,0,w,h,'#faf9ee');
  rect(c,0,0,w,head,mint);
  const main=head>=38?head*.35:head*.5;
  text(c,chart.rides.length?'接驳行程':'步行至站点',margin,main,small?13:16,ink,w*.42);
  text(c,'约 '+clock(chart.durationMs),right,main,small?13:16,ink,w*.45,'right');
  if(head>=38||w>=420){
    const parts=['步行 '+clock(chart.walkMs)];
    if(chart.rides.length)parts.push('候车 '+clock(chart.waitMs));
    if(chart.liftMs)parts.push('电梯 '+clock(chart.liftMs));
    if(head>=38)text(c,parts.join('  ·  '),margin,head*.74,small?11:12,muted,w-2*margin);
    else text(c,parts.join('  ·  '),w/2,main,11,muted,w-235,'center');
  }
  const x=margin+8,left=x+17,available=right-left;
  const y=i=>head+(i+.5)*slot;
  for(let i=1;i<rows.length;i++)line(c,x,y(i-1),x,y(i),color(rows[i-1]),3);
  for(const [i,r] of rows.entries()){
    const mid=y(i),hue=color(r),ride=r.kind==='metro';
    const dual=slot>=34,large=slot>=55;
    const radius=Math.min(10,slot*.34);
    dot(c,x,mid,radius,hue);
    if(ride)text(c,String(r.index+1),x,mid,clamp(radius*1.2,9,13),paper,15,'center');
    else dot(c,x,mid,radius*.43,paper);
    const titleY=dual?mid-Math.min(11,slot*.205):mid;
    const kind=r.transfer?'换乘步行':r.passage?'步行过地道':i?'出站步行':rows[i+1]?'步行进站':'步行';
    const detail=ride?r.fromName+' → '+r.toName+' · '+clock(r.rideMs):
      '至'+(rows[i+1]?.fromName??dest)+(r.liftMs?' · 含电梯 '+clock(r.liftMs):'');
    const single=!dual&&available>220;
    const label=ride?r.lineName:kind+' · '+distance(r.distanceM);
    const time=ride?'候车 '+clock(r.waitMs):clock(r.durationMs);
    const timeSize=clamp(title*.86,10,14),timeW=Math.min(available*.44,timeSize*(time.length*.8+.5));
    const labelW=available-timeW-5;
    text(c,label,left,titleY,title,hue,single?labelW*.42:labelW);
    if(single)text(c,detail,left+labelW*.45,titleY,title,muted,labelW*.55);
    text(c,time,right,titleY,timeSize,ink,timeW,'right');
    if(dual){
      text(c,detail,left,mid+Math.min(12,slot*.235),clamp(title*.86,10,14),muted,available,'left',500);
    }
    if(large&&i+1<rows.length)line(c,left,mid+slot*.5,right,mid+slot*.5,'#dce5d8');
  }
}

// The train panel is a stop sequence, deliberately independent from the
// geographically scaled approach above. Never draw a guessed train axis.
function trainPanel(c,q,w,h,ui,focused){
  const {rect,text,line,dot,serviceTitle,hues}=ui;
  const hue=hues[q.mode],x=w*.19,u=w-x,cy=h*.48;
  rect(c,0,0,w,h,hue);
  const titleH=clamp(h*.165,11,19),t=q.run?q.run.arriveMs-q.run.departMs:q.travelMs;
  const route=[serviceTitle(q),Number.isFinite(t)?clock(t):'',q.stops?q.stops+'站':'直达'].filter(Boolean).join('   ·   ');
  text(c,route,w*.5,h*.2,titleH,paper,w-28,'center');
  line(c,x,cy,u,cy,'#d6efe4',3);
  const stops=Math.min(q.stops??1,Math.floor((u-x)/11));
  for(let i=1;i<stops;i++)dot(c,x+(u-x)*i/stops,cy,2.5,'#d6efe4');
  const a=w/2;
  line(c,a-6,cy-5,a+1,cy,paper,2);line(c,a-6,cy+5,a+1,cy,paper,2);
  for(const [cx,title] of [[x,q.from],[u,q.to]]){
    dot(c,cx,cy,7,paper);dot(c,cx,cy,3,hue);
    text(c,title,cx,h*.76,clamp(h*.155,11,17),paper,w*.346,'center');
  }
  if(focused&&h>138){
    text(c,'站序示意',w/2,h*.93,11,'#daf0e4',w*.6,'center');
  }
}

function direct(c,v,q,w,h,ui){
  const {rect,text,line,busFleet}=ui;
  const travel=Number.isFinite(q.travelMs)?q.travelMs:q.run.arriveMs-q.run.departMs;
  const rural=q.source==='rural';
  const data=[];
  if(q.canStart){
    if(q.accessMs)data.push(['步行至站台',clock(q.accessMs)+'  ·  '+distance(q.accessM)]);
    data.push(['预计候车',q.disrupted?'待恢复':clock(Math.max(0,q.run.openMs-q.quotedMs-q.accessMs))]);
  }
  data.push([q.mode==='ferry'?'航行时间':'车上时间',clock(travel)]);
  if(q.canStart&&q.exitMs)data.push([q.mode==='ferry'?'下船离港':'下车出站',clock(q.exitMs)+'  ·  '+distance(q.exitM)]);
  if(!q.canStart&&['hsr','rail'].includes(q.mode))data.push(['检票通道',q.mode==='rail'?'普铁检票口':'高铁检票口']);
  if(q.headwayMs)data.push(['班次间隔',clock(q.headwayMs)]);
  if(q.mode==='bus'&&q.fleet)data.push([rural?'乡村接驳':'运营车型',busFleet(q.fleet)?.name??'公交']);
  if(!q.canStart&&q.accessMs)data.push(['站内步行',clock(q.accessMs)+'  ·  '+distance(q.accessM)]);
  const side=w>=600&&h<w*.56;
  const diagramH=side?h:clamp(h*.43,46,225),diagramW=side?w*.48:w;
  trainPanel(c,q,diagramW,diagramH,ui,true);
  const ox=side?diagramW:0,oy=side?0:diagramH,boxW=w-ox,boxH=h-oy;
  const margin=clamp(boxW*.065,14,42);
  rect(c,ox,oy,boxW,boxH,'#f6f7e9');
  const footer=boxH>135?36:0;
  const slot=(boxH-footer)/data.length,size=clamp(slot*.37,10,18);
  for(const [i,[a,b]] of data.entries()){
    const y=oy+(i+.5)*slot;
    text(c,a,ox+margin,y,size,muted,boxW*.31);
    text(c,b,w-margin,y,size,ink,boxW*.52,'right');
    if(i+1<data.length)line(c,ox+margin,y+slot/2,w-margin,y+slot/2,'#d5dfcf');
  }
  if(footer){
    const note=q.disrupted?'恢复后重新核对班次和票价':q.canStart?(q.mode==='ferry'?'原渡轮到港后核对本班登船':'进站后按实际车次和车门乘车'):v.busy?'正在核对接驳路线…':
      v.plan?'还未核实到达本站的接驳路线':'选定目的站后可查看接驳与票价';
    text(c,note,ox+margin,h-footer*.52,12,muted,boxW-2*margin);
  }
}

export function drawLinkPlan(c,v,w,h,ui){
  const q=v.plan??v.option;
  if(!q)return;
  const chart=v.plan&&!q.canStart?linkPlanSections(v.path?.route):null;
  if(!chart){direct(c,v,q,w,h,ui);return}
  const [west,north,east,south]=chart.bounds;
  const tall=south-north>(east-west)*1.28;
  const side=w>=545||tall&&w>=310;
  const railH=h>=275?clamp(h*.19,62,98):0;
  const height=h-railH;
  const mapW=side?Math.min(w-(w>=545?266:214),w*(tall?.335:.49)):w;
  const mapH=side?height:Math.min(height*.48,Math.max(66,height-chart.rows.length*40-42));
  ui.clipped(c,0,0,mapW,mapH,(a,b)=>geography(c,chart,a,b,ui));
  ui.clipped(c,side?mapW:0,side?0:mapH,w-(side?mapW:0),height-(side?0:mapH),(a,b)=>steps(c,chart,q.from,a,b,ui));
  if(railH)ui.clipped(c,0,height,w,railH,(a,b)=>trainPanel(c,q,a,b,ui,false));
}
