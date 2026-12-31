import {orbitLightMix,twilightColor} from './city2d-twilight-visual.js';
import {drawWallDamage} from './city2d-rebuild-impact-art.js';
import {drawAirRoof} from './city2d-rebuild-air-roof.js';
import {coreStops,southFronts,streetBench} from './city2d-geometry.js';
import {upright as stand,groundPitch,orderScene,coversPerson} from './city2d-projection.js';
import {finishes,upperWidth,storeyHeight,towerExtent,skylineReach} from './city2d-towers.js';
import {viewportScreen,rectBeyond,spriteBeyond} from './city2d-cull.js';
import {byDoor,builds} from './city2d-development.js';
// A yaw changes the ground basis. Screen height stays vertical.
// Store the index, never add angles, so every full turn is exact.
export const steps=16;
export const wrap=n=>((n%steps)+steps)%steps;
export const radians=n=>wrap(n)*Math.PI/8;
export const streetBearing=n=>radians(n)||2*Math.PI;
export function rotate(x,y,a){
 const c=Math.cos(a),s=Math.sin(a);
 return [x*c-y*s,x*s+y*c].map(n=>Math.abs(n)<1e-9?0:n)
}
export function camera(a,x,y,w,h,scale,ox,oy,frameNorth=false,leadX=0,flat=false){
 const pitch=a&&!flat?groundPitch:1;
 const centre=a&&!frameNorth;
 const sx=centre?w/2-leadX:ox+x*scale,sy=centre?h/2:oy+y*scale;
 const point=(i,j)=>{
  const [u,v]=rotate((i-sx)/scale,(j-sy)/scale/pitch,-a);
  return [x+u,y+v]
 };
 const corners=[[0,0],[0,h],[w,h],[w,0]].map(p=>point(...p));
 const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
 // A high-rise may extend above its ground cell by its entire projected height.
 const fringe=corners.concat([point(0,h+skylineReach*scale),point(w,h+skylineReach*scale)]);
 const fx=fringe.map(p=>p[0]),fy=fringe.map(p=>p[1]);
 const skyline={left:Math.min(...fx)-210,right:Math.max(...fx)+210,top:Math.min(...fy)-210,bottom:Math.max(...fy)+210};
 return {skyline,point,scale,pitch,a,sx,sy,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys),
  apply(c){c.orbit=a;c.flatOrbit=flat;c.translate(sx,sy);c.scale(scale,scale*pitch);c.rotate(a);c.translate(-x,-y)}}
}
export function hitFace(faces,x,y,all=false){
 const ids=all?new Set():null;
 for(let n=faces.length-1;n>=0;n--){
  const {id,points}=faces[n];
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [u,v]=points[i],[r,s]=points[j];
   if((v>y)!==(s>y)&&x<(r-u)*(y-v)/(s-v)+u)inside=!inside
  }
  if(inside){
   if(!all)return id;
   ids.add(id)
  }
 }
 if(all)return [...ids]
}
export const homes=[
 ['home',156,170,200,96,0],['shop',640,175,276,115,1],
 ...southFronts.map(q=>[q.plotId,q.u,q.v,q.w,q.h,q.variant]),
 ['bus',296,142,86,64,1]
].map(([plotId,u,v,w,h,variant])=>{
 const prior={plotId,u,v,w,h,variant,original:true};
 // The four retained buildings share the original actual street solids.
 // Keep the roof/height and historical front artwork separate from the
 // ground envelope; the bus shelter is deliberately not a solid building.
 if(plotId==='bus')return prior;
 const [left,top,width,depth]=coreStops[plotId][4];
 return {...prior,u:left+width/2,v:top+depth,w:width,footprint:depth,atlasFront:{u,v,w}};
});
const colors=[
 ['#ffdf9a','#bb5935','#ed8648','#b26b43'],['#ffe6ae','#246256','#427f60','#ad8254'],
 ['#f2ac66','#7a4641','#ae5940','#aa6241'],['#abc9ba','#285766','#49868a','#61887c']
];
function face(c,fill,p){
 c.fillStyle=fill;c.beginPath();for(const v of p)c.lineTo(...v);c.closePath();c.fill();
 c.lineWidth=.85;c.strokeStyle='#593f2f66';c.stroke()
}
function rect(c,k,...args){c.fillStyle=k;c.fillRect(...args)}
const originalRows={school:3,bank:2,shop:1,home:1};
export const floorCount=lot=>lot.measured?.spec.levels??lot.tower?.floors??lot.levels??originalRows[lot.plotId]??Math.max(1,Math.floor(lot.h/57));
function side(c,w,h,lot,k,back,night){
 const [wall,roof,accent,dark,glass]=k;
 rect(c,wall,0,-h,w,h);rect(c,dark,0,-9,w,9);
 const tower=lot.tower;
 const rows=floorCount(lot),rh=(h-13)/rows;
 const count=Math.max(1,Math.floor(w/(tower?20:35))),gap=w/count;
 for(let j=0;j<rows;j++){
  const y=-h+j*rh;
  rect(c,accent,0,y,w,3);
  for(let i=0;i<count;i++){
   const left=gap*(i+.16),span=.68*gap;
   if(back&&!tower&&!i&&j===rows-1){
    rect(c,roof,left,y+5,span,-y-5);rect(c,'#ffe198',left+3,-12,3,3);continue
   }
   const sill=y+Math.min(54,rh-2),top=y+Math.max(6,Math.min(16,rh*.2));
   rect(c,'#3c5653',left,top,span,sill-top);
   rect(c,(i*3+j)%5<3?twilightColor(glass||'#86bbba','#ffe19c',night):glass||'#86bbba',left+2,top+2,span-4,sill-top-4);
   rect(c,'#fef1cd',left+span/2,top,1.5,sill-top);
   rect(c,'#fff0cc',left-1,sill,span+2,3);
   if(j%3===1&&i%2){rect(c,dark,left-2,y+rh-5,span+4,6);rect(c,'#70964b',left,y+rh-8,span,4)}
  }
 }
 rect(c,'#603529',w-5,-h,3,h);
 rect(c,back?'#66493216':'#50322136',0,-h,w,h)
}
// Keep the ground parcel independent of its elevation.
export function facadeHeight(lot){
 if(lot.measured)return lot.measured.spec.levels*storeyHeight(lot.measured.spec);
 if(!lot.levels||lot.tower)return lot.h;
 return Math.round((lot.use==='retail'?118:94)+(lot.levels-1)*storeyHeight(lot))
}
export function footprint(lot){
 if(lot.measured)return lot.measured.rect[3];
 if(lot.plotId==='bus')return 32;
 if(lot.tower)return lot.depth??lot.footprint??122;
 if(lot.original)return lot.footprint??southFronts.find(q=>q.plotId===lot.plotId)?.depth??(lot.plotId==='home'?129:136);
 return lot.footprint??Math.min(164,lot.h+29,lot.w*.81)
}
// Projected coordinates select painted pixels. World offsets determine
// whether this wall actually stands between each pedestrian and the camera.
export function facadeFocus(lot,dx,dy,a,points){
 const inset=footprint(lot)/2,height=lot.measured?facadeHeight(lot):lot.tower?towerExtent(lot)*1.35:1000;
 return points.filter(([, ,u,v])=>coversPerson(dx-u,dy-v,a,lot.w/2,inset,height))
}
// Upper bound of the uncropped facade canvas, including shadow padding.
// Used only to skip a bake that cannot enter the padded viewport.
export function facadeAllocation(lot,a){
 if(lot.measured){
  // Project the actual rectangular footprint about its south-centre anchor.
  // Limit the raster resolution only. The world dimensions and clickable
  // polygons are independent of this sampling scale, even on a tall tower.
  const [,,w,d]=lot.measured.rect,h=facadeHeight(lot);
  const pad=parcelPadding,reach=Math.hypot(w/2,d),exact=Number.isFinite(a);
  const cos=exact?Math.cos(a):0,sin=exact?Math.sin(a):0;
  const along=exact?w*Math.abs(cos)+d*Math.abs(sin):reach*2;
  const across=(exact?w*Math.abs(sin)+d*Math.abs(cos):reach*2)*groundPitch;
  const left=Math.ceil((along-d*sin)/2+pad),top=Math.ceil((across+d*cos*groundPitch)/2+h+pad);
  const u=Math.ceil(along+2*pad+1),v=Math.ceil(across+h+2*pad+1);
  const scale=Math.min(1.5,1535/Math.max(u,v),Math.sqrt(1045000/(u*v)));
  const width=Math.ceil(u*scale),height=Math.ceil(v*scale);
  return {lot,left,top,pad,scale,width,height,box:{left,top,width:width/scale,height:height/scale}}
 }
 const tower=lot.tower;
 if(lot.levels&&!tower)lot={...lot,footprint:footprint(lot),h:facadeHeight(lot)};
 const reach=Math.hypot(lot.w/2,footprint(lot));
 const left=Math.ceil(reach+52),pad=Math.ceil(reach*groundPitch+50);
 const top=(tower?towerExtent(lot):lot.h)+pad;
 const scale=tower?1.08:1.32;
 const width=Math.ceil(2*left*scale),height=Math.ceil((top+pad)*scale);
 return {lot,left,top,pad,scale,width,height,box:{left,top,width:width/scale,height:height/scale}}
}
export function behindTrack({axis,cross},bearing){
 return cross*Math.cos(axis+bearing)>0
}
// Only use a verified, open local service's actual interaction wall.
// Keep atlas buildings, titles, construction signs and other owners intact.
function serviceElevation(block,lot){
 if(lot.levels!==2||lot.original||lot.tower||lot.site||lot.closed||lot.rebuilt||lot.terminal||
    lot.officeCode||lot.firm!=null||lot.branch!=null||lot.sector!=null||lot.schoolIndex!=null)return lot;
 const q=byDoor.get(lot.plotId),door=block.stops?.[lot.plotId];
 if(!q||q.key!==block.key||lot.id!==q.key*4+q.slot||lot!==block.lots[q.slot]||
    lot.city!==q.city||!door||door[2]!==lot.name||
    !builds.some((plan,k)=>k>0&&plan.use===lot.use&&plan.name===lot.name))return lot;
 // The four faces below run south, east, north, west in world coordinates.
 const front=['S','E','N','W'].indexOf(lot.facing);
 if(front<0)return lot;
 const dx=[0,1,0,-1][front],dy=[1,0,-1,0][front],d=footprint(lot);
 if(door[0]!==block.x+lot.u+dx*(lot.w/2+30)||
    door[1]!==block.y+lot.v-d/2+dy*(d/2+30))return lot;
 return {...lot,serviceWall:front}
}
// Side walls on widened streets can be just 54 units across. Frame
// the entrance at native width instead of squeezing a 220-unit shopfront.
function serviceEntrance(c,span,lot,roof,accent,night){
 const m=span/2,k='#493b30',trim='#ffe5a1',ink='#1c4844';
 rect(c,k,m-18,-51,36,51);rect(c,roof,m-15,-48,30,48);
 rect(c,'#fff0c6',m-13,-46,26,29);
 rect(c,twilightColor('#538481','#ffcd72',night),m-11,-44,22,25);
 rect(c,'#cde9df',m-9,-42,3,18);rect(c,'#ffda73',m+9,-15,3,4);
 rect(c,'#705139',m-22,-5,44,5);rect(c,trim,m-21,-5,42,2);
 rect(c,ink,4,-96,span-8,39);rect(c,'#fff1ce',6,-94,span-12,35);
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
 c.font='bold 14px "Noto Sans CJK SC",sans-serif';
 c.fillText(lot.name.slice(0,2),m,-84,span-14);
 c.fillText(lot.name.slice(2),m,-68,span-14);
 rect(c,k,3,-56,span-6,7);
 if(lot.use==='retail'){
  const step=(span-8)/6;
  for(let n=0;n<6;n++)rect(c,n%2?'#fff1ce':accent,4+n*step,-56,step+.2,5)
 }else rect(c,trim,4,-56,span-8,3);
 if(lot.use==='healthcare'){
  rect(c,'#fff6d7',m-11,-123,22,22);
  rect(c,'#ca4c39',m-8,-115,16,6);rect(c,'#ca4c39',m-3,-120,6,16)
 }
}
function serviceDirection(c,span,lot){
 const m=span/2,w=Math.min(132,span-16),k='#214d43';
 const label=['南侧入口','东侧入口','北侧入口','西侧入口'][lot.serviceWall];
 rect(c,'#5e423866',m-w/2+3,-89,w,49);
 rect(c,k,m-w/2,-92,w,49);rect(c,'#fff0cb',m-w/2+3,-89,w-6,25);
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=k;
 c.font='bold 16px "Noto Sans CJK SC",sans-serif';c.fillText(lot.name,m,-76,w-10);
 c.fillStyle='#fff2cd';c.font='bold 13px "Noto Sans CJK SC",sans-serif';
 c.fillText(label,m,-53,w-8)
}

// Surveyed parcels use a south-centre drawing origin but no default entrance.
// The door comes from the measured threshold, including a north-facing home
// seen from behind at the default (2π) bearing.
const parcelPadding=26;
const facadeSides=['S','E','N','W'];
const compass=['南','东','北','西'];
const skin={
 residential:[
  ['#ffe4af','#783e30','#af5036','#cd6540','#eb9056'],
  ['#ffda9d','#684133','#985332','#bd7240','#e9a861'],
  ['#f6e4b4','#294f44','#376d57','#518561','#8ca66a'],
  ['#f2cfae','#624344','#914e42','#ae6150','#db8960']
 ],
 healthcare:['#eff5e3','#205757','#347c7b','#77a8a0','#b6d5be'],
 education:['#ffe9b9','#1b5049','#306653','#4a876e','#92b890'],
 office:['#cbdadc','#244b59','#346375','#618496','#a3b7b8'],
 retail:['#ffe4a5','#883b2e','#b35037','#d87542','#f4b962'],
 civic:['#e3debf','#394b52','#5b6869','#828c83','#c8c8a2']
};
function parcelSeed(id){
 let seed=7;
 for(let n=0;n<id.length;n++)seed=(Math.imul(seed,31)+id.charCodeAt(n))>>>0;
 return seed
}
function measuredRoof(c,lot,w,d,colors,key){
 const [,ink,shade,main,light]=colors,{type,use}=lot.spec;
 const pitched=type==='detached'||type==='lowrise';
 const factory=type==='manufacturing-workshop'||type==='freight-logistics-terminal';
 const box=(k,...r)=>rect(c,k,...r);
 function panels(x,y,a,h){
  box('#58452f57',x+4,y+5,a,h);box('#23484d',x,y,a,h);box('#487583',x+2,y+2,a-4,h-4);
  face(c,'#6da1ae',[[x+2,y+2],[x+a*.74,y+2],[x+a*.39,y+h-2],[x+2,y+h-2]]);
  for(let i=15;i<a-4;i+=15)box('#b4d6d1',x+i,y+2,1,h-4);
  for(let i=12;i<h-4;i+=12)box('#b4d6d1',x+2,y+i,a-4,1)
 }
 box(ink,0,0,w,d);box(light,3,3,w-6,d-6);
 if(pitched){
  const mid=d/2,r=Math.min(w*.28,d*.39);
  box(shade,6,6,w-12,mid-6);box(main,6,mid,w-12,mid-6);
  for(let y=13,n=0;y<d-6;y+=12,n++){
   box('#582b234d',5,y,w-10,2);box('#ffd99447',5,y+2,w-10,1);
   for(let x=n%2?20:10;x<w-5;x+=20)box('#5028212e',x,y-9,1.6,9)
  }
  face(c,light,[[5,5],[r,mid],[5,d-5]]);
  face(c,ink,[[w-5,5],[w-r,mid],[w-5,d-5]]);
  for(let n=1;n<8;n++){
   const u=n/8;
   box('#60382432',r*u,mid*u,2,d*(1-u));box('#fdb56146',w-r*u,mid*u,2,d*(1-u))
  }
  box(ink,r-1,mid-4,w-2*r+2,8);box(light,r-1,mid-4,w-2*r+2,3);
  if(key%2&&w>185)panels(w*.4,mid+13,Math.min(w*.26,88),35);
  if(key%3!==1){
   const x=w*.39,y=mid-50;
   box('#5d2b214e',x+4,y+6,31,31);box(ink,x,y,31,31);
   box('#f9c588',x+2,y+2,27,20);box('#664635',x+7,y+6,17,11)
  }
  return
 }
 box(shade,7,7,w-14,d-14);box(use==='healthcare'?'#d8e6d9':'#d8d2b5',11,13,w-22,d-24);
 for(let y=56;y<d-12;y+=46)box('#79563a20',11,y,w-22,1);
 for(let x=56;x<w-12;x+=46)box('#79563a20',x,13,1,d-24);
 if(factory){
  for(let x=24;x<w-50;x+=70){
   box('#bec9bc',x,18,56,d-36);box(shade,x+42,18,14,d-36);box('#99c0c5',x+44,18,9,d-36);
   for(let y=44;y<d-18;y+=24)box('#fff4d2',x+42,y,14,2)
  }
 }else{
  panels(25,24,Math.min(w*.36,168),36);
  if(w>330)panels(25,d-60,Math.min(w*.36,168),36);
  for(const x of w>420?[w*.13,w*.67]:[w*.41]){
   const a=w*.20,b=d*.32,y=d*.34;
   box('#54432840',x+5,y+6,a,b);box(shade,x,y,a,b);box('#9abeb7',x+3,y+3,a-6,b-6);
   face(c,'#c0e0d5',[[x+3,y+3],[x+a-3,y+3],[x+3,y+b*.72]]);
   for(let t=16;t<a-4;t+=16)box('#fff3d9',x+t,y+2,2,b-4);
   box(ink,x,y+b/2,a,2)
  }
 }
 for(const x of w>350?[w-94,w-46]:[w-46]){
  box(shade,x-19,23,38,38);box('#eee4c8',x-17,25,34,31);box('#586f71',x-13,28,26,26);
  for(let i=32;i<54;i+=4)box('#b4bbb2',x-11,i,22,2)
 }
 if(use==='healthcare'){
  box('#fff6dd',w/2-27,d/2-27,54,54);box('#be503b',w/2-7,d/2-21,14,42);box('#be503b',w/2-21,d/2-7,42,14)
 }
}
function measuredWall(c,lot,span,h,side,front,sign,colors,key,night){
 const {spec,rect:[x,y,w,d],threshold:[u,v]}=lot;
 const {use,levels,type}=spec,[wall,ink,shade,main,light]=colors;
 const home=spec.kind==='housing',shop=use==='retail',tower=type==='tower';
 const m=[u-x,y+d-v,x+w-u,v-y][side],opening=home?32:48;
 const onWall=[v===y+d,u===x+w,v===y,u===x][side];
 const entrance=side===front&&onWall&&m>=opening/2&&m<=span-opening/2;
 const step=h/levels;
 const number=/([0-9]+号(?:楼)?)$/.exec(lot.name)?.[1];
 const title=home?(lot.id==='home'?'家':number||lot.name?.slice(-6)||'住宅'):spec.label;
 const text=entrance?title:(title+' · '+compass[front]+'侧入口');
 const plate=Math.min(span-12,Math.max(54,text.length*12+16));
 const start=Math.min(span-plate-5,Math.max(5,(entrance?m:span/2)-plate/2));
 const box=(k,...r)=>rect(c,k,...r);
 const trim='#fff1ce',glass=use==='healthcare'?'#77b6b8':tower?'#6da4aa':'#629599';
 const windows=Math.max(2,Math.floor(span/(home?56:63))),pitch=span/windows;
 const day=twilightColor(glass,'#375969',night),warm=twilightColor(glass,'#ffda91',night);
 box(wall,0,-h,span,h);box(ink,0,-7,span,7);
 for(let n=0;n<levels;n++){
  const floor=-step*n,top=floor-step;
  const garden=tower&&n>1&&spec.slotMasks?.[n]===0;
  box(n%2?'#8a60291a':'#fff5d516',0,top,span,step);
  box(garden?shade:light,0,top,span,garden?9:4);box('#77573144',0,top+4,span,2);
  const awning=shop&&!n;
  if(tower||use==='office')box('#32576047',8,top+9,span-16,step-19);
  for(let j=0;j<windows;j++){
   const centre=(j+.5)*pitch;
   const width=Math.min(48,pitch*(tower||awning ? .8 : .6)),left=centre-width/2;
   if(!n&&entrance&&Math.abs(centre-m)<opening/2+width/2+5)continue;
   const belowSign=!n&&sign&&left+width>start-3&&left<start+plate+3;
   const a=belowSign?-34:top+(awning?19:11),b=floor-(awning?8:13);
   box('#6a462f5a',left+2,a+3,width,b-a);box(trim,left-2,a-2,width+4,b-a+4);
   box('#305256',left,a,width,b-a);
   box((key+j*3+n*7)%5<2?warm:day,left+2,a+2,width-4,b-a-4);
   face(c,'#e6fff151',[[left+2,b-9],[left+width*.58,a+2],[left+width*.83,a+2],[left+5,b-2],[left+2,b-2]]);
   box(trim,centre-1,a+1,2,b-a-2);box(trim,left+2,a+7,width-4,1.5);
   box(shade,left-3,b+1,width+6,2.5);
   if(home&&(garden||(key+n+j)%4===1)){
    box(ink,left-1,b+3,width+2,5);
    for(let f=0;f<5;f++)box(f%2?'#63965b':'#89aa52',left+f*width/5,b-1-f%2*3,width/5+1,5+f%2*3)
   }
  }
  if(awning)for(let i=0;i<span-8;i+=11)box(i%2?trim:main,4+i,top+8,Math.min(11,span-4-i),10)
 }
 for(const x of [0,span-6]){box(shade,x,-h,6,h);box(light,x+1,-h,2,h)}
 box('#442d2644',0,-h,span,6);
 if(side===1||side===2)box('#41332222',0,-h,span,h);
 if(entrance){
  const left=m-opening/2;
  box(ink,left-4,-45,opening+8,45);
  box(trim,left-2,-43,opening+4,43);
  box(shade,left,-42,opening,42);
  for(const x of [left+2,m+1]){
   box(warm,x,-39,opening/2-3,29);
   box('#e6fff18c',x+2,-37,2,21)
  }
  box('#f7c857',m-4,-18,2,6);box('#f7c857',m+2,-18,2,6);
  box('#78513a',left-5,-3,opening+10,3);box(trim,left-5,-3,opening+10,1);
 }
 if(!sign||front<0)return;
 const width=plate,left=start;
 box('#44362345',left+2,-53,width,17);box(ink,left,-55,width,16);box(light,left,-40,width,2);
 c.fillStyle=trim;c.textAlign='center';c.textBaseline='middle';
 c.font='bold 12px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';
 c.fillText(text,left+width/2,-47,width-8);
 if(use==='healthcare'){
  box(trim,left-21,-55,18,18);box('#c74d42',left-14,-53,4,14);box('#c74d42',left-19,-48,14,4)
 }
}
export function measuredBuilding(c,lot,a,night,hits){
 const m=lot.measured,{spec,rect:[,,w,d]}=m,front=facadeSides.indexOf(m.facing);
 const key=parcelSeed(m.id),colors=spec.kind==='housing'?skin.residential[key%4]:skin[spec.use]??skin.civic;
 const h=facadeHeight(lot);
 const pt=(x,y,z=0)=>{const [u,v]=rotate(x-w/2,y-d,a);return [u,v*groundPitch-z]};
 const corners=[[0,d],[w,d],[w,0],[0,0]];
 const base=corners.map(q=>pt(...q)),cap=corners.map(q=>pt(...q,h));
 const shadow=corners.map(([x,y])=>pt(x+19,y+10));
 face(c,'#53372135',[base[3],base[0],shadow[0],shadow[1],shadow[2],base[2]]);
 const visible=base.map(([x],i)=>(base[(i+1)%4][0]-x)/(i%2?d:w));
 const sign=visible[front]>.49?front:visible.indexOf(Math.max(...visible));
 const paint=(k,points)=>{face(c,k,points);hits.push({id:m.id,points})};
 for(let i=0;i<4;i++){
  if(visible[i]<.001)continue;
  const j=(i+1)%4,[x,y]=base[i],[u,v]=base[j],span=i%2?d:w;
  paint(colors[0],[base[i],base[j],cap[j],cap[i]]);
  c.save();c.transform((u-x)/span,(v-y)/span,0,1,x,y);
  measuredWall(c,m,span,h,i,front,i===sign,colors,key,night);
  c.restore()
 }
 paint(colors[1],cap);
 c.save();c.translate(...cap[3]);c.scale(1,groundPitch);c.rotate(a);
 if(drawAirRoof(c,m)){c.restore();return}
 if(d>w)c.transform(0,1,-1,0,w,0);
 measuredRoof(c,m,Math.max(w,d),Math.min(w,d),colors,key);
 c.restore()
}

export function streetscape({treeStamp,frontStamp,trees,original,fade=()=>true}){
 const stamps=new Map(),originalAtlas=typeof original==='function'?original:()=>original;
 function building(c,lot,X,Y,a,night,hits){
  const {w,plotId:id,tower}=lot,bus=id==='bus',h=lot.h;
  const palette=colors[lot.use==='healthcare'?1:wrap(lot.variant||0)%4];
  const [tone,shade,stone,ink,glaze]=tower?finishes[tower.variant]:[];
  const [wall,roof,accent,dark,glass]=tower?[tower.style===2?ink:tone,ink,stone,shade,glaze]:palette;
  const d=footprint(lot),front=lot.serviceWall??0;
  const L=-w/2,R=w/2;
  const pt=(i,j,z=0)=>{const [u,v]=rotate(i,j,a);return [u,v*groundPitch-z]};
  const corners=[[L,0],[R,0],[R,-d],[L,-d]],base=corners.map(p=>pt(...p)),cap=corners.map(p=>pt(...p,h));
  const shape=(k,p)=>{
   face(c,k,p);hits.push({id,points:p.map(([u,v])=>[u+X,v+Y])})
  };
  c.save();c.translate(X,Y);
  if(!lot.upper){
   const cast=lot.tower?50:23;
   const offset=corners.map(([x,y])=>pt(x+cast,y+cast*.46));
   face(c,'#55362135',[base[3],offset[3],offset[2],offset[1],offset[0],base[0]])
  }
  if(bus){
   for(const x of [-35,35]){
    const [u,v]=pt(x,-10);
    rect(c,'#42534a',u-3,v-64,6,64);rect(c,'#d3bc85',u-2,v-60,2,59)
   }
   shape('#905435',[pt(-36,0,17),pt(36,0,17),pt(36,-23,17),pt(-36,-23,17)]);
   shape('#29675b',cap);
   const [u,v]=pt(0,-10,56);
   rect(c,'#ffe096',u-37,v-11,74,21);c.fillStyle='#164438';c.textAlign='center';
   c.font='bold 13px system-ui';c.fillText('银杏路站',u,v+5);
   hits.push({id,points:[[u-38,v-12],[u+38,v-12],[u+38,v+53],[u-38,v+53]].map(([x,y])=>[x+X,y+Y])});
   c.restore();return
  }
  for(let i=0;i<4;i++){
   const j=(i+1)%4,[x,y]=base[i],[u,v]=base[j];
   if(u-x<.001)continue;
   const span=i%2?d:w;
   shape(wall,[base[i],base[j],cap[j],cap[i]]);
   c.save();c.transform((u-x)/span,(v-y)/span,0,1,x,y);
   if(!i&&lot.original){
    // Crop the original painted front at its unchanged coordinates and
    // retain its original longitudinal door/name placement on the wall.
    const art=lot.atlasFront??lot,left=art.u-art.w/2;
    c.drawImage(originalAtlas(),2*left,2*(art.v-h),art.w*2,h*2,left-lot.u-L,-h,art.w,h);
   }
   else if(i===front&&!tower&&!(i%2)){
    c.drawImage(frontStamp(lot),0,-h,w,h)
   }else{
    side(c,span,h,lot,[wall,roof,accent,dark,glass],i===2&&lot.serviceWall==null,night);
    if(lot.serviceWall!=null){
     if(i===front)serviceEntrance(c,span,lot,roof,accent,night);
     else if(!(i%2))serviceDirection(c,span,lot)
    }
    if(!i&&tower&&!lot.upper){
     rect(c,roof,0,-h,w,h);rect(c,'#8ecac1',w/2-21,-34,42,34);
     rect(c,'#ffe8b6',w/2-1,-34,2,34);
     c.fillStyle='#fff4ce';c.textAlign='center';c.font='bold 13px sans-serif';
     c.fillText(lot.name,w/2,-47,w-12)
    }
   }
   // Recess windows and trace each corner, eave and foundation on its own wall.
   rect(c,'#54341a33',0,-h,span,6);
   rect(c,'#502e2744',0,-h,4,h);rect(c,'#fff7c55e',span-5,-h,4,h);
   rect(c,'#633d2a66',0,-5,span,5);
   if(i&&i!==front&&!tower&&span>75){
    rect(c,'#fff1c5b0',9,-h,3,h-3);rect(c,'#936840',12,-h,2,h-4);
    rect(c,'#704b36',span-15,-h,4,h-3);rect(c,'#f3e4bc',span-13,-h,2,h-6);
    const box=span*.52;
    rect(c,'#744a34',box-22,-10,44,11);rect(c,'#c97d43',box-21,-10,42,6);
    for(let k=0;k<9;k++){
     rect(c,k%2?'#487449':'#7c9b3e',box-20+k*4.5,-16-k%3,6,7);
     if(k%3!==1)rect(c,k%2?'#ffd166':'#e0653b',box-19+k*4.5,-18-k%3,4,4)
    }
    if(id==='shop'||lot.use==='retail'){
     for(let k=0;k<12;k++)rect(c,k%2?'#ffd598':'#bf573b',span*.15+k*span*.7/12,-h+8,span*.7/12+.5,10)
    }
   }
   c.restore()
  }
  shape(tower?'#e4d4ad':roof,cap);
  if(!tower&&!bus){
   const ridge=[pt(L+12,-d/2,h+38),pt(R-12,-d/2,h+38)];
   const panels=[[cap[0],cap[1],ridge[1],ridge[0]],[cap[1],cap[2],ridge[1]],
    [cap[2],cap[3],ridge[0],ridge[1]],[cap[3],cap[0],ridge[0]]];
   const slope=[Math.cos(a),Math.sin(a),-Math.cos(a),-Math.sin(a)];
   for(const i of [0,1,2,3].sort((i,j)=>slope[i]-slope[j])){
    shape(i%2?dark:i?roof:accent,panels[i]);
    if(!(i%2)){
     for(let n=1;n<8;n++){
      const dy=(i?-d:0)+(i?1:-1)*n*d/16;
      const s=pt(L+n*1.5,dy,h+38*n/8),e=pt(R-n*1.5,dy,h+38*n/8);
      c.beginPath();c.moveTo(...s);c.lineTo(...e);c.strokeStyle='#fff4d545';c.lineWidth=1.5;c.stroke()
     }
    }
   }
   const edge=(p,q,k,w)=>{
    c.beginPath();c.moveTo(...p);c.lineTo(...q);c.strokeStyle=k;c.lineWidth=w;c.lineCap='round';c.stroke()
   };
   for(let i=0;i<4;i++)if(slope[i]>0){
    edge(cap[i],cap[(i+1)%4],'#66402e',5);edge(cap[i],cap[(i+1)%4],accent,2)
   }
   edge(ridge[0],ridge[1],roof,6);edge(ridge[0],ridge[1],'#ffd99e99',2);
   // The original atlas extends above the eaves. Project its gables on
   // the front plane after the hip roof, without baking the sky into it.
   if(lot.original&&Math.cos(a)>.001){
    const [x,y]=base[0],[u,v]=base[1];
    c.save();c.transform((u-x)/w,(v-y)/w,0,1,x,y);
    function detail(l,t,r,b,outline){
     c.save();c.beginPath();
     const artworkY=lot.atlasFront?.v??lot.v;
     for(const [i,j] of outline)c.lineTo(i-lot.u-L,j-artworkY);
     c.closePath();c.clip();
     c.drawImage(originalAtlas(),2*l,2*t,2*(r-l),2*(b-t),l-lot.u-L,t-artworkY,r-l,b-t);
     c.restore()
    }
    if(id==='school')detail(132,232,248,280,[[132,280],[190,232],[248,280]]);
    if(id==='bank')detail(499,291,781,346,[[499,346],[640,291],[781,346]]);
    if(id==='shop')detail(554,53,726,91,[[554,53],[726,53],[726,91],[554,91]]);
    c.restore()
   }
   if(id==='home'||(!lot.original&&lot.id%3===1)){
    const x=w*.28;
    const points=[[x-10,-d/2+10],[x+10,-d/2+10],[x+10,-d/2-10],[x-10,-d/2-10]];
    const top=points.map(p=>pt(...p,h+65));
    for(let k=0;k<4;k++){
     const j=(k+1)%4;
     if(top[k][0]>=top[j][0])continue;
     shape(k%2?'#874331':'#ba633e',[top[k],top[j],pt(...points[j],h+32),pt(...points[k],h+32)]);
     edge(top[k],top[j],'#76382c',5)
    }
    shape('#cb8054',top);
    shape('#563831',points.map(([u,v])=>pt(x+(u-x)*.6,-d/2+(v+d/2)*.6,h+65)))
   }
  }else if(tower&&lot.crown){
   for(const x of [-w*.42,w*.06]){
    const q=[[x,-28],[x+w*.32,-28],[x+w*.32,-d+10],[x,-d+10]];
    const top=q.map(p=>pt(...p,h+14));
    for(let i=0;i<4;i++){
     const j=(i+1)%4;
     if(top[i][0]<top[j][0])shape(dark,[top[i],top[j],pt(...q[j],h),pt(...q[i],h)])
    }
    shape('#fff3d6',top)
   }
  }
  c.restore()
 }
 // Cache by parcel, light and bearing. Limit raster memory while travelling.
 const projections=new Map(),bounds=new Map();
 // Keep the exact cropped footprint after a raster is evicted. A distant
 // tower's ground parcel can be outside the viewport while its roof is in it.
 // Test the full painted rectangle (including shadows) in camera space.
 let screen;
 let cutout,cutoutSource,cutoutKey;
 let pixels=0;
 // These canvases are owned by this renderer, not the caller's atlas,
 // shared tree stamps, frontStamp provider, or destination canvas. Canvas2D
 // drawImage has already consumed the source before we release its backing.
 const release=image=>{if(image){if(typeof image.close==='function')image.close();else{image.width=0;image.height=0}}};
 // A fixed parcel crop is immutable. Give the compositor a pixel snapshot
 // rather than a mutable Canvas source on every frame. Bound transient
 // duplicate backing to two conversions; unsupported/failed browsers keep
 // the original Canvas. Geometry, visibility masks and hit faces do not change.
 let bitmapTransfers=0;
 function promote(entry){
  if(entry.bitmapState||bitmapTransfers>=2||typeof globalThis.createImageBitmap!=='function')return;
  const source=entry.b,w=source.width,h=source.height;
  if(!w||!h)return;
  entry.bitmapState='pending';bitmapTransfers++;
  let promise;
  try{promise=globalThis.createImageBitmap(source)}catch{entry.bitmapState='unsupported';bitmapTransfers--;return}
  Promise.resolve(promise).then(image=>{
   if(!image||image.width!==w||image.height!==h||entry.evicted||entry.b!==source){
    release(image);entry.bitmapState='unsupported';return
   }
   entry.b=image;entry.bitmapState='ready';release(source)
  },()=>{entry.bitmapState='unsupported'}).finally(()=>{bitmapTransfers--});
 }
 function evict(entry){
  entry.evicted=true;
  // The last feathered mask otherwise retains an old source outside the
  // projection LRU budget, even after walking far away without fading.
  if(cutoutSource===entry){
   cutoutSource=null;cutoutKey=null;release(cutout);cutout=null
  }
  release(entry.b)
 }
 function keep(key,b,out,left,top,scale){
  const size=b.width*b.height;
  while(pixels+size>20000000&&projections.size){
   const [id,v]=projections.entries().next().value;
   projections.delete(id);pixels-=v.size;evict(v)
  }
  const entry={b,out,left,top,size,scale,width:b.width/scale,height:b.height/scale};
  pixels+=size;
  if(bounds.size>=1024)bounds.delete(bounds.keys().next().value);
  bounds.set(key,{left,top,width:entry.width,height:entry.height});
  projections.set(key,entry);return entry
 }
 function bake(lot,a,night,i,j){
  const measured=lot.measured;
  const key=[lot.plotId,a,night,lot.name,lot.site,lot.closed,lot.h,lot.w,lot.levels,lot.footprint,lot.variant,lot.use,lot.tower?.floors,lot.serviceWall,
   measured?.facing,measured?.spec.type,measured?.spec.label,measured?.spec.slotMasks,measured?.threshold].join('|');
  const box=bounds.get(key);
  if(box&&rectBeyond(box,i,j,screen))return;
  let entry=projections.get(key);
  if(entry){projections.delete(key);projections.set(key,entry);return entry}
  const alloc=facadeAllocation(lot,a);
  lot=alloc.lot;
  const {tower}=lot;
  // The cropped image and its cast shadow cannot extend outside this
  // allocation. Never cull from the door point alone: a tower roof can
  // enter the viewport while its ground parcel stays below the screen.
  if(!box&&rectBeyond(alloc.box,i,j,screen))return;
  const b=document.createElement('canvas'),g=b.getContext('2d'),out=[];
  const {left,top,scale}=alloc;
  b.width=alloc.width;b.height=alloc.height;
  g.scale(scale,scale);g.translate(left,top);
  if(measured){
   measuredBuilding(g,lot,a,night,out);
   return keep(key,b,out,left,top,scale)
  }
  if(!tower)building(g,lot,0,0,a,night,out);
  else{
   const {floors,style,variant}=tower;
   const story=storeyHeight(lot);
   const body=(w,h,depth,base,n,inset,last)=>{
    const [dx,dy]=rotate(0,-inset,a);
    building(g,{...lot,w,h,depth,upper:base>0,crown:last,tower:{...tower,floors:n}},dx,dy*groundPitch-base,a,night,out)
   };
   const depth=lot.footprint??122;
   body(lot.w,story*2,depth,0,2,0,false);
   const tiers=style===1?3:style===3?Math.ceil(floors/9):1;
   let remaining=floors-2,base=story*2;
   for(let j=0;j<tiers;j++){
    const n=Math.ceil(remaining/(tiers-j)),height=n*story;
    const w=upperWidth(lot)-j*9;
    body(w,height,depth-10-j*4,base,n,5+2*j,j===tiers-1);
    remaining-=n;base+=height
   }
  }
  // Crop unused padding once, including the cast shadow on either side.
  // Keep world-space hit polygons and the mask centre in original units.
  const vertices=out.flatMap(o=>o.points);
  const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]);
  const minX=Math.max(0,Math.floor((left+Math.min(...xs)-65)*scale));
  const maxX=Math.min(b.width,Math.ceil((left+Math.max(...xs)+65)*scale));
  const minY=Math.max(0,Math.floor((top+Math.min(...ys)-40)*scale));
  const maxY=Math.min(b.height,Math.ceil((top+Math.max(...ys)+65)*scale));
  const crop=document.createElement('canvas');
  crop.width=maxX-minX;crop.height=maxY-minY;
  crop.getContext('2d').drawImage(b,-minX,-minY);
  // Only the crop survives. Dispose the uncropped temporary raster now
  // instead of leaving its large pixel backing to eventual collection.
  release(b);
  return keep(key,crop,out,left-minX/scale,top-minY/scale,scale)
 }
 function stamp(c,l,i,j,a,night,hits,focus){
  const q=bake(l,a,night,i,j);
  // Apply the exact crop on a cold bake too. Otherwise the first and
  // later frames disagree about entirely offscreen raster faces.
  if(!q||rectBeyond(q,i,j,screen))return;
  const shapes=q.out.map(({id,points})=>({id,points:points.map(([x,y])=>[x+i,y+j])}));
  hits.push(...shapes);
  let image=q.b;
  const holes=focus.filter(([x,y,,,wide])=>x-i>=-q.left-76&&x-i<=q.width-q.left+76&&y-j>=-q.top-114&&y-j<=q.height-q.top+114&&
   (hitFace(shapes,x,y-34)||hitFace(shapes,x,y-2)||hitFace(shapes,x,y-78)||
   wide&&(hitFace(shapes,x-66,y-50)||hitFace(shapes,x+66,y-50))));
  if(holes.length){
   // Repainting a source canvas after a draw forces Chromium to flush
   // pending commands. A stationary camera needs the same cutout each frame.
   const mask=cutout??=document.createElement('canvas');
   const span=screen.right-screen.left;
   // Keep the opposite plinth and sign legible on a single-storey home.
   const measuredRadius=l.measured&&q.width-2*parcelPadding>span*.62
    ?Math.max(125,Math.min(238,span*.7,(q.height-2*parcelPadding)*.73)):114;
   const key=[i,j,measuredRadius,...holes.flat()].join(',');
   if(cutoutSource!==q||cutoutKey!==key){
    cutoutSource=q;cutoutKey=key;
    // A wide low roof followed by a tall narrow one must not leave a
    // mask as large as the Cartesian product of their maximal dimensions.
    if(l.measured&&Math.max(mask.width,q.b.width)*Math.max(mask.height,q.b.height)>1048576){
     if(mask.width>q.b.width)mask.width=q.b.width;
     if(mask.height>q.b.height)mask.height=q.b.height
    }
    if(mask.width<q.b.width||mask.height<q.b.height){mask.width=Math.max(mask.width,q.b.width);mask.height=Math.max(mask.height,q.b.height)}
    const g=mask.getContext('2d');
    g.clearRect(0,0,q.b.width,q.b.height);g.drawImage(q.b,0,0);
    g.save();g.scale(q.scale,q.scale);g.globalCompositeOperation='destination-out';
    for(const [x,y,,,wide] of holes){
     const u=q.left-i+x,v=q.top-j-16+y;
     // A pedestrian occupies about 32 units. Leave nearby storeys intact.
     const r=wide?220:!x&&!y?measuredRadius:114;
     const shade=g.createRadialGradient(u,v,wide?50:36,u,v,r);
     shade.addColorStop(0,'rgba(0,0,0,.98)');shade.addColorStop(.45,'rgba(0,0,0,.87)');shade.addColorStop(1,'rgba(0,0,0,0)');
     rect(g,shade,u-r,v-r,r*2,r*2)
    }
    g.restore();
   }
   image=mask
  }
  c.drawImage(image,0,0,q.b.width,q.b.height,i-q.left,j-q.top,q.width,q.height);
  const scars=l.measured&&c.fieldDamage?.get(l.measured.id);
  if(scars?.length)drawWallDamage(c,l.measured,i,j,a,scars);
  promote(q)
 }
 return function draw(c,blocks,cam,x,y,night,w,h,actors,t,railLayer=null){
  night=orbitLightMix(night);
  const {a,scale}=cam,hits=[],items=[],W=Math.max(cam.sx,w-cam.sx)/scale,H=Math.max(cam.sy,h-cam.sy)/scale;
  // The image bounds already include roof, facade, stroke and shadow.
  // Keep a two-unit guard for subpixel sampling, without a second offscreen band.
  screen=viewportScreen(cam,w,h,0);
  const enabled=fade(),playerFocus=[0,0,0,0,false],focus=railLayer||!enabled?[]:[playerFocus],behind=[];
  // Vehicle views widen only their own explicitly supplied points. A
  // car or rescue elsewhere must not widen a walking person's aperture
  // or let a foreground person's building lose its facade behind them.
  if(enabled)for(const actor of actors)if(actor.focus||actor.pedestrians){
   if(actor.focus?.length&&actor.x===x&&actor.y===y)playerFocus[4]=true;
   for(const [points,wide] of [[actor.focus||[],true],[actor.pedestrians||[],false]])for(const [u,v] of points){
    const [dx,dy]=rotate(u-x,v-y,a);
    focus.push([dx,dy*groundPitch,u-x,v-y,wide])
   }
  }
  const ordinaryFocus=focus.filter(p=>!p[4]),hasWide=ordinaryFocus.length!==focus.length;
  function add(u,v,r,t,draw,depth=0,foot={}){
   const [i,raw]=rotate(u-x,v-y,a),j=raw*groundPitch;
   if(Math.abs(i)>=W+r||j<=-H-r||j>=H+t)return;
   let group=items;
   if(railLayer&&!foot.long){
    const p=railLayer.alignment.project(u,v-(foot.inset||0));
    // An elevated deck projects over the far verge. Paint the distant
    // bank first so tree crowns and bus signs cannot sit on the rails.
    if(behindTrack(p,a))group=behind
   }
   group.push({i,j,draw,depth:j+depth,u,v:v-(foot.inset||0),rx:foot.rx||8,ry:foot.ry||6,long:foot.long,facade:foot.facade})
  }
  // The door belongs to only one base tile. A long facade or a tower's
  // roof can still intersect the viewport when that tile is out of view.
  const surveyed=new Set();
  function measuredLots(b){
   const lots=[];
   for(const block of b.rebuild.blocks)for(const q of block.lots){
    if(surveyed.has(q.id))continue;
    surveyed.add(q.id);
    const [left,top,w,h]=q.rect;
    lots.push({plotId:q.id,name:q.name,measured:q,use:q.spec.use,levels:q.spec.levels,
     u:left+w/2-b.x,v:top+h-b.y,w,h,footprint:h})
   }
   return lots
  }
  for(const b of blocks){
   for(const l of b.rebuild?.blocks?.length?measuredLots(b):b.key?b.lots:homes){
    if(b.key&&!l.use)continue;
    if(b.center&&l===b.lots[0]){
     add(b.x+l.u,b.y+l.v,190,300,(i,j)=>{
      if(spriteBeyond(i,j,190,300,380,320,screen))return;
      landmark(c,l,b.zone,a,i,j,t,hits,enabled)
     });
     continue
    }
    const inset=footprint(l)/2;
    const dx=b.x+l.u-x,dy=b.y+l.v-inset-y;
    // Keep a wall behind each pedestrian opaque, even if their hat
    // overlaps it. Existing vehicle/rescue points retain their broad view,
    // but can no longer grant that exception to unrelated pedestrians.
    const ordinaryReveal=facadeFocus(l,dx,dy,a,ordinaryFocus);
    let reveal=ordinaryReveal;
    if(hasWide){
     const admitted=new Set(ordinaryReveal);
     reveal=focus.filter(p=>p[4]||admitted.has(p))
    }
    const reach=Math.hypot(l.w/2,2*inset)+52;
    const height=l.measured?facadeHeight(l)+reach*groundPitch:l.tower?towerExtent(l):facadeHeight(l)+380;
    add(b.x+l.u,b.y+l.v,reach,height,(i,j)=>stamp(c,l.measured?l:serviceElevation(b,l),i,j,a,night,hits,reveal),
     -Math.cos(a)*inset*groundPitch,{inset,rx:l.w/2,ry:inset,facade:true})
   }
   // Furniture is upright in screen space. Anchor each piece to the
   // physical kerb instead of baking it into the foreshortened ground.
   if(b.key&&!b.avenue){
    const stop=b.stops['stop'+b.key];
    if(stop&&!b.omitted?.pole)add(stop[0],stop[1]-20,40,75,(i,j)=>{
     if(spriteBeyond(i,j,26,68,52,68,screen))return;
     rect(c,'#254840',i-3,j-66,6,66);
     rect(c,'#24463f',i-26,j-68,52,27);
     rect(c,'#f8d581',i-24,j-66,48,23);
     c.font='bold 14px system-ui';c.fillStyle='#234a42';c.textAlign='center';
     c.fillText(b.wilderness?'歇脚':'公交',i,j-49)
    });
    if(!b.lake){
     const spine=b.network?.spine,bench=streetBench(b);
     if(bench)add(b.x+bench.u,b.y+bench.v,34,25,(i,j)=>{
      if(spriteBeyond(i,j,30,19,60,19,screen))return;
      for(const x of [-24,20])rect(c,'#533c28',i+x,j-14,4,14);
      rect(c,'#9c522c',i-30,j-19,60,11);rect(c,'#efaa50',i-30,j-9,60,5)
     });
     if(!b.streetLights&&!b.omitted?.lamp)add(b.x+(spine?587:526),b.y+b.dy+188,20,86,(i,j)=>{
      if(spriteBeyond(i,j,10,75,21,76,screen))return;
      rect(c,'#26463e',i-2,j-65,5,65);rect(c,'#254840',i-7,j-5,14,6);
      rect(c,'#28433f',i-10,j-75,21,20);rect(c,twilightColor('#ffe7a9','#ffda74',night),i-7,j-72,15,14)
     })
    }
   }
   const plants=b.key?b.trees.slice():trees;
   if(b.center&&b.zone==='forest'&&!b.roadPlantedScenery)for(const l of b.lots)for(let k=0;k<6;k++)
    plants.push([l.u-134+k*51,l.v-158-k%2*56,b.area==='红枫谷'?2:k%2]);
   for(const [u,v,p] of plants){
    add(b.x+u,b.y+v,45,102,(i,j)=>{
     if(spriteBeyond(i,j,44,100,88,111,screen))return;
     const key=p+'-'+b.climate;
     if(!stamps.has(key))stamps.set(key,treeStamp(p,b.climate));
     c.drawImage(stamps.get(key),i-44,j-100,88,111)
    })
   }
  }
  for(const actor of actors)add(actor.x,actor.y,actor.range||270,actor.range||120,()=>{
   c.save();c.scale(1,groundPitch);c.rotate(a);c.translate(-x,-y);actor.draw();c.restore()
  },0,actor);
  c.save();c.translate(x,y);stand(c);
  if(railLayer){
   for(const obj of orderScene(behind,a))obj.draw(obj.i,obj.j);
   c.restore();railLayer.draw();
   c.save();c.translate(x,y);stand(c)
  }
  for(const obj of orderScene(items,a))obj.draw(obj.i,obj.j);
  c.restore();return hits
 }
}

// Rotationally symmetric landmarks keep their silhouette. Windows,
// access points, blade hub and observation tube orbit their own centre.
function landmark(c,lot,zone,a,i,j,t,hits,enabled){
 const w=zone==='coast'?54:zone==='field'?82:98;
 const red='#b95436',gold='#ffd766',ink='#28564c',cream='#fff1c9',wood='#875639';
 const oval=(x,y,rx,ry,k)=>{
  c.fillStyle=k;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
 };
 const bar=(x,y,u,v,k,width)=>{
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=k;c.stroke()
 };
 const band=(r,s,h,v,k)=>{
  face(c,k,[[-r,-h],[-s,-v],[s,-v],[r,-h]]);
  oval(0,-h,r,Math.max(2,r*.14),k);
  face(c,'#67392525',[[r*.6,-h],[s*.6,-v],[s,-v],[r,-h]]);
  oval(0,-v,s,Math.max(2,s*.14),k)
 };
 const heading=Math.cos(a),offset=Math.sin(a);
 c.save();c.translate(i,j);
 if(enabled&&Math.abs(i)<w&&j>=0&&j<260)c.globalAlpha=.53;
 hits.push({id:lot.plotId,points:[[i-w,j],[i-w,j-190],[i,j-266],[i+w,j-190],[i+w,j]]});
 oval(12,5,w+12,16,'#55361d4d');
 function rotor(){
  c.save();c.translate(-58*offset,-174+heading*12);c.scale(Math.max(.09,Math.abs(heading)),1);
  c.rotate(t/3200*Math.sign(heading));
  for(let n=0;n<4;n++){
   c.rotate(Math.PI/2);rect(c,wood,-3,-109,6,110);rect(c,cream,3,-106,22,74);
   for(let k=0;k<6;k++)rect(c,'#b07742',3,-104+k*13,22,2)
  }
  oval(0,0,12,12,wood);oval(-1,-1,7,7,gold);c.restore()
 }
 if(zone==='field'&&heading<0)rotor();
 if(zone==='coast'){
  for(let z=0;z<5;z++)band(54-z*5,49-z*5,z*40,z*40+40,z%2?red:cream);
  band(52,52,194,203,ink);band(38,38,203,246,gold);
  for(let k=0;k<10;k++){
   const q=a+k*Math.PI/5;
   if(Math.cos(q)>0)rect(c,wood,36*Math.sin(q)-2,-244,4,42)
  }
  band(52,2,246,278,red);oval(0,-278,5,5,gold);
  for(const d of [-1,1])for(let n=0;n<3;n++)oval(d*(60+n*11),-7*n,14,10,['#ab9b77','#c4b482','#a89474'][n])
 }else if(zone==='field'){
  band(82,49,0,179,'#ffda94');
  for(let k=1;k<12;k++)bar(-81+k*2.7,-k*14,81-k*2.7,-k*14,'#c28d5659',2);
  band(68,2,176,236,red);band(69,69,170,177,wood)
 }else if(zone==='urban'){
  oval(0,-138,97,103,ink);oval(0,-141,92,96,'#83b7ae');
  for(let k=0;k<9;k++){
   const q=a+Math.PI*k/4.5;
   if(Math.cos(q)>0)bar(42*Math.sin(q),-222,92*Math.sin(q),-138,ink,4)
  }
  const dx=103*heading,dy=offset*38-48;
  bar(0,-198,dx,-198+dy,ink,27);bar(0,-198,dx,-198+dy,gold,17);
  oval(dx,-198+dy,8+10*Math.abs(offset),17,ink);band(102,102,0,139,cream);band(105,105,137,146,ink)
 }else{
  for(let k=0;k<4;k++){
   const q=a+Math.PI*k/2+.785;
   bar(86*Math.cos(q),18*Math.sin(q),60*Math.cos(q),-163,wood,13)
  }
  band(64,64,0,99,'#eaa26b');band(95,95,147,224,'#efb774');
  band(100,100,143,153,wood);band(103,7,221,269,ink)
 }
 for(let k=0;k<8;k++){
  const q=a+k*Math.PI/4,cos=Math.cos(q);
  if(cos<.06)continue;
  const x=(zone==='forest'?62:w-6)*-Math.sin(q),span=cos*28;
  const y=cos*8,top=k?-54:-49;
  rect(c,ink,x-span/2,y+top,span,k?31:50);
  rect(c,'#a1d5c6',x-span*.4,y+top+3,span*.8,23);
  rect(c,cream,x,y+top+3,1,23);
  if(zone==='forest'){rect(c,ink,x*1.38-span/2,-202,span,37);rect(c,'#9acbc4',x*1.38-span*.4,-198,span*.8,28)}
 }
 if(heading>.12){
  c.save();c.translate(-offset*w*.64,-68);c.scale(heading,1);
  rect(c,ink,-62,-14,124,28);c.fillStyle=cream;c.font='bold 16px system-ui';c.textAlign='center';
  c.fillText(lot.name,0,6,116);c.restore()
 }
 if(zone==='field'&&heading>=0)rotor();
 c.restore()
}
