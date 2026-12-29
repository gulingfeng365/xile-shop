// Public place lookup over one openMapSnapshot. Never resolve a room, read
// an actor, claim a workplace or change the guide/position during a search.
import {territories} from './city2d-territories.js';
import {buildingPrefix,expectRevision} from './city2d-map-contract.js';
import {addressOf,streetIntervals,historicalStreet} from './city2d-rebuild-place-roads.js';

const districts=territories.filter(t=>t.tier==='district');
const cities=territories.filter(t=>t.tier==='city');
const states=territories.filter(t=>t.tier==='state');
const count=rows=>Math.max(0,Math.min(12,Number.isSafeInteger(rows)?rows:0));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const d2=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;
const compare=(a,b)=>a.d-b.d||(a.id<b.id?-1:a.id>b.id?1:0);
const same=(p,q)=>p[0]===q[0]&&p[1]===q[1];
const styles={detached:'独立住宅',lowrise:'低层住宅',midrise:'多层公寓',tower:'高层公寓'};

function scopeOf(text,here){
  const state=states.find(t=>text.startsWith(t.name));
  if(state)text=text.slice(state.name.length);
  const city=cities.find(t=>text.startsWith(t.name));
  if(city)text=text.slice(city.name.length);
  const district=districts.find(t=>text.startsWith(t.name));
  if(district)text=text.slice(district.name.length);
  const local=districts.find(t=>t.id===here);
  const ids=districts.filter(d=>(!state||d.id.startsWith(state.id+'-'))&&
    (!city||d.parentId===city.id)&&(!district||d.id===district.id)).map(d=>d.id);
  return {text,ids,state:state?.id,city:city?.id,district:district?.id,here,localCity:local?.parentId};
}

export function describePlace(lot,pin){
  const addr=addressOf(lot);
  if(!addr)return null;
  const {label,...place}=addr;
  return place;
}

function settlementOf(lot,area,addr){
  // The first issued serial is public. Existing legacy names do not
  // necessarily contain the settlement, so read it from the same ledger.
  const id=lot.settlementId;
  const source=lot.id.startsWith('xlb-')?lot:area.locate(buildingPrefix(id)+'1');
  if(source?.settlementId===id){
    const title=styles[source.spec.type]??source.spec.label??source.spec.type;
    const n=source.name.lastIndexOf(title+' ');
    if(n>0&&/^[1-9]\d*号$/.test(source.name.slice(n+title.length+1)))return source.name.slice(0,n);
  }
  return id.includes('/main/')?addr.cityName:addr.districtName;
}
function publicDoor(lot,area,pin){
  const {id,name,point,district,settlementId,spec:{kind,use,type}}=lot;
  const place=describePlace(lot,pin);
  if(!place||area.district!==district)throw Error('invalid public place');
  return {id,name,point:[...point],district,city:place.city,settlementId,
    settlementName:settlementOf(lot,area,place),kind,use,type,place};
}

function roadWindows(scope,where){
  const {text,here,ids}=scope,known=historicalStreet(text),rows=[];
  if(!/(?:路|街|巷|道|段)(?:\d{1,4}号?)?$/u.test(text))return rows;
  for(const id of ids){
    if(!scope.district&&!scope.city&&!scope.state&&!known&&id!==here)continue;
    for(const row of streetIntervals(id,text)){
      const {axis,normal,from,to}=row;
      // around() is local and bounded. Stay comfortably below its 100-tile
      // cap and search a 2-unit strip astride the actual street centerline.
      for(let a=from;a<to;a+=43200){
        const b=Math.min(to,a+43200);
        const rect=axis?[normal-1,a,2,b-a]:[a,normal-1,b-a,2];
        const d=(where[1-axis]-normal)**2+Math.max(0,a-where[axis],where[axis]-b)**2;
        rows.push({id,d,rect,row});
      }
    }
  }
  return rows.sort(compare);
}
async function streetHits(view,scope,where,limit){
  const best=[],seen=new Set(),loaded=new Map(),{pin}=view;
  for(const {id,rect,row} of roadWindows(scope,where)){
    if(!loaded.has(id)){
      // District-qualified addresses need just one shard. A city has up
      // to six. A broad query never reads the whole country.
      if(loaded.size>=6)continue;
      loaded.set(id,await view.district(id,pin));
    }
    const area=loaded.get(id);
    for(const b of area.around(rect))for(const lot of b.lots){
      const s=lot.point[row.axis];
      if(s<row.from||s>=row.to||seen.has(lot.id))continue;
      const addr=addressOf(lot);
      if(!addr||addr.street!==row.street||addr.section!==row.section||
        row.number!==null&&row.number!==addr.number)continue;
      seen.add(lot.id);
      best.push({id:lot.id,d:d2(lot.point,where),lot,area});
      best.sort(compare);
      if(best.length>limit)best.pop();
    }
  }
  return best;
}

export async function searchPlaces(view,term,{point:where,limit=12}={}){
  if(typeof term!=='string'||!term.length||term.length>80||!point(where)||!count(limit))return [];
  const text=term.normalize('NFKC').toLowerCase().replace(/[ ·]/g,'');
  if(!text||text.length>80||!/^[\p{Script=Han}a-z0-9]+$/u.test(text))return [];
  const pin=view.pin,here=view.districtAt(...where);
  const scope=scopeOf(text,here);
  // A few signed arterial names start with the full name of their city.
  if(scope.city&&!scope.district&&historicalStreet(text))scope.text=text;
  const hits=await streetHits(view,scope,where,count(limit));
  const rows=[];
  for(const {id,lot,area} of hits){
    const check=await view.locate(id,pin);
    if(!check||check.id!==id||check.name!==lot.name||check.district!==lot.district||
      check.settlementId!==lot.settlementId||!same(check.point,lot.point))
      throw Error('inconsistent place directory');
    rows.push(publicDoor(check,area,pin));
  }
  expectRevision(view.pin,pin);
  return rows;
}
