// Read-only composition of exact R494 artifacts. No remote calls or binding mutations.
// Arguments: R494 main, catalog main, catalog patch JSON, catalog runtime,
// national main, national insertion JSON, national runtime, old module dir,
// local demand source checkout (with pinned #535 deps), esbuild package, output dir.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [baseFile,catFile,catPatchFile,catRuntime,natFile,natPatchFile,natRuntime,auxDir,source,esbuild,outDir]=process.argv.slice(2);
const rd=f=>readFileSync(f,'utf8'),hash=s=>createHash('sha256').update(s).digest('hex'),need=(v,m)=>{if(!v)throw Error(m)};
const official=rd(baseFile),catalog=rd(catFile),national=rd(natFile),cp=JSON.parse(rd(catPatchFile)),np=JSON.parse(rd(natPatchFile));
need(hash(official)==='bedd0a2cbb857a0ae5f6b8c628a60e5421815fe5ebcd53e69e2055f841f013ea','wrong official R494');
need(hash(catalog)==='61a9288cca5069f357cb2b242e173b73033d4279e2cd023dd4e5d92b5421641f','wrong #528');
need(hash(national)==='3979d5dc94bd8a92bd4e5a56ba42f4412fb46c17e30364302d6e6871bcabb959','wrong #535');
need(hash(official)===cp.baseHash&&hash(official)===np.priorMainSHA,'patch baseline');
need(hash(catalog)===cp.candidateHash&&hash(national)===np.candidateMainSHA,'candidate patch baseline');
const replace=(s,o,n)=>{need(s.split(o).length===2,'nonunique anchor '+o.slice(0,80));return s.replace(o,n)};
const nat=s=>replace(s,np.anchor,np.anchor+np.insertAfter),cat=s=>cp.replacements.reduce((r,a)=>replace(r,a.old,a.new),s);
need(nat(official)===national&&cat(official)===catalog,'prior patch mismatch');
const both=nat(catalog);need(both===cat(national),'two patch orders differ');need(hash(both)==='2168b6a64e0e66e69ae79e548303ae06e65bb2673e491367d59fb5f5480ec3b0','dual hash mismatch');
const paths=['/occupation-national-demand-pilot','/occupation-national-demand-pilot/api','/occupation-national-demand-pilot/panel.js'];
const add='if('+JSON.stringify(paths)+'.includes(i.pathname)){try{const M=await import("./pop-national-demand-runtime.mjs");return await M.fetchNationalCatalogDemand(r,o,A2)}catch{return j0("独立全国职业供需试点暂不可用。",503)}}';
need(!both.includes('pop-national-demand-runtime.mjs'),'already added');for(const p of paths)need(!both.includes('"'+p+'"'),'route occupied');
const next=replace(both,np.insertAfter,np.insertAfter+add);
need(hash(next)==='124cf26aa760c103abbd1d9e96bd799102e804150a6002133048c1312e93a271','demand candidate hash mismatch');need(next.replace(add,'')===both,'demand reverse mismatch');
need(both.replace(np.insertAfter,'')===catalog,'national reverse mismatch');
need(cp.replacements.slice().reverse().reduce((s,a)=>replace(s,a.new,a.old),both)===national,'catalog reverse mismatch');
const {build}=await import(pathToFileURL(esbuild));
const result=await build({entryPoints:[source+'/development/society/world63-pop-catalog-demand-gateway.mjs'],bundle:true,write:false,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}});
const data=result.outputFiles[0].text;need(!data.includes('initializeNationalD1')&&!data.includes('seed-incomplete-or-existing'),'bootstrap export');
need(hash(data)==='852029b371a31a8d8026365a9f294f20db7b6aa73e8153779e40601c3d8db957','demand runtime differs from prior exact bundle (verify pinned dependencies/build path)');
for(const a of np.unchangedAuxiliaries)need(hash(rd(join(auxDir,a.name)))===a.sha,'old module mismatch '+a.name);
const cs=hash(rd(catRuntime)),ns=hash(rd(natRuntime));
need(cs==='653d3576b47d7714f915c4d6cee0c946e0013a5b004aeb8c459cacbbeae0f383'&&ns==='c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce','existing runtime mismatch');
mkdirSync(outDir,{recursive:true});writeFileSync(join(outDir,'R494-national-catalog-main.mjs'),both);writeFileSync(join(outDir,'R494-national-catalog-demand-main.mjs'),next);writeFileSync(join(outDir,'pop-national-demand-runtime.mjs'),data);
const report={baseHash:hash(official),catalogHash:hash(catalog),nationalHash:hash(national),dualHash:hash(both),candidateHash:hash(next),commutative:true,unchangedModules:np.unchangedAuxiliaries,nationalSHA:ns,catalogSHA:cs,demandSHA:hash(data),demandOnlyPatch:{old:np.insertAfter,new:np.insertAfter+add},requiresPriorIndependentRoutesOfficiallyVerified:true,physicalDBCountNew:2,demandNewBindings:['WORLD63_POP_NATIONAL_DEMAND_ACTIVE','WORLD63_POP_NATIONAL_DEMAND_UID'],oldBindingCount:40,afterDependencyBindingCount:50,afterDemandBindingCount:52,noAdditionalD1:true};
writeFileSync(join(outDir,'compose-manifest.json'),JSON.stringify(report,null,2));console.log(report);
