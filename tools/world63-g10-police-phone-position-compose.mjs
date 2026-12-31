// Offline #1096 and #1121 compilers. No network, writes, deployments or data actions.
// Exact reviewed send() hunk; preserve any unrelated changes in every slot.
const previous=" async function send(command){\n  if(!command||posting||data?.paused!==false||!same())return;\n  const token=Symbol();posting=token;render();\n  const n=sequence;\n  try{\n   await refreshPosition();\n   if(!same(n))return;\n   const result=await submit(command);\n   if(!same(n))return;\n   await read(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));\n  }catch{\n   if(same(n))await read('未确认提交结果，请查看正式记录。');\n  }finally{\n   if(posting===token){posting=null;render()}\n  }\n }";
const reviewed=" async function send(command){\n  if(!command||posting||data?.paused!==false||!same())return;\n  const token=Symbol();posting=token;render();\n  const n=sequence;let sent=false;\n  try{\n   const position=await refreshPosition();\n   if(!same(n))return;\n   // Phone callers may report without a location, and officers may\n   // release an assignment away from the scene. Other stages require\n   // a positively acknowledged refresh, not a previous presence sample.\n   if(command.type==='legal'&&['reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall'].includes(command.op)&&position!==true){\n    status.textContent='尚未确认当前位置，未提交本次勤务操作。请在所需地点重试。';\n    return\n   }\n   sent=true;\n   const result=await submit(command);\n   if(!same(n))return;\n   await read(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));\n  }catch{\n   if(same(n)){\n    if(sent)await read('未确认提交结果，请查看正式记录。');\n    else status.textContent='位置同步暂不可用，未提交请求。请稍后重试。'\n   }\n  }finally{\n   if(posting===token){posting=null;render()}\n  }\n }";
const handoverReviewed=" async function send(command){\n  if(!command||posting||data?.paused!==false||!same())return;\n  const token=Symbol();posting=token;render();\n  const n=sequence;let sent=false;\n  try{\n   // The assigned officer can explicitly release away from the scene.\n   // Do not make that existing action wait for location synchronization.\n   const release=command.type==='legal'&&command.op==='releaseCall';\n   const position=release?null:await refreshPosition();\n   if(!same(n))return;\n   // Stages requiring presence still need a positively acknowledged\n   // refresh. The ordinary call's location submission is unchanged.\n   if(command.type==='legal'&&['reviewCall','finishCallReview','dispatchCall','departCall','arriveCall','resolveCall'].includes(command.op)&&position!==true){\n    status.textContent='尚未确认当前位置，未提交本次勤务操作。请在所需地点重试。';\n    return\n   }\n   sent=true;\n   const result=await submit(command);\n   if(!same(n))return;\n   await read(result?.error||(result?.me?'请求已提交，回执以接警台记录为准。':'未确认提交结果，请查看正式记录。'));\n  }catch{\n   if(same(n)){\n    if(sent)await read('未确认提交结果，请查看正式记录。');\n    else status.textContent='位置同步暂不可用，未提交请求。请稍后重试。'\n   }\n  }finally{\n   if(posting===token){posting=null;render()}\n  }\n }";
const paths=['/city2d-pocket.js','/city2d.js','/open-world.html'];
const positionGate={before:previous,after:reviewed,mark:'-g10policepos-'};
const explicitHandover={before:reviewed,after:handoverReviewed,mark:'-g10policehandover-'};
const encoder=new TextEncoder();
async function digest(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))),n=>n.toString(16).padStart(2,'0')).join('')}
async function decode(encoded){
 const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
async function encode(text){
 const bytes=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw)
}
function slot(main,path){
 // Route lookup tables can use the same path; only actual gzip slots count.
 const slots=[...main.matchAll(new RegExp(JSON.stringify(path).replaceAll('.','\\.')+'\\s*:\\s*"(H4sI[A-Za-z0-9+/]+={0,2})"','g'))];
 if(slots.length!==1)throw Error('missing or duplicate encoded asset '+path);
 const m=slots[0],encoded=m[1];
 return {start:m.index+m[0].length-encoded.length-1,encoded}
}
function splice(s,i,old,replacement){return s.slice(0,i)+replacement+s.slice(i+old.length)}
function replaceOnce(source,before,after){
 const i=source.indexOf(before);
 if(i===-1||source.indexOf(before,i+before.length)!==-1||source.includes(after))throw Error('unrecognized or already applied phone send() hunk');
 const owner=source.indexOf('export function installWorld63Phone(');
 if(owner===-1||source.indexOf('export function installWorld63Phone(',owner+1)!==-1||i<owner||
    source.indexOf('\n for(const [kind,caption]',i)!==i+before.length)throw Error('unrecognized phone component bounds');
 return splice(source,i,before,after)
}
function retag(source,path,reference,child,mark){
 const names=[...source.matchAll(path)],confirmed=[...source.matchAll(reference)];
 if(names.length!==1||confirmed.length!==1||!confirmed[0][0].endsWith(names[0][0])||
    !names[0][0].includes('?v=')||names[0][0].includes(mark))throw Error('unexpected or ambiguous version reference');
 const m=names[0],old=m[0];
 return splice(source,m.index,old,old+mark+child.slice(0,12))
}
function patchSlot(path,before,child,change){
 if(path===paths[0])return replaceOnce(before,change.before,change.after);
 if(path===paths[1])return retag(before, /\.\/city2d-pocket\.js(?:\?v=[A-Za-z0-9._-]+)?(?=["'])/g,
   /\bimport[ \t]*\{[^}\n]*\binstallWorld63Phone\b[^}\n]*\}[ \t]*from[ \t]+["']\.\/city2d-pocket\.js\?v=[A-Za-z0-9._-]+(?=["'])/g,child,change.mark);
 if(!/<body\b[^>]*\bdata-world63-owner-play(?=[=\s>])/.test(before))throw Error('not the official play shell');
 return retag(before, /\/world63-assets\/city2d\.js(?:\?v=[A-Za-z0-9._-]+)?(?=["'])/g,
   /<script\b[^>]*\bsrc=["']\/world63-assets\/city2d\.js\?v=[A-Za-z0-9._-]+(?=["'])/g,child,change.mark)
}
// parentSHA must be independently verified as the exact 100%-active main module.
async function composeReviewedPhone(main,{parentSHA}={},change){
 if(typeof main!=='string'||!(/^[0-9a-f]{64}$/.test(parentSHA))||await digest(main)!==parentSHA)throw Error('wrong verified parent digest');
 let updated=main,child;const changes=[],assets=[];
 for(const path of paths){
  const {start,encoded}=slot(updated,path),before=await decode(encoded),next=patchSlot(path,before,child,change);
  if(next===before)throw Error('empty '+path+' patch');
  const encodedNext=await encode(next);
  if(await decode(encodedNext)!==next)throw Error('gzip round trip failed');
  updated=splice(updated,start,encoded,encodedNext);
  child=await digest(next);changes.push({path,encoded,encodedNext});
  assets.push({path,before:await digest(before),after:child})
 }
 function rollback(current){
  if(current!==updated)throw Error('refuse to rollback a changed build');
  for(const old of changes){
   const {start,encoded}=slot(current,old.path);
   if(encoded!==old.encodedNext)throw Error('changed asset '+old.path);
   current=splice(current,start,encoded,old.encoded)
  }
  return current
 }
 const prior=rollback(updated);
 if(prior!==main)throw Error('inexact rollback');
 const originalAssetCount=[...main.matchAll(/"\/[^"\r\n]+"[ \t]*:[ \t]*"H4sI[A-Za-z0-9+/]+={0,2}"/g)].length;
 return {main:updated,rollback,report:{parentSHA,candidateSHA:await digest(updated),rollbackSHA:await digest(prior),
  assets,otherAssets:originalAssetCount-paths.length}}
}

// These are separate release proofs. Handover refuses the original pre-#1096
// hunk, so it cannot silently bring the old position gate into the same deploy.
export async function composeG10PolicePhonePosition(main,options){
 return composeReviewedPhone(main,options,positionGate)
}
export async function composeG10PolicePhoneHandover(main,options){
 return composeReviewedPhone(main,options,explicitHandover)
}
