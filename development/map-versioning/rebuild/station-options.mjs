// Reprice all shortlisted solutions against the sealed parent before
// choosing mutually compatible closures. The compiler repeats these checks
// for the combined district and the unchanged owner-side journey engine.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {hydrography} from './settlement-audit.mjs';
import {stationRoadUnion,withStationRoads} from './station-roads.mjs';
import {roadSurvey,roadAddition} from './station-roads-land.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {addStationPassage} from './station-passage.mjs';
import {routingContext,evaluate} from './station-metrics.mjs';
import {rejection} from './station-policy.mjs';
import {parentPin,serviceProof,demandByLine} from './station-scan.mjs';

export function applyLinks(source,items,context){
  const {boundary,constraints,original,water}=context;
  const roads=items.filter(q=>q.option.roads?.length);
  let addition=stationRoadUnion([]);
  if(roads.length){
    const view=openDistrict(source);
    const survey=roadSurvey({shard:source,view,boundary,constraints,original});
    const works=roads.map(({option})=>{
      assert(option.roads.length<=12);
      return roadAddition(option.roads.map(edge=>{
        assert(Array.isArray(edge)&&edge.length===3&&edge.every(Number.isSafeInteger)&&
          edge[0]>0&&edge[1]>0&&[0,1].includes(edge[2]));
        const link=survey.review(...edge);
        assert(link&&survey.allowed(link),'unsafe replacement street '+edge);
        return link;
      }));
    });
    addition=stationRoadUnion(works);
  }
  let shard=withStationRoads(source,addition);
  const passages=[];
  if(items.some(q=>q.option.plots)){
    shard=structuredClone(shard);
    for(const {row,option} of items)if(option.plots){
      const p=addStationPassage(shard,boundary,row,option.plots,water);
      passages.push(p);
    }
  }
  return {shard,addition,passages};
}

const read=p=>JSON.parse(readFileSync(p));
const jsonl=p=>readFileSync(p,'utf8').split('\n').filter(Boolean).map(r=>JSON.parse(r));
export function offers(input){
  const result=new Map();
  function push(district,line,option){
    if(!result.has(district))result.set(district,new Map());
    const table=result.get(district);
    if(!table.has(line))table.set(line,[]);
    const arr=table.get(line);
    if(!arr.some(q=>JSON.stringify(q)===JSON.stringify(option)))arr.push(option);
  }
  for(const path of input){
    if(path.endsWith('.json')){
      const survey=read(path);
      assert.equal(survey.revision,parentPin.revision);
      for(const [district,items] of Object.entries(survey.districts))
        for(const {line,roads,shop} of items)push(district,line,{service:{line:null,targetDoor:shop},roads});
      continue;
    }
    for(const r of jsonl(path)){
      if(r.results){
        for(const q of r.results)push(r.district,q.line,{service:{line:null,targetDoor:q.shop},plots:q.plots});
      }else if(r.rows){
        assert.deepEqual(r.pin,parentPin);
        for(const req of r.rows)for(const option of req.options){
          const {line,entryId,exitId,targetDoor}=option;
          if(option.sameType)push(r.district,req.line,{service:{line,entryId,exitId,targetDoor}});
        }
      }else if(r.option)push(r.district,r.line,r.option);
      else throw Error('unrecognized station option');
    }
  }
  return result;
}
export function price(file,doors,dest,proposals){
  const scan=read(file);assert.deepEqual(scan.pin,parentPin);
  const requests=new Map(scan.lines.map(l=>[l.line,l]));
  const {artifact,original,constraints,boundaries}=surveyInput();
  const proof=serviceProof(artifact,doors),water=hydrography();
  const summary={options:0,viable:0,accepted:0,reason:{}};
  writeFileSync(dest,'',{flag:'wx'});
  let n=0;
  for(const [id,entries] of proposals){
    const shard=artifact.district(id),{users}=demandByLine(shard,proof(id));
    const ctx={original,constraints,boundary:boundaries.get(id),water};
    const before=routingContext(shard,original,water);
    const results=[];
    for(const [line,list] of entries){
      const row=requests.get(line);
      assert.equal(row.district,id);
      if(row.reason)continue;
      for(const option of list){
        summary.options++;
        let after=before,lengthM=0,reason;
        if(option.plots||option.roads?.length){
          try{
            const links=applyLinks(shard,[{row,option}],ctx);
            lengthM=links.addition.lengthM+(links.passages[0]?.distanceM??0);
            after=routingContext(links.shard,original,water);
          }catch(e){
            if(!/unsafe replacement street/.test(e.message))throw e;
            reason='unsafe-street';
          }
        }
        const metrics=reason?{reason}:evaluate(before,after,row,users.get(line),option);
        reason=metrics.reason??rejection(row,metrics.cost);
        if(metrics.cost)summary.viable++;
        if(reason)summary.reason[reason]=(summary.reason[reason]??0)+1;
        else summary.accepted++;
        results.push({line,option:{...option,...metrics,lengthM},reason});
      }
    }
    writeFileSync(dest,JSON.stringify({id,results})+'\n',{flag:'a'});
    if(++n%20===0)console.log(n,summary.options,summary.accepted);
  }
  return summary;
}
if(import.meta.main){
  const [file,doors,dest,...paths]=process.argv.slice(2);
  console.log(JSON.stringify(price(file,doors,dest,offers(paths))));
}
