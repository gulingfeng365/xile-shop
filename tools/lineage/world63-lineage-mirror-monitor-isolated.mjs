// Private pre-release diagnostics for an immutable isolated mirror. The
// observer is injected by staging, never selected by a URL, account or env.
// This tool must not call the legacy Worker GET that drives processWorld.
const scope='isolated-npc-mirror-observer-v1';
const allowedReadiness=new Set([
 'not-connected','waiting-for-source-receipt','waiting-for-verified-closure','ready-for-isolated-review'
]);
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exactKeys=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));

export function makeIsolatedLineageMirrorMonitor({mode,expectedBuild,readPinnedMirror,readPrivateReadiness}={}){
 if(mode!==scope||typeof expectedBuild!=='string'||!expectedBuild.length||typeof readPinnedMirror!=='function')
  throw Error('private pinned isolated observer required');
 return async ()=>{
  let mirror,readiness;
  try{mirror=await readPinnedMirror()}catch{}
  try{readiness=await readPrivateReadiness?.()}catch{}
  const registry=exactKeys(readiness,['readOnly','canExecute','status'])&&
   readiness.readOnly===true&&readiness.canExecute===false&&allowedReadiness.has(readiness.status)
     ?readiness.status:'not-connected';
  const body=mirror?.snapshot;
  // The trusted adapter identifies the immutable legacy mirror or the exact
  // owner-read probe. Similar-looking fields are never provenance.
  const pinned=mirror?.scope===scope&&mirror.build===expectedBuild&&
   mirror.readOnly===true&&object(body);
  const recognized=pinned&&['legacy-snapshot','owner-read-projection'].includes(mirror.kind);
  let annotation='unverified-mirror';
  if(recognized&&mirror.kind==='legacy-snapshot')annotation='not-observed';
  if(recognized&&mirror.kind==='owner-read-projection'&&body.readOnly===true){
   const p=body.continuationPreview;
   annotation=!Object.hasOwn(body,'continuationPreview')?'not-observed':
    exactKeys(p,['readOnly','canExecute','status'])&&p.readOnly===true&&p.canExecute===false&&
      p.status==='development-paused'?'paused-annotation-observed':'unverified-mirror';
  }
  return Object.freeze({readOnly:true,canExecute:false,
   legacyHistoryOnMirror:recognized&&mirror.kind==='legacy-snapshot'&&Array.isArray(body.lineageHistory)&&body.lineageHistory.length>0,
   ownerAnnotation:annotation,isolatedSource:registry});
 };
}
