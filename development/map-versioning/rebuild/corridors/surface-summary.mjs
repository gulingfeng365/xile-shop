// Count each original direction once, even if several measured alternatives
// work.  A joining walk may use two complete witnesses with the very same
// former sign in the middle.  No inferred transfer or ticket is included.
import assert from 'node:assert/strict';
import {put} from '../artifact.mjs';
import {approved,checked} from './evidence.mjs';
import {coverRules} from './surface-cover.mjs';
import {counts} from './surface-holds.mjs';

const sum=(rows,f)=>rows.reduce((n,q)=>n+f(q),0);
const mean=(rows,f)=>rows.length?Math.round(sum(rows,f)/rows.length):null;
const n=(rows,f)=>rows.filter(f).length;
const key=(a,b)=>a+'\n'+b;
const floor=q=>Math.round(q*1000)/1000;

export function directions(group){
  const stops=new Map(group.stops.map(v=>[v.siteId,v])),rows=new Map();
  assert.equal(stops.size,group.stops.length);
  const [first]=group.stops;assert(first&&stops.size>1);
  for(const s of stops.values()){
    assert(s.group===group.key&&s.district===group.district&&s.city===first.city);
    assert(s.point.length===2&&s.point.every(Number.isFinite));
  }
  for(const j of group.journeys)for(const sign of [0,1]){
    const from=sign?j.to:j.from,to=sign?j.from:j.to,id=key(from,to);
    assert(from!==to&&stops.has(from)&&stops.has(to)&&!rows.has(id));
    const t=j.nominal[sign],d=j.direct?.[sign],r=j.route?.times[sign];
    assert(Number.isSafeInteger(t.meanMs)&&t.meanMs>0);
    if(j.direct)assert(d&&d.m>=0&&d.m<=coverRules.walkM&&d.ms>=0&&/^[0-9a-f]{64}$/.test(d.path));
    if(j.route){
      assert(r&&Number.isSafeInteger(r.meanMs)&&r.meanMs>0);
      assert(['bus','tram'].includes(j.route.mode));
      assert(r.firstM>=0&&r.lastM>=0&&Math.max(r.firstM,r.lastM)<=coverRules.approachM+.001);
      if(j.route.resumed){
        assert.equal(j.route.group,group.key);
        assert.equal(j.route.from,j.from);assert.equal(j.route.to,j.to);
      }
    }
    rows.set(id,{group:group.key,district:group.district,city:first.city,from,to,
      priorMs:t.meanMs,walk:d&&{m:d.m,ms:d.ms},
      ride:r&&{mode:j.route.mode,group:j.route.group,resumed:j.route.resumed,service:r.service,
        headwayMs:r.headwayMs,ms:r.meanMs,accessM:r.walkM}});
  }
  assert.equal(rows.size,stops.size*(stops.size-1));
  for(const q of rows.values()){
    const {from,to}=q;
    let walk=q.walk;
    for(const mid of stops.keys()){
      if(mid===from||mid===to)continue;
      const u=rows.get(key(from,mid)).walk,v=rows.get(key(mid,to)).walk;
      if(!u||!v||u.m+v.m>coverRules.walkM)continue;
      if(!walk||walk.ms>u.ms+v.ms)walk={m:floor(u.m+v.m),ms:u.ms+v.ms,via:mid};
    }
    q.walkOption=walk;
    if(!walk&&!q.ride){q.method='unknown';q.afterMs=null;q.gainMs=null;continue}
    const foot=walk&&(!q.ride||walk.ms<=q.ride.ms);
    q.method=foot?'walk':q.ride.mode;
    q.afterMs=foot?walk.ms:q.ride.ms;
    q.gainMs=q.priorMs-q.afterMs;
  }
  return [...rows.values()];
}
export function impact(rows){
  const met=rows.filter(r=>r.method!=='unknown');
  const ride=rows.filter(q=>q.ride),walk=rows.filter(q=>q.walkOption);
  const signs=[...Map.groupBy(rows,q=>q.from).values()];
  return {directions:rows.length,covered:met.length,unknown:rows.length-met.length,
    signs:signs.length,completeSigns:n(signs,s=>s.every(q=>q.method!=='unknown')),
    isolatedSigns:n(signs,s=>s.every(q=>q.method==='unknown')),
    directRide:ride.length,restored:n(ride,q=>q.ride.resumed),substitute:n(ride,q=>!q.ride.resumed),
    tram:n(ride,q=>q.ride.mode==='tram'),bus:n(ride,q=>q.ride.mode==='bus'),
    walk:walk.length,walkVia:n(walk,q=>!q.walk),
    onlyWalk:n(walk,q=>!q.ride),under400:n(walk,q=>q.walkOption.m<=400),
    under800:n(walk,q=>q.walkOption.m<=800),
    preferWalk:n(met,q=>q.method==='walk'),notSlower:n(met,q=>q.gainMs>=0),
    extraOver60s:n(met,q=>q.gainMs< -60000),extraOver5min:n(met,q=>q.gainMs< -300000),
    priorMeanMs:mean(met,q=>q.priorMs),afterMeanMs:mean(met,q=>q.afterMs),
    rideMeanMs:mean(ride,q=>q.ride.ms),walkMeanMs:mean(walk,q=>q.walkOption.ms)};
}
export function readComparison(inputs){
  let selected,stationDigest,source;
  const groups=[],ids=new Set();
  for(const {path,digest} of inputs){
    const record=checked(path,digest);
    assert.equal(record.mode,'withheld-bus-access');assert.deepEqual(record.basis.pin,approved);
    assert.deepEqual(record.basis.rules,coverRules);assert.deepEqual(record.selected.pin,approved);
    assert.equal(record.formalWrites,0);assert.equal(record.tickets,null);assert.equal(record.authority,null);
    assert.deepEqual(record.summary,counts(record.groups));
    selected??=record.selected;stationDigest??=record.stationDigest;source??=record.basis.source;
    assert.deepEqual(selected,record.selected);assert.equal(stationDigest,record.stationDigest);
    assert.equal(record.basis.source,source);
    for(const g of record.groups){assert(!ids.has(g.key));ids.add(g.key);groups.push(g)}
  }
  assert(groups.length);counts(groups);
  const rows=groups.flatMap(directions);
  const by=key=>[...Map.groupBy(rows,q=>q[key])].map(([id,items])=>({[key]:id,...impact(items)}));
  return {mode:'one-witness-per-direction',pin:approved,selected,stationDigest,source,
    reports:inputs.map(q=>q.digest),summary:impact(rows),
    cities:by('city'),districts:by('district'),groups:by('group'),rows,
    people:null,formalWrites:0,activation:false};
}
if(import.meta.main){
  const [out,path,digest,b,q]=process.argv.slice(2);
  assert(out&&path&&digest&&!!b===!!q,'OUT MAIN MAIN_SHA [SHORT SHORT_SHA]');
  const report=readComparison([{path,digest},...b?[{path:b,digest:q}]:[]]);
  console.log(put(out,report),JSON.stringify(report.summary));
}
