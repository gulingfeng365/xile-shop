import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [input,output,expected='8c60a56be1e316258218df2f827619b2d2d9614f1470a7209bbcaed3539523af']=process.argv.slice(2);
const hash=x=>createHash('sha256').update(x).digest('hex');
const base=readFileSync(input,'utf8');
if(hash(base)!==expected)throw Error('unexpected official preimage');
const helper=readFileSync(new URL('../development/society/world63-life-growth-admission.mjs',import.meta.url),'utf8');
const marker="import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';";
if(helper.split(marker).length!==2)throw Error('unexpected helper import');
const name='_xileLifeGrowth597';
if(base.includes(name))throw Error('already installed');
const closure='const '+name+'=(()=>{const world63LifeSnapshot=H4,world63LifeUnchanged=Zt;\n'+helper.replace(marker,'').replaceAll('export function ','function ')+'\nreturn {beginWorld63LifeCommit,noteWorld63EnterpriseGrowth,finishWorld63LifeCommit};})();';
const anchors=[
 ['function mt(e,t,n,r,o){let i={...nc(t,n,r,o,500),stock:0};return i.privateOwner=!0,ht(e,i),e.firms.push(i),E5(e),t0(e,r+" \\u5F00\\u4E1A"),i}', closure+'function mt(e,t,n,r,o){let i={...nc(t,n,r,o,500),stock:0};i.privateOwner=!0;const firmIndex=e.firms.length,npcStart=e.npcs.length;return ht(e,i),e.firms.push(i),E5(e),'+name+'.noteWorld63EnterpriseGrowth(e,i,firmIndex,npcStart),t0(e,r+" \\u5F00\\u4E1A"),i}'],
 ['w=i&&!m?H4(h):null','w=i&&!m?'+name+'.beginWorld63LifeCommit(h):null'],
 ['if(w&&!Zt(w,h))throw new d0(','if(i&&!m&&!'+name+'.finishWorld63LifeCommit(w,h))throw new d0(']
];
let result=base; const deltas=[];
for(const [before,after] of anchors){if(result.split(before).length!==2)throw Error('nonunique anchor '+before);deltas.push([result.indexOf(before),before,after]);result=result.replace(before,()=>after);}
let inverse=result;for(const [off,b,a] of deltas.reverse()){if(inverse.slice(off,off+a.length)!==a)throw Error('inverse');inverse=inverse.slice(0,off)+b+inverse.slice(off+a.length)}
if(inverse!==base)throw Error('inverse mismatch');
writeFileSync(output,result,{flag:'wx'});console.log(JSON.stringify({source:expected,target:hash(result),bytes:Buffer.byteLength(result),changes:anchors.length,helper:hash(helper)}));
