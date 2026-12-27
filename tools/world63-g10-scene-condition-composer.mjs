const encoder = new TextEncoder();
const moduleName = 'worker.js';
const sameLifeReceiptTag = 'world63-formal-clinic-receipt-v1';

export const sceneConditionVerifiedBase = Object.freeze({
 deploymentId: '6e0c13df-a91f-44ec-9f33-d29575ab986f',
 versionId: '504e0254-d62c-41f6-bb75-11e5e55bf04f',
 workerSha: 'c098cc0a8ec590b691b688f5a86753394e4533fbd1ca6fbccc57f71b602bcb5f',
 moduleCount: 35
});

// Exact already-deployed low-health branch. The guard inlines the same
// committed same-life receipt filter and 12-result limit as #1106 because the
// active packed module has no separately replaceable source-file import.
export const recoveryAnchor = '&&j1(g.at,0,t)?"assisted-return":null;return{health:r===null?null:{value:r,max:100},shield:A,swimTrained:u';
const receiptGuard = '&&!(e.cid.length<=160&&e.generation!==null&&Array.isArray(e.formalClinicReceipts)&&e.formalClinicReceipts.filter(q=>q?.schema==='+JSON.stringify(sameLifeReceiptTag)+'&&q.formal===true&&q.cid===e.cid&&q.generation===d).slice(0,12).some(q=>q.hospitalPresenceVerified===true&&q.careKind==="existing-hospital-care"&&q.settlement==="existing-society-receipt"&&j1(q.worldMs,0,t)&&q.worldMs>g.at&&j1(q.healthBefore,1,100)&&j1(q.healthAfter,Math.max(2,q.healthBefore),100)))';
const recoveryPatched = recoveryAnchor.replace('?"assisted-return"',receiptGuard+'?"assisted-return"');
const hex = x => Array.from(new Uint8Array(x), n=>n.toString(16).padStart(2,'0')).join('');
const digest = text=>crypto.subtle.digest('SHA-256',encoder.encode(text)).then(hex);
function unique(text,anchor,label) {
 const at = text.indexOf(anchor);
 if(at<0 || text.indexOf(anchor,at+anchor.length)!==-1) throw Error('Missing or ambiguous anchor: '+label);
 return at;
}

const stream = value=>new Blob([value]).stream();
const readBytes = async (input,transform) => new Uint8Array(await new Response(stream(input).pipeThrough(transform)).arrayBuffer());
const readBase64 = s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0));
function writeBase64(a){
 let out='';for(let i=0; i<a.length; i+=8192)out+=String.fromCharCode(...a.subarray(i,i+8192));
 return btoa(out);
}
const unzip = async s=>decoder.decode(await readBytes(readBase64(s),new DecompressionStream('gzip')));
const zip = async s=>writeBase64(await readBytes(encoder.encode(s),new CompressionStream('gzip')));
function plan(main,oldText,newText,label){
 if(oldText===newText)throw Error('Empty edit for '+label);
 return {label,offset:unique(main,oldText,label),oldText,newText};
}
function applyEdits(main,edits){
 let tail=0,out='';
 for(const edit of [...edits].sort((x,y)=>x.offset-y.offset)){
  const at=edit.offset;
  if(!Number.isSafeInteger(at)||at<tail||main.slice(at,at+edit.oldText.length)!==edit.oldText)throw Error('Edit preimage or overlap: '+edit.label);
  out+=main.slice(tail,at)+edit.newText;
  tail=at+edit.oldText.length;
 }
 return out+main.slice(tail);
}
// Offline only: read no Cloudflare endpoints. Refuse a changing active/latest
// version or any MAIN digest drift. Do not change other modules or bindings.
export async function composePinnedSceneCondition(base,pin=sceneConditionVerifiedBase){
 const {deploymentId,activeVersionId,latestVersionId,trafficPercent,modules}=base??{};
 if(deploymentId!==pin.deploymentId||activeVersionId!==pin.versionId||latestVersionId!==pin.versionId||trafficPercent!==100||
    !(modules instanceof Map)||modules.size!==pin.moduleCount)throw Error('Unpinned active/latest version');
 const main=modules.get(moduleName);
 if(typeof main!=='string'||await digest(main)!==pin.workerSha)throw Error('Unpinned main contents');
 if(main.includes(recoveryPatched))throw Error('Projection already edited');
 const edit=plan(main,recoveryAnchor,recoveryPatched,'sceneCondition own rescue projection');
 const changed=applyEdits(main,[edit]);
 const undo=[{label:edit.label,offset:edit.offset,oldText:edit.newText,newText:edit.oldText}];
 if(applyEdits(changed,undo)!==main)throw Error('Not byte reversible');
 const after=new Map(modules);after.set(moduleName,changed);
 return {
  modules:after,
  beforeSha:pin.workerSha,
  afterSha:await digest(changed),
  scope:{label:edit.label,offset:edit.offset,beforeLength:edit.oldText.length,afterLength:edit.newText.length},
  undo
 };
}
export async function restoreG10Main(candidate,proof){
 if(await digest(candidate)!==proof.afterSha)throw Error('Rollback target has drifted');
 const restored=applyEdits(candidate,proof.undo);
 if(await digest(restored)!==proof.beforeSha)throw Error('Rollback preimage mismatch');
 return restored;
}
