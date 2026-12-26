// Independent source-anchored exact Worker patch: no deployment or binding/data write.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const [file,out,expected]=process.argv.slice(2),sha=x=>createHash('sha256').update(x).digest('hex');
const input=readFileSync(file,'utf8');
if(!expected||sha(input)!==expected)throw Error('exact current baseline required');
const staticEdits={"site/city2d-orbit.js":[[" const release=image=>{if(image){image.width=0;image.height=0}};\n function evict(entry){"," const release=image=>{if(image){if(typeof image.close==='function')image.close();else{image.width=0;image.height=0}}};\n // A fixed parcel crop is immutable. Give the compositor a pixel snapshot\n // rather than a mutable Canvas source on every frame. Bound transient\n // duplicate backing to two conversions; unsupported/failed browsers keep\n // the original Canvas. Geometry, visibility masks and hit faces do not change.\n let bitmapTransfers=0;\n function promote(entry){\n  if(entry.bitmapState||bitmapTransfers>=2||typeof globalThis.createImageBitmap!=='function')return;\n  const source=entry.b,w=source.width,h=source.height;\n  if(!w||!h)return;\n  entry.bitmapState='pending';bitmapTransfers++;\n  let promise;\n  try{promise=globalThis.createImageBitmap(source)}catch{entry.bitmapState='unsupported';bitmapTransfers--;return}\n  Promise.resolve(promise).then(image=>{\n   if(!image||image.width!==w||image.height!==h||entry.evicted||entry.b!==source){\n    release(image);entry.bitmapState='unsupported';return\n   }\n   entry.b=image;entry.bitmapState='ready';release(source)\n  },()=>{entry.bitmapState='unsupported'}).finally(()=>{bitmapTransfers--});\n }\n function evict(entry){\n  entry.evicted=true;"],["  c.drawImage(image,0,0,q.b.width,q.b.height,i-q.left,j-q.top,q.width,q.height)\n }","  c.drawImage(image,0,0,q.b.width,q.b.height,i-q.left,j-q.top,q.width,q.height);\n  promote(q)\n }"]]};
const serverEdits=[];
const once=(s,a,b)=>{if(!a||s.split(a).length!==2)throw Error('ambiguous anchor '+a.slice(0,120));return s.replace(a,()=>b)};
let main=input;for(const [a,b]of serverEdits)main=once(main,a,b);
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const assets=new Map([...input.matchAll(re)].map(m=>[m[1],m[2]])),texts=new Map([...assets].map(([k,v])=>[k,gunzipSync(Buffer.from(v,'base64')).toString('utf8')]));
const changed=new Map();for(const [p,list]of Object.entries(staticEdits)){const key='/'+p.split('/').pop();let s=texts.get(key);if(!s)throw Error('asset missing '+key);for(const [a,b]of list)s=once(s,a,b);changed.set(key,s)}
const touched=new Set(changed.keys()),url=/(city2d(?:-[\w-]+)*\.(?:js|mjs|css))(?:\?v=[\w.-]+)?(?=["'])/g;
let n;do{n=touched.size;for(const [k,v]of texts)if(!touched.has(k)&&[...v.matchAll(url)].some(m=>touched.has('/'+m[1])))touched.add(k)}while(n!==touched.size);
const tag='-orbitBitmap-'+sha(changed.get('/city2d-orbit.js')).slice(0,12);
for(const k of touched){const prior=changed.get(k)??texts.get(k),next=prior.replace(url,(full,name)=>touched.has('/'+name)?full+(full.includes('?v=')?'':'?v=wet')+tag:full);if(next!==texts.get(k))changed.set(k,next)}
for(const [k,v]of changed)main=once(main,JSON.stringify(k)+':'+JSON.stringify(assets.get(k)),JSON.stringify(k)+':'+JSON.stringify(gzipSync(v,{level:9}).toString('base64')));
const next=new Map([...main.matchAll(re)].map(m=>[m[1],m[2]]));if(next.size!==assets.size||[...assets].some(([k,v])=>(next.get(k)!==v)!==changed.has(k)))throw Error('asset drift');
writeFileSync(out,main,{flag:'wx'});
console.log(JSON.stringify({baseline:expected,candidate:sha(main),sourceChanged:Object.keys(staticEdits),serverChanged:false,changed:Object.fromEntries([...changed].map(([k,v])=>[k,sha(v)])),unchanged:assets.size-changed.size}));
