// Independent read-back of the detached first operating comparison.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {hash,readArtifact} from '../artifact.mjs';
import {retirementInventory} from '../official/journey-inventory.mjs';
import {verifyDoorBook} from '../review/stations/two-stops.mjs';
import {approved,checked,screenHash} from './evidence.mjs';
import {trialHash} from './proof.mjs';
import {account,burden} from './accounting.mjs';
import {fareHash} from './fare.mjs';
import {lineWithInterval} from './frequency.mjs';

export const nationalDigest='d967e5e8d859e16bd466cb6fda4b0f590f962b5979948b33f823bd72baf14606';
export function verifyNational(root,trialFile){
  const result=checked(join(root,'comparison.json'),nationalDigest);
  const trial=checked(trialFile,trialHash);
  assert.deepEqual(result.parent,approved);
  assert(result.activation===false&&result.inventory==='not-run');
  assert.equal(result.tariff,fareHash);assert.equal(result.screenHash,screenHash);
  const old=readArtifact(resolve(import.meta.dirname,'../rail-map'),approved);
  const {amendments,...reference}=result;
  const rows=new Map(amendments.map(q=>[q.district,q]));
  const changed=amendments.filter(q=>q.digest!==q.parent);
  const expected={...reference,districts:changed.length,digest:nationalDigest};
  assert.deepEqual(JSON.parse(readFileSync(join(root,'summary.json'))),expected);
  const dir=join(root,'amendments');
  assert.deepEqual(readdirSync(dir).sort(),changed.map(r=>r.district+'.json').sort());
  const before=account(),after=account();
  for(const ref of old.manifest.districts){
    const parent=old.district(ref.id),row=rows.get(ref.id);
    before.district(parent);
    if(!row){after.district(parent);continue}
    assert.equal(row.parent,ref.digest);
    const next=row.digest===ref.digest?parent:checked(join(dir,ref.id+'.json'),row.digest);
    const {consolidation:c}=row;
    const base=c?trial.trial:parent;
    if(c)assert.equal(hash(base),trial.plan.digest);
    const clocks=new Map(row.accepted.map(r=>[r.line,r]));
    const lines=base.metro.lines.map(line=>clocks.has(line.id)?lineWithInterval(line,clocks.get(line.id)):line);
    assert.deepEqual(next,{...base,metro:{...base.metro,lines,yards:next.metro.yards}});
    assert.deepEqual(verifyDoorBook(parent,next),row.verified.book);
    const affected=[...clocks.keys(),...c?.plan.route.members??[]];
    const oldLines=new Map(parent.metro.lines.map(l=>[l.id,l]));
    assert.deepEqual(row.forward,{status:'not-run',query:retirementInventory(approved,affected.map(id=>oldLines.get(id)))});
    assert.deepEqual(row.rollback,c?[...clocks.keys(),c.plan.route.id]:[...clocks.keys()]);
    after.district(next);
  }
  assert.deepEqual(before.totals(),result.before);
  assert.deepEqual(after.totals(),result.after);
  assert.deepEqual(before.gates,after.gates);
  assert.deepEqual(burden(amendments),result.impact);
  return expected;
}
if(import.meta.main){
  const [root,trial]=process.argv.slice(2);
  console.log(verifyNational(root,trial));
}
