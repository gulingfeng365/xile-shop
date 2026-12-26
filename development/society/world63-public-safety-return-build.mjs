// Offline compatibility test only. Apply wiring to disposable copies and
// bundle the actual owner with the original compressed browser assets.
// No edits to the checkout, Worker deployment or configuration changes.
import {mkdtempSync,mkdirSync,readFileSync,copyFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const root=fileURLToPath(new URL('../../',import.meta.url));
const folder='development/society';
const sha=source=>createHash('sha256').update(source).digest('hex');
const worker='bbbb95f83ea5bbc8fb0098ec4b9631f6f4eeb3989333c01cda96fc4ef5a1c532';
const city='69f0767df52f5932bb26df46f2ce443815aa4b8d4cd12b7082c17268e0345765';
export async function patchedSources(privacyOnly=false) {
  const temp=mkdtempSync(join(tmpdir(),'g07-return-wiring-')),files=new Map();
  try {
    mkdirSync(join(temp,folder),{recursive:true});
    for (const file of privacyOnly ? ['model','presence'] : ['legal','model','presence','worker']) {
      const name=join(folder,file+'.mjs');
      copyFileSync(join(root,name),join(temp,name));
      files.set(join(root,name),join(temp,name));
    }
    const patch=privacyOnly ? 'tools/xl32-g07-return-privacy.patch' : 'tools/xl32-g07-return.patch';
    await promisify(execFile)('git',['apply',join(root,patch)],{cwd:temp});
    return new Map([...files].map(([path,copy])=>[path,readFileSync(copy,'utf8')]));
  } finally {rmSync(temp,{recursive:true,force:true});}
}
export async function buildReturnCandidate(file,{privacyOnly=false,phone=false,baseline=false}={}) {
  const {build,version}=await import(process.env.ESBUILD_PACKAGE??'esbuild-service');
  if (version!=='0.28.2' || process.env.CITY_NATIONAL!=='1') throw Error('expected national esbuild 0.28.2');
  const fromSource=file==='--r594-source';
  if (baseline && (!fromSource || phone || privacyOnly)) throw Error('expected standalone source baseline');
  const source=file && !fromSource ? readFileSync(file,'utf8') : '';
  if (file && !fromSource && sha(source)!==worker) throw Error('asset Worker hash mismatch');
  const assets=fromSource ? await (await import('./world63-public-safety-return-source.mjs')).returnSourceAssets()
    : Object.fromEntries([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)]
    .map(([,name,body])=>[name,body]));
  if (file && !fromSource && (!assets['/open-world.html'] || sha(gunzipSync(Buffer.from(assets['/city2d.js'],'base64')))!==city))
    throw Error('wrong city host');
  const input=fromSource ? sha(JSON.stringify(assets)) : file ? worker : undefined;
  let phoneAssets;
  if (phone) {
    if (!file || privacyOnly) throw Error('return phone requires a verified client graph and the full return patch');
    const {installReturnPhone}=await import('./world63-public-safety-return-phone-build.mjs');
    phoneAssets=await installReturnPhone(assets,{fromSource});
  }
  const patched=baseline ? new Map() : await patchedSources(privacyOnly),seen=new Set();
  const plugin={name:'offline-police-return',setup(api){
    api.onLoad({filter:/\/(legal|model|presence|worker)\.mjs$/},({path})=>{
      if (!patched.has(path)) return;
      seen.add(path);
      return {loader:'js',contents:patched.get(path)};
    });
  }};
  const candidate=await build({stdin:{contents:
    "import {world63OwnerEntry} from './world63-owner-entry.mjs'; export default world63OwnerEntry("+
    JSON.stringify(assets)+");",loader:'js',resolveDir:join(root,folder)},plugins:[plugin],
    absWorkingDir:root,platform:'browser',format:'esm',target:'es2022',charset:'utf8',minify:true,
    bundle:true,write:false,define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
  if (seen.size!==patched.size || candidate.outputFiles.length!==1) throw Error('missing wiring');
  const code=candidate.outputFiles[0].text;
  if (baseline) {
    if (['returnReceipt','policeTrace','privatePoliceService'].some(k=>code.includes(k))) throw Error('baseline changed');
  } else if (code.includes('returnReceipt')===privacyOnly || !code.includes('policeTrace') ||
      !code.includes('privatePoliceService')) throw Error('missing receipt or privacy guards');
  return {code,sha256:sha(code),assets:Object.keys(assets).length,source:input,phoneAssets};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const phone=process.argv[4]==='--phone',baseline=process.argv[4]==='--baseline';
  if (process.argv.length!==(phone||baseline?5:4)) throw Error('expected --r594-source or R498_WORKER, NEW_TEST_WORKER [--phone|--baseline]');
  const {code,...summary}=await buildReturnCandidate(process.argv[2],{phone,baseline});
  writeFileSync(process.argv[3],code,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(summary));
}
