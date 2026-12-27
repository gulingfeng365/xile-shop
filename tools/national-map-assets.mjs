// Build-time, offline composition for the world63OwnerEntry gzip asset map.
// No deployer, authentication settings, bindings or live Worker calls here.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';

const scene='/city2d.js',page='/open-world.html',panel='/city2d-urban-apartment-panel.js';
const catalogue='/city2d-urban-apartment-catalogue.js',prices='/city2d-area-prices.js';
const source=p=>readFileSync(new URL('../site'+p,import.meta.url),'utf8');
const digest=x=>createHash('sha256').update(x).digest('hex');
const unpack=x=>gunzipSync(Buffer.from(x,'base64'),{maxOutputLength:16000000}).toString('utf8');
const pack=x=>gzipSync(x,{level:9}).toString('base64');
// Only the earlier source and the reviewed packaged versions can be retired.
const previous={
 [panel]:new Set(['d7b6beccc8748447542bb373ace6f84e1f0da008695eef7fafa851bf94d4d7ba',
  'bd168c243e1ceb8c6168c817bc5cf35d503894d3baf2a9b81d2ba180bea2ccc0']),
 [catalogue]:new Set(['bb1dea309e9ddd58a4eb9454dd93538973ad04a1ef58c907ca46b88d848b0de0',
  '3c7fec04c044f960ed75809c790c47d95f7557826fcaece96ade3789d1eaf257'])
};
function finder(script){
 const anchor=" $('tripIntro').before(controls);\n",tail=" $('vehicle').hidden=true;";
 const at=script.indexOf(anchor);
 assert.ok(at!==-1&&script.lastIndexOf(anchor)===at,'Missing or repeated finder');
 const start=at+anchor.length,end=script.indexOf(tail,start);
 assert.ok(end>start&&end-start<16000,'Finder boundary changed');
 return {before:script.slice(0,start),block:script.slice(start,end),after:script.slice(end)};
}
function updatePage(html,script){
 assert.ok(html.includes('data-world63-owner-play'),'Expected a 63-city player page');
 const token=/(\/world63-assets\/city2d\.js\?v=[A-Za-z0-9_.-]+?)(?:-life-[a-f0-9]{12})?(?=")/g;
 assert.equal(html.match(token)?.length,1,'Map loader changed');
 return html.replace(token,(_,v)=>v+'-life-'+digest(script).slice(0,12));
}
const gameFile=/\.(?:m?js|css|html)$/;
const privateAsset=/(?:^|\/)(?:_?labs?|national-life)(?:[./-]|$)/i;
export function nationalMapAssets(base){
 assert.ok(base&&typeof base==='object'&&!Array.isArray(base));
 for(const k of Object.keys(base)){
   assert.ok(!privateAsset.test(k),'Private tool in game registry');
 }
 const files={...base},current=source(scene),target=finder(current).block;
 assert.equal(updatePage(source(page),current),source(page),'Refresh the source HTML digest');
 assert.ok(target.includes("areaDetails.id='localLivingCosts'")&&target.includes('city2d-urban-apartment-panel.js?v='));
 assert.ok(source(panel).includes('city2d-area-prices.js?v='));
 const script=unpack(files[scene]),html=unpack(files[page]),{before,block,after}=finder(script);
 const first=block!==target;
 if(first)assert.equal(digest(block),'10556e62b8d9553d0e70fe6e6055078f61aa428875ef2cc4161455bfc594831e',
  'Another release changed the housing finder');
 const next=before+target+after;
 const targetFiles={[scene]:next,[page]:updatePage(html,next),[panel]:source(panel),[prices]:source(prices)};
 const changed=[];
 for(const [k,value] of Object.entries(targetFiles)){
   const present=Object.hasOwn(files,k),prior=present?unpack(files[k]):null;
   if(value===prior)continue;
   if(k===panel)assert.ok(previous[k].has(digest(prior??'')),'Panel changed');
   if(k===prices)assert.ok(!present,'Price module collision');
   files[k]=pack(value);
   changed.push(k);
 }
 if(Object.hasOwn(files,catalogue)){
   assert.ok(previous[catalogue].has(digest(unpack(files[catalogue]))),'Catalogue changed');
   delete files[catalogue];
   changed.push(catalogue);
 }
 for(const [k,x] of Object.entries(files)){
   if(!gameFile.test(k))continue;
   const s=unpack(x);
   assert.ok(!s.includes(catalogue.slice(1))&&!s.includes('mountUrbanApartmentCataloguePanel')&&
    !/(?:_labs\/|national-life)/i.test(s),'Retired or private import in '+k);
 }
 return {files,changed};
}

// Operate on an existing, locally supplied Worker file only. Do not bundle a
// second registry. One old key slot becomes the price module. All other
// entries and all code outside the four slots must be byte-identical.
export function composeNationalMapWorker(worker){
 // Inspect nested asset paths and extensionless lab aliases too. Otherwise
 // a private slot could bypass the checks applied to a raw registry.
 const slots=/"(\/[a-zA-Z0-9_./-]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g;
 function parse(s){
   const files=Object.create(null);
   for(const [,p,b] of s.matchAll(slots)){
     assert.ok(!privateAsset.test(p),'Private tool in game registry');
     if(!gameFile.test(p))continue;
     assert.ok(!Object.hasOwn(files,p),'Duplicate asset '+p);
     files[p]=b;
   }
   return files;
 }
 const base=parse(worker);
 assert.ok(base[catalogue]&&!base[prices],'Expected the former player catalogue');
 const {files,changed}=nationalMapAssets(base);
 assert.deepEqual(changed,[scene,page,panel,prices,catalogue]);
 const reverse=new Map();
 const candidate=worker.replace(slots,(raw,p)=>{
   if(!changed.includes(p))return raw;
   const name=p===catalogue?prices:p;
   const token=JSON.stringify(name)+':'+JSON.stringify(files[name]);
   reverse.set(token,raw);
   return token;
 });
 assert.equal(reverse.size,4);
 const actual=parse(candidate);
 assert.equal(Object.keys(actual).length,Object.keys(base).length);
 for(const key of Object.keys(files))assert.ok(files[key]===actual[key],'Unintended asset change '+key);
 const restored=candidate.replace(slots,raw=>reverse.get(raw)??raw);
 assert.ok(restored===worker,'Rollback did not match original');
 return {candidate,report:{baseline:digest(worker),candidate:digest(candidate),rollback:digest(restored),
   assets:Object.keys(files).length,unchanged:Object.keys(files).length-4,changed,
   hashes:Object.fromEntries([scene,page,panel,prices].map(k=>[k,digest(unpack(files[k]))]))}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.equal(process.argv.length,3,'Provide a saved 63-city Worker file for an offline composition check');
 console.log(JSON.stringify(composeNationalMapWorker(readFileSync(process.argv[2],'utf8')).report,null,2));
}
