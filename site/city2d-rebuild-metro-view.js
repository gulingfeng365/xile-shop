// Canvas side elevation and an unfolded access section. The caller owns the
// clock, DPR, controls and traveller. No decorative timetable or dummy car.
import {metre} from './city2d-grid.js';
import {figure} from './city2d-art.js';
import {crown} from './city2d-avatar.js';
import {transitDoorSlots,transitSize} from './city2d-vehicles.js';

const [length,breadth,height]=transitSize['地铁'],doors=transitDoorSlots('地铁');
const ink='#15383a',pine='#12605a',aqua='#76d4bf',ivory='#fff8e2',gold='#f5bd55';
const font='"Noto Sans CJK SC","Microsoft YaHei",sans-serif';
const tau=2*Math.PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const units=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';
const duration=ms=>{
  if (!Number.isFinite(ms)) return '—';
  const s=Math.ceil(Math.max(0,ms)/1000);
  return s<60?s+' 秒':Math.floor(s/60)+' 分 '+String(s%60).padStart(2,'0')+' 秒';
};

function box(c,color,x,y,w,h,r=0) {
  c.fillStyle=color;
  if (!r) { c.fillRect(x,y,w,h);return; }
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function dot(c,color,x,y,r,h=r) {
  c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.fillStyle=color;c.fill();
}
function poly(c,color,...xy) {
  c.beginPath();c.moveTo(xy[0],xy[1]);
  for (let k=2;k<xy.length;k+=2) c.lineTo(xy[k],xy[k+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function line(c,color,x,y,u,v,w=1) {
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function shade(c,y,h,...colors) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function label(c,text,x,y,size,color=ivory,align='center',width=1000) {
  if (!text||width<=0) return;
  c.font='bold '+size+'px '+font;c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;
  c.fillText(text,x,y,width);
}
function player(c,v,x,y,scale=1,step=0,dir=0) {
  // The street camera leaves custom orbit fields on the context. Canvas
  // save()/restore() covers neither, and this elevation is already upright.
  const orbit=c.orbit,flat=c.flatOrbit,hasOrbit=Object.hasOwn(c,'orbit'),hasFlat=Object.hasOwn(c,'flatOrbit');
  c.save();
  try {
    c.translate(x,y);c.scale(scale,scale);
    c.flatOrbit=true;c.orbit=0;
    figure(c,0,0,v.shirt??'#d9502e',step,false,dir,{avatar:v.avatar});
  } finally {
    if (hasOrbit) c.orbit=orbit;else delete c.orbit;
    if (hasFlat) c.flatOrbit=flat;else delete c.flatOrbit;
    c.restore();
  }
  const arrow=scale*.72;
  marker(c,x,y-crown(v.avatar)*scale-15*arrow,arrow);
}
function marker(c,x,y,s) {
  poly(c,ink,x-9*s,y,x+9*s,y,x,y+10*s);
  poly(c,gold,x-7*s,y+1*s,x+7*s,y+1*s,x,y+8*s);
}

function frame(v) {
  const {line:l,stage,trip,progress,job}=v;
  const station=l.stations.find(s=>s.id===(v.station?.id??v.station));
  const preview=Array.isArray(v.preview)?v.preview[0]:v.preview;
  const fleet=(v.trains??[]).filter(t=>t?.lineId===l.id&&valid(t.point));
  if (v.train?.lineId===l.id&&valid(v.train.point)&&!fleet.some(t=>t.vehicleId===v.train.vehicleId))
    fleet.push(v.train);
  const riding=stage==='ride';
  const train=fleet.find(t=>t.vehicleId===(riding?trip?.vehicleId:preview?.vehicleId));
  const transfer=stage==='transfer',access=stage==='enter'||stage==='exit'||transfer;
  const exit=station?.exits?.find(g=>g.id===job?.exitId);
  const current=train?.atStop??train?.to;
  const next=l.stations.find(s=>s.id===current);
  const title=transfer?'换乘 · '+station?.name:access?exit?.name??station?.name:riding?l.name:station?.name;
  const from=train?.atStop&&train.atStop===trip?.from&&train.motionMs<trip.departMs;
  const open=preview?.canBoard&&train?.canBoard&&train.runId===preview.runId&&train.atStop===station?.id;
  const eligible=!v.blocked&&open&&v.waiting!==false;
  const number=l.vehicles?.findIndex(q=>q.id===train?.vehicleId)??-1;
  const car=number<0?'':'列车 '+String(number+1).padStart(2,'0');
  const status=access?progress?.status==='lift'?'乘电梯':transfer?
    progress?.depthM===job?.viaM?'站内联络通道':'换乘步行':progress?.depthM===job?.galleryDepthM?
    '夹层通道':stage==='enter'?'前往站台':'前往出口':
    riding?train?.atStop===trip?.to&&train?.doors>=.8?'车门已开':train?.docked?'停站中':'行驶中':
    eligible?'可以上车':train?.turning&&train.atStop===station?.id?'列车折返':'候车';
  const caption=access?'地下 '+(progress?.depthM??0).toFixed(1)+' m':riding?
    (train?.docked?'停靠  ':'下一站  ')+(next?.name??'—'):'开往  '+(preview?.headsign??'—');
  const display=v.blocked?(v.blocked==='paused'?'时钟暂停':'等待同步'):
    access?duration(progress?.remainingMs):riding?train?
    (from?'发车  '+duration(train.departMs-train.motionMs):
      train.docked?'发车  '+duration(train.departMs-train.motionMs):train.speedKmh.toFixed(1)+' km/h'):'时钟同步中':
    eligible?'可以上车  '+duration(preview.closeMs-train.motionMs):
      open?'请先候车':preview&&train?status+'  '+duration(preview.waitMs):'时钟同步中';
  const subtitle=[riding?status:l.name,access?null:car].filter(Boolean).join('  ·  ');
  return {...v,station,preview,fleet,train,access,riding,title,caption,status,display,subtitle,eligible};
}

function header(c,v,w,h) {
  const compact=w<530,s=Math.min(h/72,1.15),r=17*s,x=r+16*s;
  const span=compact?Math.max(106,w*.37):Math.min(320,w*.39),cut=w-span;
  box(c,ink,0,0,w,h);
  dot(c,ivory,x,h*.49,r);
  poly(c,pine,x-r*.72,h*.49+r*.45,x-r*.46,h*.49-r*.5,x,h*.49-r*.02,
    x+r*.46,h*.49-r*.5,x+r*.72,h*.49+r*.45,x+r*.41,h*.49+r*.45,
    x+r*.29,h*.49+r*.02,x,h*.49+r*.34,x-r*.29,h*.49+r*.02,x-r*.41,h*.49+r*.45);
  const left=x+r+11*s;
  label(c,v.title,left,h*.34,(compact?17:21)*s,ivory,'left',cut-left-12*s);
  label(c,v.subtitle,left,h*.72,(compact?12:13)*s,aqua,'left',cut-left-12*s);
  box(c,'#112b2d',cut,5*s,span-8*s,h-13*s,6*s);
  label(c,v.caption,w-20*s,h*.29,(compact?12:14)*s,'#c4e2d4','right',span-30*s);
  label(c,v.display,w-20*s,h*.68,(compact?16:19)*s,v.eligible?aqua:gold,'right',span-30*s);
  box(c,gold,0,h-3,w,3);
}

// Platform camera faces the real threshold. World vectors are rotated,
// never reflected, so the physical door slot stays at the player's feet.
function stationBasis(v) {
  // A central island faces two distinct lines of rail. Aim at the side
  // chosen in the timetable, including when the opposite train is closer.
  const s=v.station,back=v.preview?.direction<0;
  const path=back&&v.line.returnTrack?v.line.returnTrack:v.line.track,node=path[s.trackIndex];
  const a=path[Math.max(0,s.trackIndex-1)],b=path[Math.min(path.length-1,s.trackIndex+1)];
  const u=b[0]-a[0],w=b[1]-a[1],n=Math.hypot(u,w);
  const platform=valid(v.platform)?v.platform:back?s.returnPlatform:s.platform;
  const sign=(platform[1]-node[1])*u-(platform[0]-node[0])*w>0?1:-1;
  const ca=sign*u/n,sa=sign*w/n;
  return {sign,project(p){
    const x=p[0]-node[0],y=p[1]-node[1];
    return [x*ca+y*sa,(y*ca-x*sa)*.56];
  }};
}

// Porcelain mosaic, tiled floor, warning strip and real gauge in side view.
function stationWall(c,v,w,top,bottom) {
  const left=-w/2;
  box(c,shade(c,top,-top,'#345755','#749b8e','#bdd4b6'),left,top,w,-top);
  const horizon=-50+(top+50)*.38;
  dot(c,'#f9ce78',w*.29,horizon-11,19);
  for (let layer=0;layer<3;layer++) {
    const pts=[left,0];
    for(let x=left;x<w/2+16;x+=14) {
      const y=horizon+layer*13+12*Math.sin(x*.023+layer*3)+7*Math.cos(x*.042+layer*2.7);
      pts.push(x,y);
    }
    poly(c,['#6fa495','#427c72','#255b55'][layer],...pts,w/2,0);
  }
  for(let x=left;x<w/2;x+=34) line(c,'#e0ffe61b',x,top,x,-24);
  for(let y=-25;y>top;y-=19) line(c,'#e0ffe621',left,y,-left,y);
  for(let x=-Math.ceil(w/236)*118;x<w/2+45;x+=118) {
    line(c,'#163e3d7a',x,top,x,top+9,2);
    box(c,ink,x-38,top+7,76,5,2);
    box(c,'#fff6ce',x-34,top+9,68,2.8,1);
    poly(c,shade(c,top+10,76,'#fffbd225','#fffbd200'),x-30,top+10,x+30,top+10,x+61,top+86,x-61,top+86);
  }
  const signY=Math.max(top+18,-106);
  box(c,'#132e30cb',-95,signY-12,190,27,3);
  box(c,ivory,-93,signY-11,186,23,2);
  box(c,pine,-93,signY+8,186,4);
  label(c,v.station.name,0,signY-1,12,ink,'center',164);
  box(c,'#233c3e',left,-23,w,48);
  for(let x=left;x<w/2;x+=12) {
    box(c,'#514e45',x,-17,5,31);
    box(c,'#716958',x,-17,1,31);
  }
  for(const y of [-12,7]){
    box(c,'#0b2a2a',left,y,w,5);
    box(c,'#aab4a2',left,y,w,1.6);
  }
  box(c,shade(c,18,bottom-18,'#c7bea4','#e5dcc1','#f1e4c3'),left,18,w,bottom-18);
  for(let y=23;y<bottom;y+=17) line(c,'#958b744a',left,y,-left,y);
  for(let x=left;x<w/2;x+=38) line(c,'#8b866a4a',x,20,x,bottom);
  box(c,ivory,left,18,w,2);
  box(c,'#edaf3e',left,20,w,5);
  for(let x=left;x<w/2;x+=7) box(c,'#ffe08e',x,21,5,2.6,1);
  for(const side of [-1,1]) {
    const x=side*148;
    box(c,'#57432e36',x-31,60,68,7,4);
    for(let k=-1;k<=1;k++) {
      const u=x+k*21;
      box(c,ink,u-7,54,3,9);
      box(c,ink,u+4,54,3,9);
      box(c,pine,u-10,41,20,14,3);
      box(c,'#5fa68e',u-10,49,20,7,2);
      box(c,'#96c4ab',u-9,49,18,1);
    }
    for(let i=0;i<3;i++){
      const y=46+i*6;
      poly(c,'#408678',side*40-6,y+2,side*40,y-2,side*40+6,y+2,side*40+6,y+4,side*40,y,side*40-6,y+4);
    }
  }
}

// The same fourteen side panels and four apertures as the sprite in
// city2d-vehicles. Leave windows empty unless a passenger is confirmed.
function carriage(c,t,flip) {
  c.save();c.scale(flip,1);
  const a=length/2,y=breadth*.28,h=height*.88;
  box(c,'#0c201f8c',-a-3,y-10,length+6,13,6);
  box(c,'#122c30',-a+6,y-14,length-12,12,4);
  for(const s of [-1,1]) for(const b of [25,48]) {
    dot(c,'#0e2326',s*(a-b),y-4,5);
    dot(c,'#7a8a82',s*(a-b),y-4,2);
  }
  box(c,ink,-a,y-h-14,length,h+8,10);
  box(c,shade(c,y-h-14,16,'#d5dfd2','#8baca5'),-a+2,y-h-13,length-4,15,8);
  for(const x of [-98,38]) {
    box(c,'#6e8d85',x,y-h-14,56,7,2);
    for(let i=0;i<8;i++) line(c,'#b7cbbd',x+5+i*6,y-h-14,x+5+i*6,y-h-10);
  }
  box(c,shade(c,y-h,h-8,'#fff8db','#e3ddc9','#b4c7bb'),-a+1,y-h,length-2,h-8,5);
  box(c,pine,-a+2,y-25,length-4,13);
  box(c,gold,-a+2,y-14,length-4,2);
  const slot=(length-21)/14;
  for(let i=0;i<14;i++) {
    const x=(i-7)*slot,w=slot-2;
    if (i%4===0) continue;
    box(c,ink,x,y-h+5,w,25,2.5);
    box(c,shade(c,y-h+7,20,'#3c676b','#7bafa8'),x+1.4,y-h+7,w-2.8,20,2);
    poly(c,'#c7fff32e',x+9,y-h+7,x+15,y-h+7,x+6,y-h+27,x+2,y-h+27);
  }
  for(const d of doors) {
    const half=(d.b-d.a)/2,opening=t.doors*half*.94;
    const active=Math.abs(d.u-t.doorU)<.001;
    box(c,ink,d.a-1,y-h+3,half*2+2,h-11,1);
    box(c,'#405e55',d.a+1,y-h+5,half*2-2,h-16);
    for(const side of [-1,1]) {
      const x=d.u+side*opening+(side===1?0:-half);
      box(c,'#277469',x+.25,y-h+4,half-.5,h-13,1);
      box(c,'#a1cec3',x+1.3,y-h+7,half-2.6,20,1);
      box(c,ivory,x+1,y-16,half-2,1.5);
    }
    box(c,active&&t.canBoard?aqua:gold,d.a+1,y-9,half*2-2,2);
    dot(c,t.doors>.05?gold:'#72978d',d.u,y-h+1.4,1.45);
  }
  for(const s of [-1,1]) {
    box(c,'#224948',s*a-(s<0?-1:9),y-h+4,8,27,2);
    dot(c,s===t.direction?'#fff6c0':'#f15f3e',s*(a-5),y-18,2.5);
  }
  c.restore();
}

function drawPlatform(c,v,w,h) {
  const basis=stationBasis(v);
  const scale=Math.min(h/181,Math.max(w/474,h/244));
  const cy=h*.61;
  c.save();c.translate(w/2,cy);c.scale(scale,scale);
  const span=w/scale;
  stationWall(c,v,span,-cy/scale,(h-cy)/scale);
  for(const t of v.fleet) {
    if (!valid(t.carCenter)) continue;
    const [x,y]=basis.project(t.carCenter);
    if (Math.abs(x)>span/2+length/2||Math.abs(y)>breadth*.6) continue;
    c.save();c.translate(x,y);carriage(c,t,basis.sign);c.restore();
  }
  const [x,y]=basis.project(valid(v.position)?v.position:v.platform??v.station.platform);
  dot(c,'#fff9cecc',x,y,13,5);
  player(c,v,x,y,1.13);
  c.restore();
}

// Unfold horizontal walks onto a section. The transverse turns in a long
// gallery retain their lengths, and the two elevators remain independent.
function section(v,w,h) {
  const {job,progress}=v;
  const z=job.depthM,segments=job.segments,span=w*.8;
  const scale=Math.min(1.8,w/335,h/217),left=w*.1;
  const floor=d=>h*.31+d/z*h*.54;
  const walking=segments.filter(s=>s.kind==='walking'&&s.durationMs);
  const minimum=Math.min(61*scale,span/(walking.length+1));
  const useful=span-minimum*walking.length;
  const elapsed=job.durationMs-progress.remainingMs;
  const parts=[];
  let x=left,t=0,px=x,walkingNow=false;
  for (const s of segments) {
    if (!s.durationMs) continue;
    const lift=s.kind==='lift',step=lift?0:minimum+distance(s.a,s.b)/job.horizontalM*useful;
    const next=x+step,ratio=clamp((elapsed-t)/s.durationMs,0,1);
    const active=elapsed>=t&&elapsed<t+s.durationMs;
    const depth=active?progress.depthM:ratio===0?s.fromM:s.toM;
    const screen=u=>job.kind==='exit'?w-u:u;
    const part={lift,x:screen(x),u:screen(next),y:floor(s.fromM),v:floor(s.toM),cabin:floor(depth),active};
    const last=parts.at(-1);
    if(job.kind==='transfer'&&lift&&last?.lift&&part.x===last.x){
      // Two timed rides may use the same physical shaft. A waiting car
      // must not cover the cabin that is currently carrying the player.
      const top=Math.min(last.y,last.v,part.y,part.v);
      last.v=Math.max(last.y,last.v,part.y,part.v);
      last.y=top;
      if(elapsed>=t)last.cabin=part.cabin;
      last.active||=active;
    }else parts.push(part);
    if (active||elapsed>=t+s.durationMs) px=screen(x+step*ratio);
    if (active&&!lift) walkingNow=true;
    x=next;t+=s.durationMs;
  }
  return {floor,parts,scale,px,py:floor(progress.depthM),walkingNow,elapsed};
}

// An unfolded elevation alone hides the bends around deep foundations.
// Plot the actual XY centreline with one scale on both axes.
function corridorPlan(c,{job,progress},w,surface,s){
  const walk=job.segments.filter(p=>p.kind==='walking'&&p.fromM===job.viaM);
  if(walk.length<2)return;
  const points=[walk[0].a,...walk.map(p=>p.b)];
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x0=Math.min(...xs),y0=Math.min(...ys),dx=Math.max(...xs)-x0,dy=Math.max(...ys)-y0;
  const width=Math.min(w*.46,215*s),height=56*s,x=w*.97-width,y=(surface-height)/2;
  const scale=Math.min((width-24*s)/(dx||1),24*s/(dy||1));
  const project=([u,v])=>[x+width/2+(u-x0-dx/2)*scale,y+35*s+(v-y0-dy/2)*scale];
  box(c,ink,x,y,width,height,8*s);
  label(c,'联络通道 · 平面',x+width/2,y+11*s,11*s,ivory,'center',width-12*s);
  for(const p of walk)line(c,aqua,...project(p.a),...project(p.b),3*s);
  for(const [i,p] of points.entries()){
    const end=i===0||i===points.length-1;
    dot(c,end?gold:ivory,...project(p),s*(end?4:2));
  }
  if(progress.status==='walking'&&progress.depthM===job.viaM){
    const p=project(progress.point);
    dot(c,ivory,...p,5*s);
    dot(c,'#d9502e',...p,3*s);
  }
}

function drawAccess(c,v,w,h) {
  const model=section(v,w,h),{scale:s,floor,parts}=model;
  const surface=floor(0),deck=floor(v.job.depthM);
  box(c,shade(c,0,surface,'#84bdb8','#f5e8be'),0,0,w,surface);
  dot(c,'#ffdf9a',w*.77,surface*.41,18*s);
  for(let x=0,i=0;x<w;x+=34*s,i++) {
    const y=surface-(10+21*Math.abs(Math.cos(i*9.2)))*s;
    box(c,'#75a695',x,y,33*s,surface-y);
    for(let j=0;j<3;j++) box(c,'#c5d7b5',x+(4+j*9)*s,y+4*s,5*s,4*s);
  }
  for(const x of [w*.04,w*.8,w*.86,w*.95]) {
    box(c,'#86613c',x-2*s,surface-18*s,4*s,18*s);
    dot(c,pine,x,surface-25*s,10*s,14*s);
    dot(c,'#72a55b',x-3*s,surface-29*s,8*s,10*s);
  }
  box(c,shade(c,surface,h-surface,'#6a5943','#384849','#233f40'),0,surface,w,h-surface);
  box(c,'#bdae83',0,surface,w,5*s);
  box(c,'#8a805f',0,surface+5*s,w,3*s);
  for(let y=surface+17*s;y<h;y+=16*s) {
    const offset=Math.round((y-surface)/(16*s))%2?0:27*s;
    line(c,'#152a294d',0,y,w,y,s);
    for(let x=offset;x<w;x+=54*s) line(c,'#152a294d',x,y,x,y-16*s,s);
  }
  for(const p of parts.filter(p=>!p.lift&&p.y>surface)) {
    const x=Math.min(p.x,p.u)-2*s,span=Math.abs(p.x-p.u)+4*s;
    box(c,ink,x,p.y-48*s,span,53*s);
    box(c,shade(c,p.y-45*s,45*s,'#618d83','#a7c2a9','#dae0bd'),x,p.y-45*s,span,45*s);
    box(c,pine,x,p.y-16*s,span,3*s);
    box(c,'#ebdeba',x,p.y,span,3*s);
    for(let u=x+21*s;u<x+span-7*s;u+=36*s) {
      line(c,'#355d5d33',u,p.y-45*s,u,p.y,s);
      box(c,ivory,u-5*s,p.y-44*s,11*s,2*s);
    }
  }
  for(const p of parts.filter(p=>p.lift)) {
    const x=p.x,top=Math.min(p.y,p.v),bottom=Math.max(p.y,p.v);
    box(c,ink,x-23*s,top-49*s,46*s,bottom-top+56*s,2*s);
    for(const side of [-1,1]) {
      box(c,'#76968c',x+side*19*s-s,top-46*s,2*s,bottom-top+49*s);
      line(c,'#a5b8a0',x+side*4*s,top-46*s,x+side*4*s,p.cabin-38*s,s);
    }
    for(let y=top-42*s;y<bottom;y+=14*s) line(c,'#c3d7bc36',x-17*s,y,x+17*s,y,1);
    if (top===surface) {
      box(c,ivory,x-26*s,top-52*s,52*s,5*s,2*s);
      box(c,pine,x-29*s,top-59*s,58*s,9*s,2*s);
      label(c,'M',x,top-55*s,9*s);
    }
    const y=p.cabin;
    box(c,p.active?gold:'#9bbba8',x-16*s,y-40*s,32*s,42*s,2*s);
    box(c,shade(c,y-37*s,37*s,'#406664','#b5cec0'),x-14*s,y-37*s,28*s,37*s);
    box(c,ivory,x-10*s,y-36*s,20*s,1.6*s);
    box(c,pine,x-14*s,y-10*s,28*s,2*s);
  }
  const dir=v.job.kind==='exit'?-1:1;
  const phase=model.walkingNow?Math.sin(model.elapsed*.012)*2:0;
  player(c,v,model.px,model.py,s*Math.min(1,36/crown(v.avatar)),phase,model.walkingNow?dir:0);
  label(c,'地面',w*.03,surface+19*s,12*s,ivory,'left');
  if (v.job.kind==='transfer') {
    corridorPlan(c,v,w,surface,s);
    label(c,'换乘层 · 12 m',w*.03,floor(v.job.viaM)-10*s,12*s,gold,'left');
  }
  if (v.job.galleryDepthM) label(c,'夹层',w*.03,floor(v.job.galleryDepthM)-10*s,12*s,ivory,'left');
  label(c,'站台',w*.97,(v.job.kind==='transfer'?floor(v.job.endDepthM):deck)+17*s,12*s,ivory,'right');
}

function seats(c,x,y,n) {
  for(let i=0;i<n;i++) {
    const a=x+i*27;
    box(c,'#214745',a,y+14,25,14,2);
    box(c,'#559784',a,y-9,25,23,4);
    box(c,'#a7c9ad',a+1,y-8,23,3,1);
    box(c,'#3a776b',a+1,y+8,23,6,2);
    box(c,'#87b292',a-1,y+11,27,7,2);
    box(c,'#b4cba6',a,y+11,25,2,1);
    box(c,'#65867b',a+2,y+20,20,3);
  }
}

function drawRide(c,v,w,h) {
  const t=v.train;
  if (!t) {
    box(c,'#214443',0,0,w,h);
    label(c,'正在同步列车位置',w/2,h/2,18);
    return;
  }
  const scale=Math.min(h/168,Math.max(w/470,h/254)),span=w/scale,top=-h/scale*.72;
  c.save();c.translate(w/2,h*.72);c.scale(scale,scale);
  const left=-span/2,bottom=h/scale+top;
  box(c,shade(c,top,-top,'#94afa2','#f2e6c6','#c3cbb1'),left,top,span,-top);
  box(c,shade(c,0,bottom,'#728d86','#a9afa0','#c4bc9b'),left,0,span,bottom);
  for(let x=0;x<span/2;x+=39) for(const sign of [-1,1]) {
    line(c,'#355b4c40',x*sign,-113,x*sign*1.38,top,.7);
    if (x%2) box(c,'#f9f6ce',x*sign-15,top+8,30,3,1.5);
  }
  if (top < -145) {
    const cy=(top-116)/2;
    box(c,'#395d57',-66,cy-10,132,20,4);
    for(let y=-7;y<=7;y+=3) line(c,'#86a297',-62,cy+y,62,cy+y,.9);
    for(let x=-60;x<=60;x+=24) line(c,'#2b4d47',x,cy-8,x,cy+8,1.7);
  }
  for(let x=left;x<span/2+56;x+=42)
    line(c,'#535f5759',x,0,x*1.16,bottom,.7);
  for(let y=3;y<bottom;y+=12) line(c,'#535f5759',left,y,-left,y,.6);
  box(c,pine,left,-25,span,7);
  box(c,ink,left,-2,span,3);
  const travel=t.atM*metre,offset=((travel%124)+124)%124;
  for(const side of [-1,1]) {
    c.save();c.scale(side,1);
    for(let x=39;x<span/2;x+=140) {
      box(c,ink,x,-91,126,60,8);
      box(c,'#819888',x+2,-89,122,56,7);
      box(c,shade(c,-86,50,'#132f31','#38605b','#234447'),x+5,-86,116,50,5);
      c.save();c.beginPath();c.rect(x+5,-86,116,50);c.clip();
      if (t.docked) {
        box(c,'#ccd3bb',x+5,-86,116,50);
        box(c,pine,x+5,-60,116,8);
        box(c,gold,x+5,-52,116,2);
        box(c,'#efe2bc',x+48,-86,10,50);
      } else {
        for(let i=-1;i<=1;i++) {
          const u=x+20+i*124-side*offset;
          box(c,'#13292a',u,-87,9,55);
          box(c,'#85bba5',u+9,-87,2,55);
          box(c,'#f4ce87',u+17,-76,36,3,1);
        }
        box(c,'#8bb09e',x+5,-47,116,2);
        box(c,'#789b8e',x+5,-42,116,1);
      }
      poly(c,'#dcffe325',x+69,-86,x+86,-86,x+49,-36,x+32,-36);
      c.restore();
      seats(c,x+10,-28,4);
      box(c,'#3b605e',x+3,-99,3,99);
      box(c,'#cee1ce',x+3,-99,1.3,99);
      box(c,'#3b605e',x+6,-27,4,22,2);
    }
    c.restore();
  }
  box(c,'#1a3f3e',-36,-99,72,100,4);
  box(c,t.docked?'#c7d2b6':'#234a47',-32,-95,64,95);
  box(c,pine,-32,-55,64,10);
  box(c,'#ddac4b',-32,-2,64,2);
  for(const side of [-1,1]) {
    const x=(side===1?0:-32)+side*t.doors*29;
    box(c,'#3d6861',x,-95,32,94,1);
    box(c,'#d9ddd0',x+1,-94,30,92,1);
    box(c,ink,x+4,-85,24,46,4);
    box(c,'#527b75',x+6,-83,20,42,3);
    poly(c,'#9fc4a938',x+17,-83,x+23,-83,x+12,-41,x+6,-41);
    box(c,pine,x+1,-28,30,9);
    box(c,gold,x+1,-19,30,2);
  }
  box(c,ink,left,-105,span,7);
  box(c,'#85ac9c',left,-104,span,2.5);
  box(c,ivory,left,-111,span,3);
  for(const side of [-1,1]) for(let x=59;x<span/2;x+=31) {
    const u=x*side;
    line(c,'#876238',u,-102,u,-91,2.7);
    line(c,gold,u,-91,u-4,-84,2.4);
    line(c,gold,u,-91,u+4,-84,2.4);
    line(c,gold,u-4,-84,u+4,-84,2.4);
  }
  box(c,ink,-48,-114,96,16,3);
  label(c,t.doors>=.8?'车门已开':t.docked?'车门关闭':'请扶稳站好',0,-106,8.5,t.doors>=.8?aqua:gold,'center',88);
  for(const side of [-1,1]) {
    const x=side*80;
    dot(c,'#345650',x,18,7,2);
    box(c,'#3c605c',x-2,-102,4,120);
    box(c,'#c6d4c2',x-1.7,-102,1.6,119);
    box(c,gold,x-2,-35,4,16);
  }
  player(c,v,0,16,1.56);
  c.restore();
}

function foot(c,v,w,h) {
  const {line:l,train:t,progress:p,job}=v;
  const s=Math.min(1.2,h/73),x=Math.min(w*.1,55*s),y=h*.57;
  const end=w-x,span=end-x;
  box(c,'#123638',0,0,w,h);
  box(c,'#49766c',0,0,w,2);
  if (v.access) {
    const ratio=clamp(1-p.remainingMs/job.durationMs,0,1);
    const transfer=job.kind==='transfer';
    label(c,v.status+(transfer?'  ·  换乘剖面':'  ·  进出站剖面'),x,h*.26,14*s,ivory,'left',span*.63);
    label(c,units(job.distanceM),end,h*.26,14*s,gold,'right',span*.31);
    box(c,'#466663',x,y-2*s,span,4*s,2*s);
    box(c,aqua,x,y-2*s,span*ratio,4*s,2*s);
    let time=0;
    for(const step of job.segments) {
      if(step.kind==='lift') box(c,gold,x+span*time/job.durationMs,y-4*s,
        Math.max(2,span*step.durationMs/job.durationMs),8*s,1);
      time+=step.durationMs;
    }
    dot(c,ivory,x+span*ratio,y,6*s);
    label(c,transfer?job.fromName:job.kind==='enter'?'地面':'站台',x,h*.82,12*s,aqua,'left',span*.47);
    label(c,transfer?job.toName:job.kind==='enter'?'站台':'地面',end,h*.82,12*s,aqua,'right',span*.47);
    return;
  }
  const [a,b]=[l.stations[0],l.stations.at(-1)];
  const advance=q=>clamp(q.atM/(q.direction===1?l.lengthM:l.returnLengthM),0,1);
  const xAt=q=>x+span*advance(q);
  const next=l.stations.find(s=>s.id===t?.to);
  const remaining=next&&t?Math.abs(t.atM-(t.direction>0?next.atM:next.returnAtM)):null;
  const message=v.riding&&remaining!=null?(t.docked?'停靠站台':'距下一站 '+units(remaining)):
    '全程 '+units(l.lengthM);
  label(c,message,x,h*.23,14*s,ivory,'left',span*.59);
  const time=v.riding&&t?Math.max(0,t.arriveMs-t.motionMs):v.preview?.rideMs;
  label(c,v.riding&&t?.docked?'':(v.riding?'约 ':'车程 ')+duration(time),end,h*.23,13*s,gold,'right',span*.47);
  for(const side of [-1,1]) line(c,'#477a71',x,y-side*3*s,end,y-side*3*s,1.8*s);
  if (v.riding&&t) {
    const start=t.direction>0?x:end;
    line(c,aqua,start,y-t.direction*3*s,xAt(t),y-t.direction*3*s,2.6*s);
  }
  const destination=v.riding?v.trip.to:v.preview?.to;
  for (const [i,st] of l.stations.entries()) {
    const u=x+span*st.atM/l.lengthM;
    const spacing=Math.min(st.atM-(l.stations[i-1]?.atM??-Infinity),
      (l.stations[i+1]?.atM??Infinity)-st.atM);
    const r=Math.min(6*s,.42*span*spacing/l.lengthM);
    dot(c,st.id===destination?gold:ivory,u,y,r);dot(c,ink,u,y,r/2);
  }
  for(const q of v.fleet) {
    const cx=xAt(q),cy=y-q.direction*3*s;
    if (q===t) continue;
    box(c,'#8db8a6',cx-3.5*s,cy-1.4*s,7*s,2.8*s,1.2*s);
  }
  if(t) {
    const u=xAt(t),z=y-t.direction*3*s;
    dot(c,ink,u,z,8*s);dot(c,gold,u,z,6.6*s);
    poly(c,ink,u+4*s*t.direction,z,u-2*s*t.direction,z-3.6*s,u-2*s*t.direction,z+3.6*s);
  }
  const target=l.stations.find(q=>q.id===destination),via=target&&target!==a&&target!==b;
  const limit=via ? .3 : .49;
  label(c,a.name,x,h*.82,12*s,a.id===v.station?.id?ivory:aqua,'left',span*limit);
  label(c,b.name,end,h*.82,12*s,b.id===v.station?.id?ivory:aqua,'right',span*limit);
  if(via)label(c,'下车 · '+target.name,w/2,h*.82,12*s,gold,'center',span*.36);
}

export function drawMetroView(ctx,view) {
  const {width:w,height:h}=view;
  if (!(w>0&&h>0)) return;
  const top=clamp(view.topInset??0,0,h),bottom=clamp(view.bottomInset??96,0,h-top);
  const available=h-top-bottom;
  ctx.save();
  try {
    box(ctx,ink,0,0,w,h);
    if (!view.line||available<60) return;
    const v=frame(view);
    const head=Math.min(78,available*.21,w<500?63:78);
    const strip=Math.min(84,available*.2,w<500?72:84);
    const center=available-head-strip;
    ctx.translate(0,top);
    header(ctx,v,w,head);
    ctx.save();ctx.translate(0,head);
    ctx.beginPath();ctx.rect(0,0,w,center);ctx.clip();
    if(v.access&&v.job&&v.progress) drawAccess(ctx,v,w,center);
    else if(v.riding) drawRide(ctx,v,w,center);
    else if(v.station) drawPlatform(ctx,v,w,center);
    ctx.restore();
    ctx.translate(0,head+center);
    if (!v.access||v.job&&v.progress) foot(ctx,v,w,strip);
  } finally { ctx.restore(); }
}

// Side section of the underpass. A moving camera keeps the walking scale
// independent of tunnel length. Both lifts and the traveller use the same
// measured position as the authoritative ground handoff.
export function drawPassageView(c,v) {
  const {width:w,height:h,passage:p,pose:q,entrance,exit}=v;
  const H=h-(v.bottomInset??0),head=Math.min(w<500?69:76,H*.2),foot=Math.min(70,H*.18);
  const scene=H-head-foot;
  if(!(w>0&&scene>0))return;
  const span=p.distanceM-2*p.depthM-4.5,walk=q.travelledM;
  const down=walk<2.25+p.depthM,up=walk>=2.25+p.depthM+span;
  const x=down?Math.min(walk-2.25,0):up?Math.max(span,walk-2.25-2*p.depthM):walk-2.25-p.depthM;
  const unit=Math.min(51,w/10,scene/6.2);
  const floor=scene*.76-q.depthM*unit;
  const sky='#b9d9d0',grout='#92acab',tile='#dfede6',dark='#082d34',sign='#086464';
  const mode={approach:'进地道',open:'电梯开关门',down:'电梯下行',walk:'步行中',up:'电梯上行',leave:'走向出口'};
  c.save();
  try {
    box(c,ink,0,0,w,h);
    c.save();
    c.translate(0,head);c.beginPath();c.rect(0,0,w,scene);c.clip();
    c.translate(w*.44-x*unit,floor);c.scale(unit,unit);
    const left=x-w/unit,right=x+w/unit;
    box(c,sky,left,-12,right-left,12);
    for(let i=Math.floor(left/4);i<right/4;i++){
      const roof=-(4+Math.sin(i*11));
      box(c,'#8fbbb6',i*4,roof,3.8,-roof);
      for(let j=0;j<4;j++)for(let l=0;l<3;l++)
        box(c,'#cfddd2',i*4+.36+j*.86,roof+.4+l*.87,.51,.45);
    }
    box(c,'#496267',left,0,right-left,12);
    for(let i=0;i<20;i++)line(c,'#445a5e',left,.48*i,right,.48*i,.022);
    box(c,'#e2dbbc',left,0,right-left,.2);
    box(c,'#263e40',left,.2,right-left,.09);
    const z=p.depthM;
    const lo=Math.max(0,left),hi=Math.min(span,right);
    box(c,dark,lo,z-3.6,hi-lo,4.03);
    box(c,grout,lo,z-3.25,hi-lo,3.25);
    for(let i=Math.floor(lo);i<hi;i++){
      for(let k=1;k<=6;k++)box(c,tile,i,z-k*.5,.98,.48);
      box(c,'#4e8d88',i,z-.77,1,.27);
      box(c,'#c8ae61',i,z-.87,1,.06);
      if(i%6===3){
        const lamp=c.createRadialGradient(i,z-3,0,i,z-3,3.5);
        lamp.addColorStop(0,'#fffeedcc');lamp.addColorStop(1,'#fffeed00');
        box(c,lamp,i-3.5,z-3.17,7,3.17);
        box(c,'#faffed',i-.85,z-3.19,1.7,.11,.035);
        box(c,sign,i-1,z-2.51,2,.67,.1);
        label(c,'出口  →',i,z-2.16,.37,'#fefde4','center',1.8);
      }
    }
    box(c,'#627e7f',lo,z-1.07,hi-lo,.075);
    box(c,'#51978c',lo,z-.22,hi-lo,.22);
    box(c,'#b8c3b7',lo,z,hi-lo,.33);
    for(let i=Math.ceil(lo);i<hi;i++)box(c,gold,i,z+.04,.62,.075);
    for(const [k,u] of [0,span].entries()){
      if(u<left-2||u>right+2)continue;
      const active=k?up:down,depth=active?q.depthM:k?0:z;
      box(c,'#244852',u-1.15,-2.7,2.3,z+3);
      for(let j=-2;j<=z;j+=.6)box(c,'#4a6268',u-1.03,j,2.06,.05);
      for(const s of [-1,1]){
        box(c,'#a9ccc2',u+s*.96,-2.5,.06,z+2.5);
        line(c,'#80a098',u+s*.43,-2.66,u+s*.43,depth-2.41,.035);
      }
      box(c,'#b7cac3',u-.93,depth-2.5,1.86,2.6);
      box(c,'#648b94',u-.85,depth-2.36,1.7,2.32);
      box(c,'#c5e4da',u-.74,depth-2.22,1.48,1.66);
      box(c,'#fdf6c9',u-.53,depth-2.4,1.06,.06);
      box(c,sign,u-1.15,-3.3,2.3,.64,.08);
      label(c,(k?exit:entrance).name.slice(-2)+' ↕',u,-2.97,.39,ivory);
    }
    const walking=['approach','walk','leave'].includes(q.status);
    const size=1.73/Math.max(18,crown(v.avatar));
    dot(c,'#13393e55',x,q.depthM+.04,.43,.075);
    player(c,v,x,q.depthM,size,walking?2*Math.sin(walk*4.45):0,walking?1:0);
    c.restore();
    const scale=Math.min(1,w/350,head/60),pad=18*scale;
    label(c,p.name,pad,head*.33,17*scale,ivory,'left',w*.64);
    label(c,(mode[q.status]??'通过地道')+'  ·  地下 '+q.depthM.toFixed(1)+' 米',
      pad,head*.74,12*scale,aqua,'left',w*.66);
    label(c,duration(q.remainingMs),w-pad,head*.51,16*scale,gold,'right',w*.28);
    const y=H-foot*.59,extent=w-pad*2,k=clamp(walk/p.distanceM,0,1);
    box(c,'#3a696a',pad,y,extent,4,2);box(c,aqua,pad,y,extent*k,4,2);
    dot(c,gold,pad+extent*k,y+2,5);
    label(c,entrance.name.slice(-2),pad,H-foot*.24,12*scale,aqua,'left');
    label(c,'还剩 '+Math.ceil(p.distanceM-walk)+' 米',w/2,H-foot*.24,12*scale,ivory);
    label(c,exit.name.slice(-2),w-pad,H-foot*.24,12*scale,ivory,'right');
  } finally { c.restore(); }
}
