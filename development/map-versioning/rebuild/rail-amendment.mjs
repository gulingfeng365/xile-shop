// A local building edit after rail commissioning is *not* a second
// station edit. Honor the reviewed track, curb and street survey, then
// recheck geometry and journeys using the modified district's actual doors.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact} from './artifact.mjs';
import {hydrography,retainedWorld} from './settlement-audit.mjs';
import {certifySettlementLinks,topologyDigest} from './settlement-plan.mjs';
import {allServiceDistrict} from './services-final.mjs';
import {verifyServiceCount} from './services-national.mjs';
import {verifyInstalledLinks} from './rail-link-audit.mjs';
import {planRailLinks} from './rail-link.mjs';
import {auditRailYards} from './rail-yard.mjs';
import {verifyYardGeometry} from './rail-yard-audit.mjs';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';

const fixtures=s=>s.places.flatMap(p=>p.blocks.filter(b=>b[9]).map(b=>readBlock(s,p,b).stations));
const get=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
export function reviewedRailDistricts(parent,survey){
  const pin=get('./review/stations/evidence/pin.json');
  const base=readArtifact(join(import.meta.dirname,'rail-map'),pin);
  if(!parent.manifest.amendment)assert.deepEqual(parent.pin,pin,'unreviewed station base');
  assert.deepEqual(survey,base.manifest.stationReview,'rail survey changed');
  assert.deepEqual(parent.manifest.directory,base.manifest.directory,'address directory changed');
  const water=hydrography(),world=retainedWorld(parent);
  const refs=new Map(base.manifest.districts.map(r=>[r.id,r]));
  const boundaries=new Map(get('../../../design/world/administrative-boundaries.geojson').features.map(f=>[f.id,f.geometry]));
  return (id,inputs)=>{
    const ref=refs.get(id),initial=base.district(id),original=ref.summary.streets;
    const context={boundary:boundaries.get(id),water};
    assert(context.boundary);
    const priorGates=fixtures(initial);
    const topology=topologyDigest(initial);
    return (shard,housing,streets)=>{
      assert.equal(shard.district,id);
      for(const k of ['metro','footways','shopping','passages'])assert.deepEqual(shard[k],initial[k],
        'building edit would change '+k+' in '+id);
      assert.equal(topologyDigest(shard),topology,'street boundaries changed');
      assert.deepEqual(fixtures(shard),priorGates,'station landing moved');
      for(const key of ['extraBuildings','extraBlocks','buildings','blocks'])
        assert.equal(streets[key],original[key],'lost district allocation '+key);
      // Only inherit network quantities after comparing all source structures.
      // Keep the newly measured lot quantities (including parking and facing).
      for(const [k,v] of Object.entries(original))if(!Object.hasOwn(streets,k))streets[k]=v;
      const streetsChecked=certifySettlementLinks(shard,inputs,inputs.constraints);
      for(const [k,v] of Object.entries(streetsChecked))assert.equal(streets[k],v,k);
      const view=openDistrict(shard);
      for(const gate of shard.metro.terminals??[]){
        const a=view.locate(gate.id),b=openDistrict(initial).locate(gate.id);
        assert(a&&b);assert.deepEqual(a.point,b.point,'moved terminal lounge');
      }
      verifyInstalledLinks(shard,context,planRailLinks(shard,context),pin);
      auditRailYards(shard,context,streets);
      verifyYardGeometry(shard,context,{sweep:false});
      const coverage=allServiceDistrict(shard,parent.pin,water,world);
      const reached=verifyServiceCount(coverage,{id,summary:{housing,streets}});
      assert.equal(reached.pending,0,'building edit leaves a home without a round trip');
      for(const key of ['maxWalkM','maxEntryM','maxChangeM','maxExitM'])
        assert((reached[key]??0)<=800,'route exceeds the access limit');
    };
  };
}
