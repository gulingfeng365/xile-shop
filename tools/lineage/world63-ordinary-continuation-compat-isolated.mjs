// Isolated compatibility response for the existing authenticated owner view.
// A redacted preview is never a receipt or a command and cannot execute.
const scope='isolated-owner-continuation-compat-v1';
const path='/__lineage_qa/ordinary-continuation-view';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store'}});

export function makeIsolatedOrdinaryContinuationView({mode,authenticatedSession,readOriginalOwnerView,readSharedOwnerPreview}={}){
 if(mode!==scope||[authenticatedSession,readOriginalOwnerView,readSharedOwnerPreview].some(x=>typeof x!=='function'))
  throw Error('isolated owner compatibility requires trusted readers');
 return async request=>{
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!==path)return json({code:'isolated-only'},404);
  if(request.method!=='GET')return json({code:'read-only-preview'},405);
  if(url.search)return json({code:'no-owner-selector'},400);
  const who=await authenticatedSession(request);
  if(who?.scope!==scope||![who.uid,who.currentCid,who.worldId,who.epochId].every(id)||!n(who.generation)||who.generation<1)
   return json({code:'own-session-required'},403);
  const original=await readOriginalOwnerView(who);
  // This is an internal owner-read binding, not an extra field returned to ordinary users.
  if(original?.readOnly!==true||original.ownerBinding!==who.uid)return json({code:'own-view-unverified'},409);
  const history=Array.isArray(original.lineageHistory)?original.lineageHistory.filter(r=>n(r?.fromGeneration)&&
   r.fromGeneration>0&&r.generation===r.fromGeneration+1&&n(r.worldMs)&&['new','relative'].includes(r.method))
    .slice(0,6).map(r=>({fromGeneration:r.fromGeneration,generation:r.generation,method:r.method,worldMs:r.worldMs})):[];
  const paused=original.worldLifePolicy?.mortality==='disabled';
  let shared;
  try{shared=await readSharedOwnerPreview(who)}catch{}
  const basis=shared?.basis;
  const scoped=shared?.actorKind==='human'&&shared.status==='preview-only'&&shared.ownerId===who.uid&&
   shared.currentCid===who.currentCid&&basis?.fromGeneration===who.generation&&
   basis.worldId===who.worldId&&basis.epochId===who.epochId;
  // No owner, role, terminal, consent, reservation or execution fields leave this envelope.
  return json({readOnly:true,lineageHistory:history,continuationPreview:{readOnly:true,canExecute:false,
   status:paused?'development-paused':scoped?'isolated-candidate-read':'not-connected'}});
 };
}
