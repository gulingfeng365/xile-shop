// Potential cross-village links. A pair of isolated shuttles can share
// one dispatcher only when BOTH connecting runs fit real public lanes.
import assert from 'node:assert/strict';
import {put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {ruralSource,odDigest} from '../rural-roads.mjs';
import {hydrography,retainedWorld} from '../../settlement-audit.mjs';
import {roadEnvironment} from './ground.mjs';
import {roadsDigest,twoWay} from './survey.mjs';
import {checkedRuralBerth} from '../../../../../site/city2d-rebuild-rural-stop.js';

export const berthDigest='e0a35dd4eabd7512b952bbd4d3040f1f82b7d43d6c9a84f67ab34914b4fe6a73';
const gap=(a,b)=>(Math.abs(a.street[0]-b.street[0])+Math.abs(a.street[1]-b.street[1]))/24;
const compare=(a,b)=>a<b?-1:a>b?1:0;
export function adjacent(list){
  const edges=[];
  for(const [i,a] of list.entries())for(const b of list.slice(i+1)){
    const ordered=a.stops.flatMap((u,x)=>b.stops.map((v,y)=>({x,y,d:gap(u,v)}))).sort((s,t)=>s.d-t.d);
    const {x,y,d}=ordered[0];
    const two=a.metres+b.metres;
    // Search budget, not a statement about rights or excluded travellers.
    if(d>Math.max(two*1.5,1200)||d>10_000||(two+d)/5>4500)continue;
    edges.push({lines:[a.line,b.line],ends:[x,y],stops:[a.stops[x],b.stops[y]],gapM:d,ratio:d/two});
  }
  const degree=new Map();
  return edges.sort((a,b)=>a.gapM-b.gapM||compare(a.lines.join(),b.lines.join())).filter(q=>{
    const [a,b]=q.lines.map(id=>degree.get(id)??0);
    if(a>=3&&b>=3)return false;
    degree.set(q.lines[0],a+1);degree.set(q.lines[1],b+1);
    return true;
  });
}
export function neighbours(src,roads,berths){
  const usable=src.rows.flatMap((q,i)=>{
    const r=roads.rows[i],s=berths.data[i];
    assert(q.line===s.line&&s.line===r.line);
    if(q.protect.length||r.wide.reason||!s.stops.every(Boolean))return [];
    return [{district:q.district,line:q.line,stops:s.stops,metres:r.wide.metres}];
  });
  const links=new Map();
  for(const [district,list] of Map.groupBy(usable,r=>r.district)){
    const selected=adjacent(list);
    if(selected.length)links.set(district,selected);
  }
  return links;
}
export function linksSurvey(src,links,report=()=>{}){
  const world=retainedWorld(src.a),water=hydrography(),out=[];
  for(const [district,list] of links){
    const env=roadEnvironment(src.a.district(district),world,water);
    for(const {lines,ends,stops,gapM} of list){
      const candidate={district,lines,ends,gapM,anchors:stops.map(s=>s.anchorId)};
      const r=stops.every(s=>checkedRuralBerth(env.g,s,'v-port'))?twoWay(env,'v-port',stops):{reason:'curb'};
      out.push({...candidate,...r.reason?{reason:r.reason}:{legs:r.legs}});
    }
    report(district,out);
  }
  return {mode:'rural-physical-interlining',pin:approved,odDigest,roadsDigest,berthDigest,rows:out};
}
if(import.meta.main){
  const [od,roads,berths,out]=process.argv.slice(2);
  const src=ruralSource(od),links=neighbours(src,checked(roads,roadsDigest),checked(berths,berthDigest));
  console.error('candidate links',[...links.values()].reduce((n,q)=>n+q.length,0));
  if(out){
    let n=0;
    const result=linksSurvey(src,links,(district,rows)=>{
      if(rows.length<n)return;
      console.error(new Date().toISOString(),district,rows.length,rows.filter(q=>q.legs).length);
      n=rows.length+100;
    });
    console.log(put(out,result),result.rows.length,result.rows.filter(q=>q.legs).length);
  }
}
