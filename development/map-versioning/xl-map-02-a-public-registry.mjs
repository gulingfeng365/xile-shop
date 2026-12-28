// Public *source catalogue* identity registry. Never enumerate generic map
// lots or authenticated records here; only injected existing owner evidence and
// the A admin snapshot. IDs are original names, never generated from geometry.
import {createHash} from 'node:crypto';
import {createMapManifestReader,measurePolygon} from './xl-map-02-a-manifest.mjs';
const fail=m=>{throw Error(m)};
const hash=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
const isId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const kinds=['admin-federal','admin-state','admin-city','admin-district','building','development-site','public-entrance','road-segment','bus-stop','metro-station','rail-station','airport-terminal','ferry-terminal','bus-curb'];
const evidenceStatuses=['candidate-admin','source-map-geometry','source-map-marker','local-road-edge','source-route-catalogue','surveyed-curb'];
const coverageKinds=['administrative-hierarchy','mapped-district','shared-load-dependency-only','source-vertex-only','unknown-district'];
const categories=['administrative','residential','education','healthcare','retail','office','civic','industrial','transport','other','road','rail','air','water','bus','metro'];
const exactKeys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...k].sort().join('|');
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const pinFor=m=>({world:m.world,revision:m.sourceRevision,manifestDigest:m.manifestDigest});
const keyFor=(kind,id)=>kind+'\0'+id;
function safeGeometry(g){
 if(g===null)return null;
 if(!exactKeys(g,['type','frame','coordinates'])||!['world-units','XL-KM-SE-1'].includes(g.frame))fail('Unknown source geometry frame');
 const c=g.coordinates;
 if(g.type==='Point'&&!pt(c)||g.type==='LineString'&&(!Array.isArray(c)||c.length<2||c.length>100000||!c.every(pt))||
   g.type==='Rectangle'&&(!Array.isArray(c)||c.length!==4||!c.every(Number.isFinite)||c[2]<=0||c[3]<=0))fail('Invalid public geometry');
 if(g.type==='Polygon'||g.type==='MultiPolygon'){
   // The original authority validates topology; A verifies syntax/area.
   measurePolygon({type:g.type,coordinates:c},{unitsPerMetre:g.frame==='world-units'?24:.001});
 }else if(!['Point','LineString','Rectangle'].includes(g.type))fail('Unsupported public geometry');
 return {type:g.type,frame:g.frame,coordinates:structuredClone(c)};
}
function normalizeRecord(raw,districts){
 if(!exactKeys(raw,['id','kind','category','districtIds','geometry','districtCoverage','evidenceStatus'])||
   !isId(raw.id)||!kinds.includes(raw.kind)||!categories.includes(raw.category)||
   !coverageKinds.includes(raw.districtCoverage)||!evidenceStatuses.includes(raw.evidenceStatus)||
   !Array.isArray(raw.districtIds)||new Set(raw.districtIds).size!==raw.districtIds.length||
   raw.districtIds.some(id=>!districts.has(id))||!raw.districtIds.length&&raw.districtCoverage!=='unknown-district')
   fail('Invalid public record scope or ID');
 const geometry=safeGeometry(raw.geometry);
 return {id:raw.id,kind:raw.kind,category:raw.category,districtIds:[...raw.districtIds].sort(),geometry,
   geometryRevision:geometry===null?null:hash(geometry),districtCoverage:raw.districtCoverage,evidenceStatus:raw.evidenceStatus};
}
function adminRecords(index,reader,query){
 const groups=new Map(),rows=[];
 for(const shard of index.shards){
   const payload=reader.readMapShard({...query,shardId:shard.shardId,digest:shard.digest});
   rows.push({id:shard.districtId,kind:'admin-district',category:'administrative',districtIds:[shard.districtId],
    geometry:{type:payload.boundary.type,frame:'XL-KM-SE-1',coordinates:payload.boundary.coordinates},
    districtCoverage:'administrative-hierarchy',evidenceStatus:'candidate-admin'});
   for(const [kind,id] of [['admin-city',shard.cityId],['admin-state',shard.stateId],['admin-federal',index.world]]){
     const k=keyFor(kind,id),row=groups.get(k)??{id,kind,category:'administrative',districtIds:[],geometry:null,
       districtCoverage:'administrative-hierarchy',evidenceStatus:'candidate-admin'};
     row.districtIds.push(shard.districtId);groups.set(k,row);
   }
 }
 return [...rows,...groups.values()];
}
function source(c){return {owner:c.owner,sourceCommit:c.sourceCommit,scope:c.scope,sourceRevision:c.sourceRevision}}
export function createPublicMapRegistry({manifest,catalogues=[],verifyCatalogue}={}){
 if(!manifest||!Array.isArray(catalogues)||catalogues.length&&typeof verifyCatalogue!=='function')fail('Explicit public owner catalogues required');
 const pin=pinFor(manifest),reader=createMapManifestReader(manifest),index=reader.readMapManifest(pin);
 const districts=new Set(index.shards.map(s=>s.districtId)),groups=new Map(),sourcesSeen=new Set();
 const admin={owner:'A-admin',sourceCommit:manifest.sourceRevision,scope:'candidate-admin-index',sourceRevision:manifest.sourceRevision};
 // Source identity and geometry evidence remain distinct. Exact same kind/id
 // from different owners is corroboration only if geometry and known district
 // evidence agree; otherwise keep ambiguity, never guess or overwrite.
 function add(raw,c){
   const row=normalizeRecord(raw,districts),k=keyFor(row.kind,row.id),p=source(c),g=groups.get(k)??{claims:[]};
   if(g.claims.some(x=>x.source.owner===p.owner&&x.source.scope===p.scope))fail('Duplicate same-owner public object '+row.id);
   g.claims.push({record:row,source:p});groups.set(k,g);
 }
 for(const r of adminRecords(index,reader,pin))add(r,admin);
 for(const c of catalogues){
   if(!c||!isId(c.owner)||typeof c.scope!=='string'||!c.scope||c.scope.length>200||!/^[a-f0-9]{40}([a-f0-9]{24})?$/.test(c.sourceCommit)||
     c.sourceRevision!==manifest.sourceRevision||!Array.isArray(c.records))fail('Invalid public owner catalogue pin');
   const ownerScope=c.owner+'\0'+c.scope;
   if(sourcesSeen.has(ownerScope))fail('Duplicate public catalogue');
   let permitted=false;try{permitted=verifyCatalogue(c,{...pin})===true;}catch{}
   if(!permitted)fail('Public catalogue owner evidence unavailable');
   sourcesSeen.add(ownerScope);
   for(const r of c.records){if(r?.kind?.startsWith('admin-'))fail('Administrative identity is A source only');add(r,c);}
 }
 const objects=[],conflicts=[],byId=new Map(),byDistrict=new Map([...districts].map(id=>[id,[]]));
 const values=new Map();
 for(const [k,g] of [...groups.entries()].sort(([a],[b])=>a.localeCompare(b))){
   const {record:first}=g.claims[0],signatures=new Set(g.claims.map(c=>hash([c.record.category,c.record.geometryRevision,c.record.districtIds])));
   const idKinds=byId.get(first.id)??new Set();idKinds.add(first.kind);byId.set(first.id,idKinds);
   if(signatures.size!==1){
     const row={id:first.id,kind:first.kind,status:'ambiguous-owner-geometry-or-district',
       districtIds:[...new Set(g.claims.flatMap(c=>c.record.districtIds))].sort(),sourceOwners:g.claims.map(c=>c.source.owner).sort(),activationEligible:false};
     conflicts.push(row);values.set(k,row);for(const id of row.districtIds)byDistrict.get(id).push({kind:row.kind,id:row.id,status:row.status});
     continue;
   }
   const claims=g.claims.map(c=>({...c.source,evidenceStatus:c.record.evidenceStatus,districtCoverage:c.record.districtCoverage})).sort((a,b)=>(a.owner+'\0'+a.scope).localeCompare(b.owner+'\0'+b.scope));
   const record={id:first.id,kind:first.kind,category:first.category,districtIds:first.districtIds,geometry:first.geometry,
     geometryRevision:first.geometryRevision,claims,status:'source-record',activationEligible:false,
     operatingStatus:null,formalRights:null,actualCapacity:null};
   record.recordDigest=hash(record);
   objects.push(record);values.set(k,record);
   for(const id of record.districtIds)byDistrict.get(id).push({kind:record.kind,id:record.id,status:record.status,geometryRevision:record.geometryRevision,recordDigest:record.recordDigest});
 }
 const registryDigest=hash({pin,objects:objects.map(x=>[x.kind,x.id,x.recordDigest]),conflicts});
 const counts=Object.fromEntries(kinds.map(k=>[k,objects.filter(x=>x.kind===k).length]));
 const snapshot={schema:'xl-map-02-public-source-registry-v1',scope:'candidate-public-source-only',pin,registryDigest,
   districtCount:296,stateCount:12,cityCount:63,counts,objectCount:objects.length,conflictCount:conflicts.length,
   unassignedRecords:objects.filter(x=>!x.districtIds.length).length,activationEligible:false,formalCompleteness:false};
 const match=q=>q?.world===pin.world&&q.revision===pin.revision&&q.manifestDigest===pin.manifestDigest&&q.registryDigest===registryDigest;
 return Object.freeze({
   summary(q){return match(q)?structuredClone(snapshot):null},
   readObject(q){
     if(!match(q)||!kinds.includes(q.kind)||!isId(q.id))return null;
     const v=values.get(keyFor(q.kind,q.id));return v?structuredClone(v):null;
   },
   inspectId(q){
     if(!match(q)||!isId(q.id))return null;
     const types=byId.get(q.id);
     if(!types)return null;
     const kinds=[...types].sort(),districtIds=[...new Set(kinds.flatMap(kind=>values.get(keyFor(kind,q.id)).districtIds))].sort();
     return {id:q.id,kinds,districtIds,status:types.size>1?'ambiguous-kind':'single-kind',activationEligible:false};
   },
   readDistrict(q){
     if(!match(q)||!byDistrict.has(q.districtId)||q.kind!==undefined&&!kinds.includes(q.kind))return null;
     const offset=q.offset??0,limit=q.limit??100;
     if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>200)return null;
     const all=byDistrict.get(q.districtId),rows=q.kind?all.filter(r=>r.kind===q.kind):all;
     if(offset>rows.length)return null;
     return {scope:'candidate-public-source-only',districtId:q.districtId,registryDigest,total:rows.length,offset,limit,
       records:structuredClone(rows.slice(offset,offset+limit)),nextOffset:offset+limit<rows.length?offset+limit:null,activationEligible:false};
   },
   // Internal review/export uses only public identity+revision+district refs;
   // not public HTTP and not a bulk dump of individual residents.
   compareIndex(){return {pin:{...pin},registryDigest,records:[...values.values()].map(v=>({
     id:v.id,kind:v.kind,status:v.status,geometryRevision:v.geometryRevision??null,districtIds:[...v.districtIds]}))}},
   pin(){return {...pin,registryDigest}}
 });
}
export function comparePublicRegistryRevisions(base,candidate){
 const a=base.compareIndex(),b=candidate.compareIndex();
 if(a.pin.world!==b.pin.world)fail('Registry world mismatch');
 const before=new Map(a.records.map(x=>[keyFor(x.kind,x.id),x])),after=new Map(b.records.map(x=>[keyFor(x.kind,x.id),x])),changes=[];
 for(const k of new Set([...before.keys(),...after.keys()])){
   const old=before.get(k),next=after.get(k);
   const status=!old?'new-source-record':!next?'missing-from-new-source-coverage':
     old.status!=='source-record'||next.status!=='source-record'?'owner-ambiguity-review-required':
     old.geometryRevision!==next.geometryRevision?'geometry-revised-same-id':
     hash(old.districtIds)!==hash(next.districtIds)?'district-membership-review-required':null;
   if(status)changes.push({id:(old??next).id,kind:(old??next).kind,status,
     beforeGeometryRevision:old?.geometryRevision??null,afterGeometryRevision:next?.geometryRevision??null,
     beforeDistricts:old?.districtIds??null,afterDistricts:next?.districtIds??null,formalRemoval:false,activationEligible:false});
 }
 return {baseRegistryDigest:a.registryDigest,candidateRegistryDigest:b.registryDigest,changes,activationEligible:false,formalRemoval:false};
}
