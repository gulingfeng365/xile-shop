// Try additional walks on the first *combined* street and passage plan.
// A nearby door may benefit from infrastructure paid for by another branch.
// Even when a direct walk works in this pass it must be remeasured in the
// final chosen district and after removing every redundant fixture.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {parentPin,serviceProof,demandByLine} from './station-scan.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {findStationPassage} from './station-passage.mjs';
import {routingContext,evaluate} from './station-metrics.mjs';
import {hydrography} from './settlement-audit.mjs';
import {rejection} from './station-policy.mjs';
import {applyLinks} from './station-options.mjs';

export function infill(child,doors,scan,dest,limit=501){
  const {artifact,original,constraints,boundaries}=surveyInput(),provisional=readArtifact(child);
  const {retired,parent}=provisional.manifest.stationReview;
  assert.deepEqual(parent,parentPin);assert.deepEqual(scan.pin,parentPin);
  const proof=serviceProof(artifact,doors),water=hydrography();
  const rows=scan.lines.filter(r=>!r.reason&&!retired.includes(r.line)&&r.kind==='local'&&r.source===r.target&&
    r.maximumDirectM<800&&r.separationM<limit).sort((a,b)=>a.separationM-b.separationM);
  let n=0,linked=0,tubes=0,viable=0;
  writeFileSync(dest,'',{flag:'wx'});
  for(const [id,entries] of Map.groupBy(rows,r=>r.district)){
    const source=artifact.district(id),shard=provisional.district(id),boundary=boundaries.get(id);
    const {users}=demandByLine(source,proof(id)),results=[];
    const before=routingContext(source,original,water),base=routingContext(shard,original,water);
    for(const row of entries){
      const group=users.get(row.line),line=row.line,service={targetDoor:row.store,line:null};
      n++;
      const direct=evaluate(before,base,row,group,{service});
      if(direct.cost){
        const reason=rejection(row,direct.cost);
        results.push({line,option:{service,...direct,lengthM:0},reason});
        if(!reason){linked++;viable++;continue}
      }
      const p=findStationPassage(shard,boundary,row,group,water,72,true);
      if(!p)continue;
      const option={service,plots:p.plots};
      const links=applyLinks(shard,[{row,option}],{boundary,original,water,constraints});
      const after=routingContext(links.shard,original,water);
      const res=evaluate(before,after,row,group,option),reason=res.reason??rejection(row,res.cost);
      results.push({line,option:{...option,...res,lengthM:p.lengthM},reason});
      tubes++;if(!reason)viable++;
    }
    writeFileSync(dest,JSON.stringify({id,results})+'\n',{flag:'a'});
    console.log({id,n,linked,tubes,viable});
  }
}
if(import.meta.main){
  const [child,doors,file,dest,limit]=process.argv.slice(2);
  infill(child,doors,JSON.parse(readFileSync(file)),dest,limit?Number(limit):undefined);
}
