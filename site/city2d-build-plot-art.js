import {size,col,row,sides,adjacent,shaft,grid} from './city2d-build-plot-model.js';
import {screenLift} from './city2d-projection.js';

function face(c,fill,...points){
 c.beginPath();
 for(const p of points)c.lineTo(...p);
 c.closePath();c.fillStyle=fill;c.fill()
}
export function drawPlot(c,lot,plan,angle=c.orbit||0){
 const w=lot.w/size,h=lot.h/size,height=54;
 const sin=Math.sin(angle),cos=Math.cos(angle),[sx,sy]=screenLift(angle,height);
 const depth=i=>col(i)*w*sin+row(i)*h*cos;
 const roof={tile:['#c86545','#dd7952'],flat:['#96a8a1','#acbbb2'],garden:['#62986c','#85b66f']}[plan.roof];
 c.save();c.translate(lot.x,lot.y);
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
   band(dx?'#d29e71':'#ffe1ac',-.01,0,1.01,1);
   band('#976449',0,0,1,.09);band('#a76546',0,.9,1,1);
   band('#f8c483',0,.90,1,.94);
   const kind=floor.fixtures.find(f=>f.cell===cell&&f.side===side&&!shaft(f))?.kind;
   if(kind){
    const win=kind==='window',bottom=win?.31:0;
    band('#664435',.05,bottom,.95,.79);
    band(win?'#568692':'#975032',.13,bottom,.87,.73);
    band('#a3d7d4',.17,.46,.83,.67);
    band('#f7edd2',.46,.4,.54,.73);
    if(kind==='entry'){
     band('#19584f',-.13,.73,1.13,.85);
     band('#ffd265',-.13,.78,1.13,.82)
    }
   }
  }
  c.translate(-sx,-sy);
  for(const id of cells){
   const x=col(id)*w,y=row(id)*h;
   c.fillStyle=roof[0];c.fillRect(x-.2,y-.2,w+.4,h+.4);
   c.fillStyle=roof[1];c.fillRect(x+.5,y+1,w-1,h-2);
   if(plan.roof==='tile')c.fillRect(x,y+1,w,h/3);
   if(plan.roof==='garden'&&(id+k)%4===0){
    c.fillStyle='#497751';c.beginPath();c.arc(x+w*.48,y+h*.5,Math.min(w,h)*.34,0,Math.PI*2);c.fill()
   }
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
export function paintPlan(c,floor,box,editing){
 const w=box.w/size,h=box.h/size;
 c.save();c.translate(box.x,box.y);
 c.textAlign='center';c.textBaseline='middle';
 const cells=new Set(floor.cells);
 for(const id of grid){
  const x=col(id)*w,y=row(id)*h,active=cells.has(id);
  if(!active&&!editing)continue;
  c.fillStyle=active?((row(id)+col(id))%2?'#edcf9d':'#f4dbb3'):'#e1ebe0';
  c.fillRect(x,y,w-1,h-1);
  if(!active)continue;
  for(const [side,[dx,dy]] of Object.entries(sides)){
   if(cells.has(adjacent(id,side)))continue;
   c.save();c.translate(x+w*(.5+.5*dx),y+h*(.5+.5*dy));
   c.rotate(Math.atan2(-dx,dy));
   const a=dx?h:w;
   c.fillStyle='#71513d';c.fillRect(-a/2,-3,a,6);
   const kind=floor.fixtures.find(f=>f.cell===id&&f.side===side&&!shaft(f))?.kind;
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
  const radius=Math.min(w,h)*.31;
  c.fillStyle=f.kind==='entry'?'#08735f':'#694a38';c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
  c.fillStyle='white';c.font='bold '+radius*1.36+'px sans-serif';c.fillText(symbol,x,y)
 }
 c.restore()
}
export function paintFloor(c,plan,index){
 c.fillStyle='#384c47';c.fillRect(0,0,840,560);
 paintPlan(c,plan.floors[index],room,false)
}
