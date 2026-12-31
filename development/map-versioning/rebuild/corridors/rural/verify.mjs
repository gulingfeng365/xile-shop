// Independent readback of the actual compressed routing tables. Never bind
// them to a different pin. A compatible re-survey still needs its own seal,
// approval, vehicle allocation and a check for active journeys.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {hydrography,retainedWorld} from '../../settlement-audit.mjs';
import {put,readArtifact,load} from '../../artifact.mjs';
import {openDistrict} from '../../../../../site/city2d-rebuild-district.js';
import {approved,checked} from '../evidence.mjs';
import {districtAt} from '../rural-roads.mjs';
import {reviewedData} from './build.mjs';
import {ruralDirectory,ruralManifest,ruralSiteId,verifyRuralStop} from './reader.mjs';
import {accessTimes} from './access.mjs';
import {reserveOwners,intersectionPlan,pathLimits} from './conflicts.mjs';
import {roadEnvironment,obstruction} from './ground.mjs';

const mapped=rows=>new Map(rows.map(r=>[r.line,r]));
const cmp=(a,b)=>a<b?-1:a>b?1:0;

// Group on actual vehicle hull bounds, independently of the planner's
// unrounded lane waypoints. Include overlaps across district boundaries.
export function domains(paths){
  const out=new Map(),items=paths.slice().sort((a,b)=>a.left-b.left||a.top-b.top);
  const root=q=>out.has(q)?out.set(q,root(out.get(q))).get(q):q;
  for(let i=0;i<items.length;i++){
    const a=items[i];
    for(let j=i+1;j<items.length&&items[j].left<=a.right;j++){
      const b=items[j];
      if(a.top>b.bottom||b.top>a.bottom)continue;
      const l=root(a),r=root(b);
      if(l!==r)out.set(r,l);
    }
  }
  return [...Map.groupBy(items,root).values()];
}
export function oldDependency(q,old,next){
  assert(!q.protect.length&&!q.transferHomes&&!q.transferUnits&&q.pairs.length===1,
    'not a direct rural service '+q.line);
  const line=shard=>shard.metro.lines.find(l=>l.id===q.line);
  const former=line(old);
  assert(former&&former.stations.length===2&&former.stations.every(s=>!s.transfers?.length),
    'transfer still in use '+q.line);
  assert.deepEqual(line(next),former,'old track, access or rolling schedule changed '+q.line);
  if(old===next)return;
  const [pair]=q.pairs;
  const source=shard=>shard.places.find(p=>p.id===pair.from);
  assert.deepEqual(source(next),source(old),'housing and demand need a new survey '+q.line);
  // A changed line elsewhere may start using this station as a transfer
  // or redirect a shop assignment. Never infer continuing independence.
  const references=shard=>[
    shard.metro.regional.filter(r=>r.line===q.line),
    shard.shopping?.routes?.filter(r=>r[0]===q.line),
    shard.metro.lines.flatMap(l=>l.stations.flatMap(s=>(s.transfers??[])
      .filter(t=>t.lineId===q.line).map(t=>[l.id,s.id,t])))];
  assert.deepEqual(references(next),references(old),'re-evaluate dependencies of '+q.line);
}

async function verifyRepeats(paths,group){
  const owners=reserveOwners(),zones=domains(paths),counts={domains:zones.length,shared:0,pairs:0};
  for(const zone of zones){
    const plan=intersectionPlan(owners);
    for(const {ref} of zone){
      const g=await group(ref);
      // Already shifted by the dispatcher's phase, so delay is zero.
      assert.deepEqual(plan.find(g,[0]),{phaseMs:0},'repeat conflict '+g.key);
      if(zone.length>1)plan.commit(g);
    }
    if(zone.length>1)counts.shared+=zone.length;
    counts.pairs+=plan.stats().pairs;
  }
  return counts;
}
export async function verifyRuralTable({input,root,digest,target,progress=()=>{}}){
  assert(/^[a-f0-9]{64}$/.test(digest),'supply independently selected SHA-256 of survey.json');
  const {source,history,access}=reviewedData(input),{a,rows}=source;
  const map=target??a,old=mapped(history.rows),walk=mapped(access.rows),all=mapped(rows);
  const read=key=>readFileSync(join(root,key)),scan=checked(join(root,'survey.json'),digest);
  const {ruralTablePin:pin}=scan;
  assert.equal(pin.key,ruralManifest);assert.deepEqual(pin.pin,approved);
  const table=ruralDirectory({pin:approved,view:{pin:approved},read,ruralTablePin:pin});
  const manifest=load(join(root,pin.key),pin);
  const study=load(join(root,'study.json'),scan.study);
  assert.deepEqual(scan.summary,study.summary);assert.deepEqual(manifest.stats,scan.stats);
  assert.deepEqual(scan.inputs,JSON.parse(readFileSync(new URL('./evidence.json',import.meta.url))));
  assert.deepEqual(load(join(root,'exclude.json'),scan.exclude),study.excluded);
  assert.deepEqual(load(join(root,'over-hour.json'),scan.overHour),study.overHour);
  const lines=await table.lines(),held=new Set(study.retained.map(q=>q.line));
  assert.deepEqual(lines,study.rows.map(q=>q.line).sort(cmp));
  assert.deepEqual(lines,rows.filter(r=>!held.has(r.line)).map(r=>r.line).sort(cmp));
  assert(study.excluded.every(id=>held.has(id)));
  const owner=retainedWorld(map),water=hydrography(),stats=scan.stats,paths=[];
  const pathsByDistrict=Map.groupBy(manifest.routes,r=>all.get(r.lines[0])?.district);
  const group=ref=>table.group(ruralSiteId(ref.group,0));
  const before=new Map(a.manifest.districts.map(v=>[v.id,v.digest]));
  const sites=new Set(),services=new Set(),vehicles=new Set(),cities=new Set();
  const changed=map.pin.manifestDigest!==a.pin.manifestDigest;
  let km=0,homes=0,units=0,maxAccessM=0,walkAgain=0;
  for(const [id,refs] of pathsByDistrict){
    const shard=map.district(id),same=before.get(id)===map.manifest.districts.find(r=>r.id===id).digest;
    const prior=same?shard:a.district(id),env=roadEnvironment(shard,owner,water);
    const base=same?env.view:openDistrict(prior);
    const at=Object.assign(async()=>env.g,{districtAt:(x,y)=>districtAt([x,y])});
    for(const ref of refs){
      const g=await group(ref);
      assert(g&&g.district===id&&g.key===ref.group&&g.vehicles.length);
      assert(g.period/g.vehicles.length<=scan.minutes*60_000);
      paths.push({...pathLimits(g),ref});cities.add(g.city);
      for(const vehicle of g.vehicles){assert(!vehicles.has(vehicle));vehicles.add(vehicle)}
      for(const line of ref.lines){
        const q=all.get(line),r=await table.replacement(line);
        assert(r&&r.key===g.key&&q.district===id&&r.lineId===line);
        oldDependency(q,prior,shard);
        assert.deepEqual(r.stops.map(s=>[s.anchorId,s.anchor]),q.stops.map(s=>[s.id,s.point]));
        const [pair]=q.pairs;
        assert.deepEqual(base.locate(pair.shop),env.view.locate(pair.shop),'shop changed '+line);
        const foot=walk.get(line);assert(!foot.reason&&foot.samples.length===pair.homes);
        if(changed){
          assert.deepEqual(accessTimes(q,old.get(line),shard,env.view,env.g,map.pin),foot,
            'remeasure pedestrian service times '+line);
          walkAgain+=pair.homes;
        }
        homes+=pair.homes;units+=pair.units;
        maxAccessM=Math.max(maxAccessM,...r.stops.map(s=>s.walkM));
      }
      for(const s of g.stations){
        assert(!sites.has(s.siteId));sites.add(s.siteId);
        assert(await verifyRuralStop(owner,s,at,g),'boarding or anchor blocked '+s.siteId);
        const found=(await table.nearby(s.street,0)).find(v=>v.siteId===s.siteId);
        assert(found&&found.name===s.name&&found.anchorId===s.anchorId&&found.city===g.city&&
          found.service===s.service&&found.headwayMs===Math.ceil(g.period/g.vehicles.length)&&
          found.fleet===g.fleet&&found.routeName===g.calls.find(c=>c.service===s.service).name);
        assert.deepEqual([found.point,found.anchor,found.approach],[s.street,s.anchor,s.approach]);
      }
      for(const c of g.calls){
        assert(!services.has(c.service));services.add(c.service);
        assert.deepEqual(obstruction(env,g.fleet,c.rows),null,'vehicle obstructed '+c.service);
        km+=c.length/24000;
      }
    }
    progress({id,groups:paths.length,calls:services.size,homes});
  }
  assert.deepEqual({groups:paths.length,stops:sites.size,calls:services.size,
    vehicles:vehicles.size,cities:cities.size,conversions:lines.length},stats);
  assert.equal(scan.summary.homes,homes);assert.equal(scan.summary.units,units);
  assert.equal(sites.size,lines.length*2);
  const repeat=await verifyRepeats(paths,group);
  return {ok:true,mode:'physical-survey-only',pin:map.pin,ruralTablePin:pin,digest,needsNewSeal:changed,
    stats,districts:pathsByDistrict.size,held:held.size,repeat,homes,units,walkAgain,
    maxAccessM:Math.round(maxAccessM*1000)/1000,cycleKm:Math.round(km*1000)/1000};
}

if(import.meta.main){
  const [input,root,digest,out,revision,expected]=process.argv.slice(2);
  assert(out&&!!revision===!!expected,'INPUT TABLE SURVEY_SHA256 OUT [REVISED_ROOT REVISED_PIN]');
  const target=revision?readArtifact(revision,JSON.parse(readFileSync(expected))):undefined;
  let next=0;
  const result=await verifyRuralTable({input,root,digest,target,progress:q=>{
    if(q.groups>=next){
      console.error(new Date().toISOString(),q.id,q.groups,q.calls,q.homes);next=q.groups+100;
    }
  }});
  console.log(JSON.stringify({...result,receipt:put(out,result)}));
}
