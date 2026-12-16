// Coarse cohort signal for LIFE. No balances, identities or individual wages cross.
const NATIONAL_SCHEMA='xile-national-macro/1';
const LIFE_SCHEMA='xile-life-workforce-aggregate/1';
const SIGNAL_SCHEMA='xile-freedom-employment-signal/1';
const validInt=n=>Number.isSafeInteger(n)&&n>=0;
const validPeriod=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const MIN_COHORT=50;
const RATES=['under-5pct','5-to-under-10pct','10-to-under-20pct','20pct-or-more'];
export function lifeEmploymentSignal(summary,{periodKey,worldMs}={}) {
  if(!validPeriod(periodKey)||!validInt(worldMs)) throw new TypeError('expected period and world time required');
  const base={schema:SIGNAL_SCHEMA,periodKey,scope:'observed-life-cohort'};
  const missing=reason=>Object.freeze({...base,status:'unknown',reason,jobSearchPressure:null});
  if(summary?.schema!==NATIONAL_SCHEMA||summary.worldRate!==50||!validInt(summary.worldMs)||
      summary.worldMs>worldMs||summary.periodKey!==periodKey) return missing('snapshot-mismatch');
  if(summary.workforceSource!=='life-observed') return missing('no-observed-workforce');
  const s=summary.observedWorkforce;
  if(s?.schema!==LIFE_SCHEMA||s.version!==1||!validInt(s.sourceRevision)||s.periodKey!==periodKey||
      !validInt(s.worldMs)||s.worldMs>summary.worldMs||!validInt(s.laborForce)||
      !validInt(s.employed)||s.employed>s.laborForce||s.unemployment!==s.laborForce-s.employed)
    return missing('invalid-observation');
  if(s.laborForce<MIN_COHORT) return missing('insufficient-observed-cohort');
  const share=s.unemployment/s.laborForce;
  return Object.freeze({...base,status:'observed',jobSearchPressure:RATES[share<.05?0:share<.10?1:share<.20?2:3]});
}
