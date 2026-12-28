// Local map inspection only. No deployment, credentials or network access.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {budgetFiles,budgetInsertion,pinBudgetPage,inspectBudget,checkBudgetHashes,checkPlayerAsset,composeBudgetOverlay} from './compose-world63-area-budget.mjs';

const {scene,page,panel,catalogue,budget,prices}=budgetFiles;
const source=name=>readFileSync(new URL('../site'+name,import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value).digest('hex');
const unpack=value=>gunzipSync(Buffer.from(value,'base64'),{maxOutputLength:16000000}).toString('utf8');
const pack=value=>gzipSync(value,{level:9}).toString('base64');
export function budgetInputs(){
 const insert=readFileSync(new URL('./area-budget-finder.js',import.meta.url),'utf8');
 return {insert,budgetPanel:source(budget),priceTable:source(prices)};
}
export function previewBudgetScene(){
 const s=source(scene),html=source(page);
 assert.equal(budgetInsertion(s),budgetInputs().insert,'Finder snippet changed');
 assert.equal(pinBudgetPage(html,hash(s)),html,'Refresh the source HTML digest');
 return s;
}
export function nationalMapAssets(base){
 assert.ok(base&&typeof base==='object'&&!Array.isArray(base));
 const input=budgetInputs(),files={...base},texts={};
 for(const [key,v] of Object.entries(files)){
  const body=/\.(?:m?js|css|html)$/.test(key)?unpack(v):'';
  checkPlayerAsset(key,body);
  if(Object.values(budgetFiles).includes(key))texts[key]=body;
 }
 const {next,installed,dual,verify}=inspectBudget(texts,input);
 checkBudgetHashes(Object.fromEntries(Object.entries(verify).map(([k,v])=>[k,hash(v)])));
 const targets={[scene]:next,[page]:pinBudgetPage(texts[page],hash(next))};
 if(!installed&&!dual)Object.assign(targets,{[budget]:input.budgetPanel,[prices]:input.priceTable});
 const changed=[];
 for(const [name,body] of Object.entries(targets)){
  if(texts[name]===body)continue;
  assert.ok(!installed,'Inconsistent installed budget '+name);
  files[name]=pack(body);changed.push(name);
 }
 if(!installed)for(const key of [panel,catalogue]){
  delete files[key];changed.push(key);
 }
 return {files,changed};
}
export async function composeNationalMapWorker(worker,{parentSHA}={}){
 return composeBudgetOverlay(worker,{...budgetInputs(),parentSHA});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.equal(process.argv.length,4,'Provide a local fixture and its independently confirmed digest');
 const {report}=await composeNationalMapWorker(readFileSync(process.argv[2],'utf8'),{parentSHA:process.argv[3]});
 console.log(JSON.stringify(report,null,2));
}
