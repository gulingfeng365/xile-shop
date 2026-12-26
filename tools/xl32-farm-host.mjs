// Apply to one verified, unpacked Worker main module only. No bindings or uploads.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [path,out,expected]=process.argv.slice(2);
const sha=s=>createHash('sha256').update(s).digest('hex');
const input=readFileSync(path,'utf8');
if(!expected||sha(input)!==expected||input.includes('_farm63'))throw Error('recheck live baseline');
const local=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const strip=s=>s.replace(/^import .*$/gm,'').replace(/^export /gm,'');
const common=strip(local('site/city2d-farm-crops.js'));
const server=strip(local('development/society/world63-farm-trade.mjs'));
const ui=strip(local('site/city2d-farm-panel.js'));
const once=(s,from,to)=>{
 if(!from||s.split(from).length!==2)throw Error('nonunique anchor '+from.slice(0,65));
 return s.replace(from,()=>to);
};
let m='const _farm63=(()=>{\n'+common+'\n'+server+'\nreturn {farmAction,farmTrade}})();\n'+input;
const edit=(before,after)=>{m=once(m,before,after)};
const start='if(e[u2]&&n?.type==="homeMarket")';
edit(start,`const farmScope=t&&e[u2]&&e.XILE_FARM_PILOT_UID===t?await H3(A,t,f.state.people[t]):null;
if(_farm63.farmAction(n)&&(!farmScope||farmScope!==n.scope))throw new d0("请核对农场权限与当前角色");
`+start);
edit('case"produce":[b,w]=vs(e,c,n,o,Y);','case"produce":[b,w]=_farm63.farmAction(n)?_farm63.farmTrade(e,c,n,o,Y):vs(e,c,n,o,Y);');
edit('let T=k7(h,t,r);','let T=k7(h,t,r);if(farmScope)T.farmAccess={scope:farmScope};');
edit('...p?{officialFarm:p}:{}','...p?{officialFarm:p}:{},...b&&e.XILE_FARM_PILOT_UID===t?{farmAccess:{scope:b}}:{}');
edit('[u2]:!0}))','XILE_FARM_PILOT_UID:o.XILE_FARM_PILOT_UID,[u2]:!0}))');
const assets=s=>new Map([...s.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const packed=assets(input),read=k=>gunzipSync(Buffer.from(packed.get(k),'base64')).toString();
const soc=read('/city2d-society.js'),city=read('/city2d.js'),html=read('/open-world.html');
const jobs=soc.match(/from ['"](\.\/city2d-jobs\.js[^'"]*)['"]/);
if(!jobs)throw Error('missing city directory');
const panel='import {towns as _farmTowns,address as _farmAddress} from '+JSON.stringify(jobs[1])+';\nconst _farm63panel=((towns,address)=>{\n'+common+'\n'+ui+'\nreturn farmPanel})(_farmTowns,_farmAddress);\n';
const anchor='   marketCard({city,data,';
const updated=panel+once(soc,anchor,'   _farm63panel({city,data,scope:visualReturnScope,button,card,el,dialog,travel,counter,refresh:()=>sync()});\n'+anchor);
function rotate(source,name){
 const token=source.match(new RegExp(name.replace('.','\\.')+'\\?v=[a-zA-Z0-9_.-]+'))?.[0];
 return once(source,token,token+'-farm-'+sha(updated).slice(0,10));
}
for(const [name,s] of [['/city2d-society.js',updated],['/city2d.js',rotate(city,'city2d-society.js')],['/open-world.html',rotate(html,'city2d.js')]]){
 edit(packed.get(name),gzipSync(s,{level:9}).toString('base64'));
}
const after=assets(m),changed=[...packed].filter(([k,v])=>v!==after.get(k)).map(([k])=>k);
if(changed.length!==3||packed.size!==after.size)throw Error('asset drift');
writeFileSync(out,m,{flag:'wx'});
console.log(JSON.stringify({baseline:sha(input),candidate:sha(m),changed,unchanged:after.size-3}));
