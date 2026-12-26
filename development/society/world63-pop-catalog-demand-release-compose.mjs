// Local-only exact composer; never calls production or writes D1.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [baseFile,manifestFile,auxDir,demandRuntime,outDir,expectedMain,expectedRuntime]=process.argv.slice(2);
const read=p=>readFileSync(p,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.ok(outDir&&expectedMain&&expectedRuntime);
const main=read(baseFile),modules=JSON.parse(read(manifestFile)),runtime=read(demandRuntime);
assert.equal(sha(main),expectedMain);assert.equal(sha(runtime),expectedRuntime);
assert.equal(modules.find(x=>x.name==='worker.js')?.sha,expectedMain);
assert.equal(modules.find(x=>x.name==='pop-national-runtime.mjs')?.sha,'c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce');
assert.ok(modules.some(x=>x.name==='pop-catalog-staffing-runtime.mjs'));
assert.equal(new Set(modules.map(x=>x.name)).size,modules.length);
assert.ok(!runtime.includes('initializeNationalD1')&&!runtime.includes('seed-incomplete-or-existing')&&runtime.includes('fetchNationalCatalogDemand'));
const auxiliary=modules.filter(x=>x.name!=='worker.js');
for(const p of auxiliary){assert.match(p.name,/^[a-zA-Z0-9_.-]+$/);const data=readFileSync(join(auxDir,p.name));assert.equal(sha(data),p.sha);assert.equal(data.length,p.bytes)}
const national='if(["/occupation-national-pilot","/occupation-national-pilot/api","/occupation-national-pilot/panel.js"].includes(i.pathname)){try{const M=await import("./pop-national-runtime.mjs");return await M.fetchNationalPopulationPilot(r,o,A2)}catch{return j0("独立全国人口试点暂不可用。",503)}}';
const add='if(["/occupation-national-demand-pilot","/occupation-national-demand-pilot/api","/occupation-national-demand-pilot/panel.js"].includes(i.pathname)){try{const M=await import("./pop-national-demand-runtime.mjs");return await M.fetchNationalCatalogDemand(r,o,A2)}catch{return j0("独立全国职业供需试点暂不可用。",503)}}';
assert.equal(main.split(national).length,2);assert.equal(main.split('async function A2(').length,2);
assert.ok(main.includes('pop-catalog-staffing-runtime.mjs')&&!main.includes('pop-national-demand-runtime.mjs')&&!main.includes('/occupation-national-demand-pilot'));
const candidate=main.replace(national,national+add);
assert.equal(candidate.replace(add,''),main);
mkdirSync(outDir,{recursive:true});
writeFileSync(join(outDir,'demand-main.mjs'),candidate,{flag:'wx'});
writeFileSync(join(outDir,'pop-national-demand-runtime.mjs'),runtime,{flag:'wx'});
const report={before:expectedMain,after:sha(candidate),mainBytes:Buffer.byteLength(candidate),runtime:expectedRuntime,unchangedAuxiliary:auxiliary,delta:[[main.indexOf(national)+national.length,0,add]],newBindings:['WORLD63_POP_NATIONAL_DEMAND_ACTIVE','WORLD63_POP_NATIONAL_DEMAND_UID'],noNewD1:true,requiresOfficialAcceptanceOfBothPriorPilots:true};
writeFileSync(join(outDir,'demand-release-manifest.json'),JSON.stringify(report,null,2),{flag:'wx'});
console.log(report);
