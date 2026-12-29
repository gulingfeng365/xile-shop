// Local isolated runner. Never reads credentials or writes to production.
// Usage: CITY_NATIONAL=1 node opening-runner.mjs <original-input-dir> <plan.json> [new-or-existing-local-isolated-dir] [prefix-manifest.json] [limit]
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {buildNationalCurrentModel} from './opening-checkpoint.mjs';
const [input,planFile,isolated,resumeFile,limitArg]=process.argv.slice(2);
if(!input||!planFile)throw Error('original source directory and current owner plan required');
const plan=JSON.parse(readFileSync(planFile,'utf8')),catalogueBytes=readFileSync(join(input,'catalogue.json'));
const loadSource=d=>readFileSync(join(input,'districts',d+'.json'));
const manifestFile=resumeFile?JSON.parse(readFileSync(resumeFile,'utf8')):undefined;
if(resumeFile&&!isolated)throw Error('resume requires the same isolated directory');
let output;
if(isolated){output=resolve(isolated);mkdirSync(output,{recursive:true});if(!statSync(output).isDirectory())throw Error('not an isolated directory')}
function putExactly(name,bytes){
 if(!output) return;
 const p=join(output,name);
 if(existsSync(p)){const old=readFileSync(p);if(!old.equals(Buffer.from(bytes)))throw Error('existing isolated content differs');return}
 writeFileSync(p,bytes,{flag:'wx'});
}
const started=performance.now();
const result=await buildNationalCurrentModel({plan,catalogueBytes,loadSource,limit:limitArg?Number(limitArg):296,resumeManifest:manifestFile,
 loadPriorCheckpoint:manifestFile?d=>readFileSync(join(output,manifestFile.entries.find(e=>e.district===d).sha+'.gz')):undefined,
 onCheckpoint:({entry,bytes})=>{putExactly(entry.sha+'.gz',bytes)},
 onPrefix:m=>{putExactly('manifest-'+m.manifestHash+'.json',JSON.stringify(m));console.error(JSON.stringify({prefix:m.entries.length,people:m.totals.population,manifestHash:m.manifestHash,elapsedMs:performance.now()-started}))}});
console.log(JSON.stringify({result,elapsedMs:performance.now()-started}));
