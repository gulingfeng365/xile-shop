// Keep permanent route and owner identifiers intact. Human-visible rows
// and search terms use the names from the national territory register.
import {territories} from './city2d-territories.js';
const byId=new Map(territories.map(q=>[q.id,q]));
export function airCity(site){
  const parent=byId.get(site?.district)?.parentId;
  return byId.get(parent)?.name??'';
}
export function airLocality(site){
  return airCity(site)+(byId.get(site?.district)?.name??site?.districtName??'');
}
