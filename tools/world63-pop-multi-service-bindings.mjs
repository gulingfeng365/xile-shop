// Isolated validation only. This file never reads or changes a deployment.
import {services} from '../development/society/world63-pop-multi-service-registry.mjs';
export function verifyBindings(actual,expected){
 if(!Array.isArray(actual)||!Object.keys(expected).length)throw Error('observed binding metadata and approved UUIDs required');
 const valid=s=>typeof s==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
 const ds=actual.filter(b=>b.type==='d1'),names=new Set(ds.map(b=>b.name));if(names.size!==ds.length||!names.has('XILE_DB')||ds.some(b=>!valid(b.id)))throw Error('incomplete or ambiguous D1 metadata');
 for(const [sector,id] of Object.entries(expected)){
  if(!Object.hasOwn(services,sector)||!valid(id))throw Error('invalid sector approval');
  const b=ds.find(b=>b.name===services[sector].db);if(!b||b.id.toLowerCase()!==id.toLowerCase()||ds.filter(v=>v.id.toLowerCase()===id.toLowerCase()).length!==1)throw Error('wrong or aliased physical D1: '+sector);
 }
 return true;
}
