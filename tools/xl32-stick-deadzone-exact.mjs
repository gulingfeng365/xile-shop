import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const [input,output,expected]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
const original=readFileSync(input,'utf8');
if(!expected||hash(original)!==expected)throw Error('unexpected official main');
const entries=[...original.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)],assets=new Map(entries.map(m=>[m[1],m[2]]));
if(entries.length!==assets.size)throw Error('duplicate static paths');
const content=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString(),once=(s,b,a)=>{if(s.split(b).length!==2)throw Error('nonunique anchor '+b.slice(0,80));return s.replace(b,()=>a)};
const hud='/city2d-map-hud.js',old=content(hud),source=readFileSync(new URL('../site/city2d-map-hud.js',import.meta.url),'utf8');
if(hash(old)!=='3ab270821437cb8b2010e0880d20ee8590d1890e263527a615976e6a851ab627')throw Error('official HUD source changed');
const rx=/export function stickFromDelta\(dx, dy, geometry\) \{[\s\S]*?\n\}/;
if(old.replace(rx,'')!==source.replace(rx,''))throw Error('unexpected non-deadzone source changes');
const updates=new Map([[hud,source]]);
function rotate(parent,child){
 const s=updates.get(parent)??content(parent),ref=[...s.matchAll(new RegExp(child.slice(1).replace('.','\\.')+'\\?v=[\\w.-]+','g'))];
 if(ref.length!==1)throw Error('ambiguous child reference '+child+' in '+parent);
 updates.set(parent,once(s,ref[0][0],ref[0][0]+'-stick533-'+hash(updates.get(child)).slice(0,10)));
}
rotate('/city2d-drive-practice.js',hud);
rotate('/city2d.js',hud);
rotate('/city2d.js','/city2d-drive-practice.js');
rotate('/open-world.html','/city2d.js');
let result=original;
for(const [k,v] of updates){const b=assets.get(k),a=gzipSync(v,{level:9}).toString('base64');result=once(result,JSON.stringify(k)+':'+JSON.stringify(b),JSON.stringify(k)+':'+JSON.stringify(a))}
const after=new Map([...result.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
if(after.size!==assets.size||[...assets].some(([k,b])=>updates.has(k)===(after.get(k)===b)))throw Error('unexpected resource delta');
let inverse=result;
for(const k of updates.keys())inverse=once(inverse,JSON.stringify(k)+':'+JSON.stringify(after.get(k)),JSON.stringify(k)+':'+JSON.stringify(assets.get(k)));
if(inverse!==original)throw Error('inverse failed');
writeFileSync(output,result,{flag:'wx'});
console.log(JSON.stringify({baseline:expected,candidate:hash(result),resources:assets.size,changed:[...updates].map(([k,v])=>[k,hash(v)]),source:hash(source)}));
