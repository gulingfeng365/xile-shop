import {streetTop,streetInset} from './city2d-grid.js';
import {parcels} from './city2d-parcels.js';
import {national,blockKey} from './city2d-grid.js';
import {cities} from './city2d-jobs.js';
import {makeCityPlace} from './city2d-place.js';
import {placeTower} from './city2d-towers.js';
import {regionStyle} from './city2d-cities.js';

export const builds=[
 {name:'街坊公寓',use:'residential',cost:360,floors:5},
 {name:'生鲜小店',use:'retail',cost:240,floors:2},
 {name:'社区诊所',use:'healthcare',cost:420,floors:2},
 {name:'社区学堂',use:'education',cost:320,floors:2}
];
export const sites=new Map(),districtSites=[];
if(national)for(const [index,{i,j}] of parcels.entries()){
 const key=blockKey(i,j),city=Math.floor(index/2);
 const group=[2,3].map(slot=>({city,i,j,slot,key,id:'road-'+(key*4+slot),
  phase:slot===2?'vacant':'derelict',name:(index%2?'乙':'甲')+(slot===2?'区建设用地':'区废弃厂房')}));
 sites.set(key,group);districtSites.push(...group)
}
export const byDoor=new Map(districtSites.map(q=>[q.id,q]));
export function structure(q,entry){
 const phase=entry?.phase??q.phase;
 if(phase==='open'&&entry.exterior&&entry.building){
  return {name:'试建住宅',use:'civic',floors:entry.exterior.floors.length,buildingId:'trial-site:'+entry.building};
 }
 if(phase==='open'){
  const build=builds[entry.kind],floors=entry.floors??build.floors,place=entry.place;
  const tower=placeTower({buildingId:place?.buildingId||q.id,floors,use:build.use,city:regionStyle(q.city)});
  return {...build,floors,...(tower?{tower}:{}),...(place?{buildingId:place.buildingId,place}: {})}
 }
 const name={vacant:'预留建设用地',derelict:'废弃厂房',clearing:'拆除施工',building:'新楼施工'}[phase];
 return {name,use:'civic',height:phase==='vacant'?42:116,projectId:phase}
}
export function settleSites(s,now){
 let changed=false;
 for(const q of Object.values(s.development||{})){
  if(q.until==null||q.until>now)continue;
  q.phase=q.phase==='building'?'open':'vacant';delete q.until;changed=true
 }
 return changed
}
export function develop(s,a,spot,check){
 const q=byDoor.get(a.id);
 check(q&&spot?.room==='street','请先前往建设用地');
 const plotIndex=q.key*4+q.slot;
 const x=q.i*840+(q.slot===2?180:640)+(plotIndex%3-1)*10,y=streetTop(q.j)+streetInset(q.j)+520;
 check(Math.hypot(x-spot.x,y-spot.y)<86,'请在地块告示牌前办理');
 const records=s.development??={},phase=records[q.id]?.phase??q.phase;
 const clear=a.kind===-1,plan=Number.isInteger(a.kind)&&builds[a.kind];
 check(clear?phase==='derelict':phase==='vacant'&&plan,'地块状态已变化，请重新查看');
 const builder=s.firms.filter(f=>f.sector===9&&f.open&&!f.sealed&&f.stock>0)
  .sort((a,b)=>Number(b.city===q.city)-Number(a.city===q.city)||b.stock-a.stock)[0];
 check(builder,'营造社排期已满');
 const cost=clear?60:plan.cost;
 builder.stock--;builder.cash+=cost;
 const revision=(records[q.id]?.revision||0)+1,floors=clear?0:plan.floors;
 const place=!clear&&cities[q.city]?.id?makeCityPlace({buildingId:'city-site:'+q.id+':'+revision,settlementId:cities[q.city].id,
  floors,floorsKnown:true,capacity:0,capacityKnown:false,occupancyKnown:false,doorXY:[Math.round(x),Math.round(y)],
  state:'available',revision,sourcePlotId:q.id,sourceBlock:{i:q.i,j:q.j,slot:q.slot,key:q.key},legacyAddress:q.id,
  identityQuality:'site-development',use:plan.use}):null;
 records[q.id]={kind:a.kind,floors,revision,phase:clear?'clearing':'building',until:s.now+(clear?10:30)*60000,builder:builder.name,...(place?{place}:{})};
 return [-cost,builder.name+'承接'+(clear?'拆除工程':'新建'+plan.name)+' · 已支付 '+cost+' 元']
}
