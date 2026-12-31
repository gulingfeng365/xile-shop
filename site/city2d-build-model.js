// Version 1 is shared by the editor, walking scene and authoritative save path.
// Coordinates are top-left world units. Keep old generators for saved deltas.
export const catalog={
 sofa:{name:'沙发',w:72,h:32,price:680},
 bed:{name:'床',w:52,h:68,price:880},
 table:{name:'餐桌',w:48,h:32,price:260},
 chair:{name:'椅子',w:20,h:20,price:80},
 lamp:{name:'落地灯',w:16,h:16,price:120},
 plant:{name:'盆栽',w:24,h:24,price:50},
 tv:{name:'电视',w:52,h:16,price:1200}
};

export function generate(unit){
 let seed=0;
 for(const ch of String(unit))seed=(Math.imul(seed,31)+ch.codePointAt(0))>>>0;
 const shift=seed%9*10;
 const items=[['sofa',360,170],['bed',90+shift,130],['table',650,230],
  ['chair',665,275],['lamp',70,150],['plant',80+shift,420],['tv',370,110]]
  .map(([kind,x,y])=>({id:kind,kind,x,y,r:0,stored:false}));
 return {v:1,items,walls:[
  {id:'w1',x:280,y:90,length:435,vertical:true,door:285},
  {id:'w2',x:30,y:300,length:250,vertical:false,door:140}
 ],floor:0,paper:0,ceiling:0,labels:{}};
}

export function rect({x,y,kind,r}){
 const {w,h}=catalog[kind];
 return r%2?[x,y,h,w]:[x,y,w,h];
}
function segment({x,y,vertical},offset,length){
 return vertical?[x,y+offset,8,length]:[x+offset,y,length,8];
}
export function wallRects(wall){
 const {door,length}=wall;
 return door===null?[segment(wall,0,length)]:
  [segment(wall,0,door-30),segment(wall,door+30,length-door-30)];
}
function overlaps([x,y,w,h],[a,b,c,d]){
 return x<a+c&&a<x+w&&y<b+d&&b<y+h;
}
function within([x,y,w,h]){
 return x>=30&&y>=90&&x+w<=810&&y+h<=525;
}
function blocks([a,b,w,h],x,y){
 return x>=a-8&&y>=b-8&&x<=a+w+8&&y<=b+h+8;
}
export function walk(plan,x,y){
 return within([x,y,0,0])&&!plan.items.some(i=>!i.stored&&blocks(rect(i),x,y))
  &&!plan.walls.some(w=>wallRects(w).some(b=>blocks(b,x,y)));
}

// Cut at every wall edge. Flood adjoining empty rectangles with doors closed.
// This preserves exact area even for off-grid walls and concave rooms.
function partition(plan){
 const boxes=plan.walls.map(w=>segment(w,0,w.length));
 const sorted=values=>[...new Set(values)].sort((a,b)=>a-b);
 const xs=sorted([30,810,...boxes.flatMap(([x,,w])=>[x,x+w])]);
 const ys=sorted([90,525,...boxes.flatMap(([,y,,h])=>[y,y+h])]);
 const cols=xs.length, cells=new Int32Array(cols*ys.length).fill(-1);
 for(let j=0;j<ys.length-1;j++)for(let i=0;i<cols-1;i++){
  if(!boxes.some(b=>overlaps([xs[i],ys[j],1,1],b)))cells[j*cols+i]=0;
 }
 const result=[];
 for(let start=0;start<cells.length;start++){
  if(cells[start]!==0)continue;
  const queue=[start],num=result.length+1;
  cells[start]=num;
  let area=0,cx=0,cy=0;
  for(const p of queue){
   const i=p%cols,j=Math.floor(p/cols);
   const a=(xs[i+1]-xs[i])*(ys[j+1]-ys[j]);
   area+=a;cx+=a*(xs[i]+xs[i+1])/2;cy+=a*(ys[j]+ys[j+1])/2;
   for(const n of [p-1,p+1,p-cols,p+cols]){
    if(cells[n]===0){cells[n]=num;queue.push(n)}
   }
  }
  // Project the centroid back into its room if it falls outside an L-shape.
  let best=Infinity,x,y;
  for(const p of queue){
   const i=p%cols,j=Math.floor(p/cols);
   const u=Math.max(xs[i]+.5,Math.min(xs[i+1]-.5,cx/area));
   const v=Math.max(ys[j]+.5,Math.min(ys[j+1]-.5,cy/area));
   const d=(u-cx/area)**2+(v-cy/area)**2;
   if(d<best){best=d;x=Math.round(u);y=Math.round(v)}
  }
  result.push({id:xs[start%cols]+'_'+ys[Math.floor(start/cols)],x,y,area:Math.round(area/576*10)/10});
 }
 return {result,at:(x,y)=>cells[ys.findLastIndex(n=>n<=y)*cols+xs.findLastIndex(n=>n<=x)]};
}
export function rooms(plan){return partition(plan).result}

// Use the same 10-unit cardinal grid as click-to-walk. A wall expanded by
// the character margin is wider than a grid edge, so no edge can jump it.
function access(plan,boxes){
 const {result,at}=partition(plan), reached=new Set();
 const seen=new Uint8Array(84*56),queue=[49*84+42];
 seen[queue[0]]=1;
 for(const p of queue){
  const x=p%84*10,y=Math.floor(p/84)*10;
  const room=at(x,y);
  if(room>0)reached.add(room);
  for(const n of [p-1,p+1,p-84,p+84]){
   if(seen[n])continue;
   seen[n]=1;
   const u=n%84*10,v=Math.floor(n/84)*10;
   if(within([u,v,0,0])&&!boxes.some(b=>blocks(b,u,v)))queue.push(n);
  }
 }
 if(reached.size!==result.length)return '请为每个房间留出通往出口的路线';
 for(const item of plan.items){
  if(item.stored)continue;
  const [x,y,w,h]=rect(item);
  if(!queue.some(p=>overlaps([p%84*10-24,Math.floor(p/84)*10-24,48,48],[x,y,w,h])))
   return catalog[item.kind].name+'旁没有可到达的空位';
 }
 return '';
}
const integer=Number.isSafeInteger;
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const finishes=['floor','paper','ceiling'];
export function validate(plan){
 if(!record(plan)||plan.v!==1)return '户型版本不支持';
 const {items,walls,labels}=plan;
 if(!Array.isArray(items)||items.length>100||!Array.isArray(walls)||walls.length>64)return '家具或墙体数量异常';
 if(finishes.some(k=>!integer(plan[k])||plan[k]<0||plan[k]>3))return '材质无效';
 if(!record(labels)||Object.keys(labels).length>100||Object.entries(labels).some(([k,v])=>
  !/^\d{1,3}_\d{1,3}$/.test(k)||typeof v!=='string'||v.length>24))return '房间用途无效';
 const ids=new Set(),boxes=[],doors=[],exit=[380,460,80,65];
 for(const o of [...items,...walls]){
  if(!record(o)||typeof o.id!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(o.id)||ids.has(o.id))return '编号无效或重复';
  ids.add(o.id);
  if(!integer(o.x)||!integer(o.y))return '坐标必须是整数';
 }
 for(const w of walls){
  if(typeof w.vertical!=='boolean'||!integer(w.length)||w.length<8||!within(segment(w,0,w.length)))return '墙体尺寸或位置无效';
  if(w.door!==null){
   if(!integer(w.door)||w.door<38||w.length-w.door<38)return '门洞两侧各需保留至少 8 单位墙体';
   const [x,y,a,b]=segment(w,w.door-30,60);
   doors.push(w.vertical?[x-20,y,a+40,b]:[x,y-20,a,b+40]);
  }
  boxes.push(...wallRects(w));
 }
 for(const i of items){
  if(typeof i.kind!=='string'||!Object.hasOwn(catalog,i.kind)||!integer(i.r)||i.r<0||i.r>3||typeof i.stored!=='boolean')return '家具类型或状态无效';
  if(!i.stored)boxes.push(rect(i));
 }
 for(let i=0;i<boxes.length;i++){
  const box=boxes[i];
  if(!within(box))return '家具超出室内边界';
  if(overlaps(box,exit))return '请勿遮挡出口';
  if(doors.some(d=>overlaps(box,d)))return '请保持门洞畅通';
  for(let j=0;j<i;j++)if(overlaps(box,boxes[j]))return '家具或墙体重叠';
 }
 return access(plan,boxes);
}

// Each changed object appears once. A row containing only an id is a removal.
const fields={
 items:['id','kind','x','y','r','stored'],
 walls:['id','x','y','length','vertical','door']
};
export function delta(unit,plan){
 const base=generate(unit),d={v:1};
 for(const k of finishes)if(plan[k]!==base[k])d[k]=plan[k];
 if(Object.keys(plan.labels).length)d.labels={...plan.labels};
 for(const [k,keys] of Object.entries(fields)){
  const prior=new Map(base[k].map(o=>[o.id,o]));
  const rows=[];
  for(const o of plan[k]){
   const old=prior.get(o.id);
   if(!old||keys.some(f=>o[f]!==old[f]))rows.push(keys.map(f=>o[f]));
   prior.delete(o.id);
  }
  for(const id of prior.keys())rows.push([id]);
  if(rows.length)d[k]=rows;
 }
 return Object.keys(d).length===1?null:d;
}

export function restore(unit,d){
 const plan=generate(unit);
 if(d==null)return plan;
 if(!record(d)||d.v!==1)throw new Error('户型版本不支持');
 for(const k of finishes)if(Object.hasOwn(d,k))plan[k]=d[k];
 if(Object.hasOwn(d,'labels'))plan.labels=record(d.labels)?{...d.labels}:null;
 for(const [k,keys] of Object.entries(fields)){
  if(!Object.hasOwn(d,k))continue;
  if(!Array.isArray(d[k])||d[k].length>110)throw new Error('户型增量异常');
  const rows=new Map(plan[k].map(o=>[o.id,o]));
  for(const row of d[k]){
   if(!Array.isArray(row)||row.length!==1&&row.length!==keys.length)throw new Error('户型增量异常');
   if(row.length===1)rows.delete(row[0]);
   else rows.set(row[0],Object.fromEntries(keys.map((f,i)=>[f,row[i]])));
  }
  plan[k]=[...rows.values()];
 }
 const problem=validate(plan);
 if(problem)throw new Error(problem);
 return plan;
}
