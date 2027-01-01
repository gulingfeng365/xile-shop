// Each accepted arc is a directed first-to-last physical run. A compatible
// pair can be interlined later. Here, even a two-stop shuttle must close
// its loop with the same vehicle and headings, not reset at the terminus.
import assert from 'node:assert/strict';
import {hydrography,retainedWorld} from '../../settlement-audit.mjs';
import {put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {gridPoint,odDigest,ruralSource,junction} from '../rural-roads.mjs';
import {roadEnvironment,obstruction} from './ground.mjs';
import {berthChoices} from './berth.mjs';
import {linkWaypoints,trace} from './trace.mjs';

export const roadsDigest='0589f55013c3c87e25791941f7a1b03c92fd373bb6d21b5952e4a3dc13e19e68';
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const manoeuvre=([i,j],u,v)=>[i,j,u,v].join(',');
const err=(reason,details)=>({reason,details});

export function directedLeg(env,fleet,from,to,{tries=8}={}){
  const banned=new Set(),rejects=[];
  function allowed(a,b){
    if(!banned.size)return true;
    const start=a.prev?a.dir:from.dir;
    if(banned.has(manoeuvre(a.p,start,b.dir)))return false;
    if(same(b.p,to.prev)&&banned.has(manoeuvre(b.p,b.dir,to.dir)))return false;
    return true;
  }
  for(let k=0;k<tries;k++){
    const path=linkWaypoints(env.grid,fleet,from,to,{allowed});
    if(path.reason)return err(path.reason,rejects);
    const {turns}=path,run=trace(from,to,turns),hit=obstruction(env,fleet,run.rows);
    if(!hit)return {turns,length:run.length,travel:run.travel,retries:k};
    const p=gridPoint(hit.point),i=turns.findIndex(([q])=>same(q,p));
    rejects.push([hit.reason,p]);
    if(i<0||distance(junction(p),hit.point)>260)return err(hit.reason,rejects);
    const key=manoeuvre(p,i?turns[i-1][1]:from.dir,turns[i][1]);
    if(banned.has(key))return err(hit.reason,rejects);
    banned.add(key);
  }
  return err('turn-search-limit',rejects);
}
export function twoWay(env,fleet,stops){
  const legs=[];
  for(let i=0;i<2;i++){
    const r=directedLeg(env,fleet,stops[i],stops[1-i]);
    if(r.reason)return {...r,failedAt:i};
    legs.push(r);
  }
  return {fleet,stops,legs};
}
export function measurePair(env,row){
  let failure;
  for(const fleet of ['v-port','v-taxibus']){
    const stops=row.stops.map(s=>berthChoices(env.g,row.district,s,{fleet,limit:1})[0]);
    if(!stops.every(Boolean))return {reason:'curb'};
    const result=twoWay(env,fleet,stops);
    if(!result.reason)return result;
    failure=result;
  }
  return failure;
}
export function byService(lines){
  const pass=lines.filter(q=>!q.reason),options=pass.filter(q=>!q.protected),failures={};
  for(const q of lines)if(q.reason)failures[q.reason]=(failures[q.reason]??0)+1;
  return {lines:lines.length,both:pass.length,options:options.length,
    minibus:pass.filter(q=>q.fleet==='v-port').length,retried:pass.filter(q=>q.legs.some(l=>l.retries)).length,
    km:Math.round(pass.reduce((n,q)=>n+q.legs[0].length+q.legs[1].length,0)/24)/1000,failures};
}
export function measureAll(src,baseline,{limit=Infinity,skip=0,report=()=>{}}={}){
  const {a,rows}=src,ground=retainedWorld(a),water=hydrography(),out=[];
  assert.deepEqual(baseline.pin,approved);assert.equal(baseline.odDigest,odDigest);
  assert.equal(baseline.rows.length,rows.length);
  const wide=new Map(baseline.rows.map(q=>[q.line,q.wide]));
  for(const [district,list] of Map.groupBy(rows.slice(skip,skip+limit),q=>q.district)){
    const env=roadEnvironment(a.district(district),ground,water),data=[];
    for(const q of list){
      const {line}=q;
      assert(q.stops.every(s=>same(env.gates.get(s.id).entry.point,s.point)));
      const result=wide.get(line).reason?{reason:'pending-road'}:measurePair(env,q);
      data.push({line,district,protected:!!q.protect.length,...result});
    }
    out.push(...data);
    report(out,district,data);
  }
  return {mode:'rural-round-trip-survey',pin:approved,odDigest,roadsDigest,rows:out,summary:byService(out)};
}
if(import.meta.main){
  const [od,roads,out,limit,skip]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/rural/survey.mjs OD ROADS OUT [LIMIT] [SKIP]');
  let n=0;
  const result=measureAll(ruralSource(od),checked(roads,roadsDigest),{
    limit:limit?+limit:Infinity,skip:skip?+skip:0,
    report:(rows,district)=>{if(rows.length>=n){
      console.error(new Date().toISOString(),district,JSON.stringify(byService(rows)));n=rows.length+100;
    }}
  });
  console.log(put(out,result),result.summary);
}
