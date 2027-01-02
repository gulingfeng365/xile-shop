// Canonical review-only water sidecar for a future compatible map reader.
// No writer, credentials, signature creation, release authority or runtime import.
import {createHash} from 'node:crypto';
import {compileRiverReachPreview} from './river-reach-compiler.mjs';
import {assembleRiverReachPreviews} from './river-reach-assembly.mjs';
import {surface as originalLandSurface} from './land.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const bytes=s=>Buffer.byteLength(s,'utf8'),sha=s=>createHash('sha256').update(s,'utf8').digest('hex'),hash=x=>sha(JSON.stringify(x)+'\n');
const gitBlob=s=>createHash('sha1').update('blob '+bytes(s)+'\0','utf8').update(s,'utf8').digest('hex');
const key=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k.slice().sort().join(',');
const order=(a,b)=>a<b?-1:a>b?1:0,clone=o=>structuredClone(o);
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
export const parentFormat=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24});
export const requiredReaderFormat=Object.freeze({...parentFormat,minor:1});
export const reviewObjectPath='review/river-reach-widths-v1.json';
const format='river-reach-review-sidecar-v1',status='review-only-not-admitted';
function verifyPredecessor({parentPin,manifestText,hydrologyText,adminIndex}){
 ck(key(parentPin,[...Object.keys(parentFormat),'revision','manifestDigest'])&&Object.entries(parentFormat).every(([k,v])=>parentPin[k]===v)&&typeof parentPin.revision==='string'&&digest(parentPin.manifestDigest),'wrong immutable predecessor map format');
 ck(typeof manifestText==='string'&&sha(manifestText)===parentPin.manifestDigest,'predecessor manifest digest mismatch');
 const m=JSON.parse(manifestText);
 ck(same(m.format,parentFormat)&&m.revision===parentPin.revision&&m.status==='candidate'&&m.districts.length===296,'invalid exact predecessor manifest');
 // In v1.0 the real waterDigest is ONLY the canonical source hydrology hash,
 // not a width profile or a bridge geometry authority.
 checkCurrentRiverGeometryFormat(parentPin,m);
 ck(typeof hydrologyText==='string','exact original hydrology bytes required');
 const hydrology=JSON.parse(hydrologyText),hydrologyGitBlob=gitBlob(hydrologyText);
 ck(hydrology.frame===parentFormat.frame&&hash(hydrology)===m.waterDigest,'legacy hydrology digest mismatch');
 const districtRows=new Map(),adminRows=new Map();
 for(const r of m.districts){
  ck(typeof r.id==='string'&&!districtRows.has(r.id)&&digest(r.digest)&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&digest(r.adminDigest),'invalid predecessor district reference');districtRows.set(r.id,r);
 }
 const base=adminIndex;
 ck(base?.world==='YD'&&base.sourceRevision===m.sourceRevision&&base.sourceGeometryVersion===m.sourceGeometryVersion&&base.manifestDigest===m.sourceManifestDigest&&base.seams.length===m.seams&&base.shards.length===296,'wrong original administrative source index');
 // Verify actual payload bytes/digests rather than admitting a source index
 // merely because its header repeats the predecessor digest.
 const indexPairs=[];
 for(const r of base.shards){
  const id=r.districtId,d=districtRows.get(id),ref=r.digest,payloadText=JSON.stringify(r.payload);
  // Hash and use one immutable canonical snapshot. Never reread the caller's
  // verified payload object for the geometry decision.
  ck(d&&!adminRows.has(id)&&r.shardId===d.id&&r.stateId===d.state&&r.cityId===d.city&&ref===d.adminDigest&&typeof payloadText==='string'&&sha(payloadText)===ref,'administrative payload not bound to actual predecessor row');
  const payload=JSON.parse(payloadText);
  ck(payload.districtId===d.id&&payload.shardId===d.id&&payload.stateId===d.state&&payload.cityId===d.city&&payload.boundary,'administrative payload identity mismatch');
  adminRows.set(id,freeze({districtId:id,digest:ref,payload:{boundary:payload.boundary}}));
  indexPairs.push([d.id,ref]);
 }
 ck(sha(JSON.stringify(indexPairs))===m.sourceManifestDigest,'administrative index digest mismatch');
 return {m,hydrology,hydrologyGitBlob,districtRows,adminRows};
}
const envelope=poly=>{const [x,y]=[0,1].map(i=>Math.min(...poly.map(p=>p[i]))),[u,v]=[0,1].map(i=>Math.max(...poly.map(p=>p[i])));return [x,y,u-x,v-y]};
function sidecarRef(payloadText,parentPin){
 return freeze({format,status,path:reviewObjectPath,digest:sha(payloadText),bytes:bytes(payloadText),parentRevision:parentPin.revision,parentManifestDigest:parentPin.manifestDigest,requiredReaderFormat:{...requiredReaderFormat},actualAuthority:null,formalWriteAuthorized:false,mayActivate:false});
}
export function prepareRiverReachReviewSidecar(input){
 ck(input&&typeof input==='object'&&!('surface' in input),'caller land surface override is forbidden');
 const {parentPin,manifestText,hydrologyText,adminIndex,districtTextById,profiles}=input;
 const {m,hydrology,hydrologyGitBlob,districtRows,adminRows}=verifyPredecessor({parentPin,manifestText,hydrologyText,adminIndex});
 ck(Array.isArray(profiles)&&profiles.length>0&&profiles.length<=2048&&districtTextById instanceof Map,'bounded real-profile review and exact original district map required');
 const byDistrict=new Map(),profileIds=new Set(),globalIntervals=new Map();
 for(const inputProfile of profiles){
  const p=clone(inputProfile);
  const district=p?.scope?.district,row=districtRows.get(district),admin=adminRows.get(district);
  ck(row&&admin&&p.scope.revision===parentPin.revision&&p.scope.manifestDigest===parentPin.manifestDigest&&p.source?.hydrologyGitBlob===hydrologyGitBlob&&!profileIds.has(p.profileId),'unbound/duplicate profile');
  const text=districtTextById.get(district);
  ck(typeof text==='string'&&bytes(text)===row.bytes&&sha(text)===row.digest,'exact original district bytes missing');
  const raw=JSON.parse(text);ck(raw.district===row.id&&raw.city===row.city&&raw.state===row.state&&same(raw.format,parentFormat),'predecessor district identity mismatch');
  const source={scope:{revision:parentPin.revision,manifestDigest:parentPin.manifestDigest,district,coordinateFrame:parentPin.frame,unitsPerMetre:parentPin.unitsPerMetre},hydrologyGitBlob,hydrology};
  const geom=compileRiverReachPreview(p,source);
  const box=envelope(geom.reservePolygons.flat());
  // A conservative whole-reserve bounding rectangle, not a guessed
  // per-tile clip. Reject boundary contact or multiple district overlap
  // until actual cross-district seam authority and typed reader refs exist.
  ck(originalLandSurface(admin.payload.boundary).contains(box),'review reach crosses/touches district boundary; exact seam owner required');
  const contacts=[...adminRows.values()].filter(r=>originalLandSurface(r.payload.boundary).intersects(box)).map(r=>r.districtId).sort(order);
  ck(same(contacts,[district]),'multiple/unknown administrative reader districts; exact seam authority required');
  const id=p.source.riverId+'/'+p.source.segmentIndex,lo=p.sections[0].chainageM,hi=p.sections.at(-1).chainageM;
  const uses=globalIntervals.get(id)??[];
  // One canonical national profile per interval. Distinct district scope
  // must not accidentally duplicate the same reach geometry.
  for(const q of uses)ck(hi<=q.lo||lo>=q.hi,'overlapping national reach profile intervals');
  uses.push({district,lo,hi});globalIntervals.set(id,uses);
  if(!byDistrict.has(district))byDistrict.set(district,{source,rows:[]});
  byDistrict.get(district).rows.push({profile:clone(geom.record),reserveBox:box,administrativeContacts:contacts});profileIds.add(p.profileId);
 }
 const districts=[];
 for(const [id,g] of [...byDistrict].sort(([a],[b])=>order(a,b))){
  g.rows.sort((a,b)=>order(a.profile.source.riverId,b.profile.source.riverId)||a.profile.source.segmentIndex-b.profile.source.segmentIndex||a.profile.sections[0].chainageM-b.profile.sections[0].chainageM||order(a.profile.profileId,b.profile.profileId));
  const sourceRow=districtRows.get(id),assembly=assembleRiverReachPreviews(g.rows.map(r=>r.profile),g.source);
  districts.push({district:id,originalDistrict:{digest:sourceRow.digest,bytes:sourceRow.bytes,adminDigest:sourceRow.adminDigest},profileRecords:g.rows,assembly:{groups:assembly.groups,acceptedPreviewJoins:assembly.acceptedPreviewJoins,unknownIntervals:assembly.unknownIntervals,noProfileSegments:assembly.noProfileSegments.map(x=>x.segment)},administrativeScope:'contained-original-source-bounds-no-land-right',actualOwnerAuthority:null});
 }
 for(const [id,uses]of globalIntervals){
  // Different authenticated district readers at a shared chainage need a
  // genuine explicit seam join, even if exact same bank points existed.
  uses.sort((a,b)=>a.lo-b.lo);
  for(let i=1;i<uses.length;i++)if(uses[i-1].hi===uses[i].lo)ck(uses[i-1].district===uses[i].district,'unresolved cross-district reach join '+id);
 }
 const mapped=new Set(districts.map(r=>r.district)),unprofiledDistricts=[...districtRows.keys()].filter(id=>!mapped.has(id)).sort(order);
 const object={format,status,requiredReaderFormat:{...requiredReaderFormat},parentPin:clone(parentPin),legacyHydrology:{waterDigest:m.waterDigest,sourceGitBlob:hydrologyGitBlob,meaning:'original-axis-and-lake-source-not-reach-width-authority'},districts,unprofiledDistricts,actualWaterOwnerReceipt:null,actualLandOwnerReceipt:null,actualBridgeOwnerReceipt:null,formalWriteAuthorized:false,mayActivate:false};
 const payloadText=JSON.stringify(object)+'\n';
 return freeze({reference:sidecarRef(payloadText,parentPin),payloadText,object});
}
export function inspectRiverReachReviewSidecar(input){
 ck(input&&typeof input==='object'&&!('surface' in input),'caller land surface override is forbidden');
 const {reference,payloadText,...source}=input;
 ck(typeof payloadText==='string'&&reference?.path===reviewObjectPath&&same(reference,sidecarRef(payloadText,source.parentPin)),'invalid/noncanonical review sidecar reference');
 const object=JSON.parse(payloadText);
 ck(object.format===format&&object.status===status&&object.actualWaterOwnerReceipt===null&&object.formalWriteAuthorized===false&&object.mayActivate===false,'review sidecar not an admitted map');
 const profiles=object.districts.flatMap(r=>r.profileRecords.map(q=>q.profile));
 const prepared=prepareRiverReachReviewSidecar({...source,profiles});
 ck(prepared.payloadText===payloadText&&same(prepared.reference,reference),'noncanonical, inconsistent or altered review sidecar');
 return prepared;
}
// A source-side preflight barrier to use before actual seal/readArtifact in a
// future integration. Existing old reader cannot safely ignore a width
// sidecar at v1.0. New v1.1 support is not yet active, so fail closed there too.
export function checkCurrentRiverGeometryFormat(pin,manifest){
 ck(pin&&manifest&&same(manifest.format,{world:pin.world,major:pin.major,minor:pin.minor,frame:pin.frame,unitsPerMetre:pin.unitsPerMetre}),'incompatible manifest/pin format');
 if(pin.minor!==0)throw Error('new river reach reader/publisher not yet admitted');
 ck(same(manifest.format,parentFormat)&&typeof pin.revision==='string'&&manifest.revision===pin.revision&&digest(pin.manifestDigest)&&digest(manifest.waterDigest),'invalid exact legacy format/pin');
 for(const k of ['waterGeometry','riverReaches','riverReachIndex','waterProfiles','riverWidthProfile'])ck(!Object.hasOwn(manifest,k),'legacy minor0 must not silently accept typed reach geometry: '+k);
 return freeze({legacyExact:true,reachActive:false,reason:'no-admitted-river-reach-geometry'});
}
