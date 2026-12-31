// Server-side dependency for createInitializedHouseholdHousingLink. Only a
// separate, trusted store of committed layouts can promote a supply plan to
// an address. No API accepts a browser's map, home list, or "verified" bit.
import {reviewSupplyHome} from './housing-geometry.mjs';

const hashes=['manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const scope=['epochId','epochAt',...hashes,'worldVersion','processedWorldMs','originDistrict','baselineCity'];
const fields=['door','floor','floorKey','homeId','exclusiveScope','district','settlementClass','geometrySha',
  'actualIndependentBeds','currentLayoutPersisted','liveGeometryVerified','legacyMarketUnit','nativeMarketListingExact'];
const kinds=['main','satellite','town','village','hamlet','dispersed'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const home=x=>typeof x==='string'&&/^road-[1-9]\d{0,9}#[1-9]\d{0,2}01$/.test(x);
const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const matches=(r,pins)=>r?.verified===true&&r.authorizesWrite===false&&
 Object.keys(pins).every(k=>r[k]===pins[k]);

function append(homeRow,pins,homes,doors,floors){
 const x=pick(homeRow,fields);
 if(!home(x.homeId)||!nat(x.floor)||x.floor<1||x.floor>999||x.homeId!==x.door+'#'+(100*x.floor+1)||
    x.floorKey!==x.door+':'+x.floor||x.district!==pins.originDistrict||!kinds.includes(x.settlementClass)||
    !hash(x.geometrySha)||!nat(x.actualIndependentBeds)||x.actualIndependentBeds<1||x.actualIndependentBeds>128||
    x.currentLayoutPersisted!==true||x.liveGeometryVerified!==true||
    !(x.legacyMarketUnit===null||nat(x.legacyMarketUnit)&&x.legacyMarketUnit<1890)||
    typeof x.nativeMarketListingExact!=='boolean'||x.nativeMarketListingExact&&x.legacyMarketUnit===null||
    !['building','floor'].includes(x.exclusiveScope)||x.exclusiveScope==='building'&&x.floor!==1||
    floors.has(x.floorKey)||doors.get(x.door)==='building'||x.exclusiveScope==='building'&&doors.has(x.door))return false;
 floors.add(x.floorKey);doors.set(x.door,x.exclusiveScope);
 homes.push(x);
 return true;
}

// The new shard is capped at 128. Required legacy addresses are read from
// their original verifier, never replaced by a different address. Do not
// infer private sale/rental eligibility or vacancy from the planned mix.
export function createHousingCatalogueReader({supply,readCurrentMap,readCommittedLayouts,readExisting=null}){
 if(supply?.contract!=='national-new-supply-v1'||typeof readCurrentMap!=='function'||
    typeof readCommittedLayouts!=='function'||readExisting!==null&&typeof readExisting!=='function')
    throw new TypeError('缺少已核验的当前地图、住宅供给或持久化户型读取器');
 return async function readVerifiedHousingCatalogue(env,q){
   try{
     if(!q||Object.keys(q).some(k=>!scope.includes(k)&&k!=='requiredHomeIds')||
        typeof q.epochId!=='string'||!q.epochId||q.epochId.length>240||
        !hashes.every(k=>hash(q[k]))||!nat(q.epochAt)||!nat(q.worldVersion)||!nat(q.processedWorldMs)||
        q.baselineCity!==supply.city||!Array.isArray(q.requiredHomeIds)||q.requiredHomeIds.length>16||
        !q.requiredHomeIds.every(home))return null;
     const pins=Object.freeze(pick(q,scope)),needed=new Set(q.requiredHomeIds);
     const selected=supply.select({district:pins.originDistrict,layoutKind:'whole-floor-family'});
     const first=await readCurrentMap(env,pins);
     if(!matches(first,pins)||!first.map?.at||!hash(first.layoutRevision)||first.supplyRevision!==supply.revision)return null;
     const bind=Object.freeze({...pins,supplyRevision:supply.revision,layoutRevision:first.layoutRevision});
     const homes=[],doors=new Map(),floors=new Set(),legacy=[],required=[];
     for(const id of needed){
       if(!supply.containsDoor(id.split('#')[0]))legacy.push(id);
       else if(selected.resolve(id))required.push(id);
       else return null;
     }
     if(legacy.length){
       if(!readExisting)return null;
       const previous=await readExisting(env,{...pins,requiredHomeIds:legacy.slice()});
       if(!matches(previous,pins)||!Array.isArray(previous.homes)||previous.homes.length!==legacy.length)return null;
       for(const old of previous.homes){
         if(!legacy.includes(old.homeId)||supply.containsDoor(old.door)||!append(old,pins,homes,doors,floors))return null;
       }
     }
     const persisted=await readCommittedLayouts(env,{...bind,requiredHomeIds:required,limit:128});
     if(!matches(persisted,bind)||!Array.isArray(persisted.homes)||persisted.homes.length>128)return null;
     const snapshots=[];
     for(const raw of structuredClone(persisted.homes)){
       if(!raw||raw.currentLayoutPersisted!==true||raw.layoutKind!=='whole-floor-family'||
          raw.exclusiveScope!=='floor'||raw.nativeMarketListingExact!==false||raw.legacyMarketUnit!==null||
          !home(raw.homeId)||!hash(raw.layoutSha)||!hash(raw.geometrySha))return null;
       const review=await reviewSupplyHome(selected,first.map,raw.homeId);
       const u=review?.row;
       if(!u?.supportedByFloorReader||u.layoutSha!==raw.layoutSha||u.geometrySha!==raw.geometrySha||
          u.homeId!==raw.homeId||u.door!==raw.door||u.floor!==raw.floor||u.floorKey!==raw.floorKey||
          u.settlementClass!==raw.settlementClass||u.district!==raw.district||u.beds!==raw.actualIndependentBeds)return null;
       snapshots.push(review.unchanged);
       const row={...pick(u,['door','floor','floorKey','homeId','district','settlementClass','geometrySha']),
         actualIndependentBeds:u.beds,currentLayoutPersisted:true,liveGeometryVerified:true,
         exclusiveScope:'floor',legacyMarketUnit:null,nativeMarketListingExact:false};
       if(!append(row,pins,homes,doors,floors))return null;
     }
     if(!homes.length||homes.length>1000||[...needed].some(id=>!homes.some(h=>h.homeId===id)))return null;
     const last=await readCurrentMap(env,pins);
     if(!matches(last,bind)||!last.map?.at)return null;
     if(!snapshots.every(unchanged=>unchanged(last.map)))return null;
     homes.sort((a,b)=>a.homeId.localeCompare(b.homeId));
     return {...bind,homes,verified:true,authorizesWrite:false,authorizesPayment:false,authorizesHousingRights:false};
   }catch{return null}
 };
}
