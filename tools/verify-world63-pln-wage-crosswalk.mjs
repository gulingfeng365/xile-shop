// Static immutable-source proof verifier only. No game runtime, signup,
// settlement, files written, native server, or signature issuance.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createMapManifest} from '../development/map-versioning/xl-map-02-a-manifest.mjs';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s,'utf8')+'\0').update(s,'utf8').digest('hex');
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b),need=(ok,msg)=>{if(!ok)throw Error(msg)};
const sourceProof=(s,p)=>typeof s==='string'&&sha(s)===p.sha256&&(!p.blob||blob(s)===p.blob);
export function verifyOriginalPlnWageCrosswalkEvidence({evidenceBytes,historicalSources,originalMapInputSources,buildReferenceSources,citySources,modelSources,liveModuleSources}){
 need(typeof evidenceBytes==='string'&&sha(evidenceBytes)==='2686eecc237767c8115e1c475feb84b1eb3d28fba870e701e224de9b1357b0d0','exact evidence artifact');
 const e=JSON.parse(evidenceBytes),g=e.historicalGeography,m=e.signedMapArtifact;
 for(const p of g.identicalThreeFiles){const a=historicalSources[p.path],b=originalMapInputSources[p.path],c=buildReferenceSources[p.path];need(sourceProof(a,p)&&sourceProof(b,p)&&sourceProof(c,p)&&a===b&&b===c,'historical/actual map-source input bytes '+p.path)}
 need(readFileSync(new URL('../'+g.originalAdminManifestBuilder.path,import.meta.url),'utf8')===buildReferenceSources[g.originalAdminManifestBuilder.path],'loaded original manifest method must be byte-exact');
 need(sourceProof(buildReferenceSources[g.ruralIndex.path],g.ruralIndex)&&sourceProof(buildReferenceSources[g.originalAdminManifestBuilder.path],g.originalAdminManifestBuilder)&&sourceProof(buildReferenceSources[g.originalCurrentBuild.path],g.originalCurrentBuild),'original current admin method and rural source');
 const mapText=buildReferenceSources[m.path],directoryText=buildReferenceSources['development/map-versioning/rebuild/rail-map/directory.json'];
 need(typeof mapText==='string'&&sha(mapText)===m.manifestHash&&blob(mapText)===m.blob&&typeof directoryText==='string'&&sha(directoryText)===m.directoryHash&&blob(directoryText)===m.directoryBlob,'exact current signed manifest/directory');
 const actual=JSON.parse(mapText),rural=JSON.parse(buildReferenceSources[g.ruralIndex.path].match(/export const ruralDistrictShards=(\[[\s\S]*\]);?/)[1]),regions=JSON.parse(historicalSources['design/world/regions.json']),boundaries=JSON.parse(historicalSources['design/world/administrative-boundaries.geojson']),spatialIndex=JSON.parse(historicalSources['design/world/spatial-index.json']);
 const index=createMapManifest({regions,boundaries,spatialIndex,ruralIndex:rural,revision:g.originalMapInputRef});
 need(index.manifestDigest===g.sourceManifestDigest&&actual.sourceManifestDigest===index.manifestDigest&&actual.sourceRevision===g.originalMapInputRef&&actual.sourceGeometryVersion===g.sourceGeometryVersion&&index.seams.length===405&&index.shards.length===296,'actual original admin manifest recompute');
 const cityOrder=e.citySources.map(x=>x.cityId),rows=new Map(actual.districts.map(x=>[x.id,x]));
 const cross=index.shards.map(x=>{const r=rows.get(x.districtId);need(r?.city===x.cityId&&r.state===x.stateId&&r.adminDigest===x.digest,'admin payload exact '+x.districtId);return {historicalDistrictId:x.districtId,historicalCityId:x.cityId,districtId:x.districtId,cityId:x.cityId,stateId:x.stateId,cityIndex:cityOrder.indexOf(x.cityId),adminDigest:x.digest,boundaryDigest:x.geometryRevision}});
 need(exact(cross,e.crosswalkRows)&&sha(JSON.stringify(cross))===e.crosswalkHash,'exact nationwide district crosswalk');
 for(const p of e.citySources){const s=citySources[p.cityId],c=regions.find(x=>x.id===p.cityId);need(sourceProof(s,p),'exact 63 historical city data '+p.cityId);const a=JSON.parse(s);need(a.version==='XL-GEO-1.0-rc1'&&a.status==='candidate'&&['id','name','population','parentId','capital','urbanRate'].every(k=>a.city[k]===c[k]),'historical city lineage')}
 need(sha(JSON.stringify(e.citySources))===e.citySourcesHash,'city input set');
 const ref=e.roleReference,rs=modelSources.referenceSummary,rj=modelSources.historicalJobs,rr=modelSources.historicalRoster;
 need(sourceProof(rs,{blob:ref.summaryBlob,sha256:ref.summarySha256})&&sourceProof(modelSources.referenceSource,{blob:ref.sourceBlob,sha256:ref.sourceSha256})&&sourceProof(rj,ref.historicalJobs)&&sourceProof(rr,ref.historicalRoster),'actual reference/roster source pins');
 for(const p of ref.originalModelInputs)need(sourceProof(modelSources[p.path],p),'historical formula source '+p.path);
 const spec=JSON.parse(rs),roles=spec.roles.flatMap((r,sector)=>r.roleTitles.map((historicalRoleTitle,i)=>({sector,roleKey:'base:'+i,industry:r.industry,historicalRoleTitle,macroIndustry:spec.macroIndustryBySector[sector]})));
 need(exact(roles,e.roleRows)&&sha(JSON.stringify(roles))===ref.roleCodebookHash,'historical exact 60 role reference');
 for(const m of e.officialDeploymentObservation.modules)need(typeof liveModuleSources[m.n]==='string'&&sha(liveModuleSources[m.n])===m.sha,'actual live module pin '+m.n);
 for(const m of ref.actualNativeRoleSources){
  const raw=liveModuleSources[m.module],cities=[...raw.matchAll(/\{id:"(YD-[A-Z0-9-]+)",parentId:"([^"]+)",tier:"city"/g)].map(x=>x[1]);need(cities.length===m.cityCount&&cities.every((x,i)=>x===cityOrder[i%63])&&sha(JSON.stringify(cities))===m.cityOrderHash,'native city ordering');
  for(const a of m.arrays){const source=raw.slice(a.utf16Start+a.variable.length+1,a.utf16End),table=JSON.parse(source),normalized=table.map((r,sector)=>({sector,industry:r[0],roleTitles:r[5].split(' ')}));need(sha(JSON.stringify(normalized))===a.roleCodebookHash&&normalized.every((r,i)=>r.industry===spec.roles[i].industry&&exact(r.roleTitles,spec.roles[i].roleTitles)),'actual native base-role table '+a.variable)}
 }
 const entry=liveModuleSources['world63-map296-entry.mjs'];need(entry.includes('"revision":"'+m.mapRevision+'"')&&entry.includes('"manifestDigest":"'+m.manifestHash+'"')&&entry.includes('"bundleDigest":"'+m.bundleHash+'"')&&entry.includes('const releaseDigest="'+m.releaseId+'"'),'actual active embedded map tuple');
 return Object.freeze({districts:296,baseRoles:60,citySources:63,adminDigestMatches:296,sourceManifestDigest:index.manifestDigest,crosswalkHash:e.crosswalkHash,roleCodebookHash:ref.roleCodebookHash,referenceKeys:17760,formalAuthority:false,approvedRateRows:0,writes:0});
}
