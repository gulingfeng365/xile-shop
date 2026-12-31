import {parkLakeSurface} from './city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {localLane,metre,coreI,coreJ,streetRow,streetTop,streetInset,national} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {roadCenter} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
// Project the dynamic-city-engine region onto the original four-corner blocks.
// Each plot keeps its ID through planning, construction and occupancy.
import {generateCity,advanceCity,WORLD_YEAR_MS,RATE} from './city2d-engine.mjs?v=w63owner2-r149-pr71';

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
const dryScenes=['plaza','pocket-park','courtyard','commercial-green','civic-square','meadow'];
export function blockScenery(place){
 if(!place)return;
 if(place.scenery)return place.scenery;
 if(place.pond)return 'pond';
 if(place.canal)return 'canal';
 return dryScenes[((place.n||0)+(place.area?.city??place.city??0))%dryScenes.length]
}
function keepSouthEntrance(lot,n){
 return n<2||lot.officeCode||lot.use==='education'||lot.branch!=null||String(lot.plotId||'').startsWith('metro-')
}
function doorPoint(lot,facing){
 const fp=lot.footprint||0;
 if(facing==='N')return [lot.u,lot.v-fp-30];
 if(facing==='E')return [lot.u+lot.w/2+30,lot.v-fp/2];
 if(facing==='W')return [lot.u-lot.w/2-30,lot.v-fp/2];
 return [lot.u,lot.v+30]
}
function streetFacing(lot,n,dy,placeInfo){
 if(keepSouthEntrance(lot,n))return 'S';
 // South parcels sit below the east-west street, so their main door faces
 // that interior street or the nearer north-south street beside the lot.
 const fp=lot.footprint||0,cx=420+(placeInfo?.bend||0),cy=280+dy;
 const northGap=(lot.v-fp)-cy;
 const sideGap=n%2?(lot.u-lot.w/2)-cx:cx-(lot.u+lot.w/2);
 const prefer=sideGap<northGap?(n%2?'W':'E'):'N';
 const order=[prefer,prefer==='N'?(n%2?'W':'E'):'N','S'];
 for(const facing of order){
  const [du,dv]=doorPoint(lot,facing);
  if(du>=16&&du<=824&&dv>=16&&dv<=704)return facing
 }
 return 'S'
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
    block.water=national?parkLakeSurface:[420,343,218,124];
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
      lot.facing=streetFacing(lot,n,dy,placeInfo);
      block.lots.push(lot);
      if(b){
        const box=[u-w/2-9,v-depth,w+18,depth+7];
        block.boxes.push(box);
        const [du,dv]=doorPoint(lot,lot.facing);
        place(plot.plotId,du,dv,name,site?'查看建设进度':'进入'+name,box);
        venues.set(plot.plotId,lot);
      }else if(['wetland','waterfront'].includes(plot.terrain))block.boxes.push([u-116,v-124,232,128]);
      for(const side of [-1,1]){
        const doorSide=lot.facing==='E'&&side===1||lot.facing==='W'&&side===-1;
        const tv=doorSide?v-(lot.footprint||0)+18:v-15-(id*43+side*21+100)%70;
        block.trees.push([u+side*(w/2+(doorSide?58:42)),tv,(id+side+3)%3])
      }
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
    const pond=placeInfo.pond===true||!national&&city===2;
    block.scenery=blockScenery(placeInfo);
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
      !(city===1&&x>470&&y>480)&&!(pond&&x<380&&y>480));
    if(national?placeInfo.portBasin===true:city===1){
      block.portBasin=true;
      block.boxes.push([spine?585:525,530,spine?255:315,158]);
    }
    if(pond){
      block.water=spine?[135,607,124,81]:[168,607,139,81];
      place('pond-'+key,176,706,'荷塘','湖边钓鱼',[75,580,200,90]);
      for(const x of [30,87,146,214,263,301])block.trees.push([x,536+x%17,1])
    }
  }
  if(placeInfo){
    block.scenery??=blockScenery(placeInfo);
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
  block.boxes.push([stopX-18,sy-43,48,43,'bus-sign']);
  // University Road: clear the national lane while staying below the sign.
  place('stop'+key,stopX,sy+(national&&key===1?12:20),'公交站','查看公交站牌',[stopX-18,sy-43,48,43]);
  if(spine)block.trees=block.trees.filter(([u])=>u>=12&&u<=828);
  for(const [a,b] of block.trees)block.boxes.push([a-11,b-12,22,16]);
  return block
}
