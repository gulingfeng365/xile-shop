// A child removes services without reassigning the surviving public IDs.
// Keep the original route ledger and its station numbering authoritative.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {parentPin} from './station-scan.mjs';

const root=fileURLToPath(new URL('./candidate',import.meta.url));
export function originalStations(artifact){
  const review=artifact.manifest.stationReview;
  if(!review)return null;
  assert.deepEqual(review.parent,parentPin,'unverified station ancestor');
  const original=readArtifact(root,parentPin);
  const retired=new Set(review.retired);
  assert.equal(retired.size,review.retired.length);
  const dirty=[],gone=[];
  for(const [i,r] of original.manifest.districts.entries()){
    const ref=artifact.manifest.districts[i];
    assert.equal(r.id,ref.id);
    if(ref.digest===r.digest)assert.deepEqual(ref,r);
    else dirty.push(ref.id);
    assert.deepEqual(ref.lines,r.lines.filter(id=>!retired.has(id)));
    gone.push(...r.lines.filter(id=>retired.has(id)));
  }
  assert.deepEqual(review.retired,gone);
  assert.deepEqual(review.dirty,dirty);
  function before(shard){
    const prior=original.district(shard.district);
    assert.deepEqual(shard.metro.lines,prior.metro.lines.filter(l=>!retired.has(l.id)),'unapproved train change');
    const rows=prior.metro.regional.flatMap(r=>{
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
