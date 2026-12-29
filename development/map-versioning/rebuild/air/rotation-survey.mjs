// Recompile flight slots from the sealed geometry. A route describes a
// pair of real stands. It does not by itself license a public flight.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serviceRate} from '../../../../site/city2d-rail-time.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {airports,airways} from '../../../../site/city2d-rebuild-air-airport.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {jet,jetSeats} from '../../../../site/city2d-rebuild-air-plane.js';
import {airFlight,jetAt} from '../../../../site/city2d-rebuild-air-jet.js';

const out=new URL('../../../../site/city2d-rebuild-air-rotations.js',import.meta.url);
const S=1000,cycleMs=7200*S,openAheadMs=300*S,closeAheadMs=45*S,dutyAheadMs=90*S;
const bufferMs=12*S,minTurnMs=openAheadMs+120*S;
const spacing={lateralM:900,verticalM:150};
const mod=n=>((n%cycleMs)+cycleMs)%cycleMs;
const code=(n,way=0)=>Math.floor(n*cycleMs/19/S)*S+350*S+way;
const horizontal=2*jet.cruise*serviceRate/S;
const vertical=horizontal*.20;

function movement(plan,departure){
  const open=mod(departure-openAheadMs),start=open+openAheadMs,end=start+plan.durationMs;
  return {plan,open,start,end,slots:[
    {site:plan.from,begin:start-bufferMs,stop:start+plan.marks.clearMs+bufferMs},
    {site:plan.to,begin:start+plan.marks.approachMs-bufferMs,stop:end+bufferMs}
  ]};
}
const route=spec=>[airFlight(spec.service,spec.a),airFlight(spec.service,spec.b)];

function sameAirspace(a,b,from,to,offset,checks){
  const t=(from+to)/2,r=(to-from)/2;
  const one=jetAt(a.plan,t-a.start),two=jetAt(b.plan,t-b.start-offset);
  const lateral=airGap(one.point,two.point),verticalGap=Math.abs(one.elevationM-two.elevationM);
  if(checks)checks.intervals++;
  // Bound the entire interval by the sum of both airspeed limits and
  // the steepest possible climb. Where that bound is inconclusive,
  // bisect and prove both halves. An unproved sub-second gap is rejected.
  if(lateral-spacing.lateralM>horizontal*r||verticalGap-spacing.verticalM>vertical*r)return false;
  if(lateral<=spacing.lateralM&&verticalGap<=spacing.verticalM||r<25)return true;
  return sameAirspace(a,b,from,t,offset,checks)||sameAirspace(a,b,t,to,offset,checks);
}

export function movementsConflict(a,b,checks){
  for(const i of a.slots)for(const j of b.slots)if(i.site.id===j.site.id){
    for(const d of [-cycleMs,0,cycleMs])if(i.begin<j.stop+d&&j.begin+d<i.stop)return 'terminal';
  }
  for(const d of [-cycleMs,0,cycleMs]){
    const begin=Math.max(a.start,b.start+d),stop=Math.min(a.end,b.end+d);
    if(begin<stop&&sameAirspace(a,b,begin,stop,d,checks))return 'corridor';
  }
  return null;
}

function turnaround(a,b){
  const outward=mod(b.start-a.end),home=mod(a.start-b.end);
  return outward>=minTurnMs&&home>=minTurnMs&&
    outward+home+a.plan.durationMs+b.plan.durationMs===cycleMs;
}

function addSpoke(spec,existing){
  const [a,b]=route(spec);
  // Try a balanced pair first, with staggered departures at all spokes.
  const periods=cycleMs/(30*S),start=(Number(spec.service.slice(2))*37)%periods;
  for(let k=0;k<periods;k++){
    const first=movement(a,(start+k)%periods*30*S);
    if(existing.some(q=>movementsConflict(q,first)))continue;
    for(let j=0;j<periods;j++){
      const off=30*S*(Math.ceil(j/2)*(j%2===1?1:-1));
      const last=movement(b,first.start+cycleMs/2+off);
      if(!turnaround(first,last)||existing.some(q=>movementsConflict(q,last)))continue;
      return [first,last];
    }
  }
  throw Error('no free spoke slot '+spec.service);
}

export function compileRotation(){
  const hub=airways.filter(l=>l.a===airports[0].id),used=[];
  assert.equal(hub.length,19);
  for(const [index,spec] of hub.entries()){
    const [a,b]=route(spec);
    const first=movement(a,code(index));
    const returnAt=code(index+9,336*S);
    const last=movement(b,returnAt-b.durationMs);
    assert.ok(turnaround(first,last),'incomplete turnaround '+spec.service);
    for(const prior of used)for(const move of [first,last]){
      const issue=movementsConflict(prior,move);
      if(issue)throw Error([issue,prior.plan.service,prior.plan.from.city,spec.service,move.plan.from.city].join('/'));
    }
    used.push(first,last);
  }
  for(const spec of airways)if(!hub.includes(spec))used.push(...addSpoke(spec,used));
  assert.equal(used.length,airways.length*2);
  const checks={pairs:0,intervals:0};
  for(const [i,a] of used.entries())for(const b of used.slice(i+1)){
    assert.equal(movementsConflict(a,b,checks),null);
    checks.pairs++;
  }
  const turns=[];
  const rows=airways.map(({service,a,b})=>{
    const legs=[a,b].map(id=>used.find(m=>m.plan.service===service&&m.plan.from.id===id));
    assert.ok(turnaround(...legs));
    turns.push(mod(legs[1].start-legs[0].end),mod(legs[0].start-legs[1].end));
    return [service,...legs.flatMap(({plan:p,open})=>[open,p.durationMs,Math.round(p.airborneM)/1000])];
  });
  // Seal the operating parameters, gate coordinates and all individual
  // flight timings. A later recompile may not silently keep the old ID.
  const source={version:1,pin:airPin,jet,jetSeats,airports,airways,serviceRate,rows,spacing,
    cycleMs,openAheadMs,closeAheadMs,dutyAheadMs,bufferMs,minTurnMs,
    trajectories:used.map(q=>({parts:q.plan.parts,cruiseM:q.plan.cruiseM,marks:q.plan.marks}))};
  const rotationRevision='xla-1-'+createHash('sha256').update(JSON.stringify(source)).digest('hex').slice(0,32);
  const codeLines=[
    '// Airside geometry and cycle phases. Not permission to issue tickets.',
    '// Generated by air/rotation-survey.mjs.',
    'export const rotationRevision='+JSON.stringify(rotationRevision)+';',
    'export const cycleMs='+cycleMs+',openAheadMs='+openAheadMs+',closeAheadMs='+closeAheadMs+',dutyAheadMs='+dutyAheadMs+';',
    'export const rotationRows=[',
    rows.map(row=>'  '+JSON.stringify(row)).join(',\n'),'];',''
  ];
  return {code:codeLines.join('\n'),summary:{rotationRevision,cycleMs,
    aircraft:rows.length,legs:used.length,seats:used.length*jet.capacity,checks,spacing,
    minTurnMs:Math.min(...turns),maxTurnMs:Math.max(...turns)}};
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  const write=process.argv[2]==='--write';
  assert.ok(write||process.argv.length===2,'expected --write or no argument');
  const {code,summary}=compileRotation();
  if(write)writeFileSync(out,code);
  else assert.equal(readFileSync(out,'utf8'),code,'unregistered rotation');
  console.log(JSON.stringify(summary));
}
