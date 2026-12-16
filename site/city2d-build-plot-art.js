import {size,col,row,sides,adjacent,shaft,grid} from './city2d-build-plot-model.js';
import {screenLift} from './city2d-projection.js';

function face(c,fill,...points){
 c.beginPath();
 for(const p of points)c.lineTo(...p);
 c.closePath();c.fillStyle=fill;c.fill()
}
function block(c,color,x,y,w,h){
 c.fillStyle=color;c.fillRect(x,y,w,h)
}
function leaf(c,color,x,y,r){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
}

// Roof coordinates are relative to one cell, including narrow street lots.
function rooftop(c,style,id,cells){
 const u=col(id),v=row(id),seed=(u*7+v*17+u*v)%13;
 const rim={tile:'#843f33',garden:'#466d4e',flat:'#667979'}[style];
 const cap={tile:'#ec9560',garden:'#e3bd82',flat:'#f8edd2'}[style];
 block(c,style==='tile'?'#af4935':rim,-.035,-.035,1.07,1.07);
 if(style==='tile'){
  for(let row=0;row<2;row++){
   const y=row*.5;
   block(c,seed%3?'#ce5e3e':'#c05539',0,y,1,.42);
   for(let x=0;x<1;x+=.5){
    block(c,'#ad4934',x,y,.065,.42);
    block(c,'#ef8b55',x+.05,y,.08,.42)
   }
   block(c,'#ffb16e',0,y+.34,1,.06)
  }
 }else if(style==='flat'){
  block(c,seed%2?'#b5c9c3':'#c3d4cb',.02,.03,.96,.94);
  block(c,'#e4ecdc',.03,.03,.93,.08);
  if(u%5===3&&v%5===3){
   block(c,'#647879',.15,.22,.76,.62);
   block(c,'#f5edce',.09,.11,.76,.63);
   for(let i=0;i<3;i++)block(c,'#517179',.19,.22+.15*i,.54,.09)
  }
 }else{
  const path=u%4===0||v%5===0;
  block(c,path?'#b28662':'#6b9e49',0,0,1,1);
  if(path){
   for(let i=0;i<3;i++)block(c,'#ebc88f',.04,i/3,.92,.27)
  }else if(seed%4===0){
   block(c,'#89b64c',0,0,1,1);
   for(let j=0;j<3;j++){
    leaf(c,'#668f40',.24+j*.24,.35+j%2*.3,.13);
    leaf(c,'#ffe093',.2+j*.24,.3+j%2*.3,.09)
   }
  }else{
   leaf(c,'#346746',.54,.56,.46);
   leaf(c,'#518a42',.44,.44,.43);
   leaf(c,'#88b940',.36,.35,.32);
   leaf(c,'#b8da5a',.25,.27,.17);
   if(seed%3){
    leaf(c,seed%2?'#ff9a63':'#ffdb52',.62,.36,.14);
    leaf(c,'#fffbd2',.38,.62,.11)
   }
  }
 }
 for(const [dir,[dx,dy]] of Object.entries(sides)){
  if(cells.has(adjacent(id,dir)))continue;
  const x=dx>0?.83:0,y=dy>0?.83:0;
  block(c,rim,x,y,dx?.17:1,dy?.17:1);
  block(c,cap,x+.02,y+.02,dx?.1:.98,dy?.1:.98)
 }
}

const cladding={
 apricot:['#d99e6c','#ffe1ab','#ad6544'],
 brick:['#a45640','#d87d59','#823e2e'],
 timber:['#965431','#e7a45f','#703d29'],
 mint:['#68a397','#b8e2bc','#33665a'],
 glass:['#417486','#86cdd4','#325365']
};
function facade(band,kind,side,lit,material='apricot'){
 const [shadow,sun,dark]=cladding[material];
 band(side?shadow:sun,-.016,0,1.016,1);
 if(material==='glass'){
  band('#ecfff74a',.1,.52,.92,.86);
  band('#defaf6',.03,.09,.1,.9);
  band('#e3ffff',0,.49,1,.53)
 }else if(material==='timber'){
  for(let j=0;j<4;j++)band('#57342255',j*.25,.1,j*.25+.035,.9)
 }else for(let j=1;j<6;j++){
  band(material==='brick'?'#ffdeb580':'#99553b18',0,j*.15,1,j*.15+.018);
  if(material==='brick'){
   const seam=j%2?.3:.7;
   band('#ffdeb580',seam,j*.15,seam+.04,j*.15+.15)
  }
 }
 band('#80503e',-.01,0,1.01,.09);
 band('#f8be7c',0,.08,1,.11);
 band('#76392838',0,.79,1,.91);
 band(dark,-.012,.88,1.012,1);
 band('#ffc97f',0,.9,1,.95);
 if(!kind)return;
 const win=kind==='window',entry=kind==='entry',bottom=win?.31:0;
 band('#81422b55',.09,bottom,.99,.76);
 band('#623729',.04,bottom,.93,.8);
 band(win?'#fff0cb':'#af5734',.1,bottom,.87,.75);
 band('#48372c',.15,.4,.82,.72);
 band(lit?'#ffc558':'#457481',.19,.42,.78,.68);
 band(lit?'#ffec92':'#83b8b3',.19,.51,.78,.68);
 band('#fff3d5',.45,.39,.52,.74);
 band('#fff3d5',.11,.6,.87,.63);
 if(win){
  band('#fff1ce',0,.31,.98,.38);
  band('#995839',.04,.27,.94,.32);
  if(lit){
   band('#4a8648',.12,.33,.8,.42);
   band('#ec7850',.25,.4,.42,.46);
   band('#ffd269',.56,.4,.72,.45)
  }
 }else{
  band('#8c432e',.17,.055,.8,.34);
  band('#c07644',.22,.09,.74,.30);
  band('#ffdc68',.69,.34,.81,.39);
  band('#f6d296',-.04,0,1.04,.045);
  if(entry){
   band('#402d2844',0,.59,1,.77);
   band('#235953',-.17,.7,1.17,.87);
   for(let j=0;j<5;j++){
    const u=-.17+j*.268;
    band(j%2?'#fff2bc':'#429886',u,.73,u+.268,.85)
   }
   band('#ffc759',-.17,.7,1.17,.73)
  }
 }
}

export function drawPlot(c,lot,plan,angle=c.orbit||0){
 const w=lot.w/size,h=lot.h/size,height=54;
 const sin=Math.sin(angle),cos=Math.cos(angle),[sx,sy]=screenLift(angle,height);
 const depth=i=>col(i)*w*sin+row(i)*h*cos;
 c.save();c.translate(lot.x,lot.y);
 // One path keeps the shadow uniform where offset rectangles overlap.
 c.beginPath();
 for(const cell of plan.floors[0].cells)c.rect(col(cell)*w+9,row(cell)*h+9,w+3,h+3);
 c.fillStyle='#28332d43';c.fill();
 for(const [k,floor] of plan.floors.entries()){
  const cells=new Set(floor.cells),walls=[];
  for(const cell of cells)for(const [side,[dx,dy]] of Object.entries(sides)){
   if(dx*sin+dy*cos<1e-7||cells.has(adjacent(cell,side)))continue;
   walls.push({cell,side,dx,dy,z:depth(cell)+(dx*w*sin+dy*h*cos)/2})
  }
  for(const {cell,side,dx,dy} of walls.sort((a,b)=>a.z-b.z)){
   const x=(col(cell)+.5+dx*.5)*w,y=(row(cell)+.5+dy*.5)*h;
   const p=(u,v)=>[x+dy*w*(u-.5)-sx*v,y-dx*h*(u-.5)-sy*v];
   const band=(fill,l,b,r,t)=>face(c,fill,p(l,b),p(r,b),p(r,t),p(l,t));
   const kind=floor.fixtures.find(f=>f.cell===cell&&f.side===side&&!shaft(f))?.kind;
   facade(band,kind,dx,(col(cell)+row(cell)+k)%3!==0,floor.facade)
  }
  c.translate(-sx,-sy);
  const above=new Set(plan.floors[k+1]?.cells);
  for(const id of cells){
   const x=col(id)*w,y=row(id)*h;
   if(above.has(id)){
    block(c,'#855341',x-.2,y-.2,w+.4,h+.4);
    continue
   }
   c.save();c.translate(x,y);c.scale(w,h);
   rooftop(c,plan.roof,id,cells);
   c.restore()
  }
 }
 c.restore()
}
const room={x:60,y:28,w:720,h:504};
export function floorStops(plan,index){
 const stops={};
 const info={entry:['exit','入口','出门'],stairs:['stairs','楼梯','走楼梯'],lift:['lift','电梯','乘电梯']};
 for(const f of plan.floors[index].fixtures){
  if(!info[f.kind]||shaft(f)&&plan.floors.length===1)continue;
  const [key,name,action]=info[f.kind],x=room.x+(col(f.cell)+.5)*room.w/size,y=room.y+(row(f.cell)+.5)*room.h/size;
  stops[key]=[x,y,name,action,[x-30,y-21,60,42]]
 }
 return stops
}
export function floorWalk(plan,index,x,y){
 const i=Math.floor((x-room.x)*size/room.w),j=Math.floor((y-room.y)*size/room.h);
 return i>=0&&i<size&&j>=0&&j<size&&plan.floors[index].cells.includes(j*size+i)
}
function floorboards(c,x,y,w,h,id){
 block(c,'#c58d58',x,y,w+.2,h+.2);
 for(let i=0;i<3;i++){
  const top=y+i*h/3;
  block(c,['#eeb37a','#f4c58a','#edbb81'][(id+i+row(id))%3],x,top,w-1,h/3-1);
  block(c,'#fff3bc85',x,top,w-1,1.5);
  block(c,'#ac633534',x+4+(id+i*7)%22,top+7,21,1)
 }
}

function opening(c,a,kind,finish){
 const strip=(color,width,y,h)=>block(c,color,-width/2,y,width,h);
 strip('#76463333',a,2,9);
 strip('#744332',a+1,-4,8);
 if(finish){
  strip(finish.paper,a,-8,9);
  strip(finish.trim,a,-9,5);
  strip('#fff6dd99',a,-9,1.5)
 }else{
  strip('#e89f62',a,-3,4);
  strip('#ffd899',a,-3,1.5)
 }
 if(!kind)return;
 const entry=kind==='entry',win=kind==='window';
 strip('#613c32',a*.81,-7,14);
 strip(win?'#48929e':entry?'#216958':'#bc6237',a*.71,-5,10);
 if(win){
  strip('#a5e6ed',a*.63,-4,5);
  strip('#fff3ce',a*.84,4,3);
  strip('#fff3ce',2,-6,12);
  face(c,'#fffce7aa',[-a*.26,2],[-a*.17,2],[-a*.09,-4],[-a*.18,-4]);
  for(const d of [-1,1]){
   block(c,'#b9533d',d*a*.35-3,-7,6,13);
   block(c,'#ffac6d',d*a*.35-2,-5,3,10)
  }
 }else{
  strip(entry?'#57a287':'#df8b49',a*.62,-3,5);
  leaf(c,'#ffdb7b',a*.23,1,2);
  strip('#fff2cc',a*.84,5,2)
 }
}

function landing(c,kind,x,y){
 c.save();c.translate(x,y);
 const lift=kind==='lift',entry=kind==='entry',color=entry?'#246856':'#674438';
 block(c,'#71493344',-18,-12,40,31);
 block(c,color,-20,-15,40,31);
 if(entry){
  block(c,'#f8d477',-18,-13,36,27);
  block(c,color,-16,-11,32,23)
 }else if(lift){
  block(c,'#edd9a7',-18,-13,36,27);
  for(const u of [-16,1]){
   block(c,'#567880',u,-10,15,24);
   block(c,'#a6ccc5',u,-10,13,21)
  }
  block(c,'#254e48',-9,-14,18,8);
  face(c,'#a9ed89',[-7,-8],[-4,-12],[-1,-8]);
  face(c,'#ffdb90',[1,-12],[4,-8],[7,-12])
 }else{
  for(let i=0;i<5;i++){
   block(c,'#e2a864',-16,-13+i*5.5,32,4);
   block(c,'#fff0b8',-16,-13+i*5.5,32,2)
  }
  for(const u of [-17,17])leaf(c,'#f5c467',u,12,2)
 }
 const text={stairs:'梯',lift:'电',entry:'入'}[kind];
 if(!entry)leaf(c,'#374e45',12,9,10);
 c.fillStyle='#fff7d7';c.font='bold 13px sans-serif';c.fillText(text,entry?0:12,entry?0:9);
 c.restore()
}

export function paintPlan(c,floor,box,editing,finish){
 const w=box.w/size,h=box.h/size;
 c.save();c.translate(box.x,box.y);
 c.textAlign='center';c.textBaseline='middle';
 const cells=new Set(floor.cells);
 if(!editing&&!finish){
  for(const id of cells)floorboards(c,col(id)*w,row(id)*h,w,h,id)
 }
 for(const id of grid){
  const x=col(id)*w,y=row(id)*h,active=cells.has(id);
  if(editing){
   c.fillStyle=active?((row(id)+col(id))%2?'#edcf9d':'#f4dbb3'):'#e1ebe0';
   c.fillRect(x,y,w-1,h-1);
  }
  if(!active)continue;
  for(const [side,[dx,dy]] of Object.entries(sides)){
   if(cells.has(adjacent(id,side)))continue;
   c.save();c.translate(x+w*(.5+.5*dx),y+h*(.5+.5*dy));
   c.rotate(Math.atan2(-dx,dy));
   const a=dx?h:w;
   const kind=floor.fixtures.find(f=>f.cell===id&&f.side===side&&!shaft(f))?.kind;
   if(!editing){opening(c,a,kind,finish);c.restore();continue}
   block(c,'#71513d',-a/2,-3,a,6);
   if(kind){
    c.fillStyle={entry:'#08735f',door:'#ce592c',window:'#208ab4'}[kind];
    c.fillRect(-a*.4,-6,a*.8,9);
    c.fillStyle='#fff';c.fillRect(-a*.28,-3,a*.56,2)
   }
   c.restore()
  }
 }
 for(const f of floor.fixtures){
  const symbol={stairs:'梯',lift:'电',entry:'入'}[f.kind];
  if(!symbol)continue;
  const x=(col(f.cell)+.5)*w,y=(row(f.cell)+.5)*h;
  if(!editing){landing(c,f.kind,x,y);continue}
  const radius=Math.min(w,h)*.31;
  c.fillStyle=f.kind==='entry'?'#08735f':'#694a38';c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
  c.fillStyle='white';c.font='bold '+radius*1.36+'px sans-serif';c.fillText(symbol,x,y)
 }
 c.restore()
}
export function paintFloor(c,plan,index,finish){
 c.fillStyle='#384c47';c.fillRect(0,0,840,560);
 const floor=plan.floors[index];
 if(finish){
  // Keep furnishings in world coordinates and draw portals above the clipped layer.
  const w=room.w/size,h=room.h/size;
  c.save();c.beginPath();
  for(const id of floor.cells)c.rect(room.x+col(id)*w,room.y+row(id)*h,w,h);
  c.clip();
  finish.draw(room,w,h);
  c.restore()
 }
 paintPlan(c,floor,room,false,finish)
}
