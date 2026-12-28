// Rebuild only the farm panel and its two versioned importers on the verified active Worker.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [file,out,expected]=process.argv.slice(2);
const sha=s=>createHash('sha256').update(s).digest('hex');
const source=readFileSync(file,'utf8');
if(sha(source)!==expected||!source.includes('_farm63.farmTrade'))throw Error('check baseline');
const once=(s,key,value)=>{
 if(!key||s.split(key).length!==2)throw Error('anchor '+key?.slice(0,48));
 return s.replace(key,()=>value);
};
const assets=s=>new Map([...s.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const pack=assets(source),unzip=k=>gunzipSync(Buffer.from(pack.get(k),'base64')).toString();
const panel=readFileSync(new URL('../site/city2d-farm-panel.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'');
const soc=unzip('/city2d-society.js');
const old=soc.match(/\/\/ Draw directly from the same confirmed lot[\s\S]*?(?=return farmPanel\}\)\(_farmTowns,_farmAddress\);)/)?.[0];
if(!old||old.includes('farmPending'))throw Error('panel changed');
let ui=once(soc,old,panel+'\n');
ui=once(ui,'online,sync,current:(snap,key)','online,sync,reading:()=>busy,current:(snap,key)');
ui=once(ui,"body.querySelector('.avatarEditor[open]'))return;","body.querySelector('.avatarEditor[open],[data-farm-pending]'))return;");
ui=once(ui,"if(dialog.open&&!(tab===12&&!command","if(dialog.open&&(command||!body.querySelector('[data-farm-pending]'))&&!(tab===12&&!command");
function rotate(text,name){
 const token=text.match(new RegExp(name.replace('.','\\.')+'\\?v=[a-zA-Z0-9_.-]+'))?.[0];
 return once(text,token,token+'-sync-'+sha(ui).slice(0,10));
}
let result=source;
const offsets=[];
for(const [key,value] of [['/city2d-society.js',ui],['/city2d.js',rotate(unzip('/city2d.js'),'city2d-society.js')],['/open-world.html',rotate(unzip('/open-world.html'),'city2d.js')]]){
 const before=pack.get(key),after=gzipSync(value,{level:9}).toString('base64');
 offsets.push([source.indexOf(before),before.length,after]);
 result=once(result,before,after);
}
const updated=assets(result);
if(updated.size!==pack.size||[...pack].filter(([k,v])=>updated.get(k)!==v).length!==3)throw Error('drift');
writeFileSync(out,result,{flag:'wx'});
if(process.env.FARM_ASSET_DELTA)writeFileSync(process.env.FARM_ASSET_DELTA,JSON.stringify(offsets.sort((a,b)=>b[0]-a[0])),{flag:'wx'});
console.log(JSON.stringify({before:expected,after:sha(result),changed:3,unchanged:pack.size-3}));
