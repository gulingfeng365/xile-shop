// SOURCE ONLY. Compose only after the exact #1553 token-fenced runtime; no live database/queue actions.
const expected="df3e9f1ed30279b2f0d6c7b81d32a9811742d068a7eeb90fb28ed5492a0c8199",expectedCandidate="1a7d0d3075457bdeb28a5c8b5a11fcdf031058d78a9e3dc4d4984bd13389e170";
const ops=[
  [
    "return K(\"authority-or-wave-invalid\");try{let l=D()",
    "return K(\"authority-or-wave-invalid\");let __g10WriteSubmitted=false;try{let l=D()"
  ],
  [
    "let A=!1;try{let g=await _.XILE_DB.batch(h.map(W=>Y(_.XILE_DB,W)));A=g?.length===h.length&&g.every(W=>W?.success===!0&&W.meta?.changes===1)}catch{}",
    "let A=!1;try{const statements=h.map(W=>Y(_.XILE_DB,W));__g10WriteSubmitted=true;let g=await _.XILE_DB.batch(statements);A=g?.length===h.length&&g.every(W=>W?.success===!0&&W.meta?.changes===1)}catch{if(__g10ClaimFor!==null&&!__g10WriteSubmitted)return K(\"activity-wave-fenced-prewrite-unavailable\",{confirmedDurableTicks:0,noResubmit:!0,writePhase:\"before-tick-submit\"})}"
  ],
  [
    "catch{return K(\"activity-wave-unavailable\",{noResubmit:!0})}}async function I",
    "catch{return __g10ClaimFor!==null&&!__g10WriteSubmitted?K(\"activity-wave-fenced-prewrite-unavailable\",{confirmedDurableTicks:0,noResubmit:!0,writePhase:\"before-tick-submit\"}):K(\"activity-wave-unavailable\",{noResubmit:!0,...(__g10ClaimFor!==null?{confirmedNewTicks:null,confirmedDurableTicks:null,writePhase:\"submitted-status-unknown\"}:{})})}}async function I"
  ],
  [
    "noResubmit:!0,attempted:h.map(g=>",
    "noResubmit:!0,...(__g10ClaimFor!==null?{writePhase:\"submitted-status-unknown\"}:{}),attempted:h.map(g=>"
  ],
  [
    "const knownPrewrite=new Set(['authoritative-clock-frozen-or-unverified'",
    "const knownPrewrite=new Set(['activity-wave-fenced-prewrite-unavailable','authoritative-clock-frozen-or-unverified'"
  ],
  [
    "reason:result.code,claimed:claims.length,requeued:true,hourBudgetUsed:confirmedBudget",
    "reason:result.code,claimed:claims.length,requeued:true,hourBudgetUsed:confirmedBudget,...(result.writePhase==='before-tick-submit'?{writePhase:result.writePhase}:{})"
  ],
  [
    "return fail('queue-wave-unconfirmed-no-resubmit',{reason:result.code,claimed:claims.length});",
    "return fail('queue-wave-unconfirmed-no-resubmit',{reason:result.code,claimed:claims.length,...(['before-tick-submit','submitted-status-unknown'].includes(result.writePhase)?{writePhase:result.writePhase}:{})});"
  ]
];
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const replace=(s,ops)=>ops.reduce((x,[a,b])=>{if(x.split(a).length!==2)throw Error('exact fenced prewrite phase anchor changed');return x.replace(a,b)},s);
export async function prepareFencedQueuePrewriteRuntime(source){
 if(await sha(source)!==expected)throw Error('exact #1553 fenced candidate required');
 const candidate=replace(source,ops);
 if(replace(candidate,ops.slice().reverse().map(([a,b])=>[b,a]))!==source||await sha(candidate)!==expectedCandidate)throw Error('candidate inverse or SHA mismatch');
 return {candidate,baseSHA:expected,candidateSHA:expectedCandidate,requiresExactPhysicalClaimTokenGuard:true,oldUnresolvedRecoveryAuthorized:false,productionWrites:0};
}
