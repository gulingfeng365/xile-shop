// Source-only release helper. No upload, credentials, binding or D1 work.
// The publisher supplies the independently verified, closed main. Preserve
// the exact prior bytes for rollback, including every unrelated asset.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

export const statisticsModule='world63-statistics-runtime.mjs';
export const dispatcherAnchor='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){';
const dispatch='if(s&&i.searchParams.getAll("feed").includes("national-statistics")){try{const M=await import("./'+statisticsModule+'");return await M.fetchNationalStatistics(r,o,{authorize:A2,readClock:m2,readIncome:async env=>{const C=await XileFormalC38(),H=await C.readFormalC38Bridge(env),c38Summary=await H?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);if(c38Summary){const {initialIncomeEncoded:incomeEncoded}=await import("./pop-formal-income-runtime.mjs");return {c38Summary,incomeEncoded}}}})}catch{return Response.json({ok:false,error:"统计局暂不可用。"},{status:503,headers:{"Cache-Control":"private, no-store"}})}}';
const sha=x=>createHash('sha256').update(x).digest('hex');
const shippedPanel=readFileSync(new URL('../site/city2d-formal-population-panel.js',import.meta.url),'utf8');
const hooks=[
  ['/open-world.html',/\/world63-assets\/city2d\.js\?v=[A-Za-z0-9._-]+(?=")/g],
  ['/city2d.js',/\.\/city2d-society\.js\?v=[A-Za-z0-9._-]+(?=')/g],
  ['/city2d-society.js',/\.\/city2d-occupation-panel\.js\?v=[A-Za-z0-9._-]+(?=')/g],
  ['/city2d-occupation-panel.js',/\.\/city2d-formal-population-panel\.js\?v=[A-Za-z0-9._-]+(?=')/g],
  ['/city2d-formal-population-panel.js',null]
];

export async function buildStatisticsModule() {
  const {build,version}=await import('esbuild');
  if(version!=='0.25.12')throw Error('esbuild 0.25.12 required');
  const path=fileURLToPath(new URL('../development/society/'+statisticsModule,import.meta.url));
  const result=await build({entryPoints:[path],bundle:true,format:'esm',write:false,metafile:true,minify:true,
    platform:'browser',target:'es2022',define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
  const source=result.outputFiles[0].text;
  if(result.outputFiles.length!==1 || !source.includes('fetchNationalStatistics') ||
     Object.values(result.metafile.outputs).some(o=>o.imports.length) ||
     Object.keys(result.metafile.inputs).some(s=>/statistics-.*(?:test|fixture|offline)/.test(s)))
    throw Error('unexpected statistics module content');
  return {name:statisticsModule,source,sha:sha(source),bytes:Buffer.byteLength(source),gzipBytes:gzipSync(source).length};
}

function once(text,before,after) {
  if (!before || text.split(before).length!==2) throw Error('missing or ambiguous source anchor');
  return text.replace(before,()=>after);
}

export function composeStatisticsMain(source,expectedSHA) {
  if (typeof source!=='string' || sha(source)!==expectedSHA) throw Error('exact verified main SHA required');
  if (source.includes('national-statistics') || source.includes(statisticsModule)) throw Error('statistics already present');
  for (const name of ['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE',
    'WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE']){
    if (source.split('if(true||!o.'+name+'||o.'+name+'==="disabled")').length!==3) throw Error('writer must be closed: '+name);
  }
  for (const x of ['async function A2(','async function m2(','XileFormalC38()','./pop-formal-income-runtime.mjs'])
    if (!source.includes(x)) throw Error('missing verified host '+x);
  const prior=shippedPanel.replace(/^ const bureau=add\(doc,detail,'a'.*\n(?: bureau\..*\n){2}/m,'');
  if(prior===shippedPanel || prior.includes('national-statistics'))throw Error('panel link boundary drift');
  let main=once(source,dispatcherAnchor,dispatch+dispatcherAnchor);
  const changes=[],assets=[],suffix='-stats-'+sha(shippedPanel).slice(0,12);
  for(const [name,pattern] of hooks) {
    const key=JSON.stringify(name)+':"';
    if(main.split(key).length!==2)throw Error('missing or ambiguous packed asset '+name);
    const before=main.slice(main.indexOf(key)+key.length).split('"',1)[0];
    const content=gunzipSync(Buffer.from(before,'base64')).toString('utf8');
    let next;
    if(pattern) {
      const locations=[...content.matchAll(pattern)];
      if(locations.length!==1)throw Error('cache reference drift '+name);
      const ref=locations[0][0];
      next=once(content,ref,ref+suffix);
    } else {
      if(content!==prior)throw Error('population panel has changed since testing');
      next=shippedPanel;
    }
    const after=gzipSync(next,{level:9}).toString('base64');
    main=once(main,key+before+'"',key+after+'"');
    assets.push({name,old:sha(content),new:sha(next)});
    changes.push([key+after+'"',key+before+'"']);
  }
  let reversed=main;
  for(const [after,before] of changes.reverse())reversed=once(reversed,after,before);
  if(once(reversed,dispatch+dispatcherAnchor,dispatcherAnchor)!==source)throw Error('unrelated bytes changed');
  return {main,mainSha:sha(main),priorMainSha:expectedSHA,assets,auxiliaryName:statisticsModule,addedBindings:0};
}
