// CITY_NATIONAL=1 node station-roads-survey.mjs <door-proofs> <new-report.json> [maxRoads] [parent-directory parent-pin.json]
// Read only the pinned map and door proof. Assess each branch against the
// same baseline so that rejecting one proposal cannot invalidate another.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readArtifact,encode} from './artifact.mjs';
import {siteConstraints} from './land.mjs';
import {retainedWorld} from './settlement-audit.mjs';
import {certifySettlementLinks} from './settlement-plan.mjs';
import {shortBranches} from './station-roads-groups.mjs';
import {stationRoads,auditStationRoads,stationRoadUnion,withStationRoads} from './station-roads.mjs';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {national} from '../../../site/city2d-grid.js';

const read=path=>JSON.parse(readFileSync(path));
const world=path=>read(new URL('../../../design/world/'+path,import.meta.url));
const root=fileURLToPath(new URL('./candidate',import.meta.url));
export function surveyInput({parent=root,pin=new URL('./review/evidence/pin.json',import.meta.url)}={}){
  if(!national)throw Error('CITY_NATIONAL=1 required');
  const artifact=readArtifact(parent,read(pin));
  const original=retainedWorld(artifact),constraints=siteConstraints(world('hydrology.json'),world('transport-network.json'));
  const boundaries=new Map(world('administrative-boundaries.geojson').features.map(f=>[f.properties.id,f.geometry]));
  return {artifact,original,constraints,boundaries};
}

export function survey(doors,progress=()=>{},maxRoads=6,source){
  if(!Number.isInteger(maxRoads)||maxRoads<0||maxRoads>12)throw Error('invalid construction budget');
  const {artifact,original,constraints,boundaries}=surveyInput(source);
  const summary={maxRoads,districts:0,branches:0,eligible:0,accepted:0,buildings:0,originalShops:0,
    roads:0,bridges:0,lengthM:0,reused:0,omitted:{}};
  const report={revision:artifact.pin.revision,districts:{},summary,omitted:[],shared:[]};
  for(const {id} of artifact.manifest.districts){
    const shard=artifact.district(id),boundary=boundaries.get(id);
    if(!boundary)throw Error('missing district boundary '+id);
    const branches=shortBranches(shard,read(join(doors,id+'.json'))),used=new Map();
    for(const q of branches){
      summary.branches++;
      const line=q.line.id,lower=q.lowerM;
      function omit(reason){
        summary.omitted[reason]=(summary.omitted[reason]??0)+1;
        report.omitted.push({district:id,line,lengthM:q.line.lengthM,shop:q.shop.id,homes:q.homes.length,lower,reason});
      }
      if(q.blocked){omit('extension-transfer');continue}
      if(lower>800&&!q.shops.length){omit('no-common-orthogonal-candidate');continue}
      summary.eligible++;
      const input={...q,shard,boundary,constraints,original,maxRoads},plan=stationRoads(input);
      if(!plan){omit('no-certified-connection');continue}
      if(!auditStationRoads(input,plan))throw Error('unconfirmed walk '+line);
      (report.districts[id]??=[]).push({line,homes:q.homes.map(h=>h.id),...plan});
      summary.accepted++;summary.buildings+=q.homes.length;
      summary.originalShops+=Number(q.shop.id===plan.shop);
      if(!plan.roads.length)summary.reused++;
      for(const edge of plan.roads){
        const key=streetId(...edge),old=used.get(key);
        if(old)report.shared.push({district:id,edge,lines:[old,line]});
        else used.set(key,line);
      }
    }
    if(used.size){
      const addition=stationRoadUnion(report.districts[id]),merged=withStationRoads(shard,addition);
      certifySettlementLinks(merged,{boundary},constraints);
      summary.roads+=addition.roads.length;summary.bridges+=addition.bridges.length;
      summary.lengthM+=addition.lengthM;
    }
    summary.districts++;
    progress(report,id);
  }
  return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [doors,output,budget='6',parent,pin]=process.argv.slice(2);
  if(!output||!doors)throw Error('expected door proof directory and new output path');
  if(!!parent!==!!pin)throw Error('expected both parent directory and external pin');
  const report=survey(doors,({summary},id)=>{
    if(summary.districts%10===0)console.error(id,JSON.stringify(summary));
  },Number(budget),{parent,pin});
  writeFileSync(output,encode(report),{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report.summary));
}
