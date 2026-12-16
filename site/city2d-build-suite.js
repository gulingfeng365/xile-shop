// The street blueprint stays authoritative for the footprint and vertical links.
// The independently furnished floor uses the same 840 × 560 view as floorWalk.
import {catalog,rect,wallRects} from './city2d-build-model.js';
import {plotError,size,row,col,shaft} from './city2d-build-plot-model.js';
import {floorWalk,floorStops} from './city2d-build-plot-art.js';

const west=60,north=28,width=720,height=504,cw=width/size,ch=height/size;
const integer=Number.isSafeInteger;
const floorValid=(bp,index)=>integer(index)&&index>=0&&!plotError(bp)&&index<bp.floors.length;
const tile=id=>[west+col(id)*cw,north+row(id)*ch,cw,ch];
const solid=w=>w.vertical?[w.x,w.y,8,w.length]:[w.x,w.y,w.length,8];
const intersects=([x,y,w,h],[a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h;
const blocks=([a,b,w,h],x,y)=>x>=a-8&&x<=a+w+8&&y>=b-8&&y<=b+h+8;

export function emptySuite(blueprint,index){
 if(!floorValid(blueprint,index))throw new RangeError('无效的楼层');
 return {v:1,items:[],walls:[],labels:{},floor:0,paper:0,ceiling:0}
}

export function suiteWalk(blueprint,index,plan,x,y){
 return Number.isFinite(x)&&Number.isFinite(y)&&floorWalk(blueprint,index,x,y)
  &&!plan.items.some(i=>!i.stored&&blocks(rect(i),x,y))
  &&!plan.walls.some(w=>wallRects(w).some(box=>blocks(box,x,y)))
}

// Check every covered tile. Four corners alone miss a courtyard or narrow notch.
function contains(cells,[x,y,w,h]){
 if(x<west||y<north||x+w>west+width||y+h>north+height)return false;
 for(let j=Math.floor((y-north)/ch);j*ch<y+h-north;j++)
  for(let i=Math.floor((x-west)/cw);i*cw<x+w-west;i++)
   if(!cells.has(j*size+i))return false;
 return true
}

function cuts(start,step,boxes,axis){
 const edges=Array.from({length:size+1},(_,i)=>start+step*i);
 for(const box of boxes)edges.push(box[axis],box[axis]+box[axis+2]);
 return [...new Set(edges)].sort((a,b)=>a-b)
}

// Split only at footprint and wall edges. Closed doorways separate rooms for
// naming and area, but the route search below uses their actual open geometry.
function partition(floor,walls,lot){
 const boxes=walls.map(solid),cells=new Set(floor.cells);
 const xs=cuts(west,cw,boxes,0),ys=cuts(north,ch,boxes,1);
 const stride=xs.length,space=new Int32Array(stride*ys.length).fill(-1);
 const scale=lot?lot.w*lot.h/(width*height):1;
 for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){
  const point=[xs[i],ys[j],1,1];
  if(contains(cells,point)&&!boxes.some(box=>intersects(point,box)))space[j*stride+i]=0
 }
 const result=[];
 for(let p=0;p<space.length;p++){
  if(space[p]!==0)continue;
  const queue=[p],number=result.length+1;
  space[p]=number;
  let total=0,mx=0,my=0;
  for(const q of queue){
   const i=q%stride,j=Math.floor(q/stride);
   const a=(xs[i+1]-xs[i])*(ys[j+1]-ys[j]);
   total+=a;mx+=a*(xs[i]+xs[i+1])/2;my+=a*(ys[j]+ys[j+1])/2;
   for(const n of [q-1,q+1,q-stride,q+stride]){
    if(space[n]===0){space[n]=number;queue.push(n)}
   }
  }
  let best=Infinity,x,y;
  for(const q of queue){
   const i=q%stride,j=Math.floor(q/stride);
   const u=Math.max(xs[i],Math.min(xs[i+1]-1,Math.round(mx/total)));
   const v=Math.max(ys[j],Math.min(ys[j+1]-1,Math.round(my/total)));
   const d=(u-mx/total)**2+(v-my/total)**2;
   if(d<best){x=u;y=v;best=d}
  }
  result.push({id:xs[p%stride]+'_'+ys[Math.floor(p/stride)],x,y,area:Math.round(total*scale/576*10)/10})
 }
 return {result,at:(x,y)=>space[ys.findLastIndex(v=>v<=y)*stride+xs.findLastIndex(v=>v<=x)]}
}

export function suiteRooms(blueprint,index,plan,lot){
 return partition(blueprint.floors[index],plan.walls,lot).result
}

function record(value,keys){
 return value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&[Object.prototype,null].includes(Object.getPrototypeOf(value))
  &&(!keys||Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)))
}
function shapeError(plan){
 if(!record(plan,['v','items','walls','labels','floor','paper','ceiling'])||plan.v!==1)return '户型版本或字段无效';
 const {items,walls,labels}=plan;
 if(!Array.isArray(items)||items.length>100||!Array.isArray(walls)||walls.length>64)return '家具或墙体数量异常';
 if(['floor','paper','ceiling'].some(k=>!integer(plan[k])||plan[k]<0||plan[k]>3))return '材质无效';
 if(!record(labels)||Object.keys(labels).length>100||Object.entries(labels).some(([id,name])=>
  !/^\d{1,3}_\d{1,3}$/.test(id)||typeof name!=='string'||name.length>24||/[\x00-\x1f]/.test(name)))return '房间用途无效';
 const ids=new Set();
 for(const obj of [...items,...walls]){
  if(!record(obj)||typeof obj.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(obj.id)||ids.has(obj.id))return '编号无效或重复';
  ids.add(obj.id);
  if(!integer(obj.x)||!integer(obj.y))return '坐标必须是整数'
 }
 for(const w of walls){
  if(!record(w,['id','x','y','vertical','length','door'])||typeof w.vertical!=='boolean'||!integer(w.length)||w.length<8)return '墙体尺寸无效';
  if(w.door!==null&&(!integer(w.door)||w.door<38||w.length-w.door<38))return '门洞两侧各需保留至少 8 单位墙体'
 }
 for(const i of items){
  if(!record(i,['id','kind','x','y','r','stored'])||typeof i.kind!=='string'||!Object.hasOwn(catalog,i.kind)
    ||!integer(i.r)||i.r<0||i.r>3||typeof i.stored!=='boolean')return '家具类型或状态无效'
 }
 return ''
}

function doorSpace(w){
 return w.vertical?[w.x-20,w.y+w.door-30,48,60]:[w.x+w.door-30,w.y-20,60,48]
}

// Approach a furniture face directly. Proximity through a partition doesn't count.
function canUse([x,y,w,h],points,obstacles,cells){
 for(const [u,v] of points){
  let path;
  if(u>=x&&u<x+w&&Math.abs(v-y-h/2)<h/2+24)path=[u,Math.min(v,y+h),1,v<y?y-v:v-y-h];
  else if(v>=y&&v<y+h&&Math.abs(u-x-w/2)<w/2+24)path=[Math.min(u,x+w),v,u<x?x-u:u-x-w,1];
  if(path&&contains(cells,path)&&!obstacles.some(b=>intersects(path,b)))return true
 }
 return false
}
function access(bp,index,plan,cells,obstacles){
 const {result,at}=partition(bp.floors[index],plan.walls);
 if(Object.keys(plan.labels).some(key=>!result.some(r=>r.id===key)))return '房间用途对应的房间不存在';
 const stops=Object.values(floorStops(bp,index));
 const node=([x,y])=>Math.round(y/10)*84+Math.round(x/10);
 const queue=[node(stops[0])],seen=new Set(queue),reached=new Set(),points=[];
 for(const p of queue){
  const x=p%84*10,y=Math.floor(p/84)*10;
  points.push([x,y]);
  const room=at(x,y);
  if(room>0)reached.add(room);
  for(const n of [p-1,p+1,p-84,p+84]){
   if(seen.has(n))continue;
   const u=n%84*10,v=Math.floor(n/84)*10;
   if(floorWalk(bp,index,u,v)&&!obstacles.some(box=>blocks(box,u,v))){
    seen.add(n);queue.push(n)
   }
  }
 }
 if(stops.some(s=>!seen.has(node(s))))return '请保留入口、楼梯和电梯之间的通道';
 if(reached.size!==result.length)return '请为每个房间保留可通行的门和路线';
 for(const item of plan.items)if(!item.stored&&!canUse(rect(item),points,obstacles,cells))return catalog[item.kind].name+'旁没有可到达的空位';
 return ''
}

export function suiteError(blueprint,index,plan){
 if(!floorValid(blueprint,index))return '图纸或楼层无效';
 const error=shapeError(plan);
 if(error)return error;
 const floor=blueprint.floors[index],cells=new Set(floor.cells);
 const stops=floor.fixtures.filter(f=>f.kind==='entry'||shaft(f)).map(f=>tile(f.cell));
 const furniture=plan.items.filter(i=>!i.stored).map(rect);
 const footprints=[...plan.walls.map(solid),...furniture];
 const doors=plan.walls.filter(w=>w.door!==null).map(doorSpace);
 if(doors.some(d=>!contains(cells,d)))return '门洞两侧须留在楼层轮廓内';
 for(const [i,box] of footprints.entries()){
  if(!contains(cells,box))return '家具或墙体超出楼层轮廓';
  if(stops.some(s=>intersects(s,box)))return '请勿占用入口、楼梯或电梯';
  for(let j=0;j<i;j++)if(intersects(box,footprints[j]))return '家具或墙体重叠'
 }
 const obstacles=[...plan.walls.flatMap(wallRects),...furniture];
 if(doors.some(d=>obstacles.some(box=>intersects(d,box))))return '请保持门洞畅通';
 return access(blueprint,index,plan,cells,obstacles)
}
