// CITY_NATIONAL=1 node rail-link-audit.mjs BUNDLE [OUTPUT.json]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {hydrography} from './settlement-audit.mjs';
import {planRailLinks} from './rail-link.mjs';

export function surveyRailLinks(artifact){
  const path=new URL('../../../design/world/administrative-boundaries.geojson',import.meta.url);
  const bounds=new Map(JSON.parse(readFileSync(path)).features.map(f=>[f.id,f.geometry]));
  const water=hydrography(),stats={districts:0,connectedDistricts:0},districts={},pins=new Set();
  for(const {id} of artifact.manifest.districts){
    const shard=artifact.district(id);
    const q=planRailLinks(shard,{boundary:bounds.get(id),water});
    districts[id]=q;
    const local=new Set(q.links.flatMap(l=>[l.a,l.b]));
    assert.equal(local.size,q.stats.stations);
    for(const key of local){
      assert.ok(!pins.has(key),'duplicate station ID '+key);pins.add(key);
    }
    stats.districts++;
    if(q.links.length)stats.connectedDistricts++;
    for(const [k,v] of Object.entries(q.stats)){
      stats[k]=k.startsWith('max')?Math.max(v,stats[k]??0):v+(stats[k]??0);
    }
  }
  stats.metres=Math.round(stats.metres*1000)/1000;
  return {pin:artifact.pin,stats,districts,protectedStations:[...pins].sort()};
}
if(import.meta.main){
  const [root,out]=process.argv.slice(2);
  const data=surveyRailLinks(readArtifact(root));
  if(out)writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
  console.log(JSON.stringify(data.stats));
}
