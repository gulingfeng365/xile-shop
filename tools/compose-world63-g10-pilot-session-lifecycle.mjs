// Exact, reversible additive host/asset patch for #1140's two already-installed isolated pilots.
// It never changes a Worker module, binding, routing, backend authority, or business record.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const names={market:'/city2d-occupation-market-pilot.js',retail:'/city2d-occupation-retail-pilot.js',host:'/city2d-society.js',main:'/city2d.js',html:'/open-world.html'};
export const observedR799Pins={worker:'8da0697744f2f4bbadeda7fc85cac98c8463c17c21aeae895ee982b1532bac0b',market:'a9329f24137c6eadd0aae2e7ce1283bfc4a3620fbdab45e1142cb0076476361f',retail:'be0d312896661e4e0209bcdf178f723ea178468826d73de46be6a076c4a80d2d',host:'6de07b4c29a9562c9dc1ddd0ef273da3f4d40d17ebb6c8532480f2274536ca29',main:'4342a714d8b2c8ada072398f2f35d41166b53e007460e333998678551bc4ffbf',html:'1f71320a007ed80ce2ec9eac3ff7329e77a692eddad387b4340cc378416df56a'};
export const observedR801Pins={...observedR799Pins,worker:'4b33812ce9806e154cad24fc4c89919e8f678b2c369511801389a37645cb2fbe',main:'a572658b523803832196b2949326648d762755e78ac964911780ac7562d0610b',html:'998771e2eaaa8cda307eb8b635ba5af80abb59e4a11f6f3845c8fb0027493b5e'};
const suffix='-g10pilot-lifecycle-v1';
function once(s,old,replacement){if(!old||s.split(old).length!==2)throw Error('anchor mismatch: '+old.slice(0,96));return s.replace(old,()=>replacement)}
function bump(s,re){const tokens=[...s.matchAll(re)];if(tokens.length!==1||tokens[0][0].endsWith(suffix))throw Error('cache anchor mismatch');return once(s,tokens[0][0],tokens[0][0]+suffix)}
export function patchPilotLifecycleHost(s){s=once(s,'mountNamedMarketPilot(target,{admitted:true})','mountNamedMarketPilot(target,{admitted:marketPanelAdmitted})');s=once(s,'mountRetailPilot(target,{admitted:true})','mountRetailPilot(target,{admitted:retailPanelAdmitted})');s=bump(s,/city2d-occupation-market-pilot\.js\?v=[A-Za-z0-9_.-]+/g);return bump(s,/city2d-occupation-retail-pilot\.js\?v=[A-Za-z0-9_.-]+/g)}
const inventory=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.\/-]+\.(?:js|mjs|html|css))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const asset=(s,n)=>{const m=inventory(s).get(n);if(!m)throw Error('missing asset '+n);return m};
const key=(n,v)=>JSON.stringify(n)+':'+JSON.stringify(v);
export function composePilotLifecycleWorker(s,{expected,market,retail}){if(!expected||sha(s)!==expected.worker)throw Error('wrong worker pin');const old={},next={},oldHash={},newHash={};for(const [k,n]of Object.entries(names)){old[k]=asset(s,n);const z=gunzipSync(Buffer.from(old[k],'base64'));oldHash[k]=sha(z);if(oldHash[k]!==expected[k])throw Error('wrong asset pin '+k);next[k]=z.toString()}
 next.market=market;next.retail=retail;if(typeof market!=='string'||typeof retail!=='string'||!market.includes('AbortController')||!retail.includes('AbortController'))throw Error('wrong lifecycle sources');next.host=patchPilotLifecycleHost(next.host);next.main=bump(next.main,/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g);next.html=bump(next.html,/city2d\.js\?v=[A-Za-z0-9_.-]+/g);
 const cacheOnly=['main','html'].every(k=>next[k].replace(suffix,'')===gunzipSync(Buffer.from(old[k],'base64')).toString());if(!cacheOnly)throw Error('unrelated map or rail fields changed');
 let worker=s;const after={};for(const [k,n]of Object.entries(names)){newHash[k]=sha(next[k]);after[k]=gzipSync(next[k],{level:9}).toString('base64');worker=once(worker,key(n,old[k]),key(n,after[k]))}
 const beforeInventory=inventory(s),afterInventory=inventory(worker),changed=[...beforeInventory.keys()].filter(n=>beforeInventory.get(n)!==afterInventory.get(n));if(beforeInventory.size!==afterInventory.size||changed.length!==5||Object.values(names).some(n=>!changed.includes(n)))throw Error('unexpected asset delta');const rollback=Object.entries(names).reduce((w,[k,n])=>once(w,key(n,after[k]),key(n,old[k])),worker);if(rollback!==s)throw Error('rollback mismatch');return {worker,receipt:{oldHash,newHash,worker:sha(worker),unchanged:beforeInventory.size-5,changed,old,after,exactRollback:true,cacheOnly}}}
export function reversePilotLifecycleWorker(worker,receipt){return Object.entries(names).reduce((s,[k,n])=>once(s,key(n,receipt.after[k]),key(n,receipt.old[k])),worker)}
export function readLifecyclePanelSources(){return {market:readFileSync(new URL('../site/city2d-occupation-market-pilot.js',import.meta.url),'utf8'),retail:readFileSync(new URL('../site/city2d-occupation-retail-pilot.js',import.meta.url),'utf8')}}
