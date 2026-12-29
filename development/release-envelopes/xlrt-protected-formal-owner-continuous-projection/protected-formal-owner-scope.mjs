// Protected existing original formal owner observation, not ordinary map
// position authority. The private roster is explicit, bounded and must match
// current role/epoch/topology. Ordinary observer roles keep strict p pairing.
// No production activation, public route or identity writes.
const mode='owner-approved-formal-owner-projection-v1',S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),exact=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(i=>Object.hasOwn(x,i));
const keys=['sceneId','epochId','epochAt','topologyHash','issuedRealMs','expiresRealMs','roles'],rk=['uid','cid','generation','approvalId','kind'];
export function readProtectedFormalOwnerScope(env,q,wall=Date.now){
 if(env?.WORLD63_REALTIME_FORMAL_OWNER_MODE!==mode)return {kind:'ordinary'};
 let s;try{s=JSON.parse(env.WORLD63_REALTIME_FORMAL_OWNER_SCOPE??'')}catch{return {kind:'denied'}}
 const now=wall();if(!N(now)||!exact(s,keys)||!N(s.issuedRealMs)||!N(s.expiresRealMs)||s.expiresRealMs<=s.issuedRealMs||s.expiresRealMs-s.issuedRealMs>900000||!S(s.sceneId)||!S(s.epochId)||!N(s.epochAt)||!H(s.topologyHash)||!Array.isArray(s.roles)||s.roles.length<1||s.roles.length>24||
 !s.roles.every(r=>exact(r,rk)&&S(r.uid)&&S(r.cid)&&N(r.generation)&&r.generation>0&&S(r.approvalId)&&['formal-owner','observer'].includes(r.kind))||new Set(s.roles.map(r=>r.uid)).size!==s.roles.length||new Set(s.roles.map(r=>r.cid)).size!==s.roles.length||s.roles.filter(r=>r.kind==='formal-owner').length!==1)return {kind:'denied'};
 const r=s.roles.find(x=>x.uid===q?.uid),closed=()=>r?{kind:'denied'}:{kind:'ordinary',excluded:s.roles};
 if(s.issuedRealMs>now||s.expiresRealMs<=now)return closed();
 let original;try{original=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE??'')}catch{return closed()}
 const owner=s.roles.find(x=>x.kind==='formal-owner');
 if(!original||env.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1'||original.uid!==owner.uid||original.cid!==owner.cid||original.generation!==owner.generation||original.approvalId!==owner.approvalId||original.epochId!==s.epochId||original.epochAt!==s.epochAt||original.topologyHash!==s.topologyHash)return closed();
 if(q?.epochId!==s.epochId||q.epochAt!==s.epochAt||q.topologyHash!==s.topologyHash||q.clockRunning!==true||q.source!=='formal-motion-context-v2'||q.staticMotionFence?.phase!=='active')return closed();
 if(!r)return {kind:'ordinary',excluded:s.roles};
 if(q.actorCid!==r.cid||q.actorGeneration!==r.generation)return {kind:'denied'};
 const ordered=s.roles.slice().sort((a,b)=>a.uid.localeCompare(b.uid)).map(x=>[x.uid,x.cid,x.generation,x.approvalId,x.kind]);
 return {kind:'protected',ownerProjection:r.kind==='formal-owner',sceneId:s.sceneId,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs,owner,role:r,ordered,roles: s.roles};
}
export function protectedFormalEpochInput(q,p){
 const normal=['xlrt-world-topology-v1',q.epochId,q.epochAt,q.topologyHash,q.topologyRevision,q.staticMotionFence??null];
 return p.kind==='protected'?['xlrt-protected-formal-observation-v1',normal,p.sceneId,p.issuedRealMs,p.expiresRealMs,p.ordered]:normal
}
export const privateRosterJSON=p=>JSON.stringify(p.roles.map(r=>[r.uid,r.cid,r.generation,r.kind]));
