// Depends on #518 shared bound-service reader. Never grants a job, performs
// movement, writes attendance, or reserves/pays wages. A three-person sector
// needs the future shared scene adapter to support three actual workers.
import {createBoundServiceReaders} from './world63-pop-media-owner.mjs';
import {openLogistics,logisticsScope,logisticsEmployer} from './world63-pop-logistics-depot.mjs';
export function createLogisticsServiceOwner(db){
 const no=()=>({ok:false,formal:false,reason:'bound-logistics-duty-unavailable'});
 async function service(){const b=await createBoundServiceReaders(db,logisticsScope,logisticsEmployer,[2,3,4]);return b&&openLogistics({db,scope:logisticsScope,...b})}
 return {
  async get(){const s=await service();return s?await s.view():no()},
  async action(input,role){
   if(!input||!['warehouse','courier','dispatcher'].includes(role))return no();
   const permitted={warehouse:['receive','sort','handoff'],courier:[],dispatcher:['sign']};
   if(!permitted[role].includes(input.action)||Object.keys(input).length!==3||typeof input.bill!=='string'||!Number.isInteger(input.units))return no();
   const s=await service();return s?await s.execute(input.action,{bill:input.bill,units:input.units}):no();
  }
 };
}
