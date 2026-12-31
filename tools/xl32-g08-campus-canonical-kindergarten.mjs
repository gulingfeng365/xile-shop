// Original #635 correction; historical archived source and seed remain immutable.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalRuntimeSha='6f910cf0b3823b002c87b901f6efbff3a192d0463ce8dfe3d9eeb7704540ad6e';
export const canonicalRuntimeSha='6bf028eaf1696a51e483c913df6fdee884f777e88906a0b36f4daafdc66b1059';
export const originalSeedSha='81c60fd2fec6dd5dc17c06dabf98b1b75a6d3728393f2eb4ec0af49677052411';
export const canonicalSeedSha='01b23636560096d2fdb5dd52d270b2c1552468f8db4a0b50606e442146bb15ee';
const slots=[["(K|[0-9]+)\\.v1","(k|[0-9]+)\\.v1"],["(?:K|\\d+)","(?:k|\\d+)"],["(r?.schoolIndex??\"K\")","(r?.schoolIndex??\"k\")"],["(k.schoolIndex??\"K\")","(k.schoolIndex??\"k\")"],["(e[1]??\"K\")","(e[1]??\"k\")"]];
const exact=(s,x,y)=>{if(s.split(x).length!==2)throw Error('ambiguous kindergarten source anchor');return s.replace(x,y)};
export function canonicalCampusRuntime(source){if(sha(source)!==originalRuntimeSha)throw Error('unknown exact R819 runtime');let runtime=source;for(const [a,b] of slots)runtime=exact(runtime,a,b);if(sha(runtime)!==canonicalRuntimeSha||reverseCampusRuntime(runtime)!==source)throw Error('runtime inverse or digest mismatch');return runtime}
export function reverseCampusRuntime(source){if(sha(source)!==canonicalRuntimeSha)throw Error('unknown canonical runtime');let runtime=source;for(const [a,b] of slots.slice().reverse())runtime=exact(runtime,b,a);if(sha(runtime)!==originalRuntimeSha)throw Error('runtime reverse mismatch');return runtime}
const token='trial-campus-duty-kindergarten-K',canonical='trial-campus-duty-kindergarten-k';
export const normalizeKindergarten=s=>typeof s==='string'?s.replaceAll(token,canonical):s;
export function canonicalCampusSeed(raw,legacyRows){if(sha(raw)!==originalSeedSha||raw.split(token).length!==93)throw Error('unknown original Kindergarten seed');const source=JSON.parse(raw),seed=JSON.parse(normalizeKindergarten(JSON.stringify(source)));const cmp=(a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)),expected={};for(const [name,summary] of Object.entries(source.expected)){const rows=legacyRows[name];if(!Array.isArray(rows)||rows.length!==summary.rows||sha(JSON.stringify(rows.slice().sort(cmp)))!==summary.sha256)throw Error('legacy row digest mismatch '+name);const normalized=rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,normalizeKindergarten(v)]))).sort(cmp);expected[name]={rows:normalized.length,sha256:sha(JSON.stringify(normalized))}}seed.expected=expected;if(sha(JSON.stringify(seed))!==canonicalSeedSha)throw Error('canonical seed digest mismatch');return seed}
export function canonicalSourceOverlays(sources){const rules={
 'development/society/world63-academic-campus-live.mjs':[["(row[1]??'K')","(row[1]??'k')"]],
 'development/society/world63-academic-service-campus-evidence.mjs':[["(?:K|\\d+)","(?:k|\\d+)"],["(v.schoolIndex??'K')","(v.schoolIndex??'k')"]],
 'development/society/world63-academic-service-campus-payroll.mjs':[["(?:K|\\d+)","(?:k|\\d+)"],["(v.schoolIndex??'K')","(v.schoolIndex??'k')"]],
 'development/society/world63-academic-service-campus-station.mjs':[["(course?.schoolIndex??'K')","(course?.schoolIndex??'k')"]],
 'tools/xl32-g08-academic-campus-fixture.mjs':[["(index??'K')","(index??'k')"]],
 'tools/xl32-g08-campus-station.patch':[["(K|[0-9]+)\\.v1","(k|[0-9]+)\\.v1"]]
 };const result={};for(const [path,steps] of Object.entries(rules)){const before=sources[path];if(typeof before!=='string')throw Error('missing original source '+path);let source=before;for(const [a,b] of steps)source=exact(source,a,b);result[path]={old:sha(before),source,sha:sha(source)}}return result}
