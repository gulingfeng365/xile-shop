// Exact packed Worker composition for the first-person camera-only fix.
// Uses the source composer as an injected callable so the same code works
// in native Node or a local/Cloudflare release-proof context.
const TOUCH_PATHS=['/city2d-perspective.js','/city2d.js','/open-world.html'];
const TOUCH_SUFFIX='-perspective-touch-v1';
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const shaText=source=>digest(encoder.encode(source));
const fromB64=base64=>Uint8Array.from(atob(base64),char=>char.charCodeAt(0));
const toB64=bytes=>{let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.slice(i,i+16384));return btoa(binary)};
async function unpack(base64){
 const binary=fromB64(base64);
 return decoder.decode(await new Response(new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
async function pack(source){
 return toB64(new Uint8Array(await new Response(new Blob([encoder.encode(source)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()))
}
function assets(source){
 const matches=[...source.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+\/=]+)"/g)];
 const out=new Map();
 for(const m of matches){
  if(out.has(m[1]))throw Error('ambiguous gzip resource '+m[1]);
  out.set(m[1],{path:m[1],base64:m[2],literal:m[0]})
 }
 return out
}
function rewriteCache(source,pattern,reverse=false){
 const matches=[...source.matchAll(pattern)];
 if(matches.length!==1)throw Error('camera dependency cache token missing or ambiguous');
 const token=matches[0][2];
 if(reverse?!token.endsWith(TOUCH_SUFFIX):token.includes(TOUCH_SUFFIX))throw Error('camera dependency cache token state unexpected');
 const next=reverse?token.slice(0,-TOUCH_SUFFIX.length):token+TOUCH_SUFFIX;
 return source.replace(matches[0][0],matches[0][1]+next+matches[0][3])
}
const cityToken=/(\.\/city2d-perspective\.js\?v=)([^']+)(')/g;
const shellToken=/(\/world63-assets\/city2d\.js\?v=)([^"]+)(")/g;
function replaceOnce(text,oldValue,newValue){
 if(text.split(oldValue).length!==2)throw Error('packed resource literal must be unique');
 return text.replace(oldValue,newValue)
}
export function undoPerspectiveTouchPacked(main,undo){
 if(!Array.isArray(undo)||undo.length!==TOUCH_PATHS.length||!TOUCH_PATHS.every(p=>undo.some(x=>x.path===p)))throw Error('invalid camera rollback set');
 let result=main;
 const current=assets(main);
 for(const row of undo){
  if(current.get(row.path)?.literal!==row.afterLiteral)throw Error('camera rollback target changed: '+row.path);
  result=replaceOnce(result,row.afterLiteral,row.beforeLiteral)
 }
 return result
}
export async function composePerspectiveTouchPacked(main,patchPerspectiveTouchSource,{expectedMainSha,expectedAssetCount,expectedSourceHashes={}}={}){
 if(typeof main!=='string'||typeof patchPerspectiveTouchSource!=='function')throw TypeError('main and exact source patch required');
 const mainSha=await shaText(main);
 if(expectedMainSha&&mainSha!==expectedMainSha)throw Error('unexpected Worker main SHA');
 const original=assets(main);
 if(expectedAssetCount!==undefined&&original.size!==expectedAssetCount)throw Error('unexpected asset count');
 let result=main;const undo=[],rows=[];
 for(const path of TOUCH_PATHS){
  const row=original.get(path);if(!row)throw Error('missing packed camera dependency '+path);
  const before=await unpack(row.base64),beforeSha=await shaText(before);
  if(expectedSourceHashes[path]&&beforeSha!==expectedSourceHashes[path])throw Error('unexpected source SHA for '+path);
  const after=path===TOUCH_PATHS[0]?patchPerspectiveTouchSource(before):rewriteCache(before,path===TOUCH_PATHS[1]?cityToken:shellToken);
  const reverse=path===TOUCH_PATHS[0]?patchPerspectiveTouchSource(after,{reverse:true}):rewriteCache(after,path===TOUCH_PATHS[1]?cityToken:shellToken,true);
  if(reverse!==before)throw Error('camera source inverse mismatch: '+path);
  const newB64=await pack(after);
  if(await unpack(newB64)!==after)throw Error('compression readback differs: '+path);
  const nextLiteral=replaceOnce(row.literal,row.base64,newB64);
  result=replaceOnce(result,row.literal,nextLiteral);
  undo.push({path,beforeLiteral:row.literal,afterLiteral:nextLiteral});
  rows.push({path,beforeSha,afterSha:await shaText(after),beforePackedSha:await digest(fromB64(row.base64)),afterPackedSha:await digest(fromB64(newB64))})
 }
 const newer=assets(result);
 if(newer.size!==original.size||[...original.keys()].join('\n')!==[...newer.keys()].join('\n'))throw Error('packed asset list/order changed');
 const changed=[...original.keys()].filter(path=>original.get(path).literal!==newer.get(path).literal);
 if(changed.length!==TOUCH_PATHS.length||!TOUCH_PATHS.every(path=>changed.includes(path)))throw Error('unexpected packed changes');
 if(undoPerspectiveTouchPacked(result,undo)!==main)throw Error('packed inverse is not byte-identical');
 return {main:result,undo,proof:{mainSha,candidateMainSha:await shaText(result),assetCount:original.size,unchangedAssets:original.size-changed.length,changedAssets:changed,sourceAndPackedHashes:rows,sourceInverseExact:true,mainInverseExact:true,cacheSuffix:TOUCH_SUFFIX}}
}
