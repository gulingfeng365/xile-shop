import {placeBlock,national} from './city2d-grid.js';
import {blockKey} from './city2d-grid.js';
import {expansion,cityNames,regionStyle} from './city2d-cities.js';
// Generate from absolute coordinates. A district occupies a 12 by 12 catchment.
const regions=[
 [60,-30,'杏花 朱雀 文庙 玉泉 南书 清河','旧坊 学园 商街 新城 北苑','喜乐市政厅'],
 [360,130,'灯船 港西 远洋 海门 白沙 潮生','船埠 铁路 工坊 渔市 滨江','云埠码头'],
 [175,52,'松溪 鹿鸣 茶岭 溪谷 竹泉 芦汀','湖畔 山居 田园 林场 温泉','松泽湖畔']
].map(([i,j,...rest],city)=>[...placeBlock(city,i,j),...rest]);
regions.push(...expansion.map(r=>[r.left,r.top,r.prefix,r.suffix,r.hub]));
export const wards=[],villages=[];
const rural=new Map();
for(const [city,[left,top,prefix,suffix,hub]] of regions.entries()){
 for(let n=0;n<30;n++){
  const i=left+(n%6)*12+6,j=top+Math.floor(n/6)*12+6;
  const name=prefix.split(' ')[n%6]+suffix.split(' ')[Math.floor(n/6)];
  wards.push({city,name,hub,i,j,n})
 }
 for(let n=0;n<40;n++){
  const i=left+(n%10)*7+3,j=top+(n<20?-6:66)+(Math.floor(n/10)%2)*(n<20?-6:6);
  const name=(['杏','湾','松'][city]||(city>=10?cityNames[city]:cityNames[city][0]))+'青石柳荷云竹枫鹿梅泉'[n%10]+['桥村','岭镇','湾村','溪镇'][Math.floor(n/10)];
  const v={city,name,hub,i,j,n,village:true};
  villages.push(v);
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)rural.set((i+x)+','+(j+y),v)
 }
}
export function areaAt(i,j){
 for(const [city,[left,top]] of regions.entries()){
  const x=i-left,y=j-top;
  if(x>=0&&x<72&&y>=0&&y<60)return wards[city*30+Math.floor(y/12)*6+Math.floor(x/12)]
 }
 return rural.get(i+','+j)
}
const shops=[
 ['面包坊','托儿所','图书馆','信用社','小剧场','药房'],
 ['粮行','检验所','冷库','机修厂','调度站','水产行'],
 ['茶庄','农技站','民宿','牧场','果园','卫生所']
];
const uses=[['retail','education','civic','office','civic','healthcare'],
 ['retail','healthcare','office','office','civic','retail'],
 ['retail','education','residential','retail','retail','healthcare']];
const sectors=[[6,5,5,3,11,4],[6,4,8,7,8,10],[6,5,11,10,10,4]];
const dryScenes=['plaza','pocket-park','courtyard','commercial-green','civic-square','meadow'];
function wardScenery({village,quay,pond,canal,city,seed,distance,plots}){
 if(pond)return 'pond';
 if(canal)return 'canal';
 if(quay)return seed%2?'quay-green':'plaza';
 if(village)return seed%2?'courtyard':'pocket-park';
 const civic=plots.some(p=>['civic','education','healthcare'].includes(p.b?.use));
 const retail=plots.some(p=>p.b?.use==='retail');
 if(distance<2&&civic)return 'civic-square';
 const pool=civic?['civic-square','plaza','courtyard','pocket-park']
  :retail?['commercial-green','plaza','courtyard','pocket-park']
  :city===2?['pocket-park','courtyard','meadow','plaza']
  :city===1?['plaza','commercial-green','quay-green','courtyard']
  :dryScenes;
 return pool[seed%pool.length]
}
export function districtPlan(i,j,area,plots,seed){
 const {name,village}=area,city=regionStyle(area.city),extra=expansion[area.city-3];
 const dx=i-area.i,dy=j-area.j;
 const distance=Math.hypot(dx,dy);
 const waterfront=extra?(j-extra.top)%extra.water===0:j%4===0;
 const quay=city===1&&(waterfront||village);
 // A humid/hill scene is not a body of water. The national map reserves
 // the old 松泽 lake-side reference at named ward centres instead of
 // repeating its artificial pond across every city with the same style.
 const pond=national&&area.city===2&&!village&&dx===0&&dy===0&&[0,1,6].includes(area.n);
 const cover=national?((seed>>>9)^(area.city*13))&3:undefined;
 const bend=extra?Math.round(extra.curve*Math.sin((j-extra.top)*Math.PI/extra.wavelength+(i-extra.left)*.45)):Math.round((city===0?15:city===1?28:54)*Math.sin(i*.8+j*.43));
 const kind=village?3:quay?1:pond?2:city===0?0:4;
 const trade=seed%6,base=name.slice(0,2);
 const promenade=city===0?i%3===1:city===1?i%6===1:i%4!==0;
 const canal=city===1&&!village&&waterfront;
 const tower=!village&&distance<(extra?.city===7?5:4)&&city!==2;
 if(extra){
  const style=['retail','education','civic','office','office','healthcare'][trade];
  const district=area.name.replace(/市$/,'');
  plots[0].b={use:style,name:district+extra.shops[trade],height:104+seed%38};
  plots[1].b={use:tower?'office':'residential',name:district+['里','园','庭','苑'][seed%4],height:tower?234:113+seed%64};
  plots[2].b=pond&&!village?null:{use:'residential',name:district+'家园',height:94};
  plots[3].b=quay||village?null:{use:'retail',name:district+extra.shops[0],height:94};
  if(city===1&&(extra.j-extra.top)%extra.water===0&&i===extra.i&&j===extra.j+1)plots[3].b={use:'healthcare',name:extra.name+'中心医院',height:94};
  if(i===extra.i&&j===extra.j){
   plots[0].b={use:'civic',name:extra.name+'政务大厅',height:155};
   plots[1].b={use:'education',name:extra.name.slice(0,-1)+extra.shops[1],height:132};
   plots[2].b={use:'residential',name:base+'公寓',height:94};
   plots[3].b=quay?null:{use:'healthcare',name:extra.name+'中心医院',height:94}
  }
  for(const p of plots)p.plot.terrain=village||city===2?'farmland':'urban';
  const scenery=wardScenery({village,quay,pond,canal,city,seed,distance,plots});
  return {walkSide:promenade,promenade:false,canal,city:kind,bend,n:seed%6,area,kind,pond,cover,scenery,street:base+['街','南路','旧巷','大街'][seed%4]}
 }
 const house=(use,name,height)=>({use,name,height});
 plots[0].b={...house(uses[city][trade],base+shops[city][trade],tower?178+seed%56:104+seed%44),
  sector:sectors[city][trade],city};
 plots[1].b=house(tower?'office':'residential',base+['里','庭','公馆','苑'][seed%4],tower?244:112+seed%76);
 plots[2].b=pond&&!village?null:house('residential',base+['人家','小筑','花园'][city],94);
 plots[3].b=quay||village||city===2&&seed%3===0?null:house('retail',base+['书屋','商行','茶室'][city],94);
 for(const p of plots)p.plot.terrain=village||city===2?'farmland':'urban';
 if(canal)for(const p of plots.slice(0,2))p.b.height=Math.min(p.b.height,140);
 const scenery=wardScenery({village,quay,pond,canal,city,seed,distance,plots});
 return {walkSide:promenade,promenade:false,canal,city:kind,bend,n:seed%6,area,kind,pond,cover,scenery,street:base+['东街','南街','西路','北路'][seed%4]}
}
// A household has an immutable address. Workers commute within the same
// catchment. Inverse mapping permits direct lookup without scanning a city.
export function residentsAt(area,i,j,hour){
 const size=area.village?5:12,r=Math.floor(size/2),list=[];
 const shift=(x,step)=>area.i-r+(x-area.i+r+step+size)%size;
 for(let slot=0;slot<9;slot++){
  const start=7+slot%3,end=start+9;
  const commute=hour===start||hour===end;
  const working=hour>start&&hour<end;
  const home=working?shift(i,-1):i;
  const id='local-'+home+'-'+j+'-'+slot;
  list.push({id,slot,home,work:shift(home,1),family:Math.floor(slot/3),
   phase:commute?'通勤':working?'工作':hour>=18&&hour<21?'散步':'居家',
   venue:working?0:commute||hour>=18&&hour<21?-1:1})
 }
 return list
}
// Unit one on each outer residential street. Parcel keys use the same
// north/south namespace as the existing walking-map save.
export function apartment(index){
 const w=wards[index],i=w.i+(w.city===1&&w.n===22?3:5),j=w.j+4;
 const block=blockKey(i,j);
 return {city:w.city,name:w.name+'公寓',i,j,id:'road-'+(block*4+1)}
}
