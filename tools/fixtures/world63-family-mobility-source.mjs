// Generate only the original public repository input for an isolated
// test. A release operator supplies the real reviewed pin separately.
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {composeFamilyVehicleRelease} from '../world63-family-mobility-release.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
export const run=(cmd,args)=>execFileSync(cmd,args,{cwd:root,encoding:'utf8',maxBuffer:16<<20});
export const sha=v=>createHash('sha256').update(v).digest('hex');
export const marker="import {world63OwnerEntry} from './world63-owner-entry.mjs'; export default world63OwnerEntry(files);";
export function files(text){
 const prefix='const files = ';
 assert.ok(text.startsWith(prefix));
 assert.equal(text.split(marker).length,2);
 return JSON.parse(text.split(';\n')[0].slice(prefix.length));
}
export function ownerSource(){
 const source=run('python3',['tools/build-city2d-worker.py','--world63-owner-rollout']);
 const original=files(source);
 const pin={mainSha:sha(source),assetCount:Object.keys(original).length};
 return {original,source,pin,...composeFamilyVehicleRelease(source,pin)};
}
