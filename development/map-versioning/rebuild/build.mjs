// Only the builder allocates the FIRST permanent serial ledger. Subsequent
// geometry revisions must start from the sealed parent, see revise.mjs.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {availableParallelism} from 'node:os';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {national} from '../../../site/city2d-grid.js';
import {buildingPrefix} from '../../../site/city2d-map-contract.js';
import {ruralDistrictShards} from '../../../site/city2d-rural-shard-index.js';
import {readIncomeAggregate} from '../../society/world63-c38-income-read-runtime.mjs';
import {createMapManifest} from '../xl-map-02-a-manifest.mjs';
import {siteConstraints} from './land.mjs';
import {planDistrict} from './placement.mjs';
import {planMetro,metroLine} from './metro-plan.mjs';
import {applyShopping} from './shopping.mjs';
import {planPassages} from './passage-plan.mjs';
import {planSettlementLinks} from './settlement-plan.mjs';
import {applyRegional,regionalBook,checkAllocation} from './regional.mjs';
import {planCityMetro} from './metro-city.mjs';
import {planTerminals} from './transit-terminal.mjs';
import {prepareDirectory,put,hash,districtPath,seal} from './artifact.mjs';

const sourceRevision='dcf5642eff4f8f3c0ed7d1c6c9c78e564a242533';
const world=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url)));
export function nationalIndex(){
  const regions=world('regions.json'),boundaries=world('administrative-boundaries.geojson');
  const base=createMapManifest({regions,boundaries,spatialIndex:world('spatial-index.json'),
    ruralIndex:ruralDistrictShards,revision:sourceRevision});
  if(!national||base.seams.length!==405)throw Error('national administrative index incomplete');
  return {base,regions};
}

async function readInput(extraAddresses){
  const {collectSources}=await import('./sources.mjs');
  const {base,regions}=nationalIndex();
  const income=await readIncomeAggregate(readFileSync(new URL('../../society/world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8'));
  if(!income||income.districts.length!==296)throw Error('unverified income projection');
  const {districts,summary}=await collectSources({extraAddresses});
  const old=new Map(districts.map(r=>[r.id,r]));
  const places=Object.groupBy(world('settlements.json'),s=>s.districtId);
  const footprints=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId);
  const cells=Object.groupBy(world('land-cells.json'),r=>r[0]);
  const inputs=base.shards.map(({districtId:id,digest,payload})=>{
    const district=regions.find(d=>d.id===id),{housing,services}=old.get(id);
    if(district.cityId!==payload.cityId||district.stateId!==payload.stateId||
      places[id].length!==footprints[id].length)throw Error('cross-district source alignment');
    return {district,housing,services,boundary:payload.boundary,adminDigest:digest,
      income:income.districts.find(i=>i.district===id),settlements:places[id],footprints:footprints[id],landCells:cells[id]};
  });
  return {base,inputs,summary};
}

if(!isMainThread&&workerData?.nationalBuild){
  const constraints=siteConstraints(world('hydrology.json'),world('transport-network.json'));
  parentPort.on('message',input=>{
    const {shard,summary}=planDistrict(input,constraints);
    planMetro({shard,summary},input,constraints);
    planTerminals({shard,summary},metroLine);
    planCityMetro({shard,summary},input,constraints);
    if(input.regional){
      checkAllocation(shard.district,hash(shard));
      planSettlementLinks({shard,summary},input,constraints);
      applyRegional({shard,summary},input,metroLine,input.regional);
      planPassages({shard,summary},input);
      applyShopping({shard,summary},input);
    }
    const {district:id,state,city}=shard;
    const ref=put(districtPath(workerData.root,id),shard);
    // Housing mix stays in the district reconciliation report. The public
    // map only needs aggregate physical supply and purpose totals.
    delete summary.housing.byIncomeAndSize;
    parentPort.postMessage({id,state,city,adminDigest:input.adminDigest,inputDigest:hash(input),
      settlements:shard.places.length,...ref,summary,lines:shard.metro?.lines.map(l=>l.id)??[]});
  });
}

async function distribute(root,inputs,workers,progress) {
  const waiting=[...inputs].sort((a,b)=>b.district.population-a.district.population);
  const pool=[],rows=new Map();
  try {
    await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{nationalBuild:true,root}});
      pool.push(w);
      let current;
      function advance(){
        current=waiting.shift();
        if(current)w.postMessage(current);else resolve();
      }
      w.on('message',result=>{
        if(!current||result.id!==current.district.id||rows.has(result.id)){
          reject(Error('unexpected worker response'));return;
        }
        rows.set(result.id,result);
        progress?.(rows.size);
        advance();
      });
      w.on('error',reject);
      w.on('exit',code=>{if(current)reject(Error('national build worker stopped: '+code))});
      advance();
    })));
  } finally {
    await Promise.all(pool.map(w=>w.terminate()));
  }
  return inputs.map(input=>rows.get(input.district.id));
}

export async function build({output,surveyBase=false,extraAddresses=[],workers=Math.min(4,availableParallelism()),progress}={}){
  if(!national||!output||!Number.isSafeInteger(workers)||workers<1||workers>16||!Array.isArray(extraAddresses))
    throw Error('usage: CITY_NATIONAL=1 node development/map-versioning/rebuild/build.mjs NEW_DIRECTORY [WORKERS]');
  if(!surveyBase&&extraAddresses.length)throw Error('supplemental addresses require a new surveyed baseline or authorized aliases');
  const root=prepareDirectory(output);
  const {base,inputs,summary}=await readInput(extraAddresses);
  if(!surveyBase)for(const input of inputs)input.regional=regionalBook(input.district.id);
  const addresses=inputs.map(({district,settlements,housing,services})=>({
    id:district.id,places:settlements.map(s=>s.id).sort(),doors:[...housing,...services].map(b=>b.id).sort()
  }));
  const prefixes=addresses.flatMap(d=>d.places.map(buildingPrefix));
  const ids=addresses.flatMap(d=>d.doors);
  if(new Set(prefixes).size!==18138||new Set(ids).size!==summary.housing+summary.services)
    throw Error('non-unique permanent allocation');
  const directory=put(join(root,'directory.json'),addresses);
  const districts=await distribute(root,inputs,workers,progress);
  const {pin,manifest}=seal(root,{sourceRevision,sourceManifestDigest:base.manifestDigest,
    sourceGeometryVersion:base.sourceGeometryVersion,seams:base.seams.length,
    sourceSurvey:summary,waterDigest:hash(world('hydrology.json')),
    transportDigest:hash(world('transport-network.json')),directory,districts});
  return {pin,summary:manifest.summary};
}
if(isMainThread&&import.meta.main){
  const [, ,output,threads,mode]=process.argv;
  if(mode&&mode!=='--survey-base')throw Error('unknown planning mode');
  console.log(JSON.stringify(await build({output,surveyBase:mode==='--survey-base',workers:threads==null?undefined:Number(threads),
    progress:n=>{if(n%40===0||n===296)console.error(n+' / 296 districts')}}),null,2));
}
