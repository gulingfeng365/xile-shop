const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {fatal:true});
const moduleName = 'worker.js';
const practiceAsset = '/city2d-aim-practice.js';
const controllerAsset = '/city2d-armory-ui.js';
const mapAsset = '/city2d.js';
const pageAsset = '/open-world.html';

export const verifiedBase = Object.freeze({
 deploymentId: '6e0c13df-a91f-44ec-9f33-d29575ab986f',
 versionId: '504e0254-d62c-41f6-bb75-11e5e55bf04f',
 workerSha: 'c098cc0a8ec590b691b688f5a86753394e4533fbd1ca6fbccc57f71b602bcb5f',
 moduleCount: 35,
 originalPracticeSha: 'dbffc469342aec1682cd828fda6c4d4340b44f67764cad331853add17e42f865',
 reviewedPracticeSha: '1a21f8ecb13b90d5cf0cc03e5a29ce3b3c247a0b34ee3fe07b188b79ab79f279',
 assets: Object.freeze({
  [practiceAsset]: 'd3ebdea6dcb9310b48ee46fb49dba36bf56b3fd04abc4573f03956ce9d10c3a8',
  [controllerAsset]: '3be847839de97580fcd2c7beb28400d30621a739a295c23b8d241fefc7b4b985',
  [mapAsset]: '431708a159b842cda136e4a86ea7c4d26d8b907ef96cb4a9a8acf0f42f2039e9',
  [pageAsset]: '3864ba2146f64c348b61c9f033920e1268fcb16c996190f3d4707829f648c0fc'
 })
});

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
function plannedInverse(edits){
 let displacement=0;
 return [...edits].sort((a,b)=>a.offset-b.offset).map(({label,offset,oldText,newText})=>{
  const revert={label,offset:offset+displacement,oldText:newText,newText:oldText};
  displacement+=newText.length-oldText.length;
  return revert;
 });
}
const base64Pattern=/^[a-zA-Z0-9+/]+={0,2}$/;
async function assetEdit(main,path,pinnedSourceSha,transform) {
 const key=JSON.stringify(path)+':"';
 const at=unique(main,key,path)+key.length,end=main.indexOf('"',at);
 const old=end>at?main.slice(at,end):'';
 if(!base64Pattern.test(old))throw Error('Unexpected slot for '+path);
 const source=await unzip(old);
 if(await digest(source)!==pinnedSourceSha)throw Error('Unexpected source for '+path);
 const next=transform(source),packed=await zip(next);
 if(source===next||await unzip(packed)!==next)throw Error('Unstable candidate asset '+path);
 return {label:path,offset:at,oldText:old,newText:packed,oldSourceSha:pinnedSourceSha,newSourceSha:await digest(next)};
}
function bump(source,expression,tag,label){
 const matching=[...source.matchAll(expression)];
 if(matching.length!==1||matching[0][0].includes(tag))throw Error('Unexpected cache reference: '+label);
 const {0:match,1:quote,index:at}=matching[0];
 return source.slice(0,at)+match.slice(0,-1)+'-'+tag+quote+source.slice(at+match.length);
}
const practiceImport=/\.\/city2d-aim-practice\.js\?v=[a-z0-9._-]+(['"])/gi;
const controllerImport=/\.\/city2d-armory-ui\.js\?v=[a-z0-9._-]+(['"])/gi;
const mapImport=/\/world63-assets\/city2d\.js\?v=[a-z0-9._-]+(['"])/gi;


const practicePins=Object.freeze([
 Object.freeze(['./city2d-aim-gesture.js','?v=w63-r311']),
 Object.freeze(['./city2d-combat-controls.js','?v=w63owner2-r149-pr71'])
]);
const importDecl = /^[ \t]*import\s+[^'"]+\s+from\s+(['"])(\.\/city2d-(?:aim-gesture|combat-controls)\.js)(\?v=[a-zA-Z0-9_.-]+)?\1;?$/gm;
function transformSlots(source, mode){
 const rows=[...source.matchAll(importDecl)];
 if(rows.length!==practicePins.length)throw Error('The two known controlled imports are required');
 const seen=new Set();
 for(const row of rows){
  const name=row[2],tag=row[3]??'';
  const pin=practicePins.find(i=>i[0]===name);
  if(!pin||seen.has(name)||tag!==(mode==='strip'?pin[1]:''))throw Error('Unexpected practice import tag for '+name);
  seen.add(name);
 }
 return source.replace(importDecl,(whole,quote,name,tag)=>{
  return mode==='strip'?whole.replace(name+tag,name):whole.replace(name,name+practicePins.find(p=>p[0]===name)[1]);
 });
}

// Selected static feature only. No transport or deployment capability. Inputs
// are the main and other slots proven by the release owner, the PR parent file
// and the reviewed PR head file. Only their independently reviewed bytes pass.
export async function composePinnedPractice(base,reviewedOld,reviewedNew,pin=verifiedBase){
 const {deploymentId,activeVersionId,latestVersionId,trafficPercent,modules}=base??{};
 if(deploymentId!==pin.deploymentId||activeVersionId!==pin.versionId||latestVersionId!==pin.versionId||trafficPercent!==100||
    !(modules instanceof Map)||modules.size!==pin.moduleCount)throw Error('Unpinned active/latest version');
 const main=modules.get(moduleName);
 if(typeof main!=='string'||await digest(main)!==pin.workerSha)throw Error('Unpinned main contents');
 if(typeof reviewedOld!=='string'||await digest(reviewedOld)!==pin.originalPracticeSha||
   typeof reviewedNew!=='string'||await digest(reviewedNew)!==pin.reviewedPracticeSha)throw Error('Practice source not pinned to reviewed version');
 const candidate=transformSlots(reviewedNew,'restore');
 const candidateSHA=await digest(candidate);
 const tag='g10-practice-'+candidateSHA.slice(0,12);
 const specifications=[
  [practiceAsset,live=>{
   if(transformSlots(live,'strip')!==reviewedOld)throw Error('Live practice business content differs from review baseline');
   return candidate;
  }],
  [controllerAsset,s=>bump(s,practiceImport,tag,controllerAsset)],
  [mapAsset,s=>bump(s,controllerImport,tag,mapAsset)],
  [pageAsset,s=>bump(s,mapImport,tag,pageAsset)]
 ];
 const edits=[];
 for(const [path,transform] of specifications)edits.push(await assetEdit(main,path,pin.assets?.[path],transform));
 const changed=applyEdits(main,edits),undo=plannedInverse(edits);
 if(applyEdits(changed,undo)!==main)throw Error('Not byte reversible');
 const after=new Map(modules);after.set(moduleName,changed);
 return {
  modules:after,
  beforeSha:pin.workerSha,
  afterSha:await digest(changed),
  edited:edits.map(({label,offset,oldText,newText,oldSourceSha,newSourceSha})=>({
   label,offset,beforeLength:oldText.length,afterLength:newText.length,oldSourceSha,newSourceSha
  })),
  undo
 };
}
export async function restorePinnedPractice(candidate,proof){
 if(await digest(candidate)!==proof.afterSha)throw Error('Rollback target has drifted');
 const restored=applyEdits(candidate,proof.undo);
 if(await digest(restored)!==proof.beforeSha)throw Error('Rollback preimage mismatch');
 return restored;
}
