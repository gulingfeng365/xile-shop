import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {join} from 'node:path';
const out=process.argv[2]||'./build';mkdirSync(out,{recursive:true});
const load=f=>read(new URL(f,import.meta.url),'utf8');
const files=Object.fromEntries(['worker.mjs','api.mjs','model.mjs'].map(n=>[n,load(n)]));
const assets=Object.fromEntries(['editor.mjs','model.mjs','render.mjs','studio.css'].map(n=>['/character-studio/'+n,load(n)]));
files['worker-assets.mjs']='export const assets='+JSON.stringify(assets)+';\nexport const shell='+JSON.stringify(load('shell.html'))+';\n';
for(const [n,b] of Object.entries(files))write(join(out,n),b);
write(join(out,'bundle.json'),JSON.stringify(files));
