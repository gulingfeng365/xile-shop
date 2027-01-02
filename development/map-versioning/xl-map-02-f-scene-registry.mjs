// F only reads the injected A registry. No registry rebuild or owner inference.
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function bindFSceneRegistry(review,{registry,registryApi,getCurrentRegistry=()=>registry}={}){
 if(!registry||typeof registryApi?.pinPublicRegistryDependencies!=='function'||typeof registryApi?.validatePublicRegistryDependencies!=='function')throw Error('explicit A public registry required');
 const pin=registry.pin();
 if(pin.revision!==review.aPin.sourceRevision||pin.manifestDigest!==review.aPin.manifestDigest)throw Error('scene registry source mismatch');
 const rows=new Map();
 for(const r of review.rows){
  const refs=new Map();
  for(const b of r.blocks){
   for(const s of b.services)refs.set('public-entrance:'+s.id,{kind:'public-entrance',id:s.id});
   const g=r.geometryBlocks.find(g=>g.key===b.blockKey);
   for(const l of g.lots)refs.set('building:'+l.id,{kind:'building',id:l.id});
  }
  for(const d of r.sourceDevelopmentSites)refs.set('development-site:'+d.id,{kind:'development-site',id:d.id});
  const records=[...refs.values()].map(ref=>{
   const rec=registry.readObject({...pin,...ref});
   const exact=rec?.status==='source-record'&&rec.districtIds.length===1&&rec.districtIds[0]===r.districtId;
   return {...ref,status:exact?'source-record':rec?.status==='source-record'?'unconfirmed-district-scope':rec?.status??'unverified-in-public-registry',
    recordDigest:exact?rec.recordDigest:null,geometryRevision:exact?rec.geometryRevision:null};
  });
  const proven=records.filter(r=>r.status==='source-record').map(({kind,id})=>({kind,id}));
  const dependency=proven.length?registryApi.pinPublicRegistryDependencies(registry,{objects:proven,districtIds:[r.districtId]}):null;
  const district=registry.readDistrictPin({...pin,districtId:r.districtId});
  if(!district||dependency?.districtPins.some(d=>d.districtId!==r.districtId))throw Error('scene registry district scope mismatch');
  rows.set(r.districtId,{district,dependency,records});
 }
 return Object.freeze({read(districtId){
  const row=rows.get(districtId),current=getCurrentRegistry();
  if(!row||!current||!eq(pin,current.pin()))throw Error('stale scene registry pin');
  if(!eq(row.district,current.readDistrictPin({...pin,districtId}))||
    row.dependency&&!registryApi.validatePublicRegistryDependencies(current,row.dependency).valid)throw Error('stale scene registry dependency');
  return structuredClone({scope:'A-public-source-only',pin,districtId,...row,formalRights:null,maintenanceOwner:null,formalCapacity:null,activationEligible:false});
 }});
}
