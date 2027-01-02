// Offline packaging only. No deployment, credential, network or binding access.
// The owner already has a Worker and a shell builder. Never replace its modules
// or use a development server, guest or source checkout as the actual live head.
import {Worker} from 'node:worker_threads';
import {spawnSync} from 'node:child_process';
import {lstatSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual as equal} from 'node:util';
import {fileURLToPath} from 'node:url';
import {join,resolve,sep} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {national} from '../../../site/city2d-grid.js';
import {expectRevision,requirePin,sameRevision} from '../../../site/city2d-map-contract.js';
import {openMapSnapshot,openReviewedArtifactSnapshot} from '../../../site/city2d-map-reader.js';
import {configuredRetentionManifest} from '../../../site/city2d-reviewed-map-gate.js';
import {encode,hash,prepareDirectory,put,sha} from './artifact.mjs';
import {verifyDirectory} from './verify-bundle.mjs';

const builder=fileURLToPath(new URL('../../../tools/build-city2d-worker.py',import.meta.url));
const flags=['--world63-owner-rollout','--world63-motion-pilot-assets'];
const utf8=new TextDecoder('utf-8',{fatal:true});
const check=(ok,why)=>{if(!ok)throw Error(why)};
const plain=(path,max=16*1024*1024)=>{
  const s=lstatSync(path);
  check(s.isFile()&&s.size>0&&s.size<=max,'missing or oversized bundle member');
  return readFileSync(path);
};
const immutable=x=>{
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){
    Object.freeze(x);
    for(const value of Object.values(x))immutable(value);
  }
  return x;
};

// The original asset keys (including signed66) must remain byte-for-byte
// available. The existing owner resolver strips '/world63-assets' from keys.
async function inspectAssets(files,pin,{relocate=false}={}) {
  const namespace='/national/'+pin.revision,root='/world63-assets'+namespace+'/';
  const rows=[],text=new Map(),packed={};
  let rewritten=0;
  for(const path of Object.keys(files).sort()){
    const local=relocate?path:path.slice(namespace.length);
    const key=namespace+local;
    check((relocate||path===key)&&/^\/(?:three-walk\/vendor\/)?[A-Za-z0-9._-]+\.(?:js|mjs|css|html)$/.test(local)&&
      typeof files[path]==='string','unexpected browser asset');
    let zipped=Buffer.from(files[path],'base64');
    check(zipped.toString('base64')===files[path],'non-canonical browser asset');
    let raw=gunzipSync(zipped,{maxOutputLength:8*1024*1024}),code=utf8.decode(raw);
    if(relocate&&code.includes('/world63-assets/')){
      const next=code.replaceAll('/world63-assets/',root);
      check(!code.includes(root)&&next.replaceAll(root,'/world63-assets/')===code,
        'unreversible absolute path');
      rewritten++;
      code=next;raw=Buffer.from(code);zipped=gzipSync(raw,{level:9});
    }
    check(!code.replaceAll(root,'').includes('/world63-assets/'),'unversioned browser dependency');
    text.set(local,code);
    packed[key]=zipped.toString('base64');
    rows.push({path:key,sha256:sha(raw),packedSha256:sha(zipped)});
  }
  const html=text.get('/open-world.html'),main=text.get('/city2d.js');
  check(html?.includes('data-world63-owner-play')&&html.includes('data-nation="63"')&&
    !html.includes('nationalMapBinding')&&main?.includes('nationalMapBinding')&&
    main.includes('city2d-rebuild-game.js')&&text.get('/city2d-rebuild-session.js')?.includes('reviewedManifestDigest')&&
    text.has('/city2d-rebuild.css')&&text.has('/three-walk/vendor/three.core.min.js')&&
    text.has('/three-walk/vendor/three.module.min.js'),'missing reviewed owner binding support');
  // Preserve relative imports including lazy fullscreen modules and verify
  // every referenced URL after relocation. No second release file list.
  const refs=new Set(),links=[];
  function dependency(path,specifier) {
    const url=new URL(specifier,'https://assets.invalid'+root+path.slice(1));
    const key='/'+url.pathname.slice(root.length);
    check(url.origin==='https://assets.invalid'&&url.pathname.startsWith(root)&&text.has(key),
      'missing or unversioned browser dependency '+specifier);
    refs.add(key);
  }
  for(const [path,code] of text){
    for(const [,src] of code.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\bnew URL\(\s*)['"]((?:\.{0,2}\/|https?:)[^'"\s]+?\.(?:m?js|css)(?:\?[^'"]*)?)['"]/g))
      dependency(path,src);
    check(!/\bimport\s*\(\s*[^'"\s]/.test(code),'nonliteral asset import '+path);
    if(path.endsWith('.css'))for(const [,src] of code.matchAll(/url\(['"]?([^\s'")]+)['"]?\)/g))
      if(!src.startsWith('data:')&&!src.startsWith('#'))dependency(path,src);
  }
  for(const [,src] of html.matchAll(/\b(?:src|href)="([^"]+\.(?:m?js|css)(?:\?[^"]*)?)"/g)){
    dependency('/open-world.html',src);
    links.push(src);
  }
  check(links.length===3&&new Set(links.map(link=>link.slice(root.length).split('?')[0])).size===3&&
    ['city2d.js','city2d.css','city2d-build.css'].every(s=>links.some(l=>l.startsWith(root+s+'?'))),
    'unexpected owner page startup URLs');
  const index=text.get('/city2d-rural-shard-index.js')?.trim();
  const rural=JSON.parse(index.slice('export const ruralDistrictShards='.length,-1));
  for(const record of rural){
    dependency('/city2d-rural-shard-index.js',record.asset);
    const raw=Buffer.from(text.get('/'+record.asset.slice(root.length)));
    check(raw.length===record.bytes&&sha(raw)===record.sha256,'changed rural geometry');
  }
  await new Promise((resolve,reject)=>{
    const parser=new Worker(new URL('./worker-bundle-imports.mjs',import.meta.url),{
      execArgv:['--experimental-vm-modules','--no-warnings'],workerData:{root,text}});
    parser.once('error',reject);
    parser.once('exit',code=>code?reject(Error('unresolved browser module')):resolve());
  });
  return {files:packed,count:rows.length,assetTreeDigest:hash(rows),prefix:root,links,
    references:refs.size,...(relocate?{rewritten}:{})};
}

// This returns browser resources only. Worker code, bindings and the original
// runtime owner are not derivable from a source-only build.
export async function buildOwnerAssets(expected) {
  requirePin(expected);
  const program=plain(builder);
  const run=spawnSync('python3',[builder,...flags],{encoding:'utf8',maxBuffer:64*1024*1024});
  check(run.status===0,'owner asset build failed '+String(run.stderr??'').slice(-400));
  const match=run.stdout.match(/^const files = (\{[^\n]+\});\nimport \{world63OwnerEntry\} from '\.\/world63-owner-entry\.mjs'; export default world63OwnerEntry\(files\);\s*$/);
  check(match&&equal(plain(builder),program),'unexpected owner asset builder output');
  const files=JSON.parse(match[1]);
  return {builderDigest:sha(program),...await inspectAssets(files,expected,{relocate:true})};
}

// A prior parse can be reused only when every exact input byte, including
// all unchanged district bytes and the complete directory, is checked again.
let lastMap;
async function measureMap(root,expected,copyTo) {
  check(national,'use CITY_NATIONAL=1');
  check(lstatSync(root).isDirectory(),'an independent sealed directory is required');
  const {artifact}=verifyDirectory(root,requirePin(expected));
  const {pin,manifest}=artifact;
  check(equal(pin,expected),'unexpected pin fields');
  if(!copyTo&&lastMap&&equal(lastMap.pin,pin)){
    for(const ref of lastMap.resources){
      const bytes=plain(join(root,ref.path),32*1024*1024);
      check(bytes.length===ref.bytes&&sha(bytes)===ref.digest,'map resource changed');
    }
    return lastMap;
  }
  const resources=[];
  const read=path=>{
    const bytes=plain(join(root,path),32*1024*1024);
    resources.push({path,digest:sha(bytes),bytes:bytes.length});
    if(copyTo)writeFileSync(join(copyTo,path),bytes,{mode:0o600,flag:'wx'});
    return bytes;
  };
  // Original game reader independently verifies file lengths and digests
  // and checks that every permanent door and settlement belongs to its shard.
  const configured=configuredRetentionManifest(),readArtifactView=configured&&sameRevision(configured.pin,pin)?openReviewedArtifactSnapshot:openMapSnapshot;
  const view=await readArtifactView({pin,read,acceptCandidate:true,limit:1});
  for(const ref of manifest.districts)await view.district(ref.id,pin);
  check(resources.length===298&&new Set(resources.map(r=>r.path)).size===298,'incomplete national map');
  const pinBytes=plain(join(root,'pin.json'));
  check(equal(pinBytes,encode(pin)),'pin changed while measuring');
  if(copyTo)writeFileSync(join(copyTo,'pin.json'),pinBytes,{mode:0o600,flag:'wx'});
  return lastMap=immutable({pin,resources,sourceRevision:manifest.sourceRevision,sourceManifestDigest:manifest.sourceManifestDigest,
    districtDigest:hash(manifest.districts.map(r=>[r.id,r.digest])),
    districtIds:manifest.districts.map(r=>r.id),directoryDigest:manifest.directory.digest,
    summaryDigest:hash(manifest.summary),mapDigest:hash(resources),prefix:'/world63-map/'+pin.revision+'/'});
}
const descriptor=(map,browser)=>({format:'xl-map-02-owner-handoff-v1',...map,browser,
  status:'candidate',releaseApproved:false,authorizesWrite:false});
function narrow(bundle) {
  const {pin,resources,browser,mapDigest}=bundle;
  return immutable({pin,bundleDigest:hash(bundle),mapDigest,districts:bundle.districtIds.length,
    mapFiles:resources.length,mapBytes:resources.reduce((sum,r)=>sum+r.bytes,0),
    browser,releaseApproved:false,authorizesWrite:false});
}

// Write to a new directory only. The completion descriptor is written last.
// Candidate status is part of the exact compressed delivery's original pin.
export async function prepareWorkerBundle({root,expected,output}={}) {
  requirePin(expected);
  check(root&&output&&resolve(root)!==resolve(output)&&!resolve(output).startsWith(resolve(root)+sep),
    'use an independent output directory');
  const {files,rewritten,...tree}=await buildOwnerAssets(expected);
  mkdirSync(output,{mode:0o700});
  const map=await measureMap(root,expected,prepareDirectory(join(output,'map')));
  const browser={...tree,...put(join(output,'owner-assets.json'),files)};
  const bundle=descriptor(map,browser);
  put(join(output,'handoff.json'),bundle);
  return narrow(bundle);
}

// Retain only verified digests and startup URLs, never executable payloads.
let lastBrowser;
export async function verifyWorkerBundle({root,expected,bundleDigest}={}) {
  check(lstatSync(root).isDirectory()&&equal(readdirSync(root).sort(),['handoff.json','map','owner-assets.json']),
    'unexpected Worker bundle contents');
  const bytes=plain(join(root,'handoff.json'));
  check(sha(bytes)===bundleDigest,'unreviewed Worker bundle');
  const bundle=JSON.parse(bytes);
  expectRevision(requirePin(expected),bundle.pin);
  const browser=plain(join(root,'owner-assets.json'),64*1024*1024);
  check(sha(browser)===bundle.browser.digest&&browser.length===bundle.browser.bytes,'browser resources changed');
  check(bundle.browser.builderDigest===sha(plain(builder))&&
    bundle.browser.prefix==='/world63-assets/national/'+expected.revision+'/','unreviewed asset builder');
  if(!equal(lastBrowser,bundle.browser)){
    const {files,...observed}=await inspectAssets(JSON.parse(browser),expected);
    check(equal(browser,encode(files))&&equal(bundle.browser,{builderDigest:bundle.browser.builderDigest,...observed,
      digest:sha(browser),bytes:browser.length}),'owner browser build mismatch');
    lastBrowser=immutable(bundle.browser);
  }
  const map=await measureMap(join(root,'map'),expected);
  check(equal(bytes,encode(descriptor(map,bundle.browser))),'inconsistent Worker bundle claims');
  return immutable(bundle);
}

if(import.meta.main){
  const [command,root,file,value]=process.argv.slice(2);
  check(['prepare','verify'].includes(command)&&root&&file&&value,
    'prepare SOURCE PIN_FILE NEW_DIRECTORY | verify DIRECTORY PIN_FILE BUNDLE_DIGEST');
  const expected=requirePin(JSON.parse(plain(file)));
  const result=command==='prepare'?await prepareWorkerBundle({root,expected,output:value}):
    narrow(await verifyWorkerBundle({root,expected,bundleDigest:value}));
  console.log(JSON.stringify(result,null,2));
}
