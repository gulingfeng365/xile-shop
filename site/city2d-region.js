import {localLane,metre,coreI,coreJ,streetRow,streetTop,streetInset} from './city2d-grid.js';
import {roadCenter} from './city2d-streets.js';
// Project the dynamic-city-engine region onto the original four-corner blocks.
// Each plot keeps its ID through planning, construction and occupancy.
import {generateCity,advanceCity,WORLD_YEAR_MS,RATE} from './city-lab-engine.mjs';

export const width=840, height=720, offset=160;
export const column=x=>Math.floor(x/width), row=streetRow;
export const originY=streetTop;
const catalog={
  residential:['松庭公寓','桂香里','晴川小筑','枫林人家'],
  office:['云帆大厦','长风中心','海棠大厦','晨光大厦'],
  retail:['麦香面包房','山茶书店','杏仁咖啡','晴日商场'],
  education:['银杏小学','喜乐大学','明德中学','青禾学院'],
  healthcare:['仁心医院','市立医院','杏林医院','康宁医院'],
  civic:['石桥邮局','南湾客运站','文化馆','银杏车站']
};
export const services={
  residential:['会客厅','客厅的留言板上贴着周末邻里茶会的邀请。'],
  office:['接待台','楼层索引　2 楼设计室 · 5 楼共享办公 · 顶楼观景台'],
  retail:['展示台','今日橱窗主题是银杏路的秋天。'],
  education:['讲台','黑板上画着银杏叶的扇形叶脉，窗边放着标本。'],
  healthcare:['导诊台','左侧为候诊区，右侧为诊室。'],
  civic:['问询处','沿街走到绿色站牌，可以搭乘街区巴士。']
};
const landmarks={361:'晨光大厦',2:'桂香里',3:'喜乐大学',122:'松庭公寓',123:'银杏小学',5:'石桥邮局',7:'仁心医院',241:'云帆大厦',245:'南湾客运站',240:'东湖花市'};
// Bring the hospital and post office east, and group four park plots at the lake.
const swaps=new Map([[123,7],[7,123],[122,5],[5,122],[242,8],[8,242],[243,128],[128,243],[362,248],[248,362],[363,368],[368,363]]);
export function simulate(years){
  if(!Number.isInteger(years)||years<0||years>200)throw new RangeError('Invalid city year');
  const initial=generateCity({scope:'region'});
  return years?advanceCity(initial,{worldMs:years*WORLD_YEAR_MS,rate:RATE}).state:initial;
}
export function region(city){
  const {columns,rows}=city.region;
  const built=new Map([...city.projects,...city.buildings].map(b=>[b.plotId,b]));
  const tiles=new Map(),venues=new Map();
  for(let j=0;j<rows/2;j++)for(let i=0;i<columns/2;i++){
    const key=j*columns+i;
    const plots=[0,1,columns,columns+1].map(delta=>{
      const index=j*2*columns+i*2+delta;
      const id=swaps.get(index)??index,plot=city.plots[id];
      return {id,plot,b:built.get(plot.plotId)}
    });
    tiles.set(key,makeBlock(i+coreI,j+coreJ,key,plots,venues))
  }
  return {venues,tiles,w:columns/2*width,h:rows/2*height-offset,
    at:(x,y)=>tiles.get((row(y)-coreJ)*columns+column(x)-coreI)};
}

// Target frontage and depth (metres). Preserve door centres and fit the
// walls between the actual road envelope, neighbouring parcels and canals.
const plans={
 residential:[11,9.5],education:[13,11.75],healthcare:[13,11.5],
 civic:[12,10],office:[12.5,11],retail:[11.5,9]
};
export function parcelSize(use,u,v,n,dy,place,spine){
 const [width,depth]=plans[use]??[10,8];
 const bend=place?.bend||0;
 const verge=localLane*(spine?2:1)+11;
 // The curve stays between its centreline at the seam and full deflection.
 const edge=n%2?u-420-Math.max(bend,0):420+Math.min(bend,0)-u;
 const w=Math.floor(Math.min(width*metre,2*(edge-verge),2*(u-10),2*(830-u)));
 const back=n>=2?dy+280+localLane+14:place?.canal?102:12;
 return {w,depth:Math.floor(Math.min(depth*metre,v-back))}
}
// Empty lots have no interactive stop. Reserve the same local entrance
// offset when recording a new work, without exposing an unfinished door.
export const lotEntranceY=v=>v+30;
// A frontage can reach the road verge. Offsetting a trunk from that
// frontage then puts the tree itself in traffic. Relocate it before deriving
// any collision boxes, with a deterministic search on the original corner.
function plantVerge(block,place,spine){
 const road={dy:block.dy,place},mid=block.dy+280,half=localLane*(spine?2:1);
 const roots=[],retry=[];
 function clear(u,v){
  if(u<13||u>827||v<14||v>block.dy+552||Math.abs(v-mid)<(u>490?123:localLane+16))return false;
  if(place?.promenade)return true;
  // Include the whole trunk collider and the bend across its 16-unit depth.
  return Math.abs(u-roadCenter(road,v-12))>=half+14&&Math.abs(u-roadCenter(road,v+4))>=half+14
 }
 for(const tree of block.trees)(clear(tree[0],tree[1])?roots:retry).push(tree);
 if(!retry.length)return;
 const stops=Object.values(block.stops);
 for(const [a,b,p] of retry){
  const side=a<roadCenter(road,b)?-1:1;
  const south=b>mid;
  let best=Infinity,pick;
  // Search along the verge first, then the grass around the parcel.
  for(const offset of [26,54,90,138,190,240,280,320]){
   for(let step=0;step<=52;step++){
    const v=b+(step%2?1:-1)*Math.ceil(step/2)*26;
    if(Math.abs(v-mid)<localLane+20)continue;
    const u=Math.round(roadCenter(road,v)+side*(half+offset));
    const score=(u-a)**2+(v-b)**2+((v>mid)!==south?1e6:0);
    if(score>=best||!clear(u,v))continue;
    if(block.boxes.some(([x,y,w,h])=>u>x-16&&u<x+w+16&&v>y-12&&v<y+h+22))continue;
    if(roots.some(([x,y])=>Math.abs(u-x)<34&&Math.abs(v-y)<30))continue;
    if(stops.some(([x,y])=>Math.abs(u+block.x-x)<38&&Math.abs(v+block.y-y)<35))continue;
    if(block.water){
     const [x,y,w,h]=block.water;
     if(((u-x)/(w+12))**2+((v-y)/(h+12))**2<1)continue
    }
    best=score;pick=[u,v,p]
   }
  }
  if(pick)roots.push(pick)
 }
 block.trees=roots
}
// Render geometry, doors and collision shapes come from the same four parcels.
export function makeBlock(i,j,key,plots,venues,placeInfo,spine=false){
  const x=i*width,y=originY(j),dy=streetInset(j);
  const block={key,x,y,dy,lots:[],trees:[],boxes:[],stops:{},lake:i===coreI+1&&j===coreJ+1,
    plotIds:plots.map(({plot})=>plot.plotId)};
  if(!key)return block;
  function place(id,u,v,name,action,box){
    block.stops[id]=[u+x,v+y,name,action,box.map((a,n)=>a+(n===0?x:n===1?y:0))];
  }
  if(block.lake){
    block.water=[420,343,218,124];
    for(const [u,v,title] of [[174,493,'入口'],[174,213,'银杏坡'],[532,178,'湖心桥'],[660,437,'风铃亭']])
      place(title,u,v,title,'欣赏湖景',[u-32,v-28,64,42]);
    block.trees=[[58,625,0],[218,598,1],[626,618,1],[753,658,0],[81,82,1],[738,98,2],[95,182,0],[256,143,1],[376,119,0],[671,196,1],[741,337,0],[720,510,2],[112,426,1],[345,560,2],[540,548,0],[610,124,1],[92,303,1]];
  }else{
    for(let n=0;n<4;n++){
      const {id,plot,b}=plots[n];
      const u=spine?(n%2?714:126):(n%2?640:180)+(id%3-1)*10+(placeInfo?placeInfo.bend/2:0),
        v=(n<2?170:b?.branch!=null?509:490)+dy-(placeInfo&&n<2?(placeInfo.n+n)%3*12:0);
      const use=b?.use,site=b&&b.projectId,tall=dy&&n<2&&['office','residential'].includes(use);
      const {w,depth}=parcelSize(use,u,v,n,dy,placeInfo,spine);
      const h=b?.height??(tall?Math.min(266,90+b.floors*30):94);
      const variant=plots[n].variant??(id*7+i+j+2*(n>>1))%4;
      const name=site?(b.name||'建设工地'):b?(b.name||landmarks[id]||catalog[use][variant]):'';
      const lot={u,v,w,h,footprint:depth,use,name,id,site,terrain:plot.terrain,variant,plotId:plot.plotId};
      if(b?.buildingId)lot.buildingId=b.buildingId;
      if(b?.place)lot.placeEntity=b.place;
      if(b?.tower)lot.tower={...b.tower};
      if(b&&!site&&!b.height&&b.sector==null&&b.branch==null)
        lot.levels=Math.min(8,Math.max(1,b.floors||1));
      // Storey count is independent of the depth reserved for a door or a railway.
      if(b&&!site&&b.height&&!b.officeCode&&b.branch==null){
        const base=({education:3,healthcare:3,office:3,residential:2,retail:1,civic:2})[use]??1;
        lot.levels=Math.max(base,Math.round(b.height/68))
      }
      if(b?.officeCode)lot.officeCode=b.officeCode;
      if(b?.sector!=null)Object.assign(lot,{city:b.city??placeInfo.city,sector:b.sector,firm:b.firm,form:b.form,closed:b.closed});
      if(b?.branch!=null)Object.assign(lot,{city:b.city,branch:b.branch});
      block.lots.push(lot);
      if(b){
        const box=[u-w/2-9,v-depth,w+18,depth+7];
        block.boxes.push(box);
        place(plot.plotId,u,lotEntranceY(v),name,site?'查看建设进度':'进入'+name,box);
        venues.set(plot.plotId,lot);
      }else if(['wetland','waterfront'].includes(plot.terrain))block.boxes.push([u-116,v-124,232,128]);
      for(const side of [-1,1])block.trees.push([u+side*(w/2+42),v-15-(id*43+side*21+100)%70,(id+side+3)%3]);
      if(!b&&plot.terrain==='forest')for(let k=0;k<8;k++)block.trees.push([u-90+k%4*59,v-20-80*(k>>2),k%3]);
    }
  }
  if(!block.lake){
    block.boxes.push([spine?35:65,dy+178,60,13],[spine?583:522,dy+169,9,20]);
    if(dy){
      block.trees.push([36,78,1],[326,85,0],[496,89,0],[793,65,1]);
      for(const lot of block.lots.slice(0,2))if(lot.v-lot.footprint>148){
        block.trees.push([lot.u-62,128,lot.id%3],[lot.u+55,102,(lot.id+1)%3]);
      }
    }
  }
  if(placeInfo){
    const {city,bend}=placeInfo;
    if(placeInfo.canal){
      block.boxes.push([0,0,339,91],[501,0,339,91]);
      block.trees=block.trees.filter(([,y])=>y>126)
    }
    if(placeInfo.promenade){
      for(const v of [156,226,572,647]){
        const u=420+bend*(v===156||v===647?.5:1);
        block.trees.push([u-52,v,0],[u+52,v,1])
      }
    }
    block.trees=block.trees.filter(([x,y])=>(Math.abs(x-420-bend)>74||placeInfo.promenade&&[156,226,572,647].includes(y))&&
      !(city===1&&x>470&&y>480)&&!(city===2&&x<380&&y>480));
    if(city===1)block.boxes.push([spine?585:525,530,spine?255:315,158]);
    if(city===2){
      block.water=spine?[135,607,124,81]:[168,607,139,81];
      place('pond-'+key,176,706,'荷塘','湖边钓鱼',[75,580,200,90]);
      for(const x of [30,87,146,214,263,301])block.trees.push([x,536+x%17,1])
    }
  }
  if(placeInfo){
    // The crown may overhang a lane. Trunks must clear its whole width,
    // including the curve back to the centre at the street boundary.
    for(const tree of block.trees){
      const [u,v]=tree,road={place:placeInfo,dy};
      const side=Math.sign(u-roadCenter(road,v))||1;
      const bound=Math.max(...[-142,-70,0,70,142].map(d=>roadCenter(road,v+d)*side))+74;
      if(u*side<bound)tree[0]=side*bound
    }
  }
  const sy=block.lake?628:dy+189;
  const stopX=spine?242:300+Math.min(0,placeInfo?.bend||0);
  block.boxes.push([stopX-18,sy-43,48,43]);
  place('stop'+key,stopX,sy+20,'公交站','选择线路',[stopX-18,sy-43,48,43]);
  if(!block.lake)plantVerge(block,placeInfo,spine);
  for(const [a,b] of block.trees)block.boxes.push([a-11,b-12,22,16]);
  return block
}
