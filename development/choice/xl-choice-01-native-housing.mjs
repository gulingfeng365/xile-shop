import {homeMarketView,homeTerm} from '../society/home-market.mjs';
import {apartment} from '../../site/city2d-atlas.js';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
// Private native market projection. The current original role/home source
// and separately verified legal rights scope must be supplied by their owners.
// Existing native market quotes alone are not proof of formal nationwide rights.
export const choiceNativeHousingAuthority=Symbol('original housing market and rights readers');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const deny=()=>({ok:false,complete:false,options:[],authorizesLease:false,authorizesTitle:false});
export function projectNativeHousing({scope,state,owner,verifiedRights,city,operation,expiresAt}={},authority){
 if(authority!==choiceNativeHousingAuthority||!key(scope?.epochId)||!nat(scope.worldVersion)||!nat(scope.worldMs)||!key(scope.regionId)||
    !nat(city)||!catalogue.cities[city]||!['rent','buy'].includes(operation)||!nat(expiresAt)||expiresAt<=scope.worldMs||
    owner?.authorityVerified!==true||!same(owner.scope,scope)||!key(owner.actorId)||!Object.hasOwn(state?.people??{},owner.actorId)||state.now!==scope.worldMs||
    !nat(state.tick)||!['isolated-original-native','formal-rights-owner-reviewed'].includes(owner.mode)||
    verifiedRights?.authorityVerified!==true||!same(verifiedRights.scope,scope)||verifiedRights.actorId!==owner.actorId||verifiedRights.city!==city||
    verifiedRights.tick!==state.tick||verifiedRights.mode!==owner.mode||!Array.isArray(verifiedRights.verifiedAvailableUnits)||
    verifiedRights.verifiedAvailableUnits.some(x=>!nat(x))||new Set(verifiedRights.verifiedAvailableUnits).size!==verifiedRights.verifiedAvailableUnits.length)return deny();
 try{
  const view=homeMarketView(state,owner.actorId);
  if(view.term!==homeTerm||!nat(view.revision)||!Array.isArray(view.quotes))return deny();
  const actual=new Map(catalogue.cities[city].listings.map(x=>[x[0],x]));
  const verified=new Set(verifiedRights.verifiedAvailableUnits);
  if([...verified].some(n=>!actual.has(n)))return deny();
  const options=[];
  for(const q of view.quotes){
   if(!Array.isArray(q)||q.length!==3||!q.every(nat)||q[1]<1||q[2]<1)return deny();
   const [unit,rent,buy]=q,listing=actual.get(unit);if(!listing)continue;
   const house=apartment(unit);
   if(house?.id!=='road-'+listing[1]||house.city!==city)return deny();
   const price=operation==='rent'?rent:buy;
   // Use the original market unit only. Do not expose arbitrary room numbers,
   // occupants, private address lookup, estimated square metres or price term.
   const availability=verified.has(unit)?'available':'unknown';
   options.push({id:'native-home:'+unit+':'+operation,version:[scope.worldVersion,view.revision,operation,unit,price,state.tick].join(':'),
    source:'original-native-home-market',label:house.name+' · '+(operation==='rent'?'租用七天（'+homeTerm+'班）':'购买产权')+' · 房源 '+unit,
    scope,updatedAt:scope.worldMs,expiresAt,availability,
    reason:availability==='available'?'original-market-and-reviewed-rights':'formal-rights-unknown',metrics:{totalCost:price}});
  }
  if(new Set(options.map(o=>o.id)).size!==options.length)return deny();
  return {ok:true,complete:verifiedRights.complete===true,options,authorizesLease:false,authorizesTitle:false};
 }catch{return deny()}
}
