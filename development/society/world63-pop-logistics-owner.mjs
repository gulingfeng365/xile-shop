// Depends on #518 shared bound-service reader. Never grants a job, performs
// movement, writes attendance, or reserves/pays wages. A three-person sector
// needs the future shared scene adapter to support three actual workers.
import {sectorSceneActions} from './world63-pop-media-bootstrap.mjs';
import {createBoundServiceReaders} from './world63-pop-media-owner.mjs';
import {openLogistics,logisticsScope,logisticsEmployer} from './world63-pop-logistics-depot.mjs';
export function createLogisticsServiceOwner(db){
 const no=()=>({ok:false,formal:false,reason:'bound-logistics-duty-unavailable'});
 async function service(){const b=await createBoundServiceReaders(db,logisticsScope,logisticsEmployer,[2,3,4]);return b&&openLogistics({db,scope:logisticsScope,...b})}
 const motion=sectorSceneActions(db,8);
 return {
  async get(role){const s=await service(),scene=await motion.get(role),v=s&&await s.view();return v?.ok||scene?{...(v?.ok?v:{ok:true,formal:false}),...(scene?{scene:scene.scene}:{})}:no()},
  async action(input,role){
   if(['start-commute','advance-commute','check-in','wait-for-shift','service-task'].includes(input?.action))return await motion.action(input,role)??no();
   if(!input||!['warehouse','courier','dispatcher'].includes(role))return no();
   const permitted={warehouse:['receive','sort','handoff'],courier:[],dispatcher:['sign']};
   if(!permitted[role].includes(input.action)||Object.keys(input).length!==1)return no();
   const s=await service(),v=s&&await s.view();if(!v?.ok||v.formal!==false||typeof v.bill!=='string'||!Number.isInteger(v.units))return no();
   return s.execute(input.action,{bill:v.bill,units:v.units});
  }
 };
}
