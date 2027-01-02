// Filesystem side of the immutable national candidate. No activation, game
// state, player inventory, tickets, or connection to production storage.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {mapFormat,requirePin,requireId,expectRevision} from '../../../site/city2d-map-contract.js';
import {rejectLegacyRiverReachManifest,rejectLegacyRiverReachDistrict} from './river-reach-format-guard.mjs';

export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const encode=data=>Buffer.from(JSON.stringify(data)+'\n');
export const hash=data=>sha(encode(data));
export function districtPath(root,id) {
  if(!/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(requireId(id)))throw Error('invalid district id');
  return join(root,'districts',id+'.json');
}
export function put(path,data) {
  const bytes=encode(data);
  writeFileSync(path,bytes,{flag:'wx',mode:0o600});
  return {digest:sha(bytes),bytes:bytes.length};
}
export function load(path,ref) {
  const bytes=readFileSync(path);
  if(!ref||ref.bytes!==bytes.length||sha(bytes)!==ref.digest)throw Error('map artifact mismatch '+path);
  return JSON.parse(bytes);
}
export function prepareDirectory(output) {
  const path=resolve(output);
  mkdirSync(path,{mode:0o700});
  mkdirSync(join(path,'districts'),{mode:0o700});
  return path;
}

// A building amendment has exactly one immediate parent and event. Keep the
// national rail survey as historical evidence, never as the current event.
export function railSurvey(manifest){
  if(manifest.stationReview&&manifest.amendment)throw Error('ambiguous map change');
  return manifest.stationReview??manifest.amendment?.railSurvey;
}

export function sumDistricts(rows,review=null) {
  const summary={districts:rows.length,cities:new Set(rows.map(r=>r.city)).size,
    states:new Set(rows.map(r=>r.state)).size,settlements:0,housing:{},services:{},streets:{}};
  function add(counts,source) {
    for(const [key,value] of Object.entries(source)){
      if(key==='byIncomeAndSize'||key==='manufacturingShifts'||value==null)continue;
      if(typeof value==='object')add(counts[key]??={},value);
      else if(Number.isFinite(value))counts[key]=(counts[key]??0)+value;
      else throw Error('invalid district total');
    }
  }
  for(const row of rows){
    summary.settlements+=row.settlements;
    for(const k of ['housing','services','streets'])add(summary[k],row.summary[k]);
  }
  const {housing:h,services:s,streets:r}=summary;
  const roads=review?.addedRoads??[],bridges=review?.addedBridges??[],passages=review?.addedPassages??[];
  if(review){
    const {retired}=review,edges=new Set(roads.map(q=>q.join('/')));
    requirePin(review.parent);
    const through=review.through??[],cities=review.crossTown??[],members=through.flatMap(q=>q.members);
    const reduction=retired.length+members.length-through.length-cities.length;
    if(!Array.isArray(retired)||!retired.length&&!through.length||new Set([...retired,...members]).size!==retired.length+members.length||
      [...retired,...members].some(id=>!id.startsWith('xlr-'))||r.metroLines+reduction!==6783||
      r.stationLifts+2*retired.length-(r.crossTownEntrances??0)!==13876||r.regionalLines+reduction!==6711||
      (review.through&&(r.throughLines!==through.length||r.throughMembers!==members.length||
       r.crossTownLines!==cities.length||r.crossTownStops!==cities.reduce((n,c)=>n+c.plots.length,0)||
       r.crossTownEntrances!==cities.reduce((n,c)=>n+c.plots.reduce((v,p)=>v+p.length-1,0),0)||
       r.yardLines!==r.metroLines||r.yardStorage<r.yardLines||r.railYards!==r.railDepots+r.railWorkshops||
       r.yardFoundationIntrusions!==0||r.connectionPairs!==r.connectionPassages+r.cityMetroTransfers))||
      edges.size!==roads.length||bridges.some(q=>!edges.has(q.join('/')))||
      new Set(bridges.map(q=>q.join('/'))).size!==bridges.length||
      new Set(passages).size!==passages.length||passages.some(q=>!q.startsWith('xlp-')))
      throw Error('invalid station retirement inventory');
  }
  if(summary.districts!==296||summary.cities!==63||summary.states!==12||summary.settlements!==18138||
    new Set(rows.map(d=>d.id)).size!==296||h.people!==25000000||h.households!==13227834||
    h.units!==h.targetUnits+h.retainedSurplus||h.vacancies!==h.units-h.households||
    r.buildings!==h.buildings+s.buildings||r.buildings!==Object.values(r.facing).reduce((a,b)=>a+b,0)||
    Object.values(r.facing).some(n=>n<=0)||r.parking<r.buildings||s.hospitalBeds<s.bedDemand||
    s.officeWorkstations<s.officeDemand||s.mallCustomerPlaces<s.mallDemand||
    ((r.metroDoors??0)+(r.walkDoors??0)!==r.extraBuildings)||
    (r.terminalDoors!=null&&(r.terminalDoors!==30||r.terminalDoors!==r.terminalWalkDoors+r.terminalMetroDoors))||
    (r.cityMetroPlanned!=null&&(r.cityMetroPlanned!==350||r.cityMetroStations!==r.cityMetroPlanned))||
    (r.regionalLines!=null&&(r.ruralRoutes!==5477||r.regionalLines+r.ruralWalks+(review?r.ruralReuses??0:0)+
      (r.throughMembers??0)-(r.throughLines??0)-(r.crossTownLines??0)!==r.ruralRoutes+r.localRoutes+r.gapRoutes))||
    (r.settlementRoads!=null&&(r.settlementRoads!==1290+roads.length||r.settlementBridges!==289+bridges.length||r.settlementPairs!==295||r.settlementTransfers!==210))||
    (r.shoppingDoors!=null&&(r.shoppingDoors<r.shoppingRoutes||r.shoppingRoutes<r.localRoutes))||
    (r.passages!=null&&(r.passages!==196+passages.length||r.passageLifts!==2*r.passages||r.passageM<=0))||
    ((r.stationLifts??0)<2*(r.metroLines??0)))
      throw Error('partial or inconsistent national map');
  return summary;
}

// All districts and the door directory must exist before a readable pin
// can be produced. A failed job leaves only an unpinned staging directory.
export function seal(root,body) {
  rejectLegacyRiverReachManifest(body);
  const summary=sumDistricts(body.districts,railSurvey(body));
  for(const row of body.districts)rejectLegacyRiverReachDistrict(load(districtPath(root,row.id),row));
  load(join(root,'directory.json'),body.directory);
  const data={format:mapFormat,status:'candidate',...body,summary};
  const revision='xl-map-02-'+hash(data).slice(0,24);
  const manifest={...data,revision};
  const {digest}=put(join(root,'manifest.json'),manifest);
  const pin=requirePin({...mapFormat,revision,manifestDigest:digest});
  put(join(root,'pin.pending'),pin);
  renameSync(join(root,'pin.pending'),join(root,'pin.json'));
  return {manifest,pin};
}

export function readArtifact(root,expected=null) {
  const pin=requirePin(JSON.parse(readFileSync(join(root,'pin.json'))));
  if(expected)expectRevision(pin,expected);
  const bytes=readFileSync(join(root,'manifest.json'));
  if(sha(bytes)!==pin.manifestDigest)throw Error('unverified national manifest');
  const manifest=JSON.parse(bytes);
  expectRevision(pin,{...manifest.format,revision:manifest.revision,manifestDigest:sha(bytes)});
  rejectLegacyRiverReachManifest(manifest);
  if(manifest.status!=='candidate'||hash(sumDistricts(manifest.districts,railSurvey(manifest)))!==hash(manifest.summary))
    throw Error('invalid candidate');
  const byId=new Map(manifest.districts.map(d=>[d.id,d]));
  function district(id){
    const row=byId.get(id),shard=load(districtPath(root,id),row);
    if(shard.district!==id||shard.city!==row.city||shard.state!==row.state)throw Error('district identity mismatch');
    rejectLegacyRiverReachDistrict(shard);
    return shard;
  }
  return {pin,manifest,district,directory:()=>load(join(root,'directory.json'),manifest.directory)};
}
