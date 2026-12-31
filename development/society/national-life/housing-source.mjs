// Internal, read-only discovery of *new* physical supply. No person,
// assignment, current tenure, transaction or D1 access enters this module.
import {quotas} from './construction-supply.js';
import {noRights} from './city2d-national-streets.js';
import {settlements} from './city2d-national-homes.js';
import {housingMarket,quoteHome} from './housing-market.js';

const check=(v,k)=>{if(!v)throw new RangeError('住宅供给索引 · '+k)};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const family='whole-floor-family',studio='independent-studios';
const restrictions=Object.freeze({...noRights,verified:false,currentLayoutPersisted:false,
 liveGeometryVerified:false,authorizesWrite:false,authorizesPayment:false});
export async function supplyDigest(value){
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const sum=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('');
}
// Within each district/size stratum the model tags units k where
// floor((k+1)*R/N) exceeds floor(k*R/N). The same prefix counts give
// deterministic random access to either tenure without scanning addresses.
function count(span,n,tenure){
 if(tenure==='any')return n;
 const {before,quota,population}=span;
 const renting=Math.floor((before+n)*quota/population)-Math.floor(before*quota/population);
 return tenure==='rental'?renting:n-renting;
}
function lowerBound(n,criterion){
 let a=0,b=n;
 while(a<b){
   const i=a+Math.floor((b-a)/2);
   if(criterion(i))b=i;else a=i+1;
 }
 return a;
}
export async function createCitySupply(city,{model,demand,shard}){
 const code=city.city;
 check(nat(code)&&code<63&&[model.city,demand.city,shard.city,city.homes.city].every(x=>x===code),'城市');
 check(model.stats.units===demand.units&&/^[a-f0-9]{64}$/.test(shard.sha256),'批次');
 const prices=housingMarket(city,demand,true).rows;
 const places=new Map(settlements(city.homes).map(p=>[p.settlementId,p]));
 const byDistrict=new Map(city.homes.districts.map(d=>[d.district,[]]));
 const spans=[];
 let start=0;
 for(const r of demand.rows){
   const rental=quotas(r),offset=[0,0,0,0],list=byDistrict.get(r.district);
   check(list,'地区');
   const price=prices.find(p=>p.district===r.district&&p.locality===r.locality);
   check(price,'片区价格');
   for(const site of r.sites){
     const place=places.get(site.settlementId);
     check(place&&place.district===r.district&&place.locality===r.locality,'聚居点');
     for(let k=0;k<4;k++){
       const add=(units,beds)=>{
         if(!units)return;
         const span={start,units,beds,layoutKind:beds===1?studio:family,settlementClass:place.kind,
           district:r.district,locality:r.locality,settlementId:site.settlementId,
           before:offset[k],population:r.bySize[k],quota:rental[k],price};
         check(Number.isSafeInteger((span.before+units)*span.quota),'分摊精度');
         list.push(span);spans.push(span);start+=units;offset[k]+=units;
       };
       const n=site.bySize[k];
       if(k===0){
         // A final unpaired person gets an entire two-bed family flat.
         add(n-n%2,1);add(n%2,2);
       }else add(n,k+1);
     }
   }
   check(offset.every((n,k)=>n===r.bySize[k]),'地区容量');
 }
 check(start===model.stats.units,'总套数');
 const revision=await supplyDigest(['national-new-supply-v1',code,shard.sha256,shard.levels,
   spans.map(s=>[s.district,s.locality,s.settlementId,s.units,s.beds,s.quota,s.population,
    s.price.rent,s.price.capitalMonths,s.price.affluent])]);
 function candidate(unit,span,quality){
   check(unit&&unit.city===code&&unit.settlementId===span.settlementId&&unit.beds===span.beds&&
     unit.district===span.district&&unit.locality===span.locality&&unit.layoutKind===span.layoutKind,'门牌');
   const {rent,price,pricePerM2,areaM2}=quoteHome(span.price,
     {floor:unit.floor,levels:unit.levels,beds:unit.beds,quality});
   return {...unit,settlementClass:span.settlementClass,revision,...restrictions,
     estimate:{monthlyRent:rent,salePrice:price,pricePerM2,areaM2,quality,affluent:span.price.affluent,
       days:30,binding:false}};
 }
 const keys=['district','locality','settlementId','tenure','beds','layoutKind','quality'];
 function select(options){
   check(options&&Object.keys(options).every(k=>keys.includes(k)),'仅支持供给筛选条件');
   const {district,locality='any',settlementId=null,tenure='any',beds=0,layoutKind='any',quality='standard'}=options;
   check(byDistrict.has(district)&&['any','urban','rural'].includes(locality)&&
     (settlementId===null||places.get(settlementId)?.district===district)&&
     ['any','owned','rental'].includes(tenure)&&nat(beds)&&beds<=4&&
     ['any',family,studio].includes(layoutKind)&&['basic','standard','premium'].includes(quality),'筛选范围');
   const index=[];
   let total=0;
   const match=s=>(!settlementId||settlementId===s.settlementId)&&(!beds||beds===s.beds)&&
     (locality==='any'||locality===s.locality)&&(layoutKind==='any'||layoutKind===s.layoutKind);
   for(const s of byDistrict.get(district)){
     if(!match(s))continue;
     const n=count(s,s.units,tenure);
     if(n)index.push({span:s,first:total,end:total+=n});
   }
   const key=JSON.stringify([revision,code,district,locality,settlementId,tenure,beds,layoutKind,quality]);
   function at(i){
     if(!nat(i)||i>=total)return null;
     const {span,first}=index[lowerBound(index.length,k=>index[k].end>i)];
     const relative=i-first;
     const ordinal=tenure==='any'?relative:lowerBound(span.units,x=>count(span,x+1,tenure)>relative);
     const row=candidate(model.at(span.start+ordinal),span,quality);
     check(tenure==='any'||row.tenure===tenure,'计划用途');
     return row;
   }
   function resolve(homeId){
     const u=model.resolve(homeId);
     if(!u||u.district!==district||tenure!=='any'&&tenure!==u.tenure)return null;
     const span=spans[lowerBound(spans.length,k=>spans[k].start+spans[k].units>u.ordinal)];
     if(!span||!match(span))return null;
     return candidate(u,span,quality);
   }
   function page({cursor=null,limit=64}={}){
     check(nat(limit)&&limit>=1&&limit<=128,'每页 1 至 128 套');
     check(cursor===null||cursor.key===key&&nat(cursor.offset)&&cursor.offset<total,'分页范围或版本已变化');
     const offset=cursor?.offset??0,end=Math.min(offset+limit,total);
     const rows=Array.from({length:end-offset},(_,i)=>at(offset+i));
     return {city:code,district,revision,total,rows,next:end<total?{key,offset:end}:null,...restrictions};
   }
   return Object.freeze({city:code,district,revision,total,at,resolve,page,...restrictions});
 }
 const containsDoor=door=>typeof door==='string'&&!!model.resolve(door+'#101');
 return Object.freeze({contract:'national-new-supply-v1',city:code,total:start,revision,select,containsDoor,...restrictions});
}
