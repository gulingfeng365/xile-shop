import {metre} from './city2d-grid.js';
import {groundPitch,heightFactor} from './city2d-projection.js';
// The north-facing artwork and the orbit atlas use one vertical ruler.
// Storeys are world lengths; only the last step projects into artwork.
export const storeyMetres=lot=>lot.use==='residential'?3.05:3.45;
export const storeyHeight=lot=>storeyMetres(lot)*metre*heightFactor(groundPitch);
export const upperWidth=lot=>Math.round(lot.w*(.84+((lot.id*7)%6)*.022));
export const towerExtent=lot=>Math.ceil(240+lot.tower.floors*storeyHeight(lot));
function stableBuildingSeed(id){
 let seed=2166136261;
 for(const char of String(id))seed=Math.imul(seed^char.charCodeAt(0),16777619)>>>0;
 return seed
}
export function placeTower({buildingId,floors,use,city=0}={}){
 if(!Number.isSafeInteger(floors)||floors<3||floors>36)return null;
 const seed=stableBuildingSeed(buildingId);
 return {floors,variant:seed%finishes.length,style:use==='residential'?0:1+(seed>>>5)%3,city:Math.max(0,Math.min(2,city))}
}
export const skylineReach=Math.ceil(240+36*3.45*metre*heightFactor(groundPitch));
import {expansion,regionStyle} from './city2d-cities.js';
// The frontage and door are the existing parcel's. Tall elevations are drawn
// separately so a tower can rise above its block without clipping at a seam.

export const finishes=[
 ['#f2c27b','#ad6e47','#fff3c9','#286458','#4b9688'],
 ['#efab7c','#9b5841','#ffe3af','#4c626e','#5598ad'],
 ['#b4cda5','#66866e','#ffefbf','#285e56','#76b4a4'],
 ['#e7c8a8','#9c7660','#fff3cb','#425676','#7196b6'],
 ['#d98e63','#98533c','#ffda90','#5b725b','#7aa2a4']
];
export function skyline(tile,i,j){
 for(const lot of tile.lots)if(lot.tower)(tile.towers??=[]).push(lot);
 if(tile.place?.village||tile.place?.canal)return;
 const area=tile.place?.area;
 if(!area)return;
 const city=regionStyle(area.city),region=expansion[area.city-3];
 if(region&&region.i===i&&region.j===j)return;
 const distances=region?[[region.i,region.j],[region.left+18,region.top+18],[region.left+53,region.top+42]]:[[[63,4],[81,2],[100,-11],[112,15]],[[422,172],[391,156],[375,141]],[[210,78],[195,68]]][city];
 const km=Math.min(...distances.map(([x,y])=>Math.hypot((x-i)*.88,j-y)));
 const density=Math.max(0,1-km/(region?.city===7?19:13))*(region&&city===2?.62:1);
 for(const [slot,lot] of tile.lots.slice(0,2).entries()){
  if(lot.tower||lot.rebuilt||lot.schoolIndex!=null||!lot.use||lot.site||lot.terminal||lot.branch!=null||lot.plotId.startsWith('metro-'))continue;
  const seed=Math.imul(lot.id^((i+9)*1663),0x9e3779b1)>>>0;
  const chance=tile.avenue?.station?1:tile.avenue?.tram?.74:([.14,.11,.035][city]+density*.81);
  if(seed%1000>=chance*1000)continue;
  const floors=Math.min(36,12+(seed>>>10)%8+Math.round(14*density)+(tile.avenue?.station?3:0));
  const variant=(seed>>>17)%5;
  lot.tower={floors,variant,style:lot.use==='residential'?0:1+(seed>>>23)%3,city};
  // Recess alternating towers into their own forecourts. Move the entry,
  // click target and collision rectangle with the elevation.
  const setback=tile.avenue?0:Math.min((seed>>>25)%4*13,Math.max(0,lot.v-(lot.footprint??122)-12));
  const stop=tile.stops[lot.plotId];
  const box=tile.boxes.find(([x,y,w])=>w===lot.w+18&&Math.abs(x+tile.x-stop[4][0])<1&&Math.abs(y+tile.y-stop[4][1])<1);
  if(box&&setback){
   lot.v-=setback;box[1]-=setback;stop[1]-=setback;stop[4][1]-=setback;
   lot.tower.setback=setback
  }
  const office=lot.use!=='residential';
  const names=office?['金融中心','国际大厦','科创中心','商务广场','总部大楼']:['花园','公寓','雅苑','云庭','府邸'];
  const prefix=tile.avenue?.station?.name||area.name;
  lot.name=prefix+names[variant]+(1+(seed>>>9)%17*2+slot)+'号楼';
  tile.stops[lot.plotId][2]=lot.name;tile.stops[lot.plotId][3]='进入'+lot.name;
  (tile.towers??=[]).push(lot)
 }
}
function face(c,k,...p){
 c.fillStyle=k;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()
}
function rect(c,x,y,w,h,k){c.fillStyle=k;c.fillRect(x,y,w,h)}
function line(c,x,y,u,v,color,width=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function circle(c,x,y,r,k){
 c.fillStyle=k;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
const cache=new Map();
export function forecourt(c,lot){
 const {u,v,w,tower}=lot;
 const d=24+(tower.setback||0);
 const paving=['#e8c796','#d3bc99','#d8cd9a'][tower.city];
 c.save();c.translate(u,v);
 rect(c,-w/2-5,-9,w+10,d+11,'#ae946b');
 rect(c,-w/2-4,-9,w+8,d+8,paving);
 for(let i=0;i<9;i++){
  const x=-w/2+i*w/9;
  line(c,x,0,x,d-1,'#b19b7766');
  for(let y=14;y<d-1;y+=14)line(c,x,y,x+w/9,y,'#fffbe254')
 }
 for(const s of [-1,1]){
  const x=s*(w/2-11);
  rect(c,x-9,3,18,9,'#715135');
  rect(c,x-9,1,18,7,'#bd8755');
  for(let n=-1;n<=1;n++)circle(c,x+n*5,0,6,n?'#559051':'#8da84d');
  if(d>40){
   const a=s*58;
   rect(c,a-15,24,31,7,'#795337');rect(c,a-15,21,31,6,'#df984e');
   line(c,a-15,24,a+16,24,'#fdd282')
  }
 }
 c.restore()
}
function elevation(lot,night){
 const {floors,style,variant,city}=lot.tower;
 const [base,shade,stone,ink,glaze]=finishes[variant];
 const storey=storeyHeight(lot);
 const W=362,H=towerExtent(lot);
 const b=document.createElement('canvas');b.width=W;b.height=H;
 const c=b.getContext('2d');c.translate(157,H-14);
 let state=lot.id;
 const rand=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
 const windowColor=()=>night&&rand()<.55?['#ffd178','#ffefb0','#ea9e55'][Math.floor(rand()*3)]:night?'#34525c':glaze;
 function mass(x,y,w,h,depth,k,side,cap){
  const u=x+w,d=depth*.57;
  rect(c,x,y-h,w,h,k);
  face(c,side,u,y,u+depth,y-d,u+depth,y-h-d,u,y-h);
  face(c,cap,x,y-h,u,y-h,u+depth,y-h-d,x+depth,y-h-d);
  line(c,x,y-h,u,y-h,stone,1.4);line(c,u,y,u,y-h,shade,1.2)
 }
 function topGarden(y,w){
  for(let k=-1;k<=1;k+=2){
   const x=k*(w/2-12);
   mass(x-7,y-3,15,7,10,'#986243','#603b2a','#bc905a');
   for(let j=0;j<4;j++)circle(c,x+j*5-5,y-11-rand()*4,5+rand()*2,['#418356','#719442','#a6bf55'][j%3])
  }
 }
 // Street level with a recessed glass lobby, separate shopfronts and canopy.
 const full=lot.w;
 face(c,'#42281144',-full/2,0,full/2,0,full/2+61,-34,-full/2+55,-45);
 mass(-full/2,0,full,77,30,base,shade,stone);
 for(let j=0;j<3;j++){
  const v=j*8;
  face(c,ink,full/2+v+3,-8-v*.57,full/2+v+8,-11-v*.57,full/2+v+8,-51-v*.57,full/2+v+3,-48-v*.57)
 }
 rect(c,-full/2+4,-50,full-8,48,ink);
 for(let x=-full/2+9;x<full/2-10;x+=18){
  rect(c,x,-46,15,39,windowColor());
  face(c,'#edfff342',x,-24,x+15,-42,x+15,-33,x,-15)
 }
 for(const sign of [-1,1]){
  const x=sign*full*.37;
  mass(x-4,0,8,54,5,stone,shade,stone);
  mass(x-18,3,36,8,9,'#8e5538','#693a29','#b78252');
  for(let a=0;a<6;a++)circle(c,x-11+5*a,-8-rand()*4,6,a%2?'#729048':'#a6bc60')
 }
 rect(c,-24,-48,48,49,'#3a352e');rect(c,-18,-43,36,42,'#326465');
 for(const x of [-15,1]){rect(c,x,-40,14,32,'#8fb1a2');rect(c,x+2,-21,2,7,stone)}
 rect(c,-31,-2,62,7,'#ac9168');rect(c,-36,5,72,4,stone);
 mass(-full/2-3,-47,full+6,9,27,ink,shade,stone);
 rect(c,-full/2,-75,full,22,ink);
 c.font='bold 13px system-ui';c.textAlign='center';c.fillStyle=stone;
 c.fillText(lot.name,0,-59,full-18);
 // Second floor above the glazed lobby.
 const podium=storey*2;
 mass(-full/2,-77,full,podium-77,30,base,shade,stone);
 for(let x=-full/2+7;x<full/2-17;x+=25){
  rect(c,x,-podium+6,19,podium-89,ink);
  rect(c,x+2,-podium+8,15,podium-93,windowColor())
 }
 let y=-podium,w=upperWidth(lot);
 const offset=((lot.id*19)%5-2)*6;c.translate(offset,0);
 for(let n=3;n<=floors;n++){
  if(n===4||style===1&&(n===Math.floor(floors*.55)||n===floors-3)||style===3&&n%8===0){
   mass(-w/2-5,y,w+10,5,32,stone,shade,stone);topGarden(y-4,w);
   y-=6;w-=n===4?10:13
  }
  const x=-w/2,h=storey,d=31;
  mass(x,y,w,h,d,style===2?ink:base,shade,stone);
  for(let j=0;j<3;j++){
   const X=x+w+3+9*j,Y=y-(3+9*j)*.57;
   face(c,night&&rand()<.45?'#dbab62':'#345661',X,Y-3,X+6,Y-6,X+6,Y-h-1,X,Y-h+2);
   line(c,X,Y-4,X+6,Y-7,'#c3d5af55')
  }
  const count=Math.max(4,Math.floor(w/(style===0?34:29))),span=(w-10)/count;
  for(let j=0;j<count;j++){
   const X=x+5+span*j,Y=y-h+2;
   rect(c,X,Y,span-2,h-4,ink);
   rect(c,X+1,Y+1,span-4,h-7,windowColor());
   if(!night){
    face(c,'#d4fff03f',X+1,Y+7,X+6,Y+1,X+span-3,Y+1,X+3,Y+h-6);
    if((n+j*2)%9===0)rect(c,X+1,Y,span-4,4,'#efd9b9')
   }
   if(style===0&&j%2===0){
    rect(c,X-2,y-6,span+1,6,shade);
    rect(c,X-4,y-7,span+2,5,stone);
    for(let k=0;k<3;k++)rect(c,X+k*5,y-10,1,5,ink);
    if(rand()>.5)circle(c,X+6,y-9,3,'#769448')
   }
  }
  for(const s of [-1,1]){
   const X=s*w/2-(s===1?4:0);
   rect(c,X,y-h,4,h,style===2?base:stone)
  }
  if(style===1||style===3){
   for(const X of [-.26*w,.26*w])rect(c,X,y-h,3,h,stone)
  }
  if(style===2){
   const X=x+6+(w-20)*n/floors;
   face(c,'#f5ffe237',X,y,X+11,y,X+15,y-h,X+4,y-h)
  }
  if(n%5===0)rect(c,x,y-2,w,2,shade);
  if(city===2&&n%3===0){
   mass(x-5,y,w+10,4,7,stone,shade,stone);
   for(let j=0;j<8;j++){
    const X=x+5+(w-13)*j/7;
    circle(c,X,y-5,3+rand()*3,['#88a945','#5f924a','#9aba5b'][j%3])
   }
  }
  if(city===1&&n>5&&n%6===0){
   mass(x-2,y,w+4,4,29,'#cc7755','#96503b','#f0b474')
  }
  y-=h
 }
 mass(-w/2-3,y,w+6,6,32,ink,shade,stone);
 y-=8;mass(-w/2+6,y,w-12,3,23,base,shade,'#a6906e');
 mass(-17,y-7,45,17,14,base,shade,stone);
 for(let n=0;n<4;n++)rect(c,-10+n*8,y-21,4,10,ink);
 for(const x of [-33,-21]){
  mass(x,y-12,10,6,10,'#b3baa4','#7b8577','#e7e4cd');
  circle(c,x+8,y-21,3,'#64776e')
 }
 if(city===0&&style===3){
  // Copper lantern and clock crown.
  mass(-30,y-12,60,22,19,stone,shade,stone);
  mass(-24,y-34,48,12,15,ink,shade,glaze);
  face(c,ink,-29,y-46,0,y-73,29,y-46);
  face(c,glaze,0,y-73,29,y-46,42,y-54);
  circle(c,0,y-24,11,shade);circle(c,0,y-24,9,'#ffe9ac');
  line(c,0,y-31,0,y-24,ink,2);line(c,0,y-24,5,y-22,ink,2);
  line(c,0,y-73,0,y-86,ink,2);circle(c,0,y-86,3,'#dfa836')
 }else if(city===1&&style!==0){
  // Harbour rooftop plant, wind vane and twin flues.
  for(const s of [-1,1]){
   const X=(w/2-10)*s;
   mass(X-5,y-3,10,37,8,stone,shade,stone);
   for(let n=1;n<=3;n++)mass(X-5,y-3-10*n,10,5,8,'#b65340','#833a37','#de8761')
  }
  line(c,5,y-22,5,y-68,ink,2);
  face(c,'#e6864b',5,y-68,34,y-62,5,y-55)
 }else if(city===2){
  // A shaded garden terrace.
  for(const s of [-1,1])mass(s*24-3,y-12,6,25,6,ink,shade,ink);
  mass(-31,y-37,62,5,20,ink,shade,'#62975b');topGarden(y-4,w)
 }else if(style===1||style===2){
  line(c,18,y-25,18,y-60,ink,2);
  line(c,10,y-37,25,y-37,ink,2);circle(c,18,y-61,3,'#ee7451')
 }else topGarden(y-5,w);
 return {b,W,H}
}
// The street address survives demolition. Its previous elevation must
// not supply the new floor count, sign or mask after rebuilding.
export function elevationKey(lot,night){
 const {floors,style,variant,city}=lot.tower;
 return JSON.stringify([lot.plotId,lot.buildingId,lot.id,lot.name,lot.w,lot.use,
  floors,style,variant,city,!!night])
}
export function drawElevation(c,tile,lot,x,y,night,target,focus=[],fadeBuildings=true){
 const key=elevationKey(lot,night);
 const art=cache.get(key)||elevation(lot,night);
 cache.delete(key);
 if(cache.size>=20)cache.delete(cache.keys().next().value);
 cache.set(key,art);
 const {b,W,H}=art;
 const u=tile.x+lot.u,v=tile.y+lot.v,left=u-157,top=v-H+14;
 if(!fadeBuildings){c.drawImage(b,left,top,W,H);return}
 const hides=(a,b)=>b<v-6&&b>v-H&&Math.abs(a-u-14)<lot.w*.61;
 const player=hides(x,y),goal=target&&hides(target[0],target[1]);
 const holes=focus.filter(([u,v])=>hides(u,v));
 if(!player&&!goal&&!holes.length){c.drawImage(b,left,top,W,H);return}
 // Only punch a feathered window through the painted elevation near the
 // obscured actor or door. Other floors keep their full occlusion and colour.
 // Only composite the strip which contains people. Copying a 36-storey
 // elevation on every step was more expensive than painting the street.
 const points=holes.map(([a,b])=>[a,b,130]);
 if(player)points.push([x,y,146]);
 if(goal)points.push([target[0],target[1],92]);
 const start=Math.max(0,Math.floor(Math.min(...points.map(([,b,r])=>b-top-21-r))));
 const end=Math.min(H,Math.ceil(Math.max(...points.map(([,b,r])=>b-top-21+r))));
 const height=end-start;
 if(start)c.drawImage(b,0,0,W,start,left,top,W,start);
 if(end<H)c.drawImage(b,0,end,W,H-end,left,top+end,W,H-end);
 const mask=cutout??=document.createElement('canvas');
 if(mask.width<W||mask.height<height){
  mask.width=W;mask.height=Math.max(384,height)
 }
 const g=mask.getContext('2d');
 g.save();g.clearRect(0,0,W,height);g.drawImage(b,0,-start);
 g.globalCompositeOperation='destination-out';
 for(const [a,v,r] of points){
  const X=a-left,Y=v-top-start-21;
  const fade=g.createRadialGradient(X,Y,0,X,Y,r);
  fade.addColorStop(0,'rgba(0,0,0,.98)');fade.addColorStop(.48,'rgba(0,0,0,.91)');fade.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=fade;g.fillRect(X-r,Y-r,2*r,2*r)
 }
 g.restore();
 c.drawImage(mask,0,0,W,height,left,top+start,W,height)
}
let cutout;
export function floorLabel(lot,n){
 if(n===1)return '门厅';
 if(n===lot.tower.floors)return '屋顶花园';
 if(n===2)return '物业值班室';
 return (lot.use==='residential'?['家庭客厅','邻里厨房','共享书房','空中花园']:['创业工作室','访客会议厅','设计事务所','员工餐厅','空中书吧'])[n%(lot.use==='residential'?4:5)]
}

// Occupied roofs are furnished using the same collision grid as the lobby.
export function rooftop(c,lot){
 const [,shade,stone,ink]=finishes[lot.tower.variant];
 rect(c,0,0,840,560,'#abdad1');circle(c,672,52,30,'#fff2b5');
 for(let i=0;i<30;i++){
  const h=31+((i*4813+lot.id)%79),u=i*29;
  rect(c,u,116-h,28,h,['#77a79b','#81bab2','#86aca8'][i%3]);
  for(let j=0;j<h/12;j++)for(let n=0;n<2;n++)rect(c,u+4+n*12,122-h+j*12,7,6,'#b6d7bd')
 }
 rect(c,0,100,840,460,shade);
 for(let i=0;i<20;i++)for(let j=0;j<15;j++)rect(c,i*42,104+j*31,41,30,(i+j)%2?'#d8b383':'#e3bd90');
 rect(c,10,95,820,12,stone);
 for(let i=0;i<23;i++)rect(c,23+i*36,78,4,32,ink);
 rect(c,10,74,820,6,ink);
 for(const a of [78,575])for(const y of [137,326]){
  rect(c,a,y,178,66,'#734a32');rect(c,a+5,y+3,168,39,'#456c46');
  for(let n=0;n<12;n++)circle(c,a+14+n*13,y+8+n%3*4,13,['#5c9a50','#83b451','#98b64e'][n%3]);
  for(let n=0;n<16;n++)circle(c,a+15+n*10,y+6+n%4*5,4,n%2?'#fcba49':'#f1e599');
  rect(c,a-4,y+43,186,17,stone)
 }
 rect(c,325,154,190,68,shade);rect(c,320,145,200,48,ink);
 c.fillStyle=stone;c.textAlign='center';c.font='bold 18px system-ui';c.fillText('天台园艺站',420,175);
 rect(c,341,497,158,49,ink);c.fillText('返回大堂',420,526)
}
