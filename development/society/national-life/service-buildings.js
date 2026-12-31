// The physical unit is one surveyed plot. Schools comprise up to twelve
// nearby four-storey wings. The ground floor is reception / common space.
// Clinics have a reception floor and two consulting floors. No jobs,
// admission, private household records, fees or formal treatment authority.
import {blockCoords,pixelsPerKm,streetTop} from '../../../site/city2d-grid.js';
import {developTile,connectedRoad,checkFrontage,compass} from './construction-roads.js';

export const serviceSpec=Object.freeze({classSize:24,classFloors:3,wingsPerCampus:12,
  maxCampusMetres:240,clinicRoomsPerFloor:2,clinicFloors:2,visitsPerRoom:15,reservePct:8});
export const wingSeats=serviceSpec.classSize*serviceSpec.classFloors;
export const clinicLimit=serviceSpec.clinicRoomsPerFloor*serviceSpec.clinicFloors*serviceSpec.visitsPerRoom;
const labels=['小学','初中','高中','门诊部'];
const check=(ok,text)=>{if(!ok)throw Error('公共网点校验失败 · '+text)};
export function footprint(code){
 const n=Math.floor(code/8),key=Math.floor(n/4),slot=n%4,coords=blockCoords(key);
 check(Number.isSafeInteger(code)&&n>=40000&&n<2**32&&slot<2&&coords,'地块');
 const {i,j}=coords;
 return {key,slot,door:'road-'+n,i,j,facing:compass[(code%8)>>1],link:code%2?1:-1};
}
export const sameCampus=(first,next)=>Math.hypot((first.i-next.i)*840,
 streetTop(first.j)-streetTop(next.j))<=serviceSpec.maxCampusMetres*pixelsPerKm/1000;

export function serviceSites(city,index){
 check(index?.version===1&&index.city===city.city&&Array.isArray(index.rows),'城市');
 const used=new Set(),serial=new Map();
 return index.rows.map(([position,kind,settlementId,plots])=>{
   const d=city.districts[position],medical=kind===3;
   check(d&&Number.isInteger(position)&&Number.isInteger(kind)&&kind>=0&&kind<=3,'学段或区域');
   check(typeof settlementId==='string'&&settlementId.startsWith(city.id+'/'),'聚居点');
   check(Array.isArray(plots)&&plots.length>=(kind===0?2:1)&&plots.length<=(medical?1:serviceSpec.wingsPerCampus),'楼栋数');
   const main=footprint(plots[0]);
   for(const code of plots){
     const b=footprint(code);
     check(!used.has(b.door)&&sameCampus(main,b),'重复楼栋或校区跨度');
     used.add(b.door);
   }
   const key=d.district+'/'+kind,n=(serial.get(key)??0)+1;
   serial.set(key,n);
   return {id:main.door,i:main.i,j:main.j,name:d.name+'第'+n+labels[kind],city:city.city,district:d.district,
     kind:medical?'medical':'school',...(medical?{}:{stage:kind}),settlementId,plots,
     capacity:medical?clinicLimit:plots.length*wingSeats,source:'initial-service',formal:false,writes:0};
 });
}

export function serviceLayer(city,index){
 const sites=serviceSites(city,index),blocks=new Map(),doors=new Map();
 for(const f of sites)for(const [i,code] of f.plots.entries()){
   const b=footprint(code),medical=f.kind==='medical';
   const lot={...b,city:city.city,district:f.district,facilityId:f.id,
     name:f.name+(medical?'':' · '+(i+1)+'号教学楼'),use:medical?'healthcare':'education',
     levels:1+(medical?serviceSpec.clinicFloors:serviceSpec.classFloors),
     capacity:medical?clinicLimit:wingSeats,formal:false,mayEnter:false,mayRegister:false};
   if(!blocks.has(b.key))blocks.set(b.key,[]);
   blocks.get(b.key).push(lot);
   doors.set(b.door,lot);
 }
 function tile(base,map){
   const group=blocks.get(base.key);
   if(!group)return base;
   const mask=group.reduce((m,b)=>m|(1<<b.slot),0);
   const t=developTile(base,city.city,mask);
   if(!t||t.initialHousing.length!==group.length)return base;
   const link=connectedRoad(t,map);
   for(const b of group){
     const route=t.initialHousing.find(r=>r.slot===b.slot);
     if(!route||route.face!==b.facing||link!==b.link||!checkFrontage(t,route))return base;
     const l=t.lots[b.slot];
     if(l.plotId!==b.door)return base;
     delete l.initialResidence;
     Object.assign(l,{name:b.name,use:b.use,levels:b.levels,h:70+32*b.levels,initialService:b,
       verifiedApproach:route.path.at(-1).map((n,i)=>n+(i?t.y:t.x))});
     t.stops[b.door][2]=b.name;
     t.stops[b.door][3]=b.use==='education'?'学校入口':'门诊入口';
   }
   t.initialServices=t.initialHousing;
   delete t.initialHousing;
   t.initialRoad={link,from:[t.x+420,t.y+440],to:[t.x+420+840*link,t.y+440]};
   return t;
 }
 return {sites,tile,building:door=>doors.get(door)??null,hasBlock:key=>blocks.has(key),buildingCount:doors.size};
}
