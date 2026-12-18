// Offline checkpoint only. No network, tokens, or production upload.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const snapshotSHA='829a8f5b00b196ecb2822a053e497d496642e1d9bd73de8e748e724ce0ab6022';
const expectedDeployment='451a688f-261e-46df-9ffa-dedca7aafe52';
const targets=[
 [
  "/phone.html",
  "c9e6574cdd9e442b96dc08060bdc72eecca794b7",
  "98ad22de5696c90278b05809f5132557",
  "bf2362cb5814bad674d1d226a323cc74"
 ],
 [
  "/phone.js",
  "0d34a4846d2234ff526fb0d6da19e2fb566243ed",
  "070c2e50b7d99f4c053997f2b91e3870",
  "4d0b6c520426abd6afbdfadbfea8e708"
 ],
 [
  "/phone-own-call-receipt.js",
  "b82167bc19c798577db667cc94a804bced57a587",
  null,
  "aec4a129b45c24ad3e8677a04af3155c"
 ]
];
const sha=(value,algorithm='sha256')=>createHash(algorithm).update(value).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
function invariant(ok,s){if(!ok)throw Error(s)}

export function preparePagesPhoneCheckpoint(snapshot,inputs){
 invariant(sha(snapshot)===snapshotSHA,'production manifest snapshot drift');
 const obj=JSON.parse(snapshot);
 invariant(obj.project==='xile-shop'&&obj.canonicalDeployment===expectedDeployment&&obj.environment==='production'&&
  obj.deploymentStatus==='success'&&obj.usesFunctions===true,'expected rollback deployment unavailable');
 const base=obj.files;
 invariant(Object.keys(base).length===247,'full production static manifest required');
 for(const [path,hash] of Object.entries(base)){
  invariant(/^\/[^\\]+$/.test(path)&&path.split('/').slice(1).every(part=>part&&part!=='.'&&part!=='..')&&
   /^[a-f0-9]{32}$/.test(hash),'invalid Pages static manifest entry');
 }
 invariant(Object.keys(inputs).sort().join()===targets.map(x=>x[0]).sort().join(),'only the exact three files are permitted');
 const manifest={...base},delta=[];
 for(const [path,expectedGitBlob,before,after] of targets){
  invariant((base[path]??null)===before,'deployed path drift: '+path);
  invariant(blob(inputs[path])===expectedGitBlob,'changed input: '+path);
  manifest[path]=after;delta.push({path,before,after})
 }
 invariant(Object.keys(manifest).length===248&&Object.keys(base).filter(path=>manifest[path]===base[path]).length===245&&
  manifest['/phone-embed.js']===base['/phone-embed.js'],'unexpected static change');
 return {
  state:'internal-static-checkpoint-only',releaseAllowed:false,
  reason:'Retain verified current Pages Functions and routing metadata. The provider static manifest does not include that artifact.',
  rollback:{project:obj.project,deploymentId:obj.canonicalDeployment,url:obj.deploymentURL},
  priorCount:247,nextCount:248,unchangedCount:245,delta,manifest
 };
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const snapshot=await readFile(new URL('./xile-pages-production-files-451a688f.json',import.meta.url));
 const inputs=Object.fromEntries(await Promise.all(targets.map(async([webPath])=>[webPath,
  await readFile(new URL('../site'+webPath,import.meta.url))])));
 console.log(JSON.stringify(preparePagesPhoneCheckpoint(snapshot,inputs),null,2));
}
