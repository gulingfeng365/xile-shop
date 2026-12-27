// Isolated source verification only. This loader has no production API,
// no browser/Worker binding and no database credentials or external requests.
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=new URL('../',import.meta.url);
const modeKey='g10-police-return-local';
const modeFile='development/society/world63-g10-police-return-mode.mjs';
const off='export const isolatedPoliceReturn=false;';
const on='export const isolatedPoliceReturn=true;';
const files=['legal','model','presence','worker'].map(n=>'development/society/'+n+'.mjs');
files.push('site/city2d-pocket.js');
const sha=source=>createHash('sha256').update(source).digest('hex');
const modes=new Set(['default-off','fixture-only']);
const safePath=p=>typeof p==='string'&&/^(?:development\/society|site)\/[a-zA-Z0-9_.-]+\.(?:mjs|js)$/.test(p);

export function patchG10PoliceReturnSources(){
 const tmp=mkdtempSync(join(tmpdir(),'g10-police-return-rebase-'));
 try {
  for(const p of files){
   mkdirSync(dirname(join(tmp,p)),{recursive:true});
   copyFileSync(new URL(p,root),join(tmp,p));
  }
  execFileSync('git',['apply',fileURLToPath(new URL('tools/xl32-g10-police-return-rebase.patch',root))],
   {cwd:tmp,stdio:'pipe'});
  const patched=new Map(files.map(p=>[p,readFileSync(join(tmp,p),'utf8')]));
  // Preserve #1061 verbatim, not just the set of nominal field names.
  for(const [p,start,end] of [
   ['development/society/model.mjs','function playerView(', 'function playerView('],
   ['development/society/presence.mjs','  const {onlineSince,drive,registeredMotion,_deskPresenceProof,policeTrace,...appearance}', ''],
  ]){
   const before=readFileSync(new URL(p,root),'utf8'),after=patched.get(p);
   if(start===end){
    const projection=s=>s.slice(s.indexOf(start),s.indexOf(start)+2300);
    if(!projection(before).includes("Object.hasOwn(visible.work,'policeReturn')")||projection(before)!==projection(after))
     throw Error('model projection has changed since #1061');
   }else if(!before.includes(start)||!after.includes(start))throw Error('presence projection must keep #1061');
  }
  return patched;
 } finally {rmSync(tmp,{force:true,recursive:true})}
}

export function installG10PoliceReturnFixture(){
 if(process.env.CITY_NATIONAL!=='1')throw Error('the isolated national-city fixture requires CITY_NATIONAL=1');
 const patched=patchG10PoliceReturnSources();
 const mode=readFileSync(new URL(modeFile,root),'utf8');
 if(mode.split(off).length!==2||mode.includes(on))throw Error('police write gate must be hard off in the checked-in source');
 patched.set(modeFile,mode);
 const hooks=registerHooks({
  resolve(specifier,context,next){
   const result=next(specifier,context);
   if(!result.url.startsWith(root.href))return result;
   const url=new URL(result.url);
   const v=url.searchParams.get(modeKey)??(context.parentURL?.startsWith(root.href)&&new URL(context.parentURL).searchParams.get(modeKey));
   if(!modes.has(v))return result;
   url.searchParams.set(modeKey,v);
   return {...result,url:url.href};
  },
  load(url,context,next){
   if(!url.startsWith(root.href))return next(url,context);
   const u=new URL(url),v=u.searchParams.get(modeKey);
   if(!modes.has(v))return next(url,context);
   const path=u.pathname.slice(root.pathname.length),source=patched.get(path);
   if(source===undefined)return next(url,context);
   return {format:'module',source:path===modeFile&&v==='fixture-only'?source.replace(off,on):source,shortCircuit:true};
  },
 });
 const moduleFor=(path,v='fixture-only')=>{
  if(!safePath(path)||!modes.has(v))throw Error('unknown fixture module or mode');
  const url=new URL(path,root);
  url.searchParams.set(modeKey,v);
  return import(url.href);
 };
 return {moduleFor,async owner(v){return (await moduleFor('development/society/world63-owner-entry.mjs',v)).world63OwnerEntry({})},
  stop:()=>hooks.deregister(),sourceHashes:Object.fromEntries([...patched].map(([p,s])=>[p,sha(s)]))};
}
