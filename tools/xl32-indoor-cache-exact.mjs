import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const [input,output,expected,deltaFile]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
const original=readFileSync(input,'utf8');
if(!expected||hash(original)!==expected)throw Error('unexpected official main');
const entries=[...original.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)],assets=new Map(entries.map(m=>[m[1],m[2]]));
if(entries.length!==assets.size)throw Error('duplicate static paths');
const content=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString(),once=(s,b,a)=>{if(s.split(b).length!==2)throw Error('nonunique anchor '+b.slice(0,80));return s.replace(b,()=>a)};
const roam='/city2d-roam.js',city='/city2d.js',html='/open-world.html';
const old=content(roam);
let source=once(old,'export function expand(world,years,register,survey=false,fringe=null){','export function expand(world,years,register,survey=false,fringe=null,activeVenue=()=>null){');
source=once(source,'      const oldest=cache.keys().next().value,block=cache.get(oldest);\n      cache.delete(oldest);',`      // Indoor coordinates are not world coordinates. Keep the exact exterior
      // block which owns the current room registered until that room is left.
      // At most one active venue is protected; other blocks retain FIFO order.
      const active=activeVenue();
      const oldest=[...cache].find(([,block])=>!active||!block.lots.some(lot=>lot.plotId===active))?.[0];
      const block=cache.get(oldest);
      if(!block)throw new Error('No evictable world block');
      cache.delete(oldest);`);
let c=once(content(city),'expand(world,0,register,false,cross?.fringe);','expand(world,0,register,false,cross?.fringe,()=>locationId);');
c=once(c,"  const tile=world.at(x,y);\n  $('pin').textContent=indoor()","  const tile=indoor()?null:world.at(x,y);\n  $('pin').textContent=indoor()");
const updates=new Map([[roam,source],[city,c]]);
function rotate(parent,child){
 const s=updates.get(parent)??content(parent),ref=[...s.matchAll(new RegExp(child.slice(1).replace('.','\\.')+'(?:\\?v=[\\w.-]+)?','g'))];
 if(ref.length!==1)throw Error('ambiguous child reference '+child+' in '+parent);
 const text=ref[0][0],suffix=(text.includes('?v=')?'-':'?v=')+'inside-'+hash(updates.get(child)).slice(0,10);
 updates.set(parent,once(s,text,text+suffix));
}
rotate(city,roam);rotate(html,city);
const delta=[];
for(const [k,v] of updates){const b=assets.get(k),a=gzipSync(v,{level:9}).toString('base64'),i=original.indexOf(JSON.stringify(k)+':'+JSON.stringify(b))+k.length+4;
 if(original.slice(i,i+b.length)!==b)throw Error('wrong asset index '+k);
 delta.push([i,b.length,a]);
}
delta.sort((a,b)=>b[0]-a[0]);let result=original;
for(const [i,n,r] of delta)result=result.slice(0,i)+r+result.slice(i+n);
const after=new Map([...result.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
if(after.size!==assets.size||[...assets].some(([k,b])=>updates.has(k)===(after.get(k)===b)))throw Error('unexpected resource delta');
let inverse=result;for(const k of updates.keys())inverse=once(inverse,JSON.stringify(k)+':'+JSON.stringify(after.get(k)),JSON.stringify(k)+':'+JSON.stringify(assets.get(k)));
if(inverse!==original)throw Error('inverse failed');
writeFileSync(output,result,{flag:'wx'});if(deltaFile)writeFileSync(deltaFile,JSON.stringify(delta)+'\n');
console.log(JSON.stringify({baseline:expected,candidate:hash(result),resources:assets.size,changed:[...updates].map(([k,v])=>[k,hash(v)])}));
