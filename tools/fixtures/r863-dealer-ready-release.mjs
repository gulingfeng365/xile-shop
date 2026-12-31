// Exact release-only composition. No Cloudflare upload, deployment, binding,
// secret, database, player or network operation. Caller must re-verify the
// active version and preserve the original deployment/binding metadata.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
const json=name=>JSON.parse(readFileSync(new URL('./'+name,import.meta.url),'utf8'));
const sha=value=>createHash('sha256').update(value).digest('hex');
const assets=source=>[...source.matchAll(/"([^"]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]);
export function composeR863DealerRelease(modules,{activeVersion,bindingCount}={},candidate=json('r862-original-dealer-ready.json'),proof=json('r863-original-dealer-release-proof.json')){
 // Read each external value once before comparing or awaiting anything.
 proof=JSON.parse(JSON.stringify(proof));
 candidate={candidateGzip:candidate.candidateGzip};
 if(typeof candidate.candidateGzip!=='string')throw Error('R863 expected gzip text');
 // A caller-supplied proof must match the reviewed R863 artifact.
 const manifest=JSON.stringify([proof.parentVersion,proof.parentMainSha,proof.candidateMainSha,proof.parentAssetSha,proof.candidateAssetSha,proof.parentGzipSha,proof.candidateGzipSha,proof.bindings,proof.assetCount,proof.modules]);
 if(sha(manifest)!=='7baf7a56cf52989181353cd9bb162485d913119a40a3f383fab82a469290d1a1')throw Error('R863 unknown manifest');
 if(!(modules instanceof Map))throw Error('R863 expected modules');
 modules=new Map(modules);
 if(modules.size!==proof.modules.length||activeVersion!==proof.parentVersion||bindingCount!==proof.bindings)throw Error('R863 release parent mismatch');
 if(proof.modules.some(([name,digest])=>typeof modules.get(name)!=='string'||sha(modules.get(name))!==digest))throw Error('R863 exact module parent mismatch');
 const original=modules.get('worker.js');
 if(!original||sha(original)!==proof.parentMainSha)throw Error('R863 parent main mismatch');
 const old=assets(original),name='/city2d-society.js';
 if(old.length!==proof.assetCount||new Set(old.map(x=>x[0])).size!==old.length)throw Error('R863 asset set mismatch');
 const from=old.find(x=>x[0]===name)?.[1],to=candidate.candidateGzip;
 if(typeof from!=='string'||typeof to!=='string')throw Error('R863 dealer asset missing');
 const fromBytes=Buffer.from(from,'base64'),toBytes=Buffer.from(to,'base64');
 if(sha(fromBytes)!==proof.parentGzipSha||sha(gunzipSync(fromBytes))!==proof.parentAssetSha||
  sha(toBytes)!==proof.candidateGzipSha||sha(gunzipSync(toBytes))!==proof.candidateAssetSha)throw Error('R863 exact dealer asset mismatch');
 const before=JSON.stringify(name)+':'+JSON.stringify(from),after=JSON.stringify(name)+':'+JSON.stringify(to);
 if(original.split(before).length!==2)throw Error('R863 ambiguous asset');
 const output=original.replace(before,()=>after);
 const revised=assets(output);
 if(output.split(after).length!==2||output.replace(after,()=>before)!==original||
  revised.length!==old.length||old.some(([key,gzip],i)=>revised[i][0]!==key||key!==name&&revised[i][1]!==gzip)||
  sha(output)!==proof.candidateMainSha||!original.includes('X1={"Cache-Control":"private, no-store"')||!output.includes('X1={"Cache-Control":"private, no-store"'))throw Error('R863 invariant mismatch');
 const result=new Map(modules);result.set('worker.js',output);
 if([...result].some(([name,src])=>name!=='worker.js'&&modules.get(name)!==src))throw Error('unrelated module change');
 return {modules:result,rollbackModules:new Map(modules),oldMainSha:proof.parentMainSha,candidateMainSha:proof.candidateMainSha,
  rollbackVersion:proof.parentVersion,assetCount:old.length,unchangedAssets:old.length-1,unchangedModules:modules.size-1,
  bindingCount,productionWrites:0,cache:'unchanged private,no-store'};
}
