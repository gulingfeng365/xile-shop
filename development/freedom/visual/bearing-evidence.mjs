const angles=Array.from({length:16},(_,i)=>i), modes=['desktop','mobile'], revs=['baseline','candidate'];
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const med=a=>{const s=[...a].sort((x,y)=>x-y);return (s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2;};
const pos=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function auditBearingEvidence(report){
 const {method,environment,source,samples}=report??{}, rounds=method?.roundsPerRevision;
 const fail=reason=>({decision:'not-comparable',reason});
 if(!Number.isSafeInteger(rounds)||rounds<3||rounds>20||!Array.isArray(method?.bearingsPerRound)||
    method.bearingsPerRound.join(',')!==angles.join(',')||!pos(method.sampleMs)||
    !Array.isArray(samples)||samples.length!==64*rounds||samples.some(r=>!r||typeof r!=='object'))return fail('incomplete-matrix');
 if(revs.some(k=>!/^[a-f0-9]{40}$/i.test(source?.[k+'Commit']??''))||
    source.baselineCommit===source.candidateCommit)return fail('invalid-revisions');
 const evidence={};
 for(const mode of modes){
  const {viewport,devicePixelRatio,mobile,touch}=environment?.[mode]??{};
  if(!pos(viewport?.width)||!pos(viewport.height)||!pos(devicePixelRatio)||mobile!==(mode==='mobile')||touch!==mobile)
   return fail('device-metadata');
  const device=mode+'-'+viewport.width+'x'+viewport.height,by=new Map();
  for(const s of samples.filter(row=>row.device===device)){
   if(!revs.includes(s.revision)||s.commit!==source[s.revision+'Commit']||!Number.isSafeInteger(s.round)||
      s.round<1||s.round>rounds||!angles.includes(s.bearing)||s.drawYaw!==s.bearing||s.devicePixelRatio!==devicePixelRatio||
      !pos(s.elapsedMs)||s.elapsedMs<method.sampleMs||!count(s.sampledDrawFrames)||s.sampledDrawFrames<3||
      !pos(s.medianFrameTimeMs)||!pos(s.p95FrameTimeMs)||s.p95FrameTimeMs<s.medianFrameTimeMs||
      !count(s.visible?.people)||!count(s.visible?.visitors)||!Array.isArray(s.pageErrors)||s.pageErrors.length)
    return fail('invalid-sample:'+device);
   const key=[s.revision,s.round,s.bearing].join(':');
   if(by.has(key))return fail('duplicate-sample:'+device);
   by.set(key,s);
  }
  if(by.size!==32*rounds)return fail('incomplete-device:'+device);
  const series=k=>Array.from({length:rounds},(_,i)=>angles.map(a=>by.get([k,i+1,a].join(':'))));
  const summary=r=>{
   const all=r.flat(), p=x=>x.p95FrameTimeMs;
   return {meanMedianMs:avg(all.map(s=>s.medianFrameTimeMs)),meanP95Ms:avg(all.map(p)),peakP95Ms:Math.max(...all.map(p)),
    worstPersistentMs:Math.max(...angles.map(a=>med(r.map(row=>p(row[a]))))),
    people:avg(all.map(s=>s.visible.people)),visitors:avg(all.map(s=>s.visible.visitors))};
  };
  const baseline=summary(series('baseline')),candidate=summary(series('candidate'));
  const comparableWorkload=['people','visitors'].every(k=>Math.abs(candidate[k]-baseline[k])<=Math.max(1,baseline[k]*.05));
  const regressions=['meanMedianMs','meanP95Ms','peakP95Ms','worstPersistentMs'].filter(k=>candidate[k]>baseline[k]);
  evidence[device]={baseline,candidate,comparableWorkload,regressions};
 }
 const rows=Object.values(evidence);
 return {decision:rows.some(d=>!d.comparableWorkload)?'incomparable-workload':
     rows.some(d=>d.regressions.length)?'hold-regression':'no-observed-regression',evidence};
}
