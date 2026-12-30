import {g102JourneyNeighbor} from './city2d-rail-resume.js';
import {g102CabinAisle,g102CabinFloor,g102CabinWindows,g102Racks,g102RestMarker,g102Rows,isG102CabinLeg} from './city2d-g102-cabin.js';
import {hasOrdinaryRail} from './city2d-hubs.js';
import {terminalAccessCounter} from './city2d-geometry.js';
import {jet as drawJet,helicopter} from './city2d-jet.js';
import {covered as localCuts} from './city2d-rail-cover.js';
import {covered as nationalCuts} from './city2d-national-cover.js';
import {national as wide} from './city2d-grid.js';
const covered=wide?nationalCuts:localCuts;
import {runningPoint,trackSpacing} from './city2d-alignment.js';
import {pixelsPerKm} from './city2d-grid.js';
import {upright,screenLift,groundPitch,heightFactor} from './city2d-projection.js';

const ink='#204944',cream='#fff1cb',sun='#e6a344',teal='#287574';
function box(c,x,y,w,h,fill,r=0){
 c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function poly(c,color,...pts){
 c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
 c.closePath();c.fillStyle=color;c.fill()
}
function label(c,x,y,value,size=14,color=cream){
 c.font='bold '+size+'px sans-serif';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(value,x,y)
}
// The seated figures use the same upright helper; keep seat and rack text
// readable when their real fixture footprint turns with the flat room.
function cabinLabel(c,x,y,value,size,color){
 if(!c.flatOrbit||!c.orbit){label(c,x,y,value,size,color);return}
 c.save();c.translate(x,y);upright(c);label(c,0,0,value,size,color);c.restore()
}
function dot(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function sky(c,t){
 const g=c.createLinearGradient(0,0,0,128);
 g.addColorStop(0,'#75bbd3');g.addColorStop(1,'#fbe9c8');box(c,0,0,450,128,g);
 dot(c,367,38,20,'#fff1bd');
 for(let n=0;n<7;n++){
  const x=(n*95+610-t*.017%665)%665-95,y=14+n%3*15;
  box(c,x,y,56,9,'#fff9e4',6);dot(c,x+19,y,9,'#fff9e4');dot(c,x+34,y,6,'#fff9e4')
 }
 for(let i=0;i<16;i++){
  const x=i*36-t*.04%36;
  box(c,x,99-i%5*6,34,50,'#9cbcaf',3);
  box(c,x,99-i%5*6,10,50,'#819f99');
  box(c,x+14,105-i%5*6,14,4,'#eed7a5')
 }
}
function plane(c,x,y){
 c.save();c.translate(x,y);
 poly(c,'#7299ac',-58,-5,-110,-50,-88,-50,17,-6);
 poly(c,'#236560',-128,0,-153,-44,-130,-44,-89,-3);
 poly(c,sun,-143,-31,-118,-27,-111,-20,-141,-24);
 c.beginPath();c.moveTo(-151,-5);c.lineTo(89,-13);c.quadraticCurveTo(111,-14,127,1);
 c.bezierCurveTo(158,10,138,21,100,21);c.lineTo(-86,19);c.quadraticCurveTo(-128,15,-151,-5);c.fillStyle='#fffae8';c.fill();
 poly(c,'#b4cccf',-127,8,137,10,122,18,91,22,-84,19);
 poly(c,teal,-147,-4,109,7,134,9,128,12,-117,9);
 poly(c,ink,95,-10,108,-9,122,0,99,-2);
 for(let i=0;i<19;i++)box(c,-83+i*9,-5,5,7,'#356578',2);
 box(c,78,-7,9,15,'#d7dbcf',2);
 poly(c,'#6b91a4',-19,10,34,11,-61,53,-88,51);
 poly(c,'#e5eadf',-16,9,34,9,-63,48,-86,47);
 poly(c,teal,-86,47,-92,36,-83,39,-68,48);
 box(c,2,19,36,14,teal,7);box(c,27,19,10,14,ink,6);box(c,29,21,6,10,'#7ab2ac',4);
 c.restore()
}
function train(c,t){
 for(const y of [98,110])box(c,0,y,450,4,'#4f5954');
 for(let x=-270;x<230;x+=238){
  box(c,x,48,236,46,'#f7f2df',9);box(c,x,60,236,18,'#264957');
  for(let k=0;k<10;k++)box(c,x+6+k*23,63,19,12,'#83babb',3);
  box(c,x,81,236,7,teal);box(c,x,91,236,9,'#6c8885');
  box(c,x+10,97,200,5,'#354943');
 }
 c.beginPath();c.moveTo(203,48);c.lineTo(282,48);c.bezierCurveTo(346,48,350,72,412,84);
 c.quadraticCurveTo(443,101,386,103);c.lineTo(203,99);c.fillStyle='#fff9e9';c.fill();
 poly(c,'#244853',208,60,289,60,296,76,208,78);
 poly(c,'#285060',300,52,328,57,367,77,320,70);
 poly(c,'#a3d4d5',315,56,328,59,353,72,325,67);
 poly(c,teal,202,81,319,81,408,90,301,88,202,88);
 poly(c,'#6b8786',202,91,423,95,388,104,202,101);
 for(let i=0;i<3;i++)box(c,218+i*24,63,19,12,'#83babb',3);
 box(c,382,84,19,4,'#ffda73',2);
 for(let i=0;i<24;i++)box(c,i*20-t*.45%20,111,11,4,'#a78161');
 for(let i=0;i<7;i++)box(c,i*80-t*.74%80,120,55,3,'#eeddb3')
}
function aircraftScene(c,t,model,angle,altitude,bank=0,compact=true){
 if(model===3)drawJet(c,angle,bank,compact);
 else helicopter(c,t,model,angle,bank,compact)
}
export function distanceScene(canvas,t,mode,model,bearing=0,altitude=300){
 const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);
 sky(c,t);
 if(model!=null)aircraftScene(c,t,model,bearing*Math.PI/8,altitude);
 else if(mode==='航空')plane(c,221,60+Math.sin(t*.0015)*4);
 else{box(c,0,96,450,32,'#887864');train(c,t)}
}
// The board lives at the terminal's existing interchange point. Its
// destinations are the same room entries used when the player walks there.
export const terminalGuideSign=Object.freeze({x:181,y:409,box:Object.freeze([105,414,150,62])});
export const hasTerminalGuide=station=>['高铁','航空'].includes(station?.mode);
export function terminalWayfinding(station,room){
 if(!hasTerminalGuide(station)||!room)return [];
 const flight=station.mode==='航空',targets=[['service',flight?'登机口':'01 高铁检票口']];
 if(!flight&&hasOrdinaryRail(station.name))targets.push(['ordinaryRail','02 普铁检票口']);
 targets.push(['exit','出站口']);
 return targets.flatMap(([id,name])=>{
  const place=room[id];
  return Array.isArray(place)&&Number.isFinite(place[0])&&Number.isFinite(place[1])?[{id,name,point:[place[0],place[1]]}]:[]
 });
}
export function terminalAccessStatus(station,room,floor,canReach){
 if(floor!==1||!room?.['terminal-access']||typeof canReach!=='function')return null;
 const entries=terminalWayfinding(station,room).map(q=>({...q,reachable:canReach(q.point)}));
 if(!entries.length)return null;
 return {
  headline:(station.mode==='航空'?'航站楼 · 国内出发层':'铁路站 · 地面候车层')+'（1F）',
  entries,
  limit:'以上只核对本层站厅通道。电梯、无障碍卫生间、检票口以外的站台及车门通行条件未核实。'
 };
}
export function terminalHall(c,station,t,ownerWayfinding=false){
 const air=station.mode==='航空',accent=air?'#277884':'#336494';
 c.save();box(c,0,0,840,560,'#e8d5b3');
 for(let j=180;j<560;j+=32)for(let i=0;i<840;i+=42)box(c,i,j,41,31,(j+i)%4?'#f7e7c8':'#f0dfbe');
 c.save();c.beginPath();c.rect(0,49,840,130);c.clip();c.translate(0,49);c.scale(1.9,1.04);sky(c,t);
 if(air){
  box(c,0,99,450,40,'#849396');box(c,0,117,450,3,cream);
  plane(c,(t*.014)%810-180,69)
 }else{
  box(c,0,96,450,32,'#87725d');
  c.translate(Math.sin(t*.0003)*65,0);train(c,t)
 }
 c.restore();
 for(let i=0;i<9;i++){box(c,i*105,46,7,137,ink);box(c,i*105,46,2,137,'#86a597')}
 box(c,0,0,840,52,ink);box(c,0,47,840,5,sun);
 label(c,420,24,station.name+'  ·  '+(air?'国内出发':hasOrdinaryRail(station.name)?'铁路客运':'高速铁路'),23);
 if(hasOrdinaryRail(station.name)){box(c,367,273,106,21,'#38674b',4);label(c,420,283,'02 普铁',14)}
 for(const x of [70,469]){
  box(c,x+5,317,301,30,'#795a3844',8);
  for(let n=0;n<7;n++){
   const u=x+n*43;
   box(c,u+6,321,6,20,ink);box(c,u+28,321,6,20,ink);
   box(c,u,298,39,34,'#9b673e',5);box(c,u,294,39,30,'#dfa668',5);
   box(c,u,290,39,15,'#c48048',4);box(c,u,290,39,3,'#f5c892',2)
  }
 }
 if(ownerWayfinding&&hasTerminalGuide(station)){
  const [x,y,w,h]=terminalAccessCounter.box;
  box(c,x,y,w,h,ink,5);box(c,x+2,y+2,w-4,h-11,accent,5);
  label(c,x+w/2,y+15,'通行问询',15);
 }
 for(const x of ownerWayfinding&&hasTerminalGuide(station)?[535]:[145,535]){
  c.save();c.translate(0,-47);
  box(c,x,222,142,21,'#613e2e33',9);box(c,x,198,142,34,ink,4);box(c,x,190,142,32,accent,6);
  label(c,x+71,206,air?'值机服务':'问询服务',15);c.restore()
 }
 for(const x of [311,516]){
  box(c,x,175,12,60,ink,4);box(c,x+2,175,6,59,'#88aba5',2);dot(c,x+6,181,4,sun)
 }
 box(c,302,124,236,50,ink,8);box(c,304,124,232,4,sun);
 label(c,420,150,air?'A  登机口  ↑':'01  检票口  ↑',20);
 const [guideX,guideY,guideW,guideH]=terminalGuideSign.box;
 box(c,guideX,guideY+7,guideW-4,guideH-14,accent,8);
 label(c,guideX+(guideW-4)/2,guideY+31,ownerWayfinding&&hasTerminalGuide(station)?'站内导览  →':'换乘查询  →',17);
 for(const y of [258,300,344,388])poly(c,'#c59659',407,y+9,420,y,433,y+9,420,y+5);
 box(c,338,505,164,41,ink,9);label(c,420,526,'出口  ↓',17);c.restore()
}
export function stationSign(c,tile){
 const entry=tile.stops['metro-'+tile.key],q=tile.terminal||tile.subway;
 if(!entry||!q||tile.terminal&&!c.orbit)return;
 const [x,y]=entry;
 c.save();c.translate(x,y);upright(c);
 const wide=tile.terminal?176:108;
 for(const n of [-1,1]){
  box(c,n*(wide/2-7)-3,-52,6,43,ink);box(c,n*(wide/2-7)-2,-52,2,43,'#94b2a5')
 }
 box(c,-wide/2,-60,wide,31,ink,6);box(c,2-wide/2,-58,wide-4,24,q.mode==='高铁'?'#326299':'#24756d',4);
 label(c,0,-46,(tile.terminal?(q.mode==='航空'?'✈  ':'G  '):'M  ')+q.name,14);
 box(c,-wide/2+8,-34,wide-16,2,sun);
 c.restore()
}

const metre=pixelsPerKm/1000;
export const consist={cars:8,pitch:25*metre,width:3.35*metre,height:3.75*metre,
 gauge:1.435*metre,railHead:.075*metre,sleeper:2.6*metre,spacing:.65*metre,scale:25*metre/414};
// Preserve the 414-unit longitudinal pitch, including couplers.
const section={width:consist.width/(52*consist.scale),height:consist.height/(56*consist.scale)};
const railCentre=(consist.gauge+consist.railHead)/2;
export const projectedHeight=(orbit,height)=>height*heightFactor(orbit?groundPitch:.43);
// The viaduct and train use the same world matrix as the surrounding lots.
export const deckHeight=7.5*metre,beamDepth=1.5*metre;
const bridgeHalf=139,bridgeInnerHalf=132;
function liftDeck(c,rise=1){
 const [dx,dy]=screenLift(c.orbit||0,projectedHeight(c.orbit,deckHeight*rise));
 c.translate(-dx,-dy)
}
export function railDeck(c,x,y,axis,distance,spans,bore=[],piers=[],rise=1,bridge=true){
 const {railHead,sleeper,spacing}=consist;
 if(spans.length&&bridge){
  c.save();c.translate(x,y);c.rotate(axis);
  for(const [a,b] of spans)box(c,a,-121,b-a,284,'#28302f55');
  c.restore();
  for(const t of piers){
   c.save();c.translate(x+t*Math.cos(axis),y+t*Math.sin(axis));upright(c);
   const h=projectedHeight(c.orbit,deckHeight-beamDepth);
   c.fillStyle='#353d3d55';c.beginPath();c.ellipse(5,2,38,14,0,0,Math.PI*2);c.fill();
   box(c,-28,-13,56,20,'#786e62',5);
   box(c,-20,-h,40,h,'#8a8176',3);box(c,-18,-h,24,h-2,'#e0d5bf',3);
   poly(c,'#9a907e',-53,-h,53,-h,20,28-h,-20,28-h);
   box(c,-57,-h-8,114,14,'#e5dbc5',3);
   c.restore()
  }
 }
 c.save();
 if(!bore.length)liftDeck(c,rise);
 c.translate(x,y);c.rotate(axis);
 // Resolve the vertical displacement in the already rotated track frame.
 const [lx,ly]=screenLift(c.orbit||0,projectedHeight(c.orbit,beamDepth));
 const dx=lx*Math.cos(axis)+ly*Math.sin(axis),dy=ly*Math.cos(axis)-lx*Math.sin(axis);
 for(const [a,b] of spans){
  const strip=(v,h,fill)=>box(c,a,v,b-a,h,fill);
  if(bridge){
  const bottom=dy>=0?bridgeHalf:-bridgeHalf;
  poly(c,'#736654',a,bottom,b,bottom,b+dx,bottom+dy,a+dx,bottom+dy);
  poly(c,'#c9baa2',a,bottom,b,bottom,b+dx*.73,bottom+dy*.73,a+dx*.73,bottom+dy*.73);
  strip(-bridgeHalf,2*bridgeHalf,'#62584f');strip(-bridgeInnerHalf,2*bridgeInnerHalf,'#b5ac99');
  }else{
   // Low formation: sloped shoulders and a pair of drainage channels.
   const edge=146+rise*8;
   strip(-edge,2*edge,'#8c8059');strip(-edge+4,2*edge-8,'#adad6d');
   strip(-132,264,'#c7af89');strip(-125,250,'#736950');
  }
  for(const d of [-1,1]){
   const centre=d*trackSpacing/2;
   strip(centre-51,102,'#887c70');
   strip(centre-43,86,'#988c7d');
   for(let j=Math.ceil((a+distance)/spacing)*spacing-distance;j<b;j+=spacing){
    box(c,j,centre-sleeper/2,6,sleeper,'#554c44');
   }
   for(const v of [centre-railCentre,centre+railCentre]){
    strip(v-railHead/2-1,railHead+2,'#413f39');
    strip(v-railHead/2,railHead,'#eae8dc');
    strip(v-railHead/2,railHead*.35,'#fff9e4')
   }
   if(bridge){
    strip(d*130-3,6,cream);
    for(let j=Math.ceil((a+distance)/210)*210-distance;j<b;j+=210)box(c,j,130*d-5,16,10,sun)
   }else{
    strip(d*122-1,2,'#544b39');
    for(let j=Math.ceil((a+distance)/84)*84-distance;j<b;j+=84)box(c,j-2,122*d-3,5,6,cream)
   }
  }
 }
 // Only a rider sees the cutaway. Street traffic and buildings pass over
 // the buried section. Portals terminate the surface ballast at both ends.
 for(const [a,b] of bore){
  box(c,a,-105,b-a,210,'#243438');
  for(const v of [-94,80]){
   box(c,a,v,b-a,14,'#536465');
   for(let k=a+35;k+22<b;k+=88)box(c,k,v+3,22,6,'#ffe091')
  }
  for(const v of [-railCentre,railCentre])box(c,a,v-railHead/2,b-a,railHead,'#8c9a96');
  for(const k of [a,b])box(c,k-9,-96,18,192,'#162b30',6)
 }
 c.restore()
}
// Use short chords with common absolute sleeper spacing. A train and a
// pedestrian looking at the same place see identical ties and support piers.
// A recessed road has two separate mouths. Skew them to the railway
// bearing so that both shadow and retaining walls follow the carriageway.
function roadCut(c,{x,y,axis,vertical,half},rise){
 const a=axis-(vertical?Math.PI/2:0);
 const k=Math.cos(a)/Math.sin(a),edge=(146+8*rise)/Math.abs(Math.sin(a));
 c.save();c.translate(x,y);
 if(vertical)c.rotate(Math.PI/2);
 c.transform(1,0,k,1,0,0);
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.translate(edge,0);
  for(let n=0;n<9;n++)box(c,n*10,-half,10.5,2*half,'rgba(26,38,40,'+(.54-.06*n)+')');
  for(const d of [-1,1]){
   c.save();c.scale(1,d);
   poly(c,'#796e5c',-5,half-9,89,half-3,89,half+4,-5,half+5);
   box(c,-5,half,99,4,'#f0deb6');
   box(c,-4,half-12,14,18,'#b1aa98');
   for(const q of [0,6])box(c,q,half-11,3,12,'#eeb43e');
   c.restore()
  }
  box(c,-4,-half,10,half*2,'#484840');
  box(c,-3,-half,4,half*2,'#f2dfb4');
  c.restore()
 }
 c.restore()
}
// A portal belongs to the surveyed end of a bore. Never attach one to
// a viewport clipping edge. Wing walls taper into the ballast shoulders.
function portal(c,r,at,direction){
 const p=r.at(at);
 c.save();c.translate(p.x,p.y);c.rotate(p.axis);c.scale(direction,1);
 box(c,-12,-147,30,294,'#605e58');
 for(const d of [-1,1]){
  c.save();c.scale(1,d);
  poly(c,'#686a60',0,112,172,142,172,149,-16,149,-16,112);
  poly(c,'#e3d6b8',6,119,167,142,167,146,6,130);
  box(c,-9,102,26,43,'#c6b99d',3);
  box(c,-6,105,19,37,'#efe3c5',2);
  for(let k=0;k<3;k++)box(c,11,109+10*k,6,5,'#cd8933');
  c.restore()
 }
 for(const side of [-1,1]){
  box(c,-10,side*trackSpacing/2-53,22,106,'#283c40',6);
  for(let n=0;n<8;n++)box(c,11+11*n,side*trackSpacing/2-53,12,106,'rgba(24,39,41,'+(.44-n*.055)+')')
 }
 c.restore()
}

function wayside(c,r,at){
 const p=r.at(at),grade=r.grade(at);
 // Posts on alternating sides with chainage measured from the same
 // origin in both directions. Heights are projected vertically.
 const side=Math.round(at/(50*metre))%2?1:-1;
 c.save();liftDeck(c,grade.rise);
 c.translate(p.x-side*p.dy*117,p.y+side*p.dx*117);
 upright(c);
 const h=projectedHeight(c.orbit,6.4*metre);
 box(c,-8,-5,16,9,'#5d635c',2);
 box(c,-5,-h,10,h,'#4e5b56',2);box(c,-4,-h,5,h,'#b8bba6');
 for(const dy of [0,12,24])box(c,-7,-h+dy,14,4,'#384e45');
 if(at%(500*metre)===0){
  box(c,-20,-67,40,21,cream,4);label(c,0,-56,(at/(1000*metre)).toFixed(1),12,ink)
 }
 c.restore()
}

export function paintAlignment(c,r,surface,piers,underpasses=[],eyeBridge=null){
 for(const q of underpasses)roadCut(c,q,r.grade(q.t).rise);
 for(const [lo,hi] of surface){
  let previousBridge=false;
  for(let a=lo,b;a<hi;a=b){
   b=Math.min(hi,(Math.floor(a/144)+1)*144);
   const mid=(a+b)/2,p=r.at(mid),grade=r.grade(mid);
   const local=piers.filter(t=>t>=a&&t<b).map(t=>t-mid),span=[a-mid-.8,b-mid+.8],bridge=grade.type==='bridge';
   railDeck(c,p.x,p.y,p.axis,mid,[span],[],local,grade.rise,bridge);
   // Optional output only for the same actually painted elevated slab.
   // No covered/underground/approach geometry, route, station or rights.
   if(bridge&&Array.isArray(eyeBridge)){
    const next=Math.min(hi,(Math.floor(b/144)+1)*144),cs=Math.cos(p.axis),sn=Math.sin(p.axis);
    eyeBridge.push({x:p.x,y:p.y,axis:p.axis,span,half:bridgeHalf,innerHalf:bridgeInnerHalf,
     top:deckHeight*grade.rise,bottom:deckHeight*grade.rise-beamDepth,
     capStart:!previousBridge,capEnd:b===hi||r.grade((b+next)/2).type!=='bridge',
     piers:local.map(t=>({x:p.x+t*cs,y:p.y+t*sn}))})
   }
   previousBridge=bridge;
  }
  for(const [a,b] of covered[r.name]||[]){
   if(lo===b)portal(c,r,b,1);
   if(hi===a)portal(c,r,a,-1)
  }
  const span=50*metre;
  for(let t=Math.ceil(lo/span)*span;t<hi;t+=span)wayside(c,r,t)
 }
}
// Keep the selected cab visible on narrow screens. Move the framing
// point along the consist, never the train, rider or virtual metre.
export function cabFraming(route,orbit,width,scale){
 const end=route.focus===0?1:route.focus===consist.cars-1?-1:0;
 const dx=end*Math.cos(route.axis+orbit)*consist.pitch/2;
 const margin=Math.min(width*.24,consist.width*scale);
 return Math.sign(dx)*Math.max(0,Math.abs(dx)*scale+margin-width/2)
}
export function followTrain(c,route,vehicle,actors=null){
 const {cars,pitch,scale}=consist;
 const {x,y,axis,distance,color,focus=0,surface=[[-3600,3600]],bore=[],piers=[],
  alignment,at,direction=1}=route;
 const tunnel=bore.length>0;
 if(alignment&&!tunnel){
  if(!actors)paintAlignment(c,alignment,surface,piers,route.underpasses)
 }
 else if(tunnel){
  // One bore per running direction. Cutaway spans are relative to the
  // camera, whereas clipping the coaches uses absolute chainage.
  railDeck(c,x,y,axis,distance,[],[[-3600,3600]],piers)
 }else railDeck(c,x+Math.sin(axis)*trackSpacing/2,y-Math.cos(axis)*trackSpacing/2,axis,distance,surface,bore,piers);
 const backward=Math.sin(axis+(c.orbit||0))>0;
 for(let k=0;k<cars;k++){
  const j=backward?cars-1-k:k,offset=(focus-j)*pitch;
  if(Math.abs(offset)>3100)continue;
  const s=alignment?at+direction*offset:offset;
  const clips=alignment&&!tunnel?surface:tunnel?bore:surface;
  if(!clips.some(([a,b])=>a<s+pitch/2&&b>s-pitch/2))continue;
  const p=alignment?runningPoint(alignment,s,direction):{x:x+offset*Math.cos(axis),y:y+offset*Math.sin(axis),axis};
  const angle=p.axis+(direction<0?Math.PI:0);
  // A coach can be behind a different building than the cab.
  // Draw the track on the ground, then sort each car with the street.
  const draw=()=>{
   c.save();c.translate(p.x,p.y);
   if(!tunnel)liftDeck(c,alignment?alignment.grade(s).rise:1);
   c.rotate(p.axis);
   c.beginPath();
   for(const [a,b] of clips)c.rect(a-s,-240,b-a,480);
   c.clip();
   for(const d of [-1,1]){
    if(j-d<0||j-d>=cars)continue;
    box(c,d*direction*pitch/2-14,-29,28,58,ink,5)
   }
   c.rotate(-p.axis);c.scale(scale,scale);
   vehicle(c,0,0,angle+(j===cars-1?Math.PI:0),route.ordinary?'城际':'高铁',color,0,{coach:j>0&&j<cars-1,section});
   c.restore()
  };
  if(actors){
   const u=Math.abs(Math.cos(angle)),v=Math.abs(Math.sin(angle));
   actors.push({x:p.x,y:p.y,range:pitch/2+deckHeight,long:true,
    rx:(pitch*u+consist.width*v)/2,ry:(pitch*v+consist.width*u)/2,draw})
  }else draw()
 }
}

export function tunnelRide(c,route,vehicle){
 const {x,y,axis,distance}=route;
 c.save();c.translate(x,y);c.rotate(axis);
 box(c,-3600,-3600,7200,7200,'#283c40');
 for(const side of [-1,1]){
  c.save();c.scale(1,side);
  box(c,-3600,98,7200,245,'#455c60');
  for(let n=-17;n<=17;n++){
   const u=n*224-distance%224;
   box(c,u,103,216,230,'#50676a',6);
   box(c,u,101,11,234,'#334749');
   box(c,u+26,138,120,9,'#fff4bb',4);
   box(c,u+22,132,128,21,'#fff9ad39',8);
   for(let j=0;j<6;j++)box(c,u+35+j*18,219,9,42,'#2d464b',3)
  }
  box(c,-3600,169,7200,12,'#2b444c');
  box(c,-3600,174,7200,3,'#dda854');
  c.restore()
 }
 c.restore();
 const at=route.at||0;
 followTrain(c,{...route,surface:[],bore:[[at-3600,at+3600]]},vehicle)
}

// Draw the real scenery only inside the glass. Framing stays in cabin space.
export function g102WindowFrame(c,w,h,scenery){
 const mw=Math.max(1,w*.08),top=h*.18,glassW=Math.max(1,w-2*mw),glassH=Math.max(1,h*.58);
 const edge=Math.min(12,mw*.75,top*.45),r=Math.min(28,glassW*.15,glassH*.16);
 box(c,0,0,w,h,'#d2d8dc');
 box(c,0,h*.83,w,h*.17,'#8796a0');
 box(c,mw-edge,top-edge,glassW+edge*2,glassH+edge*2,'#435665',r+edge);
 c.save();c.beginPath();c.roundRect(mw,top,glassW,glassH,r);c.clip();
 scenery();
 c.restore();
 box(c,mw+3,top+4,glassW-6,3,'#f2f8f569',2);
 box(c,mw-edge,top+glassH+edge,glassW+edge*2,7,'#a7b1b6',3);
}
export function g102WindowDark(c,w,h,chainage){
 box(c,0,0,w,h,'#1d2a31');
 // A tunnel has no visible terrain; reflected lights advance with chainage.
 for(let k=-1;k<8;k++){
  const u=(k-((chainage%180+180)%180)/180)*w/6;
  box(c,u,h*.35,w*.045,5,'#c8b587',2);
 }
}

function g102CabinScene(c,leg,t){
 box(c,0,0,840,560,'#263844');
 box(c,209,25,448,525,'#5b7382',29);
 box(c,217,33,432,508,'#f0f3f4',23);
 box(c,...g102CabinFloor,'#becbd0',12);
 box(c,...g102CabinAisle,'#9dafbb',5);
 for(const x of [375,450])box(c,x,59,2,455,'#d7e1e7',2);
 for(const y of [89,257,414,512])box(c,243,y,375,1,'#d6dfe3');
 for(const [i,[x,y,w,h]] of g102CabinWindows.entries()){
  box(c,x,y,w,h,'#39535f',4);
  box(c,x+2,y+3,w-4,h-6,'#b7e0e9',3);
  const lead=((Number.isFinite(t)?t:0)*60+i*17)%18;
  box(c,x+2,y+12+lead,w-4,4,'#7aabb1',2);
 }
 for(const [x,y,w,h] of g102Racks){
  box(c,x,y,w,h,'#536878',5);
  box(c,x+3,y+4,w-6,h-8,'#273c4a',3);
  for(let i=0;i<3;i++){
   const u=x+8+i*29;
   box(c,u,y+7,23,14,['#ac775b','#7c94a5','#876d82'][i],3);
   box(c,u+8,y+5,7,2,'#c5ced3',1);
  }
  cabinLabel(c,x+w/2,y+h+8,'大件行李',8,'#304e58');
 }
 if(leg.cabinLuggage?.stowed===true&&Number.isInteger(leg.cabinLuggage.rack)&&g102Racks[leg.cabinLuggage.rack]){
  const [x,y,w]=g102Racks[leg.cabinLuggage.rack];
  box(c,x+w-28,y+6,22,16,'#c9844a',3);
  box(c,x+w-20,y+4,6,3,'#e8d3b0',1);
 }
 for(const {number,seats} of g102Rows){
  for(const {letter,box:footprint} of seats){
   const [x,y,w,h]=footprint;
   box(c,...footprint,'#24465e',4);
   box(c,x+4,y+2,w-8,8,'#ccd9df',3);
   box(c,x+4,y+11,w-8,8,'#527895',3);
   box(c,x,y+4,3,h-8,'#8196a3',2);
   box(c,x+w-3,y+4,3,h-8,'#8196a3',2);
   cabinLabel(c,x+w/2,y+7,number+letter,7,'#2e4959');
  }
 }
 for(const y of [48,519]){
  box(c,385,y,58,7,'#526c79',2);
  box(c,404,y+2,20,3,'#ecbe68',1);
 }
 // The journey HUD already identifies the train and destination. Do not
 // paint a second screen-top banner over its touch controls.
 if(leg.cabinRestAvailable===true){
  const [x,y]=g102RestMarker;
  box(c,x-22,y-1,44,13,'#ddebdc',4);
  cabinLabel(c,x,y+6,'小憩位',8,'#315947');
 }
 if(leg.cabinJourneyNeighbor){
  const {x,y}=g102JourneyNeighbor;
  box(c,x-28,y-50,56,14,'#273f50',4);
  cabinLabel(c,x,y-43,leg.cabinJourneyNeighbor,9);
 }
}

// Shared passenger room. Seats, aisle and handrails use the same bounds as
// metroFixtures so navigation and other players agree on the usable space.
export function cabinScene(c,leg,t){
 if(isG102CabinLeg(leg))return g102CabinScene(c,leg,t);
 const {line}=leg,air=line.mode==='航空',water=line.mode==='渡轮';
 const color=line.color||teal;
 box(c,0,0,840,560,'#455855');
 box(c,10,30,820,512,'#e7d6ac',28);
 box(c,24,192,792,334,'#c4b99e',12);
 for(let j=0;j<11;j++)box(c,26,200+j*29,788,2,'#82765939');
 box(c,22,353,796,101,'#708d80',7);
 for(const v of [357,446])box(c,25,v,790,3,cream);
 for(let i=0;i<7;i++){
  const x=37+i*112;
  box(c,x,56,94,90,ink,air?38:11);
  c.save();c.beginPath();c.roundRect(x+5,61,84,80,air?33:8);c.clip();
  box(c,x,60,95,84,'#acd9e2');
  box(c,x,112,95,33,air?'#fcfaf0':water?'#498e9d':'#afc86c');
  const u=(i*112+t*.125)%154;
  if(line.name==='喜乐 2 号线'){
   box(c,x,61,95,85,'#455b5d');box(c,x+104-u,95,38,8,'#fff4bb');
  }else if(!air&&!water){
   box(c,x+100-u,88,7,36,'#896941');
   dot(c,x+103-u,91,19,i%2?'#78a969':'#eca445')
  }else box(c,x+104-u,94,50,13,cream,6);
  c.restore()
 }
 box(c,30,154,780,9,color);
 for(const x of [0,469]){
  box(c,x,300,372,44,'#415854',7);
  for(let i=0;i<6;i++){
   const u=x+i*62+2;
   box(c,u,274,58,57,color,9);box(c,u+4,279,50,15,'#fff2d6',5);
   box(c,u+4,309,50,22,'#ffffff30',5)
  }
 }
 for(const x of [70,710]){box(c,x,172,42,97,ink,7);box(c,x+4,178,34,79,'#b19e79',5)}
 for(const x of [150,535]){
  box(c,x,225,137,40,ink,6);box(c,x+3,218,131,33,color,6);
  box(c,x+5,221,127,5,'#ffffff69',3)
 }
 box(c,265,29,310,35,ink,10);
 label(c,420,53,line.name+'  ·  '+leg.to,17);
 for(const x of [68,730]){box(c,x,489,39,12,sun,4);box(c,x+15,476,9,38,cream,3)}
}

// Local aerial view in kilometres, with the destination kept in the same
// frame as the flight integrator. No whole-country overview.
export function flyover(c,w,h,t,leg,seats,roads,land,street){
 const q=leg.controls.state,[u,v]=q.target;
 const x=q.dx+u,y=q.dy+v,scale=55/(1+q.altitude/850);
 // The ground is static between crossings. Keep one overscanned image
 // per active journey, discarded along with the leg when the doors open.
 const near=q.local&&street?.(leg,x,y,q.altitude,t);
 if(!near){
 let buffer=leg.scenery;
 const margin=260;
 if(!buffer||buffer.scale!==scale||buffer.w!==w||buffer.h!==h||
    Math.abs(x-buffer.x)*scale>margin||Math.abs(y-buffer.y)*scale*.72>margin){
  const canvas=buffer?.canvas||document.createElement('canvas');
  canvas.width=w+margin*2;canvas.height=h+margin*2;
  aerialGround(canvas.getContext('2d'),canvas.width,canvas.height,x,y,scale,seats,roads,land);
  buffer=leg.scenery={canvas,x,y,scale,w,h}
 }
 c.drawImage(buffer.canvas,(buffer.x-x)*scale-margin,(buffer.y-y)*scale*.72-margin);
 }
 c.save();c.translate(w/2,h/2);
 if(!near)for(let i=0;i<8;i++){
  const a=((i*327+t*.021-x*11)%(w+300)+w+300)%(w+300)-w/2-150,b=Math.sin(i*41-y*.035)*h*.52;
  for(let k=-2;k<=2;k++)dot(c,a+k*26,b,35-7*Math.abs(k),'#fffff839')
 }
 const factor=Math.min(1.28,w/360,h/230);
 if(near){
  c.save();c.translate(28,68);c.rotate(q.heading);c.scale(factor,factor);
  c.beginPath();c.ellipse(0,0,72,26,0,0,Math.PI*2);c.fillStyle='#172e3244';c.fill();c.restore()
 }
 c.save();c.scale(factor,factor);c.translate(-222,-69);
 if(leg.line.model!=null)aircraftScene(c,t,leg.line.model,q.heading,q.altitude,q.bank,false);
 else{c.translate(222,69);c.rotate(q.heading);plane(c,0,0)}
 c.restore();
 c.translate(0,-h*.28);
 box(c,-128,-16,256,32,'#153d3dd9',16);
 label(c,0,0,near||leg.to+' · '+q.remaining.toFixed(1)+' km',15);
 c.restore()
}

function aerialGround(c,w,h,x,y,scale,seats,roads,land){
 c.save();
 c.fillStyle='#69b4bc';c.fillRect(0,0,w,h);
 c.translate(w/2,h/2);
 c.save();c.scale(scale,scale*.72);c.translate(-x,-y);
 c.beginPath();
 for(const rings of land)for(const ring of rings){
  ring.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath()
 }
 c.fillStyle='#aabf79';c.fill('evenodd');c.clip('evenodd');
 const rx=Math.ceil(w/scale/2)+2,ry=Math.ceil(h/scale/.72)+2;
 // Curved, survey-based national roads, with smaller local streets below
 // the regional carriageways. The frame is clipped to the national coast.
 function stroke(color,width,dash=[]){
  c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([])
 }
 function paving(level){
  const w=[.085,.14,.19,.24][level];
  stroke('#42574355',w+.065);stroke('#edd4a2',w+.035);stroke('#626f68',w);
  if(level>1){stroke('#f3d389',.024);stroke('#78876c',.012)}
  else stroke('#f6e8c5',.012,[.082,.066])
 }
 function hash(i,j){
  let n=Math.imul(i,39577)^Math.imul(j,97531);
  n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0
 }
 for(let i=Math.floor(x)-rx;i<=x+rx;i++)for(let j=Math.floor(y)-ry;j<=y+ry;j++){
  const seed=hash(i,j),hill=Math.sin(i/4)+Math.cos(j/5)>.45;
  const corner=(a,b)=>[a+.23*Math.sin(b*.6+a*.4),b+.24*Math.sin(a*.72+b*.15)];
  const shape=[corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)];
  c.fillStyle=hill?'#639669':['#daca84','#c9c577','#acc675','#c4bc68','#a0b965'][seed%5];
  c.beginPath();for(const point of shape)c.lineTo(...point);
  c.closePath();c.fill();stroke(c.fillStyle,.03);
  if(!hill){
   const [[a,b],[d,e],[f,g],[h,k]]=shape;
   c.beginPath();
   for(let t=.12;t<1;t+=.13){c.moveTo(a+(d-a)*t,b+(e-b)*t);c.lineTo(h+(f-h)*t,k+(g-k)*t)}
   stroke('#fff5b844',.024)
  }
 }
 for(let i=Math.floor(x)-rx;i<=x+rx;i++)for(let j=Math.floor(y)-ry;j<=y+ry;j++){
  if(Math.sin(i/4)+Math.cos(j/5)<=.45)continue;
  for(let k=0;k<6;k++){
   const seed=hash(i*6+k,j),u=i+seed%107/107,v=j+(seed>>>8)%113/113,r=.13+(seed%21)/100;
   dot(c,u,v,r,'#396e50');dot(c,u-.03,v-.09,r*.93,['#629055','#559464','#80a854'][seed%3])
  }
 }
 const runways=[];
 for(const [index,seat] of seats.entries()){
  if(seat.air&&Math.abs(seat.air[0]-x)<rx+2&&Math.abs(seat.air[1]-y)<ry+2)runways.push(seat.air);
  const [a,b]=seat.center,radius=Math.sqrt(seat.area/Math.PI);
  if(Math.abs(a-x)>rx+radius+2||Math.abs(b-y)>ry+radius+2)continue;
  c.save();c.translate(a,b);c.rotate(seat.axis);
  const ring=radius*.83;
  for(let i=-Math.ceil(radius);i<=radius;i++)for(let j=-Math.ceil(radius);j<=radius;j++){
   const r=Math.hypot(i,j),seed=hash(i+index,j);
   if(r>radius*(.87+seed%37/100))continue;
   c.fillStyle='#7a867d';c.fillRect(i-.51,j-.51,1.02,1.02);
   c.fillStyle='#dfd4ae';c.fillRect(i-.445,j-.445,.89,.89);
   if(seed%9===0){
    c.fillStyle='#98bc65';c.fillRect(i-.42,j-.42,.84,.84);
    for(let k=-1;k<=1;k++)dot(c,i+k*.2,j-k*.2,.13,'#54885d');
    continue
   }
   for(let k=0;k<6;k++){
    const n=hash(i*6+k,j),u=i-.405+k%3*.275,v=j-.31+Math.floor(k/3)*.41;
    const height=(r<radius*.5?.24:.07)*(1+n%10/15);
    const width=.13+n%6*.016;
    c.fillStyle='#796e58aa';c.fillRect(u+.06,v+.03,width,.24);
    c.fillStyle='#a5856c';c.fillRect(u,v-height,width,.24+height);
    c.fillStyle='#f8d29e';c.fillRect(u,v-height,width*.7,.24+height);
    c.fillStyle=['#b86546','#e0a555','#7494a2','#cf754a','#ffedca'][n%5];c.fillRect(u,v-height,width,.24);
    c.fillStyle='#fff4ce99';c.fillRect(u,v-height,width,.055)
   }
  }
  if(radius>2){
   c.beginPath();c.ellipse(0,0,ring,ring*.9,0,0,Math.PI*2);paving(2);
   for(let n=0;n<4;n++){
    c.rotate(Math.PI/2);
    c.beginPath();c.moveTo(ring-.6,-1.4);c.bezierCurveTo(ring+1,-.3,ring+.7,.65,ring-1,.55);
    paving(0)
   }
  }
  c.restore();

 }
 c.lineJoin='round';c.lineCap='round';
 for(const [level,[left,top,right,bottom],path] of roads){
  if(left>x+rx||right<x-rx||top>y+ry||bottom<y-ry)continue;
  c.beginPath();c.moveTo(...path[0]);
  for(let i=1;i<path.length-1;i++){
   const [a,b]=path[i],[u,v]=path[i+1];
   c.quadraticCurveTo(a,b,(a+u)/2,(b+v)/2)
  }
  c.lineTo(...path.at(-1));paving(level)
 }
 for(const [a,b] of runways){
  box(c,a-2,b-.44,4,1.4,'#b2c68a',.13);
  box(c,a-1.6,b+.36,3.2,.14,'#6e837c');
  for(const i of [-1.5,-.67,.67,1.5])box(c,a+i-.06,b,.12,.42,'#6e837c');
  box(c,a-.69,b+.38,1.38,.47,'#8a9386',.06);
  box(c,a-.65,b+.47,1.3,.38,'#f2d696',.05);
  box(c,a-.56,b+.52,1.12,.22,'#427a81',.05);
  box(c,a-1.9,b-.26,3.8,.52,'#b2c68a',.08);
  box(c,a-1.8,b-.18,3.6,.36,'#475962',.05);
  for(let k=-8;k<=8;k++)box(c,a+.2*k,b-.02,.12,.04,cream,0)
 }
 c.restore();
 c.restore();
}
