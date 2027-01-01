// Source-only exact current R1254 private owner geometry bridge. No publish, no official call.
import {createHash} from 'node:crypto';
const before='bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562',after='fa9a791081ce306d7f2e47f7015df1d0c029cbac435cc97395eb520630f35507';
const anchor="let I=v.pathname===\"/open-world\"&&Y.method===\"GET\",G=v.pathname.startsWith(\"/world63-map/\"),S=v.pathname.startsWith(f.prefix);",insertion="if(!__qa&&Y.method===\"POST\"&&H&&C.XILE_DB&&p()&&(v.pathname===\"/api/world/world63/society\"||v.pathname===\"/api/world/world63/society/presence\"))__xlInstallFormalMapOwner(C.XILE_DB,H,{ownerToken:p,readActive:h,readBundle:()=>e,readView:async()=>(await x({XL_MAP_296_ASSETS:H})).view,readAsset:async(path)=>m(d+path,{XL_MAP_296_ASSETS:H}),verifyBundleOwner:async()=>!!await k(Pd)},__xlFormalMapOwnerAuthority);",prefix="import {installOriginalSignedMapGeometryOwner as __xlInstallFormalMapOwner,originalFormalMapAuthority as __xlFormalMapOwnerAuthority} from \"./world63-original-formal-map-authority-r1254.mjs\";\n";
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export function composeOriginalFormalMapOwner(source){
 if(typeof source!=='string'||sha(source)!==before||source.indexOf(anchor)!==2152347||source.split(anchor).length!==2)throw Error('exact current runtime map source required');
 const body=prefix+source.replace(anchor,insertion+anchor);
 if(sha(body)!==after||body.slice(prefix.length).replace(insertion+anchor,anchor)!==source)throw Error('original inverse mismatch');
 return Object.freeze({module:'world63-map296-runtime.mjs',base:before,candidate:after,source:body,edits:Object.freeze([{start:0,end:0,replacement:prefix},{start:2152347,end:2152347,replacement:insertion}].map(Object.freeze)),unit:'UTF16',authorizesWrite:false});
}
