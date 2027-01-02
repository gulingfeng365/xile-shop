// Static exact packed source + original signed geometry audit; no game runtime or browser.
// The native retained geometry compiler is the existing signed-map source approach, not a playable simulation.
import fs from 'node:fs';import z from 'node:zlib';import vm from 'node:vm';import crypto from 'node:crypto';
const [entryPath,workerPath,signedRoot]=process.argv.slice(2);
if(!entryPath||!workerPath||!signedRoot)throw Error('usage: node --experimental-vm-modules audit... ENTRY WORKER SIGNED_ROOT');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const exact=(path,pin)=>{const raw=fs.readFileSync(path);if(sha(raw)!==pin)throw Error('original source pin mismatch '+path);return raw};
const worker=exact(workerPath,'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'),entry=exact(entryPath,'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d');
const packed=new Map();
for(const raw of [worker,entry])for(const m of raw.toString('utf8').matchAll(/"\/([^"]+\.(?:js|mjs))":"([A-Za-z0-9+/=]+)"/g))packed.set(m[1],z.gunzipSync(Buffer.from(m[2],'base64')).toString());
const context=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},performance,console,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,structuredClone,atob,btoa,setTimeout,clearTimeout});
const mods=new Map();
function get(name){let m=mods.get(name);if(m)return m;const src=packed.get(name);if(!src)throw Error('missing '+name);m=new vm.SourceTextModule(src,{context,identifier:name});mods.set(name,m);return m}
async function imp(name){let m=get(name);if(m.status==='unlinked')await m.link((s,p)=>get(s.split('?')[0].replace(/^\.\//,'')));if(m.status==='linked')await m.evaluate();return m.namespace}
const manifest=JSON.parse(exact(signedRoot+'/manifest.json','306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'));
const directory=JSON.parse(exact(signedRoot+'/directory.json','a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117'));
const d=JSON.parse(exact(signedRoot+'/districts/YD-XL-XLC-YX.json','6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'));
if(manifest.revision!=='xl-map-02-05f56dbbb7a3b6f9ac5af2f9'||manifest.districts.find(x=>x.id===d.district)?.digest!=='6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7')throw Error('wrong manifest district');
const rows=[];for(const p of d.places)for(const b of p.blocks)if(b[0]<9416&&b[0]+b[2]>9397&&b[1]<11570&&b[1]+b[3]>11550)rows.push({place:{id:p.id,name:p.name},record:b});
const data={...d,rows,legacyIds:directory.flatMap(x=>x.doors)};
if(rows.length!==28)throw Error('wrong original local coverage');

const [{readBlock},{streetGround},{nativeProjection},{region,simulate},{expand},{streetTop,streetRow,streetInset},{streetX,streetY,contains,overlaps}]=await (async()=>{let out=[];for(const n of ['city2d-rebuild-district.js','city2d-rebuild-ground.js','city2d-rebuild-native.js','city2d-region.js','city2d-roam.js','city2d-grid.js','city2d-rebuild-block.js'])out.push(await imp(n));return out})();
const blocks=data.rows.map(r=>readBlock(data,r.place,r.record));
const view={district:data.district,at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,around:([x,y,w,h])=>blocks.filter(b=>overlaps(b.envelope,[x,y,w,h],.0001)),footways:data.footways,metro:data.metro};
const old=new Set(data.legacyIds),raw=nativeProjection({isLegacy:id=>old.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const cache=new Map(),native={at(x,y){const k=Math.floor(x/840)+','+streetRow(y);if(!cache.has(k))cache.set(k,raw.at(x,y));return cache.get(k)}};
const g=streetGround(view,native);let output=[];
for(let i=9403;i<=9410;i++)for(let j=11555;j<=11564;j++){
 const info=g.lookup(i,j),s=[g.segment(i,j,0),g.segment(i,j,1),g.segment(i-1,j,0),g.segment(i,j-1,1)];
 const near=[...new Set(s.filter(Boolean).map(e=>e.id))];
 let trans=info.changed?g.walkwayTransitions(i,j):[];
 output.push({i,j,changed:info.changed,retained:info.tile?{fourLane:!!info.tile.fourLane,rural:!!info.tile.rural,nativeArea:info.tile.area,streetSection:typeof info.tile.streetSection}:null,arms:near.length,bridges:s.filter(x=>x?.bridge).length,transitions:trans.map(t=>({axis:t.axis,half:t.half,first:t.points[0],last:t.points.at(-1)}))})
}
const record=(i,j)=>({tile:g.lookup(i,j).bounds,record:g.walkwayTransitions(i,j).map(q=>({...q,clear:q.points.every((p,i)=>!i||g.clear(q.points[i-1],p,q.half))}))});
const counts=output.reduce((o,x)=>(o[x.arms]=(o[x.arms]||0)+1,o),{}),transitionCount=output.reduce((n,x)=>n+x.transitions.length,0);
const actual=[record(9406,11561),record(9405,11560)];
if(JSON.stringify(counts)!=='{"0":12,"2":10,"3":13,"4":45}'||transitionCount!==46||actual.some(q=>q.record.length!==2||q.record.some(p=>!p.clear||p.half!==12||p.points.length!==7)))throw Error('real locality proof differs');
const nativeTile=g.lookup(9406,11562);
if(nativeTile.tile.streetSection(1,0).half!==72||actual[0].record.some(q=>q.points.at(-1)[1]!==nativeTile.bounds[1]))throw Error('native seam changed');
console.log(JSON.stringify({sourceOnly:true,officialAcceptance:false,rows:rows.length,sourceModules:mods.size,counts,transitionCount,actual,nativeHalf:nativeTile.tile.streetSection(1,0).half,sourcePins:Object.fromEntries(['city2d-rebuild-district.js','city2d-rebuild-ground.js','city2d-rebuild-native.js','city2d-region.js','city2d-roam.js','city2d-grid.js','city2d-rebuild-block.js','city2d-streets.js','city2d-rebuild-streets.js','city2d-rebuild-exterior.js'].map(n=>[n,sha(packed.get(n))]))},null,2));
