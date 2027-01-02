// Reuse the original native listing catalogue and A source-only registry.
// Public building/entrance identity never establishes lawful marketplace supply,
// room area, habitation, access or ownership. Cache only public membership.
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {apartment} from '../../site/city2d-atlas.js';
import {territories} from '../../site/city2d-territories.js';
export const nativeHousingMapAuthority=Symbol('original public A registry read owner');
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const districts=new Map(territories.filter(x=>x.tier==='district').map(x=>[x.id,x.parentId]));
const pinFields=['world','revision','manifestDigest','registryDigest'];
const pinValid=p=>p?.world==='YD'&&typeof p.revision==='string'&&p.revision.length>0&&sha(p.manifestDigest)&&sha(p.registryDigest);
const same=(a,b)=>pinValid(a)&&pinValid(b)&&pinFields.every(k=>a[k]===b[k]);
const pinCopy=p=>Object.fromEntries(pinFields.map(k=>[k,p[k]]));
function membership(registry,pin,listing,seat){
 const [unit,road,floor]=listing,id='road-'+road,h=apartment(unit);
 if(!h||h.id!==id||!nat(floor)||floor<1)return null;
 const get=kind=>registry.readObject({...pin,id,kind});
 const b=get('building'),e=get('public-entrance');
 const valid=(row,kind)=>row?.id===id&&row.kind===kind&&row.category==='residential'&&row.status==='source-record'&&row.activationEligible===false&&row.formalRights===null&&row.actualCapacity===null&&sha(row.recordDigest)&&Array.isArray(row.districtIds)&&row.districtIds.length===1&&districts.get(row.districtIds[0])===seat;
 if(!valid(b,'building')||!valid(e,'public-entrance')||b.districtIds[0]!==e.districtIds[0])return {unit,doorId:id,districtId:null,buildingDigest:null,entranceDigest:null};
 return {unit,doorId:id,districtId:b.districtIds[0],buildingDigest:b.recordDigest,entranceDigest:e.recordDigest};
}
export function createNativeHousingPublicMapReader({getRegistry,maxCities=63}={},authority){
 if(authority!==nativeHousingMapAuthority||typeof getRegistry!=='function'||!nat(maxCities)||maxCities<1||maxCities>63)throw Error('original A public registry read owner required');
 const cache=new Map(),stats={cityLoads:0,hits:0,objectReads:0,pinReads:0,invalidations:0};
 async function current(){const registry=await getRegistry(),pin=await registry?.pin();stats.pinReads++;return pinValid(pin)&&typeof registry?.readObject==='function'?{registry,pin:pinCopy(pin)}:null}
 return Object.freeze({
  async readCity({city,signal}={},auth){
   if(auth!==authority||!nat(city)||!catalogue.cities[city]||signal?.aborted)return null;
   try{
    const c=catalogue.cities[city],p=await current();if(!p||signal?.aborted)return null;
    let entry=cache.get(city);
    if(entry&&same(entry.pin,p.pin)){stats.hits++;cache.delete(city);cache.set(city,entry)}
    else{
     if(entry){stats.invalidations++;cache.delete(city)}
     stats.cityLoads++;const rows=[];
     for(const listing of c.listings){if(signal?.aborted)return null;stats.objectReads+=2;const r=membership(p.registry,p.pin,listing,c.seat);if(!r)return null;rows.push(r)}
     if(rows.length!==30||new Set(rows.map(x=>x.unit)).size!==30)return null;
     entry={pin:p.pin,rows};
    }
    const next=await current();if(!next||signal?.aborted||!same(p.pin,next.pin))return null;
    if(!cache.has(city)&&cache.size>=maxCities)cache.delete(cache.keys().next().value);
    cache.set(city,entry);
    return {city,cityId:c.seat,pin:pinCopy(entry.pin),complete:entry.rows.every(x=>x.districtId!==null),rows:entry.rows.map(x=>({...x})),sourceOnly:true,authorizesRights:false,authorizesBusiness:false};
   }catch{return null}
  },
  async readCurrentPin(auth){if(auth!==authority)return null;try{return (await current())?.pin??null}catch{return null}},
  stats(auth){return auth===authority?{...stats,cachedCities:cache.size}:null}
 });
}
