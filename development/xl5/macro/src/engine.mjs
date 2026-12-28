// Node-only fixture assembler. Do not merge a historic application tree, or
// resolve a moving branch when replaying a series. Importing this file is inert.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

export const pin='0523f66c4c7d7b49d6604ff8b61d81350c189adb';
export const seed='xile-63-gdp';
const fixtures=['territories','population','population-structure','regions'].map(n=>'design/world/'+n+'.json');
const cwd=fileURLToPath(new URL('.',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',cwd,'--no-replace-objects',...args],{
  env:{...process.env,GIT_NO_LAZY_FETCH:'1'},stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024
});
export function available(){
  try{return git('rev-parse',pin+':development/macro').toString().trim()==='c03b2a38830bedacc51c2a5523a7e83dd5c2b64b'}
  catch{return false}
}
export async function withEngine(run,adapt){
  if(!available())throw Error('Missing #26. Fetch team/macro-v1 at '+pin+' including its blobs.');
  const dir=mkdtempSync(join(tmpdir(),'xl5_macro_'));
  try{
    // Read only code from the exact macro tree and four inputs. Never
    // copy an old site, migration, worker bundle or player record.
    const base=join(dir,'development/macro');
    mkdirSync(join(base,'territories'),{recursive:true});
    mkdirSync(join(dir,'design/world'),{recursive:true});
    const files=git('ls-tree','--full-tree','-r','--name-only',pin+':development/macro').toString().trim().split('\n');
    const code=files.filter(file=>/^(territories\/)?[a-z0-9-]+\.mjs$/.test(file))
      .map(file=>'development/macro/'+file);
    for(const file of [...code,...fixtures])writeFileSync(join(dir,file),git('cat-file','blob',pin+':'+file));
    if(adapt)await adapt(base);
    const get=name=>import(pathToFileURL(join(base,name+'.mjs')));
    const api={};
    for(const name of ['national','economy','district-input','territories/registry','benchmark'])Object.assign(api,await get(name));
    const source=api.buildCandidateDistrictPopulationInput();
    if(source.productionApproved!==false||source.status!=='candidate'||source.districts.length!==296||
       source.districts.reduce((n,r)=>n+r.population,0)!==25_000_000)throw Error('candidate coverage');
    const initial=()=>api.createNationalState({worldMs:Date.UTC(2026,0,1)-28_800_000,startPeriod:'2026-01',
      seed,territoryMode:'approved-district',districtBaseline:source.districts});
    const clock=i=>{
      const periodKey=api.shiftMonth('2026-01',i);
      return {periodKey,worldMs:api.monthEndWorldMs(periodKey),revision:i+1,paused:false};
    };
    return await run({api,initial,clock,source});
  }finally{rmSync(dir,{recursive:true,force:true})}
}
