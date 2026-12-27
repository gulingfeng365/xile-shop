// Offline three-resource composer. No fetch, binding, deploy or test switch.
// Input has to be an independently verified asset snapshot; do not build a
// deployable Worker from old Git assets or activate the return writer here.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync,gzipSync} from 'node:zlib';

const root=new URL('../',import.meta.url);
const sha=value=>createHash('sha256').update(value).digest('hex');
const [pocket,host,html]=['/city2d-pocket.js','/city2d.js','/open-world.html'];
const slots=[pocket,host,html];
const exact=(source,a,b)=>{
 if(!a||source.split(a).length!==2)throw Error('expected one phone asset anchor');
 return source.replace(a,()=>b);
};

export function composeG10PoliceReturnPhoneAssets(assets,pins){
 if(!assets||!pins||Object.keys(pins).length!==slots.length||
    slots.some(k=>!Object.hasOwn(assets,k)||!Object.hasOwn(pins,k)||!/^[a-f0-9]{64}$/.test(pins[k])))
  throw Error('exact three baseline hashes required');
 const baseline=Object.fromEntries(slots.map(k=>{
  const bytes=gunzipSync(Buffer.from(assets[k],'base64'),{maxOutputLength:4*1024*1024});
  if(sha(bytes)!==pins[k])throw Error('unexpected baseline asset '+k);
  const source=bytes.toString('utf8');
  if(!Buffer.from(source,'utf8').equals(bytes))throw Error('expected canonical UTF-8 '+k);
  return [k,source];
 }));
 const dir=mkdtempSync(join(tmpdir(),'g10-return-phone-assets-'));
 let phone;
 try{
  mkdirSync(join(dir,'site'));
  const file=join(dir,'site','city2d-pocket.js');
  writeFileSync(file,baseline[pocket],{flag:'wx'});
  execFileSync('git',['apply','--include=site/city2d-pocket.js',
   fileURLToPath(new URL('tools/xl32-g10-police-return-rebase.patch',root))],{cwd:dir,stdio:'pipe'});
  phone=readFileSync(file,'utf8');
 }finally{rmSync(dir,{force:true,recursive:true})}
 const helper=readFileSync(new URL('development/society/world63-public-safety-return-phone.mjs',root),'utf8')
  .replace(/^export function /gm,'function ').trim();
 if(/^(?:import|export)\s/m.test(helper))throw Error('unexpected return-phone dependency');
 const anchor="import {normalizePoliceReturns,renderPoliceReturns} from '../development/society/world63-public-safety-return-phone.mjs';";
 phone=exact(phone,anchor,helper);
 const cacheSuffix='-g10-return-';
 const phoneRefs=baseline[host].match(/\.\/city2d-pocket\.js\?v=[\w.-]+/g);
 const hostRefs=baseline[html].match(/\/world63-assets\/city2d\.js\?v=[\w.-]+/g);
 if(phoneRefs?.length!==1||hostRefs?.length!==1||[...phoneRefs,...hostRefs].some(s=>s.includes(cacheSuffix)))
  throw Error('expected unmapped phone anchor and main asset anchor');
 const city=exact(baseline[host],phoneRefs[0],phoneRefs[0]+cacheSuffix+sha(phone).slice(0,12));
 const page=exact(baseline[html],hostRefs[0],hostRefs[0]+cacheSuffix+sha(city).slice(0,12));
 const changes={[pocket]:phone,[host]:city,[html]:page};
 const out={...assets};
 for(const[k,value] of Object.entries(changes))out[k]=gzipSync(value,{level:9}).toString('base64');
 return {assets:out,before:{...pins},after:Object.fromEntries(slots.map(k=>[k,sha(changes[k])])),unchanged:Object.keys(assets).length-3};
}
