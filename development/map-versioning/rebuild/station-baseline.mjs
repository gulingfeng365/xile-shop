// A child removes services without reassigning the surviving public IDs.
// Keep the original route ledger and its station numbering authoritative.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {railSurvey,readArtifact} from './artifact.mjs';
import {parentPin} from './station-scan.mjs';

const root=fileURLToPath(new URL('./candidate',import.meta.url));
export function originalStations(artifact){
  const review=railSurvey(artifact.manifest);
  if(!review)return null;
  assert.deepEqual(review.parent,parentPin,'unverified station ancestor');
  const original=readArtifact(root,parentPin);
  const retired=new Set(review.retired);
  assert.equal(retired.size,review.retired.length);
  const dirty=[],gone=[],changed=new Map(),through=review.through??[],cities=review.crossTown??[];
  for(const q of through)for(const id of q.members){
    assert(!retired.has(id)&&!changed.has(id)&&q.members.length>=2);
    changed.set(id,q.id);
  }
  let assigned=0;
  for(const [i,r] of original.manifest.districts.entries()){
    const ref=artifact.manifest.districts[i];
    assert.equal(r.id,ref.id);
    if(ref.digest===r.digest)assert.deepEqual(ref,r);
    else dirty.push(ref.id);
    const extensions=through.filter(d=>d.district===r.id),newLines=cities.filter(d=>d.district===r.id);
    for(const q of extensions)for(const id of q.members){assert(r.lines.includes(id));assigned++}
    assert.deepEqual(ref.lines,[...r.lines.filter(id=>!retired.has(id)&&!changed.has(id)),
      ...extensions.map(q=>q.id),...newLines.map(q=>q.id)]);
    gone.push(...r.lines.filter(id=>retired.has(id)));
  }
  assert.deepEqual(review.retired,gone);
  assert.equal(assigned,changed.size);
  assert.deepEqual(review.dirty,dirty);
  function before(shard){
    const prior=original.district(shard.district);
    const old=prior.metro.lines.filter(l=>!retired.has(l.id)&&!changed.has(l.id));
    const retained=shard.metro.lines.slice(0,old.length).map(l=>({...l,
      stations:l.stations.map(({transfers,...s})=>s)}));
    assert.deepEqual(retained,old,'unapproved train change');
    const originalLines=new Map(prior.metro.lines.map(l=>[l.id,l]));
    const merged=new Map(shard.metro.lines.slice(old.length).map(l=>[l.id,l]));
    const rows=prior.metro.regional.flatMap(r=>{
      if(changed.has(r.line)){
        const line=changed.get(r.line),[a,b]=originalLines.get(r.line).stations;
        const available=merged.get(line).stations;
        const find=g=>available.find(s=>[s,...s.exits??[]].some(e=>e.id===g.id&&e.plotId===g.plotId&&
          e.point[0]===g.point[0]&&e.point[1]===g.point[1]));
        assert(find(a)&&find(b)&&find(a)!==find(b),'lost previously surveyed doors');
        return [{...r,line,entryId:a.id,exitId:b.id}];
      }
      if(!retired.has(r.line))return [r];
      if(r.kind==='local')return [];
      assert.equal(r.kind,'rural','protected route');
      return [{...r,line:null}];
    });
    assert.deepEqual(shard.metro.regional,rows,'reassigned regional service');
    return prior;
  }
  return {original,before,retired};
}
