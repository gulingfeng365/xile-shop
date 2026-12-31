// CITY_NATIONAL=1 node station-reuse-audit.mjs BUNDLE [PROOF_DIR|-] [--scan SCAN.json] [--any-store] [--uncached] [DISTRICT ...] > report.jsonl
// Sequential. One JSON line per district, progress and totals on stderr.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact} from './artifact.mjs';
import {hydrography,retainedWorld} from './settlement-audit.mjs';
import {surveyStationReuse} from './station-reuse.mjs';

export function auditStationReuse(root,dir,ids=[]){
  const artifact=readArtifact(root),{pin}=artifact,world=retainedWorld(artifact),water=hydrography();
  const scan=ids[0]==='--scan'?JSON.parse(readFileSync(ids[1])):null;
  if(scan){
    assert.deepEqual(scan.pin,pin,'different station and door revisions');
    ids=ids.slice(2);
  }
  const sameTypeOnly=ids[0]!=='--any-store';
  if(!sameTypeOnly)ids=ids.slice(1);
  const cache=ids[0]!=='--uncached';
  if(!cache)ids=ids.slice(1);
  const selected=scan&&Map.groupBy(scan.lines.filter(r=>!r.reason),r=>r.district);
  const stats={pin,sameTypeOnly,cache,districts:0,local:0,rural:0,homes:0,matched:0,matchedHomes:0,sameShop:0,reasons:{}};
  for(const id of ids.length?ids:artifact.manifest.districts.map(d=>d.id)){
    const proof=dir&&dir!=='-'?JSON.parse(readFileSync(join(dir,id+'.json'))):null;
    const desired=selected?.get(id)??[];
    const selection=scan?{closed:new Set(desired.map(q=>q.line)),individually:true}:{};
    const report=surveyStationReuse(artifact.district(id),{pin,proof,world,water,sameTypeOnly,cache,...selection});
    if(scan){
      const previous=new Map(desired.map(r=>[r.line,r]));
      for(const row of report.rows){
        const prior=previous.get(row.line);
        assert.ok(prior&&row.homes===prior.homes&&row.targetDoor===prior.store,'wrong service '+row.line);
        previous.delete(row.line);
      }
      assert.equal(previous.size,0,'unmatched demand in '+id);
      selected.delete(id);
    }
    console.log(JSON.stringify({...report,pin}));
    for(const q of report.rows){
      stats[q.kind]++;stats.homes+=q.homes;
      if(q.options.length){
        stats.matched++;stats.matchedHomes+=q.homes;
        if(q.options[0].originalShop)stats.sameShop++;
      }else stats.reasons[q.reason]=(stats.reasons[q.reason]??0)+1;
    }
    stats.districts++;
    if(stats.districts%20===0)console.error(JSON.stringify(stats));
  }
  if(scan&&!ids.length)assert.equal(selected.size,0,'unknown district in demand scan');
  return stats;
}
if(import.meta.main)console.error(JSON.stringify(auditStationReuse(process.argv[2],process.argv[3],process.argv.slice(4))));
