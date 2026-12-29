// Walk every home threshold and the retained shop door to the same
// signed entrance in BOTH directions. Timing includes real underground
// passages and street turns. Publish timings and counts, no resident IDs.
import assert from 'node:assert/strict';
import {readBlock,openDistrict} from '../../../../../site/city2d-rebuild-district.js';
import {planFootway} from '../../../../../site/city2d-rebuild-itinerary.js';
import {hydrography,retainedWorld} from '../../settlement-audit.mjs';
import {checkedGround} from '../../station-reuse.mjs';
import {put} from '../../artifact.mjs';
import {checked,approved} from '../evidence.mjs';
import {odDigest,ruralSource} from '../rural-roads.mjs';

export const historyDigest='64e90e4ff8ba82efc86a1200d765498b6f524ef2daed5b5e259214c2ec47f70d';
export function accessTimes(row,history,shard,view,ground,pin=approved){
  assert(!row.protect.length&&row.pairs.length===1);
  const [assignment]=row.pairs,[entrance,exit]=row.stops;
  const shop=view.locate(assignment.shop),p=shard.places.find(q=>q.id===assignment.from);
  const homes=p.blocks.flatMap(b=>readBlock(shard,p,b).lots).filter(l=>l.spec.kind==='housing');
  assert.equal(homes.length,assignment.homes);
  assert.equal(homes.reduce((n,q)=>n+q.spec.units,0),assignment.units);
  assert(entrance.id===assignment.entry&&exit.id===assignment.exit);
  const foot=(from,to)=>planFootway({pin,ground,from,to,walkLimitM:1000});
  const there=foot(exit,shop),back=foot(shop,exit);
  const samples=[];
  if(!there||!back)return {line:row.line,reason:'shop-approach'};
  let maxEntry=0,passages=0;
  for(const home of homes){
    const a=foot(home,entrance),b=foot(entrance,home);
    if(!a||!b)return {line:row.line,reason:'home-approach'};
    maxEntry=Math.max(maxEntry,a.distanceM);
    for(const v of [a,b,there,back])passages+=v.legs.filter(l=>l.kind==='passage').length;
    samples.push([a.durationMs+there.durationMs,back.durationMs+b.durationMs,home.spec.units]);
  }
  const prior=history.old[0];
  const deviation=Math.max(Math.abs(maxEntry+prior.entryM-assignment.maxEntryM),
    Math.abs(there.distanceM+prior.exitM-assignment.maxExitM));
  return {line:row.line,passages,deviation,samples};
}
export function walkingEvidence(source,history,progress=()=>{}){
  const {a,rows}=source,world=retainedWorld(a),water=hydrography();
  const old=new Map(history.rows.map(v=>[v.line,v])),out=[];
  for(const [district,list] of Map.groupBy(rows.filter(q=>!q.protect.length),q=>q.district)){
    const shard=a.district(district),view=openDistrict(shard,{cacheLimit:512}),g=checkedGround(view,world,water);
    for(const q of list)out.push(accessTimes(q,old.get(q.line),shard,view,g));
    progress(out,district);
  }
  return {mode:'home-and-shop-access',pin:approved,odDigest,historyDigest,rows:out};
}
if(import.meta.main){
  const [od,history,out,n]=process.argv.slice(2);
  const src=ruralSource(od);
  if(n)src.rows=src.rows.slice(0,+n);
  let k=0;
  const result=walkingEvidence(src,checked(history,historyDigest),(rows,id)=>{
    if(rows.length<k)return;
    const z=rows.filter(r=>!r.reason);
    console.error(new Date().toISOString(),id,rows.length,rows.length-z.length,Math.max(...z.map(r=>r.deviation)));
    k=rows.length+100;
  });
  console.log(put(out,result),result.rows.length);
}
