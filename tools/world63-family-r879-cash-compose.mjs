// Reversible source composition against the exact observed R879 worker.js.
// This script contains no grant, deployment credentials, or database writes.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
const sha=v=>createHash('sha256').update(v).digest('hex');
const expected="f58934dfae11f727c853c8605c2fa7f23e814b4dd284acb71db4a907a9dc9bd6",candidateSHA="6feb0668bb83eef2b5e113ea6dd9a5d90e259df8a1c2f1a24a8aa6b645d647c7";
const anchor="if([\"/api/world/world63/household-economy\",\"/api/world/world63/household-economy/page\",\"/api/world/world63/household-economy/panel.js\"].includes(i.pathname))",insert="if([\"/api/world/world63/society/family-vehicles/application\",\"/api/world/world63/society/family-vehicles/enrollment\",\"/api/world/world63/society/family-vehicles/finance\"].includes(i.pathname)){if(o.WORLD63_FAMILY_CASH_APPLICATION!==\"owner-approved-family-cash-application-v1\")return Response.json({ready:false,error:\"family-cash-unavailable\"},{status:404,headers:{\"Cache-Control\":\"private, no-store\",\"Vary\":\"Cookie, X-Xile-Map-Mode\"}});try{const M=await import(\"./world63-family-r879-cash-runtime.mjs\");return await M.fetchR879FamilyCash(r,o,A2)}catch{return Response.json({ready:false,error:\"family-cash-unavailable\"},{status:503,headers:{\"Cache-Control\":\"private, no-store\",\"Vary\":\"Cookie, X-Xile-Map-Mode\"}})}}";
export const pinnedFamilyCashSources=Object.freeze({
  "world63-family-mobility-gateway.mjs": "aace8c186f7652f67f9afb4edf4f77d92e326e2e027def5808a113d44fcbb477",
  "world63-family-mobility-member-consent.mjs": "9b646e1da97d1bbd7fe5316c6a3e235e3bd26cb455fbc6d1051f94bffd745654",
  "world63-family-mobility-player-consent.mjs": "eaedd9c94a23a73a214e3b23ca7a97679f370fd8f1e3228a15dc188c621c1380",
  "world63-family-mobility-loans.mjs": "3f9514e7cbaa10e8999854ec735f690fa3fb34413691d67296a0f79609eeab2c",
  "world63-family-mobility-civil-consent-mount.mjs": "b5de5e7fe5fac376a211402ac0fbc36659b75add177224bc960def3df451c367",
  "world63-family-native-cash-consent-mount.mjs": "3d53e687b1f7d8ac66b45e5029eaf732775e7ef9c6f2d9735ec3eb53657a0206",
  "world63-family-mobility-decision-core.mjs": "8a1f0bd17a93823a0f1c1851f32a4de3e75681fa1dd68b7d32127e59925e90ca",
  "world63-family-mobility-decision-source.mjs": "dc0925257c824031048e6b3aeee6b565b8badec38d000288926257d7240cadcd",
  "world63-family-dealer-formal-bridge.mjs": "8676774c3416f3a6e9ef061a6540ef29333bc09a441826c033219de24e2c0260",
  "world63-family-dealer-formal-bridge-core.mjs": "5edaff7e7f99d230d2c1cb219005808102bd6fec4e5de3101da90a99545a56a3",
  "world63-family-r879-cash-entry.mjs": "87600e41ed46791e38e8c02137d376e067cb13a284f1aa7365a894de94c4006b",
  "world63-family-formal-operating-evidence.mjs": "04a4b334cd1a00bdc6f8b7d84a13adef19de3c22c3a0bf335975df6b2bb6e15e"
});
export function composeR879FamilyCashMain(source){
 if(typeof source!=='string'||sha(source)!==expected||source.split(anchor).length!==2||source.includes(insert)||
 source.indexOf(anchor)<=source.indexOf('const __xlrtFormalQA=await __xlrtQAFormalWriteGate'))throw Error('exact reviewed R879 entry required');
 const candidate=source.replace(anchor,insert+anchor);
 if(sha(candidate)!==candidateSHA||candidate.replace(insert+anchor,anchor)!==source)throw Error('exact entry inverse failed');
 return {candidate,beforeSHA:expected,afterSHA:candidateSHA,byteLength:Buffer.byteLength(candidate),module:'world63-family-r879-cash-runtime.mjs',productionWrites:0};
}
export function verifyR879FamilyCashSources(repositoryRoot){
 const base=resolve(repositoryRoot,'development/society');
 for(const [name,expected] of Object.entries(pinnedFamilyCashSources))
  if(sha(readFileSync(join(base,name)))!==expected)throw Error('family source mismatch: '+name);
 return true;
}
// Explicit local build only; must use the already reviewed original
// esbuild 0.25.5 tool. No network, production upload or implicit install.
export function buildR879FamilyCashRuntime({repositoryRoot,outfile,esbuildBin}){
 if(typeof esbuildBin!=='string'||typeof outfile!=='string'||!verifyR879FamilyCashSources(repositoryRoot))throw Error('explicit build tool and output required');
 const version=spawnSync(esbuildBin,['--version'],{encoding:'utf8'});
 if(version.status!==0||version.stdout.trim()!=='0.25.5')throw Error('original esbuild version required');
 const source=resolve(repositoryRoot,'development/society/world63-family-r879-cash-entry.mjs');
 const output=resolve(outfile);
 const result=spawnSync(esbuildBin,[source,'--bundle','--platform=browser','--format=esm','--target=es2022','--minify','--external:cloudflare:*','--define:process.env.CITY_NATIONAL="1"','--outfile='+output],{cwd:repositoryRoot,encoding:'utf8'});
 if(result.status!==0)throw Error('local build failed: '+String(result.stderr).slice(0,2000));
 const bytes=readFileSync(output);
 return {module:'world63-family-r879-cash-runtime.mjs',sha256:sha(bytes),bytes:bytes.length,productionWrites:0,compiledGrant:false};
}
