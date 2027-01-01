// Offline anonymous model only. The original #1653 opening must verify
// against the exact #1663 reader and model. No account address, payroll,
// wallet balance, post holder, credential or individual route is exported.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sha} from '../../artifact.mjs';

export const openingInputs=Object.freeze({
  model:'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1',
  catalogue:'a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',
  manifest:'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd',
  modules:{
    'current-phase-opening-adapter':'3cfb184d7b7b757590a6a84d47ae5450d6d04c7bb93b8f3f440762cf683b665f',
    'current-phase-owner':'e2c94be2715f7a577256ab9ce8752fd4ac53506b5e0fe316928f42d83d856534',
    'current-phase-plan-cache':'c58fa31eeac7bf692998f0022a3c38461e199b0e3e3bd09e8e4d573ab5c3f6b1',
    'current-phase-frame-gzip':'7820429ed1fc4966cfa464d2d500365e7dce42e1027fa7db36fcb958e56622db'
  }
});
const pinned=(path,digest)=>{
  const data=readFileSync(path);
  assert.equal(sha(data),digest,'unexpected model input '+path);
  return data;
};
export async function openingFixture(root=process.env.MODEL_FIXTURE){
  assert(root,'supply an isolated v6590 MODEL_FIXTURE');
  const source=join(root,'model-build'),opening=join(root,'opening');
  const directory=join(root,'development/society/current-national-model-baseline');
  const file=name=>join(directory,name+'.mjs');
  const {modules}=openingInputs;
  for(const [name,digest] of Object.entries(modules))pinned(file(name),digest);
  const manifest=JSON.parse(readFileSync(join(opening,'manifest.json')));
  const {manifestHash,...body}=manifest;
  assert.equal(manifestHash,openingInputs.manifest);assert.equal(sha(JSON.stringify(body)),manifestHash);
  const catalogue=JSON.parse(pinned(join(source,'catalogue.json'),openingInputs.catalogue));
  assert.equal(manifest.sourceRoot,openingInputs.catalogue);
  assert.equal(manifest.sourceKernel,catalogue.kernelSha);
  assert(manifest.modelOnly&&manifest.complete&&manifest.formalWrites===0&&!manifest.activationReady);
  assert.equal(manifest.anchor[2],6590);assert.equal(manifest.day,30);assert.equal(manifest.minute,961);
  assert.equal(manifest.entries.length,296);assert.equal(catalogue.rows.length,296);
  // Reuse the verified local roster aliases from real-opening.mjs. Browser
  // and Worker code do not depend on this offline adapter.
  const model=pinned(join(source,'national-life.mjs'),openingInputs.model);
  const restored=model.toString('utf8')+
    '\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior,m1 as originalShiftMs};';
  const roster=await import('data:text/javascript;base64,'+Buffer.from(restored).toString('base64'));
  assert.equal(roster.originalShiftMs,4*3_600_000);
  const {verifyCurrentOpening}=await import(pathToFileURL(file('current-phase-opening-adapter')).href);
  const [,epoch,,openingWorldMs]=manifest.anchor;
  async function district(i){
    const entry=manifest.entries[i],row=catalogue.rows[i];
    assert(entry&&entry.district===row.district);
    const sourceBytes=readFileSync(join(source,'districts',entry.district+'.json'));
    const compressed=readFileSync(join(opening,entry.sha+'.gz'));
    let d,book;
    const capture={...roster,planWorksites(current,base){
      d=current;book=base;
      return roster.planWorksites(d,book);
    }};
    const state=await verifyCurrentOpening({manifest,entry,row,sourceBytes,compressed,roster:capture,epoch,openingWorldMs});
    assert(state.verified&&d&&book?.sites&&book.assignment.length===entry.people);
    return {row,d,book,state,roster,epoch,openingWorldMs};
  }
  return {district,manifest,epoch,openingWorldMs};
}
