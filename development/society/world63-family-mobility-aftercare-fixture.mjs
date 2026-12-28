import assert from 'node:assert/strict';
import {usedValue,quoteCar} from '../../site/city2d-fleet.js';
import {bindFamilySource,familyServiceAuthority,createFamilyService} from './world63-family-mobility-service.mjs';
import {familyCareOffice,familyShopOffice} from './world63-family-mobility-aftercare.mjs';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';

export async function careFixture(env,manifestId,ordinal,operation='sellCar',key='one'){
 const q=await readDispatchPin(env,manifestId,familyDispatchAuthority);
 assert.ok(q);
 const {car}=await env.XILE_DB.prepare(`SELECT json_extract(actor_json,'$.caravan') car FROM society_npc_economic_principals
  WHERE epoch_id=? AND epoch_at=? AND ordinal=?`).bind(q.epochId,q.epochAt,ordinal).first();
 const c=JSON.parse(car);
 const amount=operation==='sellCar'?usedValue(c,q.worldMs):operation==='serviceCar'?quoteCar(c.model).service:c.invoice.insurance;
 const fields={verified:true,operation,city:c.city,model:c.model,condition:c.condition,plate:c.plate,vehicleId:c.vehicleInstanceId,
  parkingRevision:c.vehicleParking.revision,bay:c.vehicleParking.key,amount,until:q.worldMs+86400000};
 const mandate='mandate-'+key,quote='independent-'+key;
 const docs={care:{...fields,receipt:mandate,quote,consent:true,budgetApproved:true,protectedReserve:5000},
  workshop:{...fields,receipt:quote,mandate,accepted:true}};
 const channel=(kind,office)=>bindFamilySource(kind,async(_,scope,id)=>{
  const file=docs[kind];
  if(file?.receipt!==id)return null;
  assert.equal(scope.ordinal,ordinal);
  return {...scope,...file};
 },office);
 const service=createFamilyService({manifestId,channels:[channel('care',familyCareOffice),channel('workshop',familyShopOffice)],
  async step(){throw Error('no dispatch')}},familyServiceAuthority);
 const run=(target=env)=>service.apply(target,{kind:'care',ordinal,receipt:mandate});
 return {docs,service,run,c,amount};
}
