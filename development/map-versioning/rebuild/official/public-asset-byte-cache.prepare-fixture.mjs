import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const SHA=x=>createHash('sha256').update(x).digest('hex');
const required=name=>{const value=process.env[name];if(!value)throw Error('set '+name+' to an isolated local fixture path');return value};
const root=required('XILE_PUBLIC_CACHE_FIXTURE'),map=required('XILE_PUBLIC_CACHE_MAP'),orig=new URL('.',import.meta.url);
const expected=JSON.parse(readFileSync(new URL('public-asset-byte-cache.fixture.json',orig),'utf8')),paths=expected.inputs.map(a=>a.path),prior=expected.priorPublicPaths,roots=required('XILE_PUBLIC_CACHE_SITE_ROOTS').split(':');
const patched={},inputs=[];
for(const k of paths){
 const ref=expected.inputs.find(a=>a.path===k);const source=roots.map(r=>r+k).find(p=>existsSync(p)&&SHA(readFileSync(p))===ref.sha);if(!source)throw Error('missing exact public asset '+k);
 const bytes=readFileSync(source);patched[k]=gzipSync(bytes,{level:9}).toString('base64');inputs.push({path:k,sha:SHA(bytes),bytes:bytes.length});
}
const pin=JSON.parse(readFileSync(map+'/pin.json')),manifestBytes=readFileSync(map+'/manifest.json'),manifest=JSON.parse(manifestBytes),directory=readFileSync(map+'/directory.json');
if(SHA(manifestBytes)!==pin.manifestDigest||SHA(directory)!==manifest.directory.digest)throw Error('signed fixture changed');
const resources=[{path:'manifest.json',digest:SHA(manifestBytes),bytes:manifestBytes.length},{path:'directory.json',digest:SHA(directory),bytes:directory.length},...manifest.districts.map(d=>({path:'districts/'+d.id+'.json',digest:d.digest,bytes:d.bytes}))];
for(const ref of resources){const bytes=readFileSync(map+'/'+ref.path);if(bytes.length!==ref.bytes||SHA(bytes)!==ref.digest)throw Error('signed map fixture changed '+ref.path);}
const prefix='/world63-map/'+pin.revision+'/',browser='/world63-assets/national/'+pin.revision+'/';
const bundle={format:'xl-map-02-owner-handoff-v1',pin,resources,sourceRevision:manifest.sourceRevision,sourceManifestDigest:manifest.sourceManifestDigest,districtDigest:SHA(JSON.stringify(manifest.districts.map(d=>[d.id,d.digest]))),districtIds:manifest.districts.map(d=>d.id),directoryDigest:manifest.directory.digest,summaryDigest:SHA(JSON.stringify(manifest.summary)),mapDigest:SHA(JSON.stringify(resources)),prefix,browser:{prefix:browser,links:['city2d.css','city2d-build.css','city2d.js'].map(n=>browser+n+'?v=fixture-signed-original-builder')},status:'candidate',releaseApproved:false,authorizesWrite:false};
const names=readFileSync(required('XILE_PUBLIC_CACHE_NAMES'),'utf8');if(SHA(names)!==expected.packedNamesSha256)throw Error('signed names changed');const releaseDigest=SHA('isolated-public-read-only-release'),options={bundle,bundleDigest:SHA(JSON.stringify(bundle)+'\n'),releaseDigest,names,prior,patched};
const encoded=JSON.stringify(options);if(SHA(encoded)!==expected.publicOptionsSha256)throw Error('public options fixture changed');writeFileSync(root+'/local-original-public-options.json',encoded);writeFileSync(root+'/public-inputs.json',JSON.stringify({signedPin:pin,publicFileCount:inputs.length,payloadBytes:Buffer.byteLength(JSON.stringify(options)),namesBytes:names.length,patchedBytes:Buffer.byteLength(JSON.stringify(patched)),inputs},null,2));
console.log(JSON.stringify({signedDistricts:manifest.districts.length,pin:pin.manifestDigest,files:inputs.length,bytes:Buffer.byteLength(JSON.stringify(options)),names:names.length,patched:Buffer.byteLength(JSON.stringify(patched))}));

