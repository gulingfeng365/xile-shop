// Load the existing national map in an isolated Node invocation.
import {bankNetwork} from '../src/bank-network.mjs';
import {createHash} from 'node:crypto';

export async function bankSource(){
  if(process.env.CITY_NATIONAL!=='1')throw Error('CITY_NATIONAL=1 required');
  const {territories}=await import('../../../../site/city2d-territories.js');
  const {directory}=await import('../../../../site/city2d-institutions.js');
  const {markets,establishment}=await import('../../../../site/city2d-employment.js');
  return {territories,directory,markets,establishment};
}

export function bankCoverage({offices,...network}){
  const digest=createHash('sha256').update(JSON.stringify(offices)).digest('hex');
  const districts=new Map();
  for(const o of offices){
    const d=districts.get(o.district)??{district:o.district,city:o.city,branches:0,staff:0,positions:0};
    d.branches++;d.staff+=o.staff;d.positions+=o.positions;
    districts.set(o.district,d);
  }
  return {...network,districts:[...districts.values()],officeDigest:digest};
}
if(import.meta.main)console.log(JSON.stringify(bankCoverage(bankNetwork(await bankSource())),null,2));
