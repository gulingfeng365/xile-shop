// Pure, one-module composition of #291's residual read-only fence.
// Inputs are already authorized and retrieved exact game source strings.
const oldModuleSHA='4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f';
const oldV2SHA='6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3';
const helper="const sameReadFrame=(a,b)=>{\n if(!a||!b||a.clockRunning!==true||b.clockRunning!==true||!N(a.worldMs)||!N(b.worldMs)||b.worldMs<a.worldMs||!N(a.nowMs)||!N(b.nowMs)||b.nowMs<a.nowMs)return false;\n const fields=['source','uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];\n if(!fields.every(k=>a[k]===b[k]))return false;\n const x=a.staticMotionFence,y=b.staticMotionFence;\n if(x===undefined||y===undefined)return x===undefined&&y===undefined;\n return !!x&&!!y&&['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'].every(k=>x[k]===y[k]);\n};\n";
const anchors={"helperFrom":"export function createFormalEncounterGateway({authorize,readMotionContext,readInitialSceneCandidate,listInitialSceneCandidates=async()=>[],readFixedInitialSceneCandidate=async()=>null}){","preReplyFrom":"candidates=fixed?[fixed]:[];return reply({ok:true,scope:'approved-test-only-formal-motion'","preReplyTo":"candidates=fixed?[fixed]:[];const pendingEncounter=await readOwnEncounterRecovery(env.XILE_DB,q,uid,allowed.targetOrdinal,A);let confirmed,session;try{confirmed=await readMotionContext(env,uid);session=await authorize(request,env)}catch{return reply({error:'current-motion-scope-unavailable'},503)}if(session!==uid)return reply({error:'session-changed'},401);if(!sameReadFrame(q,confirmed))return reply({error:'scene-changed'},409);return reply({ok:true,scope:'approved-test-only-formal-motion'","pendingFrom":"pendingEncounter:await readOwnEncounterRecovery(env.XILE_DB,q,uid,allowed.targetOrdinal,A)})}","pendingTo":"pendingEncounter})}"};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function composeFormalEncounterGetRecheck(source){
 const before=await sha(source);
 if(![oldModuleSHA,oldV2SHA].includes(before))throw Error('motion module pin drift');
 const start=anchors.helperFrom.replace('export ','');
 const changes=[[start,helper+start],[anchors.preReplyFrom,anchors.preReplyTo],[anchors.pendingFrom,anchors.pendingTo]];
 let next=source;
 for(const [from,to] of changes){if(next.split(from).length!==2||next.includes(to))throw Error('unique GET fence anchor required');next=next.replace(from,to)}
 let back=next;for(const [from,to] of [...changes].reverse()){if(back.split(to).length!==2)throw Error('inverse anchor');back=back.replace(to,from)}
 if(back!==source)throw Error('inverse mismatch');
 return {module:next,before,after:await sha(next),inverse:true,stage:before===oldModuleSHA?'R797':'R797-static-wiring-candidate',sourceOnly:true};
}
