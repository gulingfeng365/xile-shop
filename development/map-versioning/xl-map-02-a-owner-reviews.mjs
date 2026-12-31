// Read-only, revision-fenced links to existing B and E candidate evidence.
// No route reconstruction, model/official capacity derivation, URL navigation,
// credentials in links, or legal/operating claims.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw Error(m)};
const mapPin=(owner,publicPin)=>owner?.sourceRevision===publicPin.revision&&owner.manifestDigest===publicPin.manifestDigest;
const capacityPin=(p,publicPin)=>p?.revision===publicPin.revision&&p.mapManifestDigest===publicPin.manifestDigest&&['baseProofDigest','specializedManifestDigest','residentialExportDigest'].every(k=>sha(p[k]));
export function createOwnerReviewSource({getRegistry,readMapManifest,readTransport,readCapacityPin,readCapacity,verifyCapacityBinding,authorize}={}){
 if([getRegistry,readMapManifest,readTransport,readCapacityPin,readCapacity,verifyCapacityBinding,authorize].some(x=>typeof x!=='function'))fail('Explicit B/E source readers and authorization required');
 const context=async(scope,action)=>{
   if(await authorize(scope,action)!==true)fail('Owner review permission denied');
   const registry=getRegistry(),pin=registry.pin();
   if(!same(pin,scope.pin)||!registry.readDistrictPin({...pin,districtId:scope.districtId}))fail('Stale owner review registry');
   if(scope.object){
     const o=registry.readObject({...pin,kind:scope.object.kind,id:scope.object.id,expectedRecordDigest:scope.object.recordDigest});
     if(!o||!o.districtIds.includes(scope.districtId))fail('Stale public owner object');
   }
   const index=await readMapManifest({world:pin.world,revision:pin.revision,manifestDigest:pin.manifestDigest});
   if(index?.shards?.length!==296||!mapPin(index.pin,pin))fail('Stale map dependency index');
   const transport=await readTransport(),ePin=await readCapacityPin();
   if(!mapPin(transport?.snapshot,pin)||transport?.activationEligible!==false||!Array.isArray(transport.lines)||!capacityPin(ePin,pin))fail('Owner source revision mismatch');
   if(!same(getRegistry().pin(),pin)||await authorize(scope,action)!==true)fail('Owner review scope changed');
   const shard=new Map(index.shards.map(s=>[s.districtId,s]));
   const rows=[];
   for(const line of transport.lines){
     if(!line.districtIds?.includes(scope.districtId))continue;
     // Selected original route ID narrows the route review, never assumes a
     // building or address determines that route's transport rights.
     if(scope.object?.kind==='road-segment'&&line.physicalId!==scope.object.id)continue;
     if(line.activationEligible!==false||line.operatingTransit!==null||line.fares!==null||line.seatAvailability!==null||
       !Array.isArray(line.shardPins)||!Array.isArray(line.seamPins)||
       line.shardPins.some(p=>shard.get(p.districtId)?.digest!==p.digest)||
       line.seamPins.some(p=>!index.shards.some(s=>s.seamDependencies?.some(d=>d.seamId===p.seamId&&d.revision===p.revision))))fail('B stale route dependency witness');
     const value={scope:'original-B-transport-dependency-only',districtId:scope.districtId,lineId:line.lineId,name:line.name,mode:line.mode,source:line.source,
       physicalId:line.physicalId,pathDigest:line.pathDigest,stationDigest:line.stationDigest,status:line.status,
       districtIds:line.districtIds,shardPins:line.shardPins,seamPins:line.seamPins,unknown:line.unknown,
       selectedDistrictTransitions:line.transitions.filter(t=>t.from===scope.districtId||t.to===scope.districtId),
       operatingTransit:null,fares:null,seatAvailability:null,activationEligible:false};
     const sourceDigest=hash({snapshot:transport.snapshot,value});
     rows.push({link:{linkId:'B-'+sourceDigest,owner:'B',label:line.mode+' '+line.name,sourceDigest},value});
   }
   const sourceDigest=hash({ePin,districtId:scope.districtId});
   rows.push({link:{linkId:'E-'+sourceDigest,owner:'E',label:'规划容量：'+scope.districtId,sourceDigest},ePin});
   return {rows,pin};
 };
 return Object.freeze({
   async list(scope){const {rows}=await context(scope,'list');return rows.map(x=>structuredClone(x.link))},
   async read(scope,linkId){
     const {rows,pin}=await context(scope,'read');const row=rows.find(x=>x.link.linkId===linkId);if(!row)fail('Unknown or stale owner evidence link');
     let value=row.value;
     if(row.ePin){
       // Existing E handler must enforce its own auth and independently
       // validate all five original pins; caller cannot supply different pins.
       const response=await readCapacity({districtId:scope.districtId,pin:row.ePin});
       if(!(response instanceof Response)||response.status!==200)fail('E owner read unavailable');
       const e=await response.json();
       if(e.scope!=='district-planning-capacity-preview-v1'||e.districtId!==scope.districtId||!same(e.pin,row.ePin)||
         e.formalWriteAuthorized!==false||e.activationEligible!==false||!e.sections?.formal||Object.values(e.sections.formal).some(v=>v!==null))fail('E owner evidence invalid');
       const a=e.sourceBindings?.baseAndSpecialized,b=e.sourceBindings?.residential;
       if(a?.scope!=='district-base-and-specialized-source-binding-v1'||b?.scope!=='C-residential-export-source-binding-v1'||
         a.districtId!==scope.districtId||b.districtId!==scope.districtId||a.revision!==row.ePin.revision||b.revision!==row.ePin.revision||
         a.baseProofDigest!==row.ePin.baseProofDigest||a.mapManifestDigest!==row.ePin.mapManifestDigest||a.specializedManifestDigest!==row.ePin.specializedManifestDigest||
         b.residentialExportDigest!==row.ePin.residentialExportDigest||!sha(a.bindingDigest)||!sha(b.bindingDigest))fail('E original owner source binding unavailable or mismatched');
       const {bindingDigest:ad,...ac}=a,{bindingDigest:bd,...bc}=b;
       if(hash(ac)!==ad||hash(bc)!==bd||await verifyCapacityBinding(e,{districtId:scope.districtId,pin:row.ePin})!==true)fail('E original owner source binding rejected');
       // Public aggregate projection only: keep original model/map/candidate/
       // formal sections separate, no residential IDs or hidden owner data.
       value={scope:e.scope,districtId:e.districtId,cityId:e.cityId,stateId:e.stateId,pin:e.pin,sourceDigests:e.sourceDigests,sourceBindings:{baseAndSpecialized:a,residential:b},sections:e.sections,
         residentialReview:e.residentialReview,specializedReview:e.specializedReview,programmes:e.programmes,notices:e.notices,
         activationEligible:false,formalWriteAuthorized:false};
     }
     // Revalidate independent exact owner and map pins even for a cached
     // response, and ensure the selected original link still exists.
     const after=await context(scope,'read');
     if(!same(after.pin,pin)||!after.rows.some(x=>same(x.link,row.link)))fail('Owner review revision changed during read');
     return {link:row.link,value,activationEligible:false};
   }
 });
}
