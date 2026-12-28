// Rebuild the farm trade module, panel and its two versioned importers on the verified active Worker.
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
const strip=p=>readFileSync(p,'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'');
const common=strip('site/city2d-farm-crops.js');
const panel=strip('site/city2d-farm-panel.js');
const server=strip('development/society/world63-farm-trade.mjs');
const pilot=source.match(/const expected=("[0-9a-f]{64}");/)?.[1];
if(!pilot)throw Error('pilot missing');
const old=source.match(/const _farm63=\(\(\)=>\{\n([\s\S]*?)\nreturn \{farmAction,farmTrade,farmAllowed\}/)?.[1];
const next=common+'\n'+once(server,'env.XILE_FARM_PILOT_SHA256',pilot);
const soc=unzip('/city2d-society.js');
const previous=soc.match(/const _farm63panel=\(\(towns,address\)=>\{\n([\s\S]*?)\nreturn farmPanel\}/)?.[1];
if(!old||!previous||old.includes('farmSeedSource')||!old.includes(pilot))throw Error('unexpected farm version');
const ui=once(soc,previous,common+'\n'+panel);
function rotate(text,name){
 const token=text.match(new RegExp(name.replace('.','\\.')+'\\?v=[a-zA-Z0-9_.-]+'))?.[0];
 return once(text,token,token+'-stock-'+sha(ui).slice(0,10));
}
let result=once(source,old,next);
const offsets=[[source.indexOf(old),old.length,next]];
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
