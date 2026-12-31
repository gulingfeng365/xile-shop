// Local inspection only. The optional command line accepts a caller-supplied
// fixture and prints a digest report. No deployment, credentials or networking.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {budgetFiles,budgetInsertion,pinBudgetPage,inspectBudget,checkBudgetHashes,composeBudgetOverlay} from './compose-world63-area-budget.mjs';

const {scene,page,panel,catalogue,budget,prices}=budgetFiles;
const source=name=>readFileSync(new URL('../site'+name,import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value).digest('hex');
const unpack=value=>gunzipSync(Buffer.from(value,'base64'),{maxOutputLength:16000000}).toString('utf8');
const pack=value=>gzipSync(value,{level:9}).toString('base64');
export function budgetInputs(){
 const insert=readFileSync(new URL('./area-budget-finder.js',import.meta.url),'utf8');
 return {insert,budgetPanel:source(budget),priceTable:source(prices)};
}
// Local public-shell preview for session tests. No change to the default
// player build or to the original address lookup is needed.
export function previewBudgetScene(){
 const {insert}=budgetInputs(),s=source(scene);
 const {next}=inspectBudget({[scene]:s,insert});
 assert.equal(budgetInsertion(next),insert,'Finder snippet changed');
 return next;
}
export function nationalMapAssets(base){
 assert.ok(base&&typeof base==='object'&&!Array.isArray(base));
 const input=budgetInputs(),files={...base};
 for(const [key,v] of Object.entries(files)){
  assert.doesNotMatch(key,/(?:^|\/)(?:_?labs?|national-life)(?:[./-]|$)/i,'Private tool in game registry');
  if(!/\.(?:m?js|css|html)$/.test(key))continue;
  const body=unpack(v);
  assert.doesNotMatch(body,/_labs\/|national-life/i,'Private import '+key);
  if(key!==panel)assert.ok(!body.includes(catalogue.slice(1)),'Unexpected physical lookup dependency '+key);
  if(key!==scene)assert.ok(!body.includes(budget.slice(1)),'Unexpected budget dependency '+key);
 }
 const {next,original,installed}=inspectBudget({[scene]:unpack(base[scene]),insert:input.insert});
 checkBudgetHashes({[panel]:hash(unpack(base[panel])),[catalogue]:hash(unpack(base[catalogue])),
  [budget]:hash(input.budgetPanel),[prices]:hash(input.priceTable),original:hash(original),insert:hash(input.insert)});
 const html=unpack(base[page]),changed=[];
 const targets={[scene]:next,[page]:pinBudgetPage(html,hash(next)),[budget]:input.budgetPanel,[prices]:input.priceTable};
 for(const [name,body] of Object.entries(targets)){
  const exists=Object.hasOwn(base,name);
  if(name===budget||name===prices)assert.equal(exists,installed,'Missing or conflicting budget key '+name);
  if(exists&&unpack(base[name])===body)continue;
  assert.ok(!installed,'Inconsistent installed budget '+name);
  files[name]=pack(body);changed.push(name);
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
