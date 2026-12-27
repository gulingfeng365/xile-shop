const anchor='${_xlFormalEncounterPage?" "+G+"/api/world/world63/society/formal-encounter":""}';
const shard=/^\/world63-assets\/rural-parcel-shard-YD-(?:[A-Z0-9]+-){2,4}[A-Z0-9]+\.js$/;
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
export const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof b==='string'?new TextEncoder().encode(b):b)),v=>v.toString(16).padStart(2,'0')).join('');
const dec=async s=>new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
function assert(x,why){if(!x)throw Error(why)}
const insert=(paths)=>anchor+'${'+JSON.stringify(paths)+'.map(k=>" "+G+k).join("")}';
export function patchRuralShardCsp(source,paths){
 assert(typeof source==='string'&&Array.isArray(paths)&&paths.length===44&&paths.every(p=>shard.test(p))&&new Set(paths).size===paths.length&&paths.every((p,i)=>!i||paths[i-1]<p),'invalid current shard CSP allowlist');
 assert(!source.includes(insert(paths))&&source.includes(anchor)&&source.indexOf(anchor)===source.lastIndexOf(anchor),'CSP slot drift');
 return source.replace(anchor,insert(paths))
}
export function undoRuralShardCsp(source,paths){
 const n=insert(paths);assert(source.includes(n)&&source.indexOf(n)===source.lastIndexOf(n),'CSP undo slot drift');return source.replace(n,anchor)
}
export async function composeRuralShardCsp(parts,pin){
 assert(parts instanceof Map&&parts.size===pin.moduleCount,'module count drift');
 const before=parts.get('worker.js');assert(typeof before==='string'&&await sha(before)===pin.mainSha,'Worker main pin drift');
 const assets=new Map([...before.matchAll(pat)].map(m=>[m[1],m[2]]));
 assert(assets.size===pin.assetCount,'asset count drift');
 const ib=assets.get('/city2d-rural-shard-index.js');assert(ib,'missing shard index');
 const it=await dec(ib);assert(await sha(it)===pin.indexSha,'shard index digest drift');const txt=new TextDecoder().decode(it);
 const i=txt.indexOf('['),j=txt.lastIndexOf(']');assert(i>=0&&j>i,'invalid shard index shape');const idx=JSON.parse(txt.slice(i,j+1));assert(Array.isArray(idx)&&idx.length===44,'shard index count drift');
 const paths=idx.map(d=>d.asset).sort(),existing=[...assets.keys()].map(k=>'/world63-assets'+k).filter(k=>shard.test(k)).sort();
 assert(JSON.stringify(paths)===JSON.stringify(existing),'shard index/existing public asset mismatch');
 for(const d of idx){assert(shard.test(d.asset)&&d.asset==='/world63-assets/rural-parcel-shard-'+d.district+'.js'&&Number.isSafeInteger(d.bytes)&&d.bytes>0&&/^[a-f0-9]{64}$/.test(d.sha256),'invalid shard descriptor');const b=await dec(assets.get(d.asset.slice('/world63-assets'.length)));assert(b.length===d.bytes&&await sha(b)===d.sha256,'current public shard digest drift:'+d.district)}
 const after=patchRuralShardCsp(before,paths),restored=undoRuralShardCsp(after,paths);assert(restored===before,'Worker inverse not exact');
 const next=new Map(parts);next.set('worker.js',after);
 const proof={mother:pin.mainSha,candidate:await sha(after),inverse:await sha(restored),assetCount:assets.size,verifiedShards:paths.length,unchangedAssets:assets.size,unchangedModules:parts.size-1,paths};
 assert([...parts].every(([n,v])=>n==='worker.js'||next.get(n)===v)&&[...after.matchAll(pat)].every(m=>assets.get(m[1])===m[2]),'non-CSP bytes changed');
 return {next,proof}
}
