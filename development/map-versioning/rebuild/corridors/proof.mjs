// Preserve only the small reproducibility receipt and gate/service crosswalk
// in version control. The full local counterfactual is never a map edition.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {approved,checked,screenHash} from './evidence.mjs';
import {fareHash} from './fare.mjs';

export const surveyHash='8073a04aa6d3a7c90cbc2587097f9505f4ee085611eac445448464bdca0a07cb';
export const trialHash='2c26f5b51dd20c90c8f8fbef7de3e3983ffc2b4e546507477a19262e04aa3b14';
export function receipt(survey,trial){
  assert.deepEqual(survey.pin,approved);
  assert.equal(survey.screenHash,screenHash);
  assert.deepEqual(trial.parent,approved);
  assert.equal(trial.screenHash,screenHash);
  assert.equal(trial.preflight.status,'not-run');
  assert.equal(trial.activation,false);
  assert.equal(trial.verified.pricing.digest,fareHash);
  assert.equal(hash(trial.trial),trial.plan.digest);
  const efficient=survey.rows.filter(q=>q.priority==='efficiency');
  assert.deepEqual(efficient,[{priority:trial.priority,...trial.plan}]);
  return {mode:trial.mode,parent:trial.parent,activation:false,screenHash,surveyHash,trialHash,
    summary:survey.summary,plan:trial.plan,verified:trial.verified};
}
if(import.meta.main){
  const [survey,trial,out]=process.argv.slice(2);
  put(out,receipt(checked(survey,surveyHash),checked(trial,trialHash)));
}
