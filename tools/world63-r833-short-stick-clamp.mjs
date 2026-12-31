// Minimal follow-up to source-merged #1312. The candidate is still a read-only
// exact R833 transformation, not a production upload/deployment. The original
// direct-gear transform stays reusable for independent re-pins.
import {createHash} from 'node:crypto';
import {transformDirectGearAsset} from './world63-r833-direct-gear-hud.mjs';
export const R833_SHORT_STICK_PINS=Object.freeze({
  "before": "0d2f79b637b2896d848279dec72312b1b1c717485af8cc8128a2531d8f732e6e",
  "after": "fed095b0fa6ef5f35dd4144135164734e0be2f65e35c4dea05c62dc39b752a22",
  "assets": [
    {
      "name": "/city2d-pocket.js",
      "before": "30e1c8a9fc69d4ef4d6797ba3040cea1c06a11b00f223127a392f66f021ba82f",
      "after": "9bf89698b076ea34fd0e2dbb98c821ed7041b18d6909be0e0911eb11c4b956e9"
    },
    {
      "name": "/city2d-map-hud.js",
      "before": "dad95b0923220adb33801a14cda4486bf88706784fc4e89bc11eb4755025bf7f",
      "after": "1452885bd3abe8952ef93f0975c3b83c4109adba9c3ddd570cc29fa62e1c78cd"
    },
    {
      "name": "/city2d.css",
      "before": "f3351f4c236db2c00c6c8c1223df6d9641b9eac0af13f1fab41b85acd46afb3e",
      "after": "eefe6e8b12a7507d9895e7bccb375b637d1495b25328c11cdbe9a44bafc5b13a"
    },
    {
      "name": "/open-world.html",
      "before": "d500c62d40bc2e5da97ed96f566c7e0b37034b6c3bc41fe3dea5e3ee06056b06",
      "after": "7d59e5fb27e3243a6a6bf01ea72723dd9281f7cbfdbc87f844221dadd9e87ea8"
    },
    {
      "name": "/city2d.js",
      "before": "bad0f14c39f733ee3bf53f3966baeaea5a03a4d192a0e2293076bd8e16de95a4",
      "after": "c1103213b2eceecb7330d83ec6869375b16a06a06748651844f0a56d7905cfc5"
    }
  ],
  "modules": 37,
  "otherModulesUnchanged": 36,
  "assetsTotal": 266,
  "untouchedAssets": 261,
  "inverse": true,
  "noWrite": true
});
export const R833_STAGE1312_PARENT=Object.freeze({
  "main": "63b7578f40e7b47be7b1a506a660cd936166beb80922386ac49c03058a2c5dc1",
  "assets": [
    {
      "name": "/city2d-pocket.js",
      "sha": "9bf89698b076ea34fd0e2dbb98c821ed7041b18d6909be0e0911eb11c4b956e9"
    },
    {
      "name": "/city2d-map-hud.js",
      "sha": "61fc03204bb06ba8dfdfa6b14242de49db8dad3356da50324e57f2dc519de18f"
    },
    {
      "name": "/city2d.css",
      "sha": "68810d5ba3f9c0989d0e375c742b95a0dc6dfd6800718d4d077594c43328e6bb"
    },
    {
      "name": "/open-world.html",
      "sha": "2513717d10fa6536087712cd37a20a935ec1a4f4a0d676aa547f3a31bea520ce"
    },
    {
      "name": "/city2d.js",
      "sha": "45e4d075b45d964db0159dfc39f8d16baba6dbc70b07111452564ba8fe516d8c"
    }
  ]
});
export const SHORT_STICK_SLOTS=Object.freeze({
  "cssOld": "body[data-world63-owner-play] .world:not([data-stick-expanded]) #stick{width:var(--stick-pad,var(--pad));height:var(--stick-pad,var(--pad))}",
  "cssNew": "body[data-world63-owner-play] .world:not([data-stick-expanded]) #stick{width:var(--stick-pad,var(--pad));height:var(--stick-pad,var(--pad));bottom:min(var(--base),max(4px,calc(100% - var(--stick-pad,var(--pad)) - 4px)))}",
  "hudOld": "return Math.round(Math.min(preferred,sideCap,heightCap));",
  "hudNew": "return Math.round(Math.min(preferred,sideCap,heightCap,Math.max(44,height-8)));"
});
const suffix='-short-stick-clamp-v1',sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const one=(s,a,b)=>{const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw Error('missing or ambiguous short-stick slot');return s.slice(0,i)+b+s.slice(i+a.length)};
export function transformShortStickAsset(name,raw){
 const p=SHORT_STICK_SLOTS,ops=name==='/city2d-map-hud.js'?[[p.hudOld,p.hudNew]]:name==='/city2d.css'?[[p.cssOld,p.cssNew]]:[];
 const patterns=name==='/city2d.js'?[/\.\/city2d-map-hud\.js\?v=[^']+/g]:name==='/open-world.html'?[/href="\/world63-assets\/city2d\.css\?v=[^"]+/g,/src="\/world63-assets\/city2d\.js\?v=[^"]+/g]:[];
 for(const re of patterns){const a=raw.match(re);if(a?.length!==1||!a[0].includes('-g10-direct-gear-hud-v1')||a[0].includes(suffix))throw Error('unexpected cache parent');ops.push([a[0],a[0]+suffix])}
 const next=ops.reduce((s,[a,b])=>one(s,a,b),raw);
 if(ops.slice().reverse().reduce((s,[a,b])=>one(s,b,a),next)!==raw)throw Error('short-stick inverse');return {next,ops};
}
export function transformCombinedDirectGearAsset(name,raw){
 const first=transformDirectGearAsset(name,raw),second=transformShortStickAsset(name,first.next);
 return {next:second.next,ops:[...first.ops,...second.ops]};
}
export async function composeR833ShortStick(modules){
 const proof=R833_SHORT_STICK_PINS,main=modules['worker.js'];if(sha(main)!==proof.before||Object.keys(modules).length!==37)throw Error('R833 exact parent required');
 const packed=s=>Object.fromEntries([...s.matchAll(/"([^"]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]])),a0=packed(main);let result=main;const edits=[];
 for(const {name,before,after}of proof.assets){const raw=new TextDecoder().decode(await new Response(new Blob([Buffer.from(a0[name],'base64')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());if(sha(raw)!==before)throw Error('R833 raw pin');const {next,ops}=transformCombinedDirectGearAsset(name,raw);if(sha(next)!==after||ops.slice().reverse().reduce((s,[a,b])=>one(s,b,a),next)!==raw)throw Error('R833 candidate raw pin/inverse');const gz=new Uint8Array(await new Response(new Blob([new TextEncoder().encode(next)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()),newPacked=Buffer.from(gz).toString('base64');edits.push({name,old:a0[name],next:newPacked});result=one(result,JSON.stringify(a0[name]),JSON.stringify(newPacked));}
 const a1=packed(result),changed=Object.keys(a0).filter(n=>a0[n]!==a1[n]).sort();let inverse=result;for(const e of edits.slice().reverse())inverse=one(inverse,JSON.stringify(e.next),JSON.stringify(e.old));if(inverse!==main||Object.keys(a0).length!==266||Object.keys(a1).length!==266||JSON.stringify(changed)!==JSON.stringify(proof.assets.map(a=>a.name).sort())||sha(result)!==proof.after)throw Error('whole packed inverse/pin');return {modules:{...modules,'worker.js':result},proof};
}
