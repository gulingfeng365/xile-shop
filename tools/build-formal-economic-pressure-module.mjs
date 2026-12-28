import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {populationBaselineV1} from '../development/society/world63-pop-generated-baseline-v1.mjs';
const base='development/society/',read=n=>readFileSync(base+n,'utf8'),planner=read('world63-formal-pop-economic-pressure.mjs'),route=read('world63-formal-economic-pressure-runtime.mjs'),data=read('world63-formal-economic-cohorts.mjs'),u=read('world63-pop-unified-generated-admission.mjs').trimEnd()+'\n\n',a=read('world63-pop-append-tranche-store.mjs').trimEnd()+'\n\n';
const f=populationBaselineV1.map(([id,city,pop])=>[id,city,pop]),br=JSON.parse(data.slice(data.indexOf('=')+1).trim().replace(/;$/,'')).distribution.rows;if(f.length!==296||f.some(([id,city,pop],i)=>id!==br[i].originDistrict||city!==br[i].city||pop!==br[i].all.persons))throw Error('frozen baseline vs signed C38 district order mismatch');
const cut=planner.indexOf('// Reuse existing review planner');if(cut<0)throw Error('planner boundary');const section=(source,start,end)=>{const x=source.indexOf(start),y=end?source.indexOf(end,x):source.length;if(x<0||y<=x)throw Error('missing shared source anchor '+start);return source.slice(x,y)};
const readCountPrefix=`// Packed read-only adapter, generated from the authoritative unified range source.
const {readUnifiedGeneratedCounts,unifiedGeneratedAdmissionAuthority}=(()=>{
const frozen=${JSON.stringify(f)};
const populationIndexInfo=()=>{let at=1;return {districts:frozen.map(([district,city,population])=>{const d={district,city,population,ordinalFirst:at,ordinalLast:at+population-1};at+=population;return d})}};
const {readGeneratedTrancheCounts,generatedTrancheAuthority}=(()=>{
const generatedTrancheAuthority=Symbol('verified formal append tranche owner'),P=25000000,OLD=600000,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),first=(db,s,...a)=>db.prepare(s).bind(...a).first();
${section(a,'const epochSql=','async function oldBaseline')}
${section(a,'export async function readGeneratedTrancheCounts').replace(/^export /gm,'')}
return {readGeneratedTrancheCounts,generatedTrancheAuthority};})();
const unifiedGeneratedAdmissionAuthority=Symbol('unified generated population read only');
${section(u,'const P=','async function originalMembership')}
${section(u,'function appendStatusFromCounts','// Historical range receipt only')}
${section(u,'const validGeneratedRow=').replace(/^export /gm,'')}
return {readUnifiedGeneratedCounts,unifiedGeneratedAdmissionAuthority};})();
`;
const output=planner.slice(0,cut).replace(/^import .*?;\n/m,'')+data+readCountPrefix+route.replace(/^import .*?;\n/gm,'');
const target=process.argv[2];if(!target)throw Error('pass explicit isolated output file');writeFileSync(target,output);console.log(createHash('sha256').update(output).digest('hex'));
