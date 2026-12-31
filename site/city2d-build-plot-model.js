import {metre} from './city2d-grid.js';
// Candidate geometry only. Lot coordinates stay in street units (24 per metre).
export const size=12, limit=12;
export const sides={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
export const labels={entry:'入口',door:'门',window:'窗',stairs:'楼梯',lift:'电梯'};
export const facades={apricot:'杏黄',brick:'红砖',timber:'杉木',mint:'青瓷',glass:'玻璃幕墙'};
export const roofs={tile:'陶瓦',flat:'平顶',garden:'花园'};
export const col=i=>i%size, row=i=>Math.floor(i/size);
export const shaft=f=>f.kind==='stairs'||f.kind==='lift';
export const grid=Array.from({length:size*size},(_,i)=>i);
export function adjacent(i,side){
 const [dx,dy]=sides[side],x=col(i)+dx,y=row(i)+dy;
 return x<0||x>=size||y<0||y>=size?-1:y*size+x
}
function flood(i,cells){
 const found=new Set([i]);
 for(const id of found)for(const side in sides){
  const j=adjacent(id,side);
  if(cells.has(j))found.add(j)
 }
 return found
}
function outside(floor,item){
 const i=adjacent(item.cell,item.side);
 if(i===-1)return true;
 const free=new Set(grid.filter(id=>!floor.cells.includes(id)));
 return [...flood(i,free)].some(id=>[0,size-1].includes(col(id))||[0,size-1].includes(row(id)))
}
export function plotError(plan){
 if(plan?.version!==1||typeof plan.roof!=='string'||!Object.hasOwn(roofs,plan.roof)||
    !Array.isArray(plan.floors)||!plan.floors.length||plan.floors.length>limit)return '图纸格式或层数有误';
 let core;
 for(const [k,floor] of plan.floors.entries()){
  const prefix=(k+1)+' 层 · ';
  if(!Array.isArray(floor?.cells)||!floor.cells.length||floor.cells.length>grid.length||
     !Array.isArray(floor.fixtures)||floor.fixtures.length>grid.length*5)return prefix+'请绘制平面';
  if(floor.facade!==undefined&&(typeof floor.facade!=='string'||!Object.hasOwn(facades,floor.facade)))return prefix+'外墙材质无效';
  const cells=new Set(floor.cells);
  if(cells.size!==floor.cells.length||[...cells].some(id=>!Number.isInteger(id)||id<0||id>=grid.length))return prefix+'格子越界或重复';
  if(flood(floor.cells[0],cells).size!==cells.size)return prefix+'请连接分离的地板';
  const places=new Set(),links=new Map();
  let entrance;
  for(const f of floor.fixtures){
   if(!cells.has(f?.cell)||typeof f.kind!=='string'||!Object.hasOwn(labels,f.kind)||
      typeof f.side!=='string'||!Object.hasOwn(sides,f.side))return prefix+'构件位置有误';
   const key=f.cell+':'+(shaft(f)?'core':f.side);
   if(places.has(key))return prefix+'构件重叠';
   places.add(key);
   if(shaft(f)){
    if(links.has(f.kind))return prefix+'同类竖井只能设一处';
    links.set(f.kind,f.cell)
   }else{
    if(cells.has(adjacent(f.cell,f.side)))return prefix+'门窗须贴外墙';
    if(f.kind==='entry'){
     if(k||entrance)return '入口只能设在首层一处';
     entrance=f
    }
   }
  }
  if(!k){
   if(!entrance||!outside(floor,entrance))return '请在首层临街外墙设入口，避开封闭内院';
   if([...links.values()].includes(entrance.cell))return '入口与竖井不可重叠';
   core=links;
   if(plan.floors.length>1&&!core.size)return '多层建筑需要楼梯或电梯'
  }else if(core.size!==links.size||[...links].some(([kind,id])=>core.get(kind)!==id))return prefix+'请让楼梯、电梯在所有楼层对齐'
 }
 return ''
}
export function plotTemplate(style='ell'){
 const cells=grid.filter(i=>{
  const x=col(i),y=row(i);
  if(x<2||y<2||x>9||y>9)return false;
  if(style==='ell')return x<6||y>=6;
  if(style==='court')return x<5||x>6||y>=6;
  return true
 });
 const fixtures=[{kind:'entry',cell:113,side:'S'},{kind:'stairs',cell:51,side:'S'},
  {kind:'window',cell:111,side:'S'},{kind:'window',cell:116,side:'S'},
  {kind:'window',cell:62,side:'W'},{kind:'window',cell:27,side:'N'}];
 return {version:1,roof:'tile',floors:[{cells,fixtures}]}
}
export function plotQuote(lot,plan){
 const unit=lot.w*lot.h/(grid.length*metre**2);
 const floorAreas=plan.floors.map(f=>unit*f.cells.length);
 const area=floorAreas.reduce((sum,a)=>sum+a,0);
 let extras=0;
 const rates={entry:15,door:8,window:4,stairs:25,lift:90};
 for(const floor of plan.floors){
  for(const item of floor.fixtures)extras+=rates[item.kind]
 }
 const roof=unit*plan.floors.at(-1).cells.length*({tile:2,flat:1,garden:5}[plan.roof]);
 return {area,footprint:floorAreas[0],floorAreas,budget:Math.ceil(area*12+roof+extras)}
}
export function plotEntry(lot,plan){
 const {cell,side}=plan.floors[0].fixtures.find(f=>f.kind==='entry');
 const [dx,dy]=sides[side];
 return {x:Math.round(lot.x+(col(cell)+.5+dx*.5)*lot.w/size+dx*14),
         y:Math.round(lot.y+(row(cell)+.5+dy*.5)*lot.h/size+dy*14)}
}
export function plotContains(lot,plan,x,y){
 const i=Math.floor((x-lot.x)*size/lot.w),j=Math.floor((y-lot.y)*size/lot.h);
 return i>=0&&i<size&&j>=0&&j<size&&plan.floors[0].cells.includes(j*size+i)
}
// Drawing the footprint can cover an existing wall or remove its supporting cell.
export function brush(plan,index,cell,kind,side){
 const floor=plan.floors[index],has=floor.cells.includes(cell);
 if(kind==='paint'||kind==='erase'){
  if(has===(kind==='paint'))return '';
  if(has)floor.cells.splice(floor.cells.indexOf(cell),1);
  else floor.cells.push(cell);
  floor.fixtures=floor.fixtures.filter(f=>floor.cells.includes(f.cell)&&(shaft(f)||!floor.cells.includes(adjacent(f.cell,f.side))));
  return ''
 }
 if(!has)return '请点选已绘制的地板';
 if(kind==='entry'&&index)return '请回首层设置入口';
 if(kind==='entry'&&floor.fixtures.some(f=>shaft(f)&&f.cell===cell))return '入口与竖井不可重叠';
 if(shaft({kind})){
  if(plan.floors[0].fixtures.some(f=>f.kind==='entry'&&f.cell===cell))return '入口与竖井不可重叠';
  if(plan.floors.some(level=>!level.cells.includes(cell)))return '请选各层都有地板的位置';
  for(const level of plan.floors){
   level.fixtures=level.fixtures.filter(f=>f.kind!==kind&&!(shaft(f)&&f.cell===cell));
   level.fixtures.push({cell,kind,side:'S'})
  }
  return ''
 }
 if(kind==='clear'){
  floor.fixtures=floor.fixtures.filter(f=>f.cell!==cell);
  for(const level of plan.floors)level.fixtures=level.fixtures.filter(f=>!shaft(f)||f.cell!==cell);
  return ''
 }
 const wall=side.find(dir=>!floor.cells.includes(adjacent(cell,dir)));
 if(!wall)return '请选择地板边沿，靠近想装门窗的那一侧';
 floor.fixtures=floor.fixtures.filter(f=>!(kind==='entry'&&f.kind==='entry')&&(shaft(f)||f.cell!==cell||f.side!==wall));
 floor.fixtures.push({cell,kind,side:wall});
 return ''
}
