// Static artwork only. Roadway, sidewalk, slots and every frontage follow the
// measured map. The host owns moving actors, vehicle occupancy and projection.
import {clip} from './city2d-rebuild-physics.js';
import {drawAirRoof} from './city2d-rebuild-air-roof.js';
import {channelHalf} from './city2d-rebuild-links.js';
import {isRetailStore} from './city2d-rebuild-services.js';
import {metre} from './city2d-grid.js';
import {directions,lane,parkingDepth,pavement,walkLine,overlaps} from './city2d-rebuild-block.js';

const ink='#1f463f',cream='#fff0cd',shade='#3e321f32',glass='#598987';
// Share the retained city's exterior material colours. The measured
// network still supplies all actual widths, crossings, parking and geometry;
// a material change must never widen a lane or create a missing arm.
// These base values match city2d-art.js urban verge and the native
// districtStreet palette in city2d-streets.js.
const paving='#d8c7a3',asphalt='#747f77',grass='#b2ce75';
const vergeDark='#7aaa4d',vergeLight='#d2df84',edgePaint='#f9efd0',centerPaint='#f8d584';
const finishes={
  residential:[
    ['#783e30','#af5036','#cd6540','#eb9056'],
    ['#684133','#985332','#bd7240','#e9a861'],
    ['#294f44','#376d57','#518561','#8ca66a'],
    ['#624344','#914e42','#ae6150','#db8960']
  ],
  education:['#1b5049','#306653','#4a876e','#92b890'],
  healthcare:['#265957','#347c7b','#77a8a0','#b6d5be'],
  office:['#244b59','#346375','#618496','#a3b7b8'],
  retail:['#883b2e','#b35037','#d87542','#f4b962'],
  civic:['#394b52','#5b6869','#828c83','#c8c8a2']
};
function seed(text) {
  let key=7;
  for(let i=0;i<text.length;i++)key=(Math.imul(key,31)+text.charCodeAt(i))>>>0;
  return key;
}
function style(lot) {
  if(lot.spec.use==='residential')return finishes.residential[seed(lot.id)%4];
  return finishes[lot.spec.use]??finishes.civic;
}
function rect(c,color,x,y,w,h,r=0) {
  c.fillStyle=color;
  if(!r)c.fillRect(x,y,w,h);
  else {c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
}
function oval(c,color,x,y,a,b=a) {
  c.beginPath();c.ellipse(x,y,a,b,0,0,2*Math.PI);c.fillStyle=color;c.fill();
}
function polygon(c,color,x,y,...p) {
  c.beginPath();c.moveTo(x,y);
  for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function label(c,text,x,y,size,width,color=cream) {
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.font='bold '+size+'px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  c.fillText(text,x,y,width);
}

// Stable world-space texture coordinates keep neighbouring atlas tiles in
// phase. Local coordinates are small even near the eastern country border.
function ground(c,[x,y,w,h]) {
  rect(c,grass,0,0,w,h);
  // Fine flecks like the retained urban verge, not a second large-dot
  // grass pattern. Use global cells so texture phase never restarts at a
  // measured tile boundary; the cheaper tiny rects are clipped by the host.
  for(let j=Math.floor((y-3)/27);j*27<y+h+3;j++)
    for(let i=Math.floor((x-3)/27);i*27<x+w+3;i++) {
      const k=(Math.imul(i,73856093)^Math.imul(j,19349663))>>>0;
      const u=i*27-x+k%27,v=j*27-y+(k>>>8)%27;
      rect(c,k&1?vergeDark:vergeLight,u,v,1+k%4,1);
    }
}

function walkway(c,[x,y,w,h]) {
  const horizontal=w>=h,length=horizontal?w:h;
  rect(c,'#b09e80',x,y,w,h);
  rect(c,paving,x+1,y+1,w-2,h-2);
  for(let i=metre;i<length;i+=metre)
    rect(c,'#cdb996',x+(horizontal?i:1),y+(horizontal?1:i),horizontal?1:w-2,horizontal?h-2:1);
  if(horizontal) {
    rect(c,edgePaint,x+1,y+1,w-2,2);rect(c,'#dbc5a0',x,y+h/2,w,1);
  } else {
    rect(c,edgePaint,x+1,y+1,2,h-2);rect(c,'#dbc5a0',x+w/2,y,1,h);
  }
}

function slot(c,[x,y,w,h],marked) {
  rect(c,'#677673',x,y,w,h);
  rect(c,'#f2ebce',x+1,y+1,w-2,h-2);
  rect(c,'#72817c',x+3,y+3,w-6,h-6);
  if(marked)label(c,'P',x+w/2,y+h/2,17,19,'#e6e7cbbe');
  if(w>h){
    for(const u of [x+7,x+w-10])rect(c,'#536762',u,y+h/2-15,3,30);
  } else {
    for(const v of [y+7,y+h-10])rect(c,'#536762',x+w/2-15,v,30,3);
  }
}

// The axis is global. Clip before issuing draw calls so a province-length
// river never creates a province-length canvas, and keep ripple phase fixed
// at tile seams. Decks and pavement are drawn over this layer.
function channels(c,bounds,segments,local) {
  const seen=new Set();
  for(const {bridge} of segments)if(bridge){
    const [a,b]=bridge.channel,key=bridge.channel.join('/');
    if(seen.has(key))continue;
    seen.add(key);
    const interval=clip(bounds,a,b,channelHalf+metre);
    if(!interval)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    const first=interval[0]*length,total=(interval[1]-interval[0])*length;
    const x=dx/length,y=dy/length;
    c.save();
    c.transform(x,y,-y,x,...local([a[0]+first*x,a[1]+first*y]));
    for(const [extra,color] of [[17,'#87a66f'],[10,'#b7b98b'],[4,'#c9d3ae'],[0,'#589ba9'],[-6,'#68b3ba']])
      rect(c,color,0,-channelHalf-extra,total,2*(channelHalf+extra));
    for(let phase=Math.floor(first/52)*52;phase<first+total;phase+=52){
      const k=phase/52,side=(k*193%63)-31;
      rect(c,'#d0f6ec91',phase-first,side,14+k%15,2,1);
      rect(c,'#4b89944d',phase-first+14,-side,11+k%12,2,1);
    }
    c.restore();
  }
}

function parapet(c,bridge,length){
  for(const side of [-1,1]){
    const y=side*(walkLine+pavement/2-3),x=walkLine+pavement/2;
    rect(c,'#29484a60',x+3,y+3,length-2*x,7,2);
    rect(c,'#466163',x,y-3,length-2*x,6);
    rect(c,'#e0dfc8',x,y-3,length-2*x,1.5);
    const count=Math.max(2,Math.floor((length-2*x)/48));
    for(let k=0;k<=count;k++){
      const p=x+k*(length-2*x)/count;
      rect(c,'#304c53',p-4,y-5,8,10,1);
      rect(c,'#dddcc9',p-3,y-5,6,6,1);
    }
    for(const u of [x+15,length-x-15]){
      rect(c,'#263f45',u-9,side*104-12,18,24,2);
      rect(c,'#f4ca62',u-6,side*104-9,12,6,1);
    }
  }
  rect(c,'#315d63',length/2-65,-115,130,25,4);
  label(c,bridge.water+'桥',length/2,-102,13,120);
}

function roads(c,segments,local,bounds) {
  const joints=new Map(),edges=[];
  for(const s of segments) {
    const [a,b]=s.points;
    const vertical=a[0]===b[0];
    const length=vertical?Math.abs(a[1]-b[1]):Math.abs(a[0]-b[0]);
    if(!length||(!vertical&&a[1]!==b[1]))continue;
    for(const p of [a,b]) {
      const k=p.join(',');
      let j=joints.get(k);
      if(!j)joints.set(k,j={p,axes:0,arms:new Set(),bridge:false});
      j.axes|=vertical?2:1;
      // Explicit surveyed bridge deck extends beyond its end centre.
      // Retain this provenance; no terminal arm is inferred from texture.
      j.bridge||=!!s.bridge;
      const q=p===a?b:a;
      j.arms.add(vertical?(q[1]<p[1]?'N':'S'):(q[0]<p[0]?'W':'E'));
    }
    const [x,y]=local([Math.min(a[0],b[0]),Math.min(a[1],b[1])]);
    const each=fn=>{
      c.save();c.translate(x,y);
      if(vertical)c.transform(0,1,-1,0,0,0);
      fn();c.restore();
    };
    const setback=walkLine-pavement/2;
    each(()=>{
      for(const y of [-setback,lane])
        rect(c,'#78897e',setback,y,length-2*setback,parkingDepth);
    });
    for(const sidewalk of s.sidewalks)walkway(c,local(sidewalk));
    edges.push({s,length,each});
  }
  // Where the opposite arm is absent, adjacent collinear segments have
  // one uninterrupted kerb. This also spans the long side of a merged block.
  for(const {p,arms} of joints.values()){
    const [x,y]=local(p),offset=walkLine-pavement/2;
    if(arms.has('W')&&arms.has('E'))for(const side of ['N','S'])if(!arms.has(side)){
      rect(c,'#78897e',x-offset,side==='N'?y-offset:y+lane,2*offset,parkingDepth);
      walkway(c,[x-offset,side==='N'?y-offset-pavement:y+offset,2*offset,pavement]);
    }
    if(arms.has('N')&&arms.has('S'))for(const side of ['W','E'])if(!arms.has(side)){
      rect(c,'#78897e',side==='W'?x-offset:x+lane,y-offset,parkingDepth,2*offset);
      walkway(c,[side==='W'?x-offset-pavement:x+offset,y-offset,pavement,2*offset]);
    }
  }
  // Extend a corner where both axes actually meet. A single true bridge
  // arm also owns its one-lane-half end cap: the signed deck already
  // extends past that endpoint, as do the road classifier and eye view.
  // Do not extend a missing arm beyond that original cap or create a lane.
  for(const {p,axes,arms,bridge} of joints.values())if(axes===3||bridge&&arms.size===1&&overlaps(bounds,[p[0]-lane,p[1]-lane,lane*2,lane*2])) {
    const [x,y]=local(p);
    rect(c,asphalt,x-lane,y-lane,lane*2,lane*2);
  }
  for(const {length,each} of edges)each(()=>rect(c,asphalt,0,-lane,length,lane*2));
  for(const {s,length,each} of edges) {
    const restricted=s.restrictions.includes('closed')||s.restrictions.includes('no-drive');
    each(()=>{
      const first=joints.get(s.points[0].join(',')),last=joints.get(s.points[1].join(','));
      const trim=j=>j.axes===3||j.arms.size<2;
      const left=trim(first)?lane+3:0,right=trim(last)?lane+3:0;
      for(const z of [-lane+4,lane-6])rect(c,edgePaint,left,z,length-left-right,2);
      // Dash phase belongs to the whole segment. Trimming either endpoint
      // must not shift visible paint near the other end of a clipped tile.
      const offset=walkLine+metre+14,n=Math.round(length/60);
      for(let i=0;i<n;i++) {
        const center=(i+.5)*length/n;
        if((left&&center<offset)||(right&&center>length-offset))continue;
        rect(c,centerPaint,center-14,-1.5,28,3);
      }
    });
    for(const line of s.lanes) {
      const [[x,y],[u,v]]=line.points;
      c.save();
      const a=Math.sign(u-x),b=Math.sign(v-y);
      c.transform(a,b,-b,a,...local([(u+x)/2,(v+y)/2]));
      const closed=restricted||s.restrictions.includes(line.direction==='reverse'?'forward-only':'reverse-only');
      if(closed) {
        oval(c,'#b94734',0,0,12);rect(c,cream,-8,-2,16,4);
      } else {
        polygon(c,'#e3e5cc',-15,-2,3,-2,3,-6,16,0,3,6,3,2,-15,2);
      }
      c.restore();
    }
    if(s.bridge)each(()=>parapet(c,s.bridge,length));
    if(s.restrictions.includes('no-crossing'))continue;
    for(const r of s.crossings) {
      const [x,y,w,h]=local(r),vertical=h>w;
      c.save();c.translate(x+w/2,y+h/2);
      if(!vertical)c.transform(0,1,-1,0,0,0);
      const half=Math.min(w,h)/2;
      for(const a of [-lane-parkingDepth,lane])rect(c,paving,-half,a,half*2,parkingDepth);
      for(const a of [-walkLine+1,walkLine-13]){
        rect(c,'#d3a455',-half+3,a,2*half-6,12,2);
        for(let j=-half+7;j<half-3;j+=6)rect(c,'#f7cf71',j,a+2,2,8);
      }
      for(let a=-lane+3;a<lane-5;a+=12)rect(c,'#f8efd5',-half+3,a,2*half-6,6);
      c.restore();
    }
  }
}

// Roof equipment uses the same game palette as the shop and office facades.
function panels(c,x,y,w,h) {
  rect(c,'#293c3b50',x+4,y+5,w,h,2);
  rect(c,'#364e52',x,y,w,h,2);rect(c,'#537884',x+2,y+2,w-4,h-4);
  polygon(c,'#75a9b3',x+2,y+2,x+w*.75,y+2,x+w*.29,y+h-2,x+2,y+h-2);
  for(let a=14;a<w-4;a+=14)rect(c,'#a0c1ba',x+a,y+2,1,h-4);
  for(let b=12;b<h-4;b+=12)rect(c,'#b5cfc7',x+2,y+b,w-4,1);
}
function hatch(c,x,y) {
  rect(c,shade,x+4,y+5,33,29,2);
  rect(c,'#764c36',x,y,33,29,2);rect(c,'#c59260',x+2,y+1,29,23,2);
  rect(c,'#f7d399',x+5,y+4,22,15,2);rect(c,'#925c3d',x+9,y+8,15,7,2);
}
function fan(c,x,y) {
  rect(c,shade,x-15,y-14,38,38,3);rect(c,'#586763',x-19,y-19,38,38,3);
  rect(c,'#e0dac4',x-17,y-17,34,31,2);oval(c,'#677c74',x,y-1,13);
  for(let k=-8;k<=8;k+=4)rect(c,'#c3cbb9',x-9,y-2+k,18,1);
  oval(c,'#3d544e',x,y-1,4);
}
function tiledRoof(c,w,h,[edge,dark,body,light],key) {
  const a=Math.min(w*.29,h*.4),m=h/2;
  rect(c,edge,0,0,w,h,3);
  rect(c,body,3,3,w-6,h-6,2);
  rect(c,dark,3,m,w-6,m-3);
  for(let y=13;y<h-5;y+=11){
    rect(c,'#582b2340',4,y,w-8,2);rect(c,'#ffcd713c',4,y+2,w-8,1);
  }
  for(let x=13;x<w-4;x+=14)rect(c,'#582b2321',x,4,2,h-8);
  polygon(c,light,3,3,a,m,3,h-3);
  polygon(c,edge,w-3,3,w-a,m,w-3,h-3);
  for(let i=1;i<7;i++){
    const q=i/7;
    rect(c,'#65322530',a*q,m*q,2,h*(1-q));
    rect(c,'#ffa45533',w-a*q,m*q,2,h*(1-q));
  }
  rect(c,edge,a-1,m-3,w-2*a+2,7,3);
  rect(c,light,a-1,m-3,w-2*a+2,3,2);
  if((key&1)&&w>170)panels(c,w*.41,m+12,Math.min(w*.25,92),30);
  if(key%3!==1)hatch(c,w*.32,Math.max(10,m-48));
}

function flatRoof(c,w,h,lot,colors,key) {
  const [edge,dark,body,light]=colors,type=lot.spec.type;
  const factory=type==='manufacturing-workshop'||type==='freight-logistics-terminal';
  const deck=lot.spec.kind==='housing'?'#d9b588':lot.spec.use==='healthcare'?'#d8e6d9':'#d4d4be';
  rect(c,edge,0,0,w,h,4);rect(c,light,3,2,w-6,h-6,3);
  rect(c,dark,8,8,w-16,h-16,2);
  rect(c,deck,11,14,w-22,h-25);
  for(let x=60;x<w-11;x+=54)rect(c,'#79563a1c',x,14,1,h-25);
  for(let y=60;y<h-11;y+=54)rect(c,'#79563a1c',11,y,w-22,1);
  if(factory) {
    const n=Math.floor((w-32)/74);
    for(let i=0;i<n;i++){
      const x=16+i*(w-32)/n,a=(w-32)/n;
      rect(c,'#bec9bc',x,18,a-2,h-36);
      rect(c,body,x+a-17,18,13,h-36);
      rect(c,'#6e9297',x+a-17,18,4,h-36);
      for(let y=35;y<h-18;y+=26)rect(c,cream,x+a-17,y,13,2);
    }
  } else {
    const length=Math.min(w*.33,164);
    panels(c,24,24,length,34);
    if(w>320)panels(c,24,h-60,length,34);
    if(w>460&&h>220)panels(c,w-28-length,h-60,length,34);
    if(w>400&&h>285) {
      const span=w*.2;
      for(const x of [w*.12,w*.68]) {
        const top=h*.34,depth=h*.32;
        rect(c,shade,x+4,top+5,span,depth,3);
        rect(c,edge,x,top,span,depth,3);
        rect(c,'#94bdb8',x+3,top+3,span-6,depth-6);
        polygon(c,'#cce2c7',x+3,top+3,x+span-4,top+3,x+3,top+depth*.64);
        for(let m=15;m<span-3;m+=15)rect(c,cream,x+m,top+2,2,depth-4);
        rect(c,body,x+2,top+depth/2,span-4,3);
      }
    }
    if(key%3&&w>380) {
      rect(c,shade,w*.41+4,25,w*.18,39,3);
      rect(c,dark,w*.41,20,w*.18,39,3);
      rect(c,light,w*.41+3,22,w*.18-6,30,2);
    }
  }
  fan(c,w-45,41);
  if(w>300)fan(c,w-89,41);
  if(h>250&&key%2)fan(c,w-45,85);
}


function fascia(c,length,door,body) {
  const count=Math.floor((length-24)/36);
  for(let i=0;i<count;i++) {
    const x=12+(i+.5)*(length-24)/count-length/2;
    if(door&&Math.abs(x)<44)continue;
    rect(c,body,x-12,-13,24,10,1);
    rect(c,glass,x-10,-12,20,7);
    polygon(c,'#92c5b5',x-10,-12,x+7,-12,x-5,-5,x-10,-5);
    rect(c,cream,x,-12,1.5,7);
  }
}
function emblem(c,use,x,y) {
  oval(c,cream,x,y,14);
  if(use==='healthcare') {
    rect(c,'#c14939',x-3,y-9,6,18);rect(c,'#c14939',x-9,y-3,18,6);
  } else if(use==='education') {
    polygon(c,ink,x-10,y-7,x-1,y-5,x-1,y+7,x-10,y+5);
    polygon(c,ink,x+1,y-5,x+10,y-7,x+10,y+5,x+1,y+7);
  } else if(use==='lodging') {
    rect(c,ink,x-10,y-7,2,15,1);rect(c,ink,x+8,y,2,8,1);
    oval(c,ink,x-5,y-2,2.5);rect(c,ink,x-1,y-4,10,5,2);
    rect(c,ink,x-9,y+1,18,3,1);
  } else if(use==='retail') {
    rect(c,'#a4512e',x-8,y-3,16,11,2);
    rect(c,'#a4512e',x-5,y-8,10,6,2);rect(c,cream,x-3,y-6,6,3);
  } else if(use==='office') {
    rect(c,ink,x-9,y-5,18,12,2);rect(c,ink,x-5,y-8,10,5,2);
    rect(c,cream,x-7,y,14,1);
  } else {
    polygon(c,ink,x-10,y-3,x,y-10,x+10,y-3);
    for(let i=-6;i<=6;i+=6)rect(c,ink,x+i-1,y-2,2,8);
    rect(c,ink,x-9,y+6,18,2);
  }
}
function nameplate(c,lot,w,h,color) {
  const {spec}=lot;
  if(spec.kind==='housing') {
    if(spec.levels<=3&&lot.id!=='home')return;
    const text=lot.id==='home'?'家':spec.levels+'F';
    rect(c,shade,w/2-22,h/2-12,48,29,6);rect(c,color,w/2-24,h/2-15,48,29,6);
    label(c,text,w/2,h/2,16,41);return;
  }
  const name=lot.source&&lot.name?.length<=9?lot.name:spec.label;
  if(!name)return;
  const width=Math.min(w-38,56+17*name.length);
  const x=(w-width)/2,y=h/2;
  rect(c,shade,x+4,y-15,width,38,9);rect(c,color,x,y-19,width,38,9);
  emblem(c,spec.type==='lodging'?'lodging':spec.use,x+19,y);
  label(c,name,x+width/2+15,y,17,width-43);
}
function building(c,lot,local) {
  const [x,y,w,h]=local(lot.rect),colors=style(lot),key=seed(lot.id);
  c.save();c.translate(x,y);
  rect(c,shade,7,9,w,h,5);rect(c,shade,3,4,w,h,5);
  rect(c,colors[0],0,0,w,h,4);rect(c,'#e9bd83',2,2,w-4,h-4,3);
  rect(c,cream,4,4,w-8,h-8,3);
  for(const [face,[a,b]] of Object.entries(directions)) {
    c.save();c.transform(b,-a,a,b,(a+1)*w/2,(b+1)*h/2);
    fascia(c,a?h:w,face===lot.facing,colors[0]);
    c.restore();
  }
  if(drawAirRoof(c,lot)){c.restore();return}
  c.save();
  const tall=h>w;
  if(tall)c.transform(0,1,-1,0,w,0);
  c.translate(14,14);
  const pitched=lot.spec.type==='detached'||lot.spec.type==='lowrise';
  const width=(tall?h:w)-28,depth=(tall?w:h)-28;
  if(pitched)tiledRoof(c,width,depth,colors,key);
  else flatRoof(c,width,depth,lot,colors,key);
  c.restore();
  nameplate(c,lot,w,h,colors[0]);
  c.restore();
}

function border(c,x,y,key) {
  oval(c,'#698b4c',x+1,y+2,12,8);
  oval(c,'#649550',x-5,y,8,7);oval(c,'#508d50',x+6,y-1,8,7);
  oval(c,'#a3bf55',x-3,y-3,7,5);oval(c,'#84af54',x+5,y-4,6,5);
  oval(c,key%2?'#ffc553':cream,x+5,y-4,2);oval(c,cream,x-6,y-1,1.7);
}
// Low, non-solid planting in the unused rear part of this exact parcel.
// Keep it away from the building, door apron, public walk and parking bays.
function planting(c,lot,local) {
  const [x,y,w,h]=local(lot.parcel),[left,top,a,b]=local(lot.rect);
  const yard={
    S:[x,y,w,top-y],N:[x,top+b,w,y+h-top-b],
    W:[left+a,y,x+w-left-a,h],E:[x,y,left-x,h]
  }[lot.facing];
  const [u,v,l,d]=yard;
  if(Math.min(l,d)<70)return;
  const key=seed(lot.id),high=l<d;
  const span=Math.min(240,Math.max(l,d)-40);
  c.save();
  c.translate(u+l/2,v+d/2);
  if(high)c.transform(0,1,-1,0,0,0);
  const amber=key%3===0;
  rect(c,'#62803641',-span/2+1,-13,span+3,32,14);
  rect(c,'#7c9d52',-span/2,-16,span,31,15);
  const n=Math.floor(span/22);
  for(let i=0;i<n;i++){
    const px=-span/2+(i+.5)*span/n;
    const warm=amber&&i%3===0;
    oval(c,warm?'#b47b32':'#487c48',px,1,13,13);
    oval(c,warm?'#e39d36':'#5e954b',px-1,-2,12,11);
    oval(c,warm?'#f1bd4e':'#93b756',px-4,-5,7,5);
    oval(c,i%2?'#fff1a4':'#f9c661',px+3,-2,2.5);
    oval(c,'#ffeba3',px+6,2,1.6);
  }
  c.restore();
}

function entrance(c,lot,local,flat) {
  const [a,b]=directions[lot.facing],colors=style(lot);
  const width=lot.spec.kind==='housing'?32:48;
  const [xx,yy]=local(lot.threshold);
  const length=Math.abs(lot.point[0]-lot.threshold[0])+Math.abs(lot.point[1]-lot.threshold[1]);
  c.save();c.transform(b,-a,a,b,xx,yy);
  rect(c,paving,-metre,0,metre*2,lot.approach[a?2:3]);
  rect(c,'#bd9567',-metre,0,metre*2,5);
  rect(c,'#ffe4a1',-metre,0,metre*2,2);
  rect(c,colors[0],-16,length-10,32,20,4);
  polygon(c,cream,-8,length+4,0,length-5,8,length+4,0,length);
  border(c,-44,18,1);border(c,44,18,2);
  if(!flat) {
    rect(c,ink,-width/2-3,-19,width+6,19,2);
    rect(c,colors[1],-width/2,-17,width,16);
    for(const dx of [-width/2+2,2])rect(c,'#a6d4c6',dx,-14,width/2-4,8);
    rect(c,'#f4c874',-1,-11,2,10);
    if(isRetailStore(lot.spec)) {
      for(let i=0;i<10;i++)rect(c,i%2?cream:colors[2],-35+i*7,-28,7,13,[0,0,3,3]);
    } else {
      rect(c,colors[0],-width/2-6,-24,width+12,7,2);
      rect(c,colors[3],-width/2-6,-24,width+12,3,2);
    }
  }
  c.restore();
}

function station(c,s,local,flat) {
  const [x,y,w,h]=local(s.rect),[u,v]=local(s.shaft),[px,py]=local(s.point);
  const tube=s.id.startsWith('xlp-'),tint=tube?'#9a4d22':'#196b75';
  rect(c,tint,x,y,w,h,5);
  rect(c,'#dce9d4',x+3,y+3,w-6,h-6,4);
  if(!flat) {
    rect(c,'#7db6b9',x+6,y+6,w-12,h-12,2);
    polygon(c,'#a1d4cb',x+6,y+6,x+w-6,y+6,x+6,y+h-6);
  }
  const mark=w>h?u-35:u,top=w>h?v:v-35;
  oval(c,tint,mark,top,15);label(c,tube?'行':'M',mark,top,19,24);
  const localName=s.name.replace(/^.{1,6}区(?=.{3,8}$)/,'');
  const name=localName.length>7?'…'+localName.slice(-6):localName;
  if(w>h)label(c,name,u+16,v,12,66,ink);
  else for(let i=0;i<name.length;i++)label(c,name[i],u,v-12+11*i,11,28,ink);
  rect(c,tint,px-15,py-14,30,27,5);
  label(c,'↕',px,py,19,22);
}

export function drawRebuildExterior(c,{blocks,segments,bounds,walkwayTransitions=[],flat=false}) {
  const [ox,oy,width,height]=bounds;
  const local=([x,y,...rest])=>[x-ox,y-oy,...rest];
  const touches=(r,pad=0)=>overlaps(bounds,r,pad);
  const seen=new Set(),visible=[];
  for(const s of segments) {
    if(!s||seen.has(s.id))continue;
    const [[x,y],[u,v]]=s.points;
    if(!touches([Math.min(x,u),Math.min(y,v),Math.abs(u-x),Math.abs(v-y)],walkLine+pavement))continue;
    seen.add(s.id);visible.push(s);
  }
  const plots=blocks.filter(b=>touches(b.envelope,walkLine+pavement))
    .sort((a,b)=>a.envelope[1]-b.envelope[1]||a.envelope[0]-b.envelope[0]);
  const lots=plots.flatMap(b=>b.lots);
  c.save();
  try {
    c.translate(ox,oy);c.beginPath();c.rect(0,0,width,height);c.clip();
    ground(c,bounds);
    channels(c,bounds,visible,local);
    for(const lot of lots)if(touches(lot.parcel)) {
      const [x,y,w,h]=local(lot.parcel);
      rect(c,lot.spec.kind==='housing'?'#d2de7833':'#e3d3a773',x+2,y+2,w-4,h-4);
      rect(c,'#8d9b6538',x,y,1,h);rect(c,'#8d9b6538',x,y,w,1);
      planting(c,lot,local);
    }
    for(const block of plots)for(const r of block.walks)if(touches(r))walkway(c,local(r));
    roads(c,visible.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),local,bounds);
    // Same swept, dry measured-side approach as the already accepted
    // walk edge. The polygon ends at the old pavement, not the road.
    for(const {axis,half,points} of walkwayTransitions){
      const rim=(p,side)=>local([p[0]+(axis?side*half:0),p[1]+(axis?0:side*half)]);
      const poly=[...points.map(p=>rim(p,-1)),...points.slice().reverse().map(p=>rim(p,1))];
      polygon(c,paving,...poly.flat());
    }
    for(const lot of lots) {
      for(const [i,r] of lot.bays.entries())if(touches(r))slot(c,local(r),i%6===0);
      if(!flat&&touches(lot.rect,12))building(c,lot,local);
      if(touches(lot.approach,60))entrance(c,lot,local,flat);
    }
    for(const block of plots)for(const s of block.stations??[])if(touches(s.rect,60))station(c,s,local,flat);
  } finally {c.restore()}
}
