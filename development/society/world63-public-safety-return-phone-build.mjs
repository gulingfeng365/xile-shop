// Offline only. Apply the same small source patch to a disposable copy of
// the pinned phone module. Inline the isolated projection to keep the
// original module graph and update only the two asset cache references.
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {gunzipSync,gzipSync} from 'node:zlib';

const sha=v=>createHash('sha256').update(v).digest('hex');
const modulePath=new URL('./world63-public-safety-return-phone.mjs',import.meta.url);
const patch=fileURLToPath(new URL('../../tools/xl32-g07-return-phone.patch',import.meta.url));
const once=(source,before,after)=>{
  if (!before || source.split(before).length!==2) throw Error('missing or repeated phone anchor');
  return source.replace(before,()=>after);
};
export async function phoneSource(source) {
  const temp=mkdtempSync(join(tmpdir(),'g07-return-phone-'));
  try {
    const file=join(temp,'site','city2d-pocket.js');
    mkdirSync(join(temp,'site'));
    writeFileSync(file,source,{flag:'wx'});
    await promisify(execFile)('git',['apply','--whitespace=error',patch],{cwd:temp});
    const anchor="import {normalizePoliceReturns,renderPoliceReturns} from '../development/society/world63-public-safety-return-phone.mjs';";
    const implementation=readFileSync(modulePath,'utf8').replace(/^export function /gm,'function ');
    if (/^(import|export) /m.test(implementation)) throw Error('unexpected return phone dependency');
    return once(readFileSync(file,'utf8'),anchor,implementation.trim());
  } finally {rmSync(temp,{recursive:true,force:true});}
}
export async function installReturnPhone(assets,{fromSource=false}={}) {
  const pocket='/city2d-pocket.js',city='/city2d.js',page='/open-world.html';
  const decode=key=>gunzipSync(Buffer.from(assets[key],'base64')).toString('utf8');
  const source=decode(pocket),host=decode(city),html=decode(page);
  if (fromSource) {
    if (sha(source)!=='1def8bc765642c014bf50c50d4008400a8b7a4503a03265e95b21f29f2a6f8c4' ||
        sha(host)!=='6a68b96e3fcf43b67f6c99a84bfcb9ed613cd211c02ab464c6182f5e535f66a8' ||
        sha(html)!=='767283f71179a59e52fe753d6b673dc95769d7880bc0e29a98e692a4adefbbbb' ||
        Object.keys(assets).length!==200) throw Error('expected R594 source phone, city and page');
  } else if (sha(source)!=='00fbfa9d6bad461de630633800f6a84b13348657768a489f88aec97a071b9d3a' ||
      sha(host)!=='69f0767df52f5932bb26df46f2ce443815aa4b8d4cd12b7082c17268e0345765' ||
      sha(html)!=='90a81bca582d12d2bf9bb75cb8a3392d941b533a501c7011dda3a8942f6ee558' ||
      Object.keys(assets).length!==186) throw Error('expected R498 phone, city and page');
  const phone=await phoneSource(source);
  const path='./city2d-pocket.js?v=w63owner2-'+(fromSource?'bridge-walk':'r149-pr71');
  const cityClient=once(host,path,path+'-return-'+sha(phone).slice(0,12));
  const links=html.match(/\/world63-assets\/city2d\.js\?v=[\w.-]+/g);
  if (links?.length!==1) throw Error('unrecognized page client');
  const pageClient=once(html,links[0],links[0]+'-return-'+sha(cityClient).slice(0,12));
  for (const [name,code] of [[pocket,phone],[city,cityClient],[page,pageClient]]) {
    assets[name]=gzipSync(code,{level:9}).toString('base64');
    if (decode(name)!==code) throw Error('modified asset mismatch');
  }
  return {pocket:sha(phone),city:sha(cityClient),page:sha(pageClient),unchanged:Object.keys(assets).length-3};
}
