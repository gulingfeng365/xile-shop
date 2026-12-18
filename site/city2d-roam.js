import {installStreetLights,prepareRoadPlantings,localFootwaySpan,parkingBays,pedestrianRoadPlace,roadCenter} from './city2d-streets.js';
import {cartBay} from './city2d-market.js';
import {coreStops,blocker} from './city2d-geometry.js';
import {workLayer,replacePlots} from './city2d-works.js';
import {landmarks} from './city2d-institutions.js';
import {sites,structure,byDoor} from './city2d-development.js';
import {assignedLandscape} from './city2d-landscape.js';
import {countryside,urbanFootprint,project} from './city2d-nation.js';
import {national,coreX,coreY,coreI,coreJ} from './city2d-grid.js';
import {capitals,expansion,regionStyle,reserveAt} from './city2d-cities.js';
import {schoolSites} from './city2d-schools.js';
import {terminalAt,stationDoors,railPlantings} from './city2d-hubs.js';
import {planRoads,prepareRoad} from './city2d-network.js';
import {skyline} from './city2d-towers.js';
import {corridor,shapeAvenue} from './city2d-corridors.js';
import {post} from './city2d-service.js';
import {areaAt,districtPlan} from './city2d-atlas.js';
import {layouts,towns,industries,address,frontage} from './city2d-jobs.js';
import {column,row,width,height,offset,makeBlock} from './city2d-region.js?v=r71';

// A permanent address is independent of exploration order and cache eviction.
import {across,deep,north,speed,blockKey,blockCoords,legacyBlock} from './city2d-grid.js';
export {across,deep,north,speed};
export const districts=[
  ['银杏路',0,0,'urban','银杏路站'],
  ['湖畔公园',1,1,'lake','湖心桥'],
  ['风车原',64,6,'field','麦田风车'],
  ['青松岭',210,82,'forest','山林瞭望塔'],
  ['南湾港',420,176,'coast','白帆灯塔'],
  ['红枫谷',1050,330,'forest','红枫山庄'],
  ['星野城',1715,42,'urban','星野天文台'],
  ['向阳农场',2200,792,'field','向阳牧场'],
  ['云港市',2795,410,'urban','云港天象馆'],
  ['杏仁镇',3110,865,'field','杏仁磨坊'],
  ['北辰港',0,-1309,'coast','极光灯塔'],
  ['雪杉岭',0,-890,'forest','雪杉缆车站'],
  ['白桦镇',0,-315,'field','白桦磨坊'],
  ['冰镜湾',1400,-1250,'coast','望冰塔'],
  ['霜河城',820,-545,'urban','北辰星馆'],
  ['云顶牧场',2490,-775,'field','云顶牧场'],
  ['长桥港',3180,-1120,'coast','长桥灯塔'],
  ['茶山驿',0,1450,'forest','茶山观景台'],
  ['花田镇',0,2010,'field','花田风车'],
  ['椰风港',0,2608,'coast','椰风灯塔'],
  ['南湖城',1050,1740,'urban','南湖天文馆'],
  ['稻香原',1520,2370,'field','稻香磨坊'],
  ['青竹谷',2450,1870,'forest','竹海瞭望台'],
  ['珊瑚湾',3300,2550,'coast','珊瑚灯塔'],
  ['东海岸',3358,1298,'coast','日出灯塔']
].map(([name,i,j,...rest])=>[name,i+coreI,j+coreJ,...rest]);
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0
}
export function district(i,j){
  if(i===coreI+1&&j===coreJ+1)return districts[1];
  let found=0,best=Infinity;
  for(let n=0;n<districts.length;n++){
    if(n===1)continue;
    const [,a,b]=districts[n];
    // Do not re-zone previously generated streets or their saved homes.
    if(j>=0&&j<1300&&(b<0||b>=1300))continue;
    const d=(i-a)**2+(j-b)**2;
    if(d<best){best=d;found=n}
  }
  return districts[found]
}
const uses=['residential','retail','civic','office','education','residential','healthcare','retail'];
const neighborhoods=new Map();
layouts.forEach((blocks,city)=>blocks.forEach(([i,j],n)=>{
 const bend=city>=3?Math.round(18*Math.sin(city+n)):[[0,-32,36,-12,20,0],[52,52,52,-46,-46,-46],[-56,42,56,40,-38,-56]][city][n];
 // Keep the original named Cloud Port basin. A regional dockyard
 // theme elsewhere is not a verified water feature or navigation stop.
 const portBasin=national&&city===1&&i===capitals[1].i&&j===capitals[1].j;
 neighborhoods.set(i+','+j,{city,n,bend,pond:national&&city===2&&n===5,portBasin,cover:national?(n+city)%4:undefined})
}));
import {pairs} from './city2d-rail-land.js';
const relocation=new Map();
if(!national)for(const [a,b,flags] of pairs){relocation.set(a,[b,flags>>1]);relocation.set(b,[a,flags&1])}
function genericPlots(key,dense,terrain,zone,reserve,center,years){
    const plots=Array.from({length:4},(_,n)=>{
      const id=key*4+n,r=hash(id),plot={plotId:'road-'+id,terrain};
      const developed=!reserve&&r%100<(dense?84:17)+Math.min(12,years)||center;
      const use=uses[(r>>>8)%uses.length];
      return {plot,id,b:developed?{use,floors:2+r%7}:null}
    });
    if(!reserve&&!dense&&!plots.some(p=>p.b)&&hash(key)%3===0){
      plots[1].b={use:'retail',floors:1,name:zone==='field'?'田边小铺':zone==='coast'?'海鲜小铺':'林间驿站'}
    }
    return plots
}
// The existing ordinary office, not a station, rental unit or public institution.
function installCloudMansionNorthDoor(tile,world){
 if(tile.key!==222682643||tile.avenue||tile.terminal||tile.harbor||tile.lake||tile.water||tile.network?.spine)return;
 const id='road-890730573',lot=tile.lots[1],stop=tile.stops[id];
 if(!stop||lot?.plotId!==id||lot.name!=='潮生公馆'||lot.use!=='office'||lot.address?.area?.city!==1||
    lot.owner||lot.rebuilt||lot.sector!=null||lot.firm!=null||lot.schoolIndex!=null||
    lot.officeCode||lot.closed||lot.site||lot.tower||lot.branch!=null||lot.terminal||lot.original)return;
 const {u,v,w,footprint}=lot,wall=[u,v-footprint],apron=[u,wall[1]-24];
 const bend=[u,36],curb=[506.00058336160293,36];
 // Exact survey guard: changed parcel or street must keep its original entrance.
 if(u!==636.5||tile.y+v!==7697130||tile.y+apron[1]!==7696842||
    stop[0]!==tile.x+u||stop[1]!==tile.y+v+30)return;
 const bays=parkingBays(tile),span=localFootwaySpan(tile,'vertical',curb[1],Math.sign(curb[0]-roadCenter(tile,curb[1])),bays);
 if(!span||curb[0]<span[0]||curb[0]>span[1])return;
 const line=[[u,wall[1]-20],apron,bend,curb];
 for(let i=1;i<line.length;i++){
  const [x,y]=line[i-1],[a,b]=line[i],steps=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)));
  for(let j=0;j<=steps;j++){
   const p=x+(a-x)*j/steps,q=y+(b-y)*j/steps,X=tile.x+p,Y=tile.y+q;
   if(p<0||p>=840||q<0||q>wall[1]-20||world.at(X,Y)!==tile||
      blocker('street',X,Y,world,true)||pedestrianRoadPlace(tile,X,Y)||
      bays.some(bay=>Math.abs(p-bay.x)<bay.length/2+24&&Math.abs(q-bay.y)<22))return;
  }
 }
 const [x,y]=[tile.x+apron[0],tile.y+apron[1]];
 if(Object.entries(tile.stops).some(([other,q])=>other!==id&&Math.hypot(x-q[0],y-q[1])<58))return;
 lot.frontage={side:'north',wall,apron,orbitFace:2,eyeFace:0,span:w};
 tile.stops[id]=[x,y,...stop.slice(2)];
}
export function expand(world,years,register,survey=false){
  const core=world.at,coreW=world.w,coreH=world.h,cache=new Map();
  const shops=new Map(),cleared=new WeakSet();
  let busGroundRevision=0;
  world.busGroundRevision=()=>busGroundRevision;
  function syncFronts(firms){
    const next=new Map();
    for(const [firm,f] of firms.entries())for(const index of f.sites||[]){
      const {i,j,slot,id}=frontage(f.city,index),key=blockKey(i,j);
      if(!next.has(key))next.set(key,[]);
      next.get(key)[slot]={id,firm,form:f.form,sector:f.sector,city:f.city,
        name:f.name+(index!==f.sites[0]?'分店':''),closed:!f.open||!!f.sealed}
    }
    for(const [key,entries] of next){
      if(JSON.stringify(shops.get(key))===JSON.stringify(entries))continue;
      busGroundRevision++;shops.set(key,entries);
      const old=cache.get(key);
      if(!old)continue;
      cache.delete(key);register(old,false);
      for(const lot of old.lots)world.venues.delete(lot.plotId);
      const fresh=at(old.x,old.y);
      fresh.changed=true
    }
  }
  let works=new Map();
  function syncWorks(records){
    if(!national)return;
    const next=workLayer(records),prev=works;works=next;
    for(const key of new Set([...prev.keys(),...next.keys()])){
      const old=cache.get(key);
      if(JSON.stringify(prev.get(key))===JSON.stringify(next.get(key)))continue;
      busGroundRevision++;if(!old)continue;
      cache.delete(key);register(old,false);
      for(const lot of old.lots)world.venues.delete(lot.plotId);
      at(old.x,old.y).changed=true
    }
  }
  let development={};
  function syncSites(records={}){
    if(!sites.size)return;
    const changed=new Set();
    for(const id of new Set([...Object.keys(records),...Object.keys(development)])){
      if(records[id]?.phase!==development[id]?.phase&&byDoor.has(id))changed.add(byDoor.get(id).key)
    }
    development=Object.fromEntries(Object.entries(records).map(([id,q])=>[id,{...q}]));
    if(changed.size)busGroundRevision++;
    for(const key of changed){
      const old=cache.get(key);
      if(!old)continue;
      cache.delete(key);register(old,false);
      for(const lot of old.lots)world.venues.delete(lot.plotId);
      at(old.x,old.y).changed=true
    }
  }
  function at(x,y){
    if(x<0||y<world.top||x>=world.w||y>=world.h)return;
    if(x>=coreX&&x<coreX+coreW&&y>=coreY&&y<coreY+coreH){
      const tile=core(x,y);
      if(tile&&!cleared.has(tile)){if(national&&tile.key)prepareRoadPlantings(tile);railPlantings(tile);
        if(national)installStreetLights(tile,tile.key?[]:Object.values(coreStops).map(s=>s[4]));cleared.add(tile)}
      return tile
    }
    const i=column(x),j=row(y),key=blockKey(i,j);
    if(cache.has(key))return cache.get(key);
    const old=legacyBlock(i,j)||national&&(landmarks.some(q=>q.i===i&&q.j===j)||districts.some(([,a,b])=>i===a&&j===b));
    const unplanned=!old&&!shops.has(key)&&!areaAt(i,j)&&!terminalAt(i,j)&&!corridor(i,j);
    const urban=unplanned&&urbanFootprint(i,j);
    const reserve=unplanned&&!urban&&(national?countryside(i,j):reserveAt(i,j));
    const [name,a,b,zone,title]=reserve?[reserve.name,Infinity,Infinity,reserve.zone]:district(i,j);
    const distance=Math.hypot(i-a,j-b);
    const center=distance===0;
    const dense=!!urban||!reserve&&(distance<(zone==='urban'?32:5)||(i%37<5&&((j%23)+23)%23<5));
    const terrain=dense?'urban':zone==='urban'?'forest':zone==='coast'?'waterfront':zone==='forest'?'forest':'farmland';
    const plots=genericPlots(key,dense,terrain,zone,reserve,center,years);
    if(urban){
     for(const lot of plots){
      const {plot,b,id}=lot;
      if(!b)continue;
      b.city=urban.city;
      if(urban.distance>.65){
       if(hash(id+51)%100<(urban.distance-.65)*135){
        plot.terrain='forest';lot.b=null
       }else b.floors=Math.max(2,Math.round(b.floors*(1.35-urban.distance)))
      }
     }
    }
    if(center){
      plots[0].b={use:'civic',floors:1,name:title,height:240};
      plots[1].b={use:'retail',floors:2,name:name+'集市'};
      plots[2].b={use:'residential',floors:3,name:name+'民宿'};
    }
    const harbor=zone==='coast'&&j===b&&Math.abs(i-a)<=2;
    if(harbor)for(const plot of plots.slice(0,2))if(plot.b&&!plot.b.height)plot.b.floors=1;
    const place=neighborhoods.get(i+','+j);
    if(place){
      const {city,n}=place;
      for(const [k,p] of plots.entries()){
        if(k<2){
          const sector=n*2+k,site=address(city,sector);
          p.plot.plotId=site.id;
          p.b={sector,name:site.name,use:industries[sector].use,height:[187,146,175,250,182,174,98,190,111,234,94,162][sector]}
        }else{
          p.plot.terrain=city===2?'farmland':'urban';
          p.b=city===2&&k===2||city===1&&k===3?null:{use:k===2?'residential':'retail',floors:2,
            name:city>=3?towns[city]+(k===2?'职工公寓':'街坊商行'):[['杏花里','文庙茶楼'],['海员公寓','码头'],['荷塘','松林民宿']][city][k-2]}
        }
      }
    }
    shops.get(key)?.forEach(({id,firm,sector,city,name,closed,form},slot)=>{
      const plot=plots[slot];
      plot.plot.plotId=id;
      plot.b={firm,sector,city,name,closed,form,use:industries[sector].use,height:sector===6?94:168}
    });
    const area=!place&&!center&&!harbor&&!shops.has(key)&&areaAt(i,j);
    const plan=area?districtPlan(i,j,area,plots,hash(key)):place;
    if(area&&area.city<towns.length){
      for(const branch of [1,2]){
        const station=post(area.city,branch);
        if(station.i!==i||station.j!==j)continue;
        const p=plots[branch+1];
        p.plot.plotId=station.id;p.plot.terrain='urban';
        p.b={use:'civic',branch,city:area.city,height:branch===1?119:110,name:towns[area.city]+station.name}
      }
    }
    // The waterfront bridge is straight. Do not bend its collision lane
    // across the water when a civic quarter shares the harbour tile.
    if(harbor&&plan)plan.bend=0;
    const arterial=corridor(i,j),record=works.get(key);
    let network=planRoads(i,j,plan,arterial);
    if(record?.junction!=null){
      network=record.junction?{closed:record.junction}:undefined;
      if(plan)plan.bend=0
    }
    const terminal=terminalAt(i,j);
    if(terminal){
     const p=plots[terminal.slot];
     p.plot.plotId='metro-'+key;
     p.plot.terrain='urban';
     p.b={name:terminal.name,use:'civic',height:terminal.slot<2?168:94}
    }
    const generic=!(area||arterial||place||center||harbor||terminal||shops.has(key)||network||reserve);
    // Only ordinary procedural lots are exchanged. The counterpart's
    // generation recipe is evaluated directly, never through the tile cache.
    if(!survey&&generic){
      for(const [slot,plot] of plots.entries()){
        const pair=relocation.get(plot.id);
        if(pair==null)continue;
        const [other,denseOther]=pair;
        const sourceKey=Math.floor(other/4),source=blockCoords(sourceKey);
        const moved=genericPlots(sourceKey,denseOther,terrain,zone,false,false,years)[other%4];
        // The catalogue and facade follow the original address across the tracks.
        moved.variant=(other*7+source.i+source.j+2*((other%4)>>1))%4;
        plots[slot]=moved
      }
    }
    if(!survey&&sites.has(key))for(const q of sites.get(key)){
      const plot=plots[q.slot];
      if((!plot.b||urban)&&plot.plot.plotId===q.id)plot.b=structure(q,development[q.id])
    }
    const office=landmarks.find(q=>q.i===i&&q.j===j);
    if(office&&plots[0].plot.plotId===office.id)
      plots[0].b={use:'civic',name:office.name,officeCode:office.code,height:198};
    const school=schoolSites.get(key);
    if(school&&plots[0].plot.plotId===school.id)
      plots[0].b={use:'education',name:school.name,city:school.city,height:110+school.stage*15+school.grade*8};
    if(record)replacePlots(plots,record);
    const tile=makeBlock(i,j,key,plots,world.venues,plan,!!network?.spine);
    if(national){
      // Exactly the tile centre in the shared coordinate frame; no coordinate-
      // hash biography or interpolation from the nearest city.
      tile.landscape=assignedLandscape(...project(tile.x+width/2,tile.y+(560+tile.dy)/2));
    }
    if(record){
      tile.roadWorks=record.pending;
      for(const slot of Object.keys(record.lots))tile.lots[slot].rebuilt=true
    }
    if(school&&tile.lots[0].plotId===school.id){
      tile.lots[0].schoolIndex=school.index;
      tile.lots[0].city=school.city
    }
    if(survey&&generic)tile.generic=genericPlots(key,dense,terrain,zone,false,false,12);
    if(reserve){
      tile.wilderness=true;
      tile.stops['stop'+key][2]='公路休息点';
      tile.stops['stop'+key][3]='呼叫接驳'
    }
    if(area){
      tile.place=plan;
      for(const [slot,lot] of tile.lots.entries())lot.address={area,i,j,slot}
    }
    if(arterial)shapeAvenue(tile,i,j,arterial,network?.tunnel,!!network?.spine);
    skyline(tile,i,j);
    tile.climate=national?(j<3000?'snow':null):j<=-650?'snow':j>=1850?'tropic':null;
    tile.rural=!dense;tile.zone=zone;tile.center=center;tile.area=name;
    if(urban){
     tile.zone='urban';tile.area=towns[urban.city]+(urban.distance<.65?'城区':'近郊');
     if(urban.city===0&&Math.hypot(i-coreI,j-coreJ)<=12)tile.area='银杏路';
     tile.urbanCity=urban.city;
     for(const lot of tile.lots)lot.city??=urban.city
    }
    if(area){tile.area=area.name+' · '+plan.street;tile.rural=false;tile.zone=['urban','coast','forest'][regionStyle(area.city)]}
    if(reserve?.tier!=null){
      tile.roadTier=reserve.tier;tile.stops['stop'+key][2]=reserve.name+'休息点';
    }
    if(national&&terminal){tile.rural=false;tile.zone='urban';tile.area=terminal.name+'站前路'}
    if(office){tile.area='喜乐城 · 联邦大道';tile.rural=false;tile.zone='urban'}
    if(arterial)tile.area=arterial.road;
    if(shops.has(key)){tile.area=towns[shops.get(key).find(Boolean).city];tile.rural=false}
    if(place){tile.area=towns[place.city];tile.rural=false;tile.place=place}
    prepareRoad(tile,network);
    stationDoors(tile,i,j);
    if(harbor){
      tile.harbor=true;
      tile.trees=tile.trees.filter(([,v])=>v>190);
      tile.boxes=tile.boxes.filter(([,v,w])=>v>170||w>100);
      tile.boxes.push([0,0,network?.spine?260:337,154],[network?.spine?580:496,0,network?.spine?260:344,154]);
    }
    for(const lot of tile.lots)lot.zone=zone;
    if(national&&place?.n===5&&tile.stops['district-'+place.city+'-10']){
      const {x,y,id}=cartBay(place.city);
      tile.stops[id]=[x+37,y+10,'街市','逛街市',[x-33,y-48,66,52]]
    }
    if(national)prepareRoadPlantings(tile);
    railPlantings(tile);
    if(national)installStreetLights(tile);
    if(cache.size>=256){
      const oldest=cache.keys().next().value,block=cache.get(oldest);
      cache.delete(oldest);
      register(block,false);
      for(const lot of block.lots)world.venues.delete(lot.plotId);
    }
    cache.set(key,tile);
    if(national&&!survey&&tile.key===222682643)installCloudMansionNorthDoor(tile,world);
    register(tile,true);
    return tile
  }
  return Object.assign(world,{w:across*width,top:-north*height,h:deep*height-offset,at,syncFronts,syncSites,syncWorks})
}
