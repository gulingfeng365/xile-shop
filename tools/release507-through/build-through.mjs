// #507-C: existing ten-station timed G901/G902, no new physical tracks,
// existing ordinary rail continues. The XL32_RAIL binding remains explicit;
// this generator neither deploys nor enables it.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
const [mainPath,outPath,baseDir,sourceRoot,expected,extractDir]=process.argv.slice(2);
if(!extractDir)throw Error('usage INPUT OUTPUT R507_SITE_BASE SOURCE_ROOT EXACT_HASH EXTRACT');
const sha=s=>createHash('sha256').update(s).digest('hex');
const oldMain=readFileSync(mainPath,'utf8');if(sha(oldMain)!==expected)throw Error('wrong preimage');
let m=oldMain;
const ident='_xl32Express507';
if(m.includes(ident)||!m.includes('_xl32RailTiming507.serviceRate'))throw Error('requires previously validated rail timing');
const src=p=>readFileSync(resolve(sourceRoot,p),'utf8');
const strip=s=>s.replace(/^import .*$/gm,'').replace(/^export /gm,'');
const shared=['site/city2d-rail-spines.js','site/city2d-rail-express.js','site/city2d-rail-timetable.js','development/society/xl32-express.mjs','development/society/xl32-rail-pilot-scope.mjs'].map(p=>strip(src(p))).join('\n');
const helper='const '+ident+'=(()=>{const worldSecondsToMotion=s=>Math.ceil(s*1000/_xl32RailTiming507.serviceRate),connections=a2,terminalFor=(city,mode)=>U2.find(q=>q.city===city&&q.mode===mode),railwayPassage=Z8,railMotionProtocol=R3;\n'+shared+'\nreturn {expressBoarding,requestExpressStop,expressJourney,expressDeparture,railPilotScope,railPilotAllows,railPilotReadAllows};})();';
const anchors=[
 ['function ga(e,t){',helper+'function ga(e,t){'],
 ['A={line:r,from:o,to:i,arrivedAt:n.motionProtocol?t:s}','A={line:r,from:o,to:i,...n.express?{express:n.express}:{},arrivedAt:n.motionProtocol?t:s}'],
 ['[-10,"\\u968F\\u8EAB\\u70DF\\u8349 +5"];if(n.op==="board"){',
  '[-10,"\\u968F\\u8EAB\\u70DF\\u8349 +5"];if(n.op==="requestStop")return '+ident+'.requestExpressStop(t,n,i,r);const _expressThrough=(n.op==="onward"||n.op==="board"&&n.service!=null)?'+ident+'.expressBoarding(t,n,i,r):null;if(_expressThrough?.command){ga(t,e.now);n=_expressThrough.command;}if(n.op==="board"){'],
 ['f&&c.mode==="\\u9AD8\\u94C1"){let b=l7.find','f&&c.mode==="\\u9AD8\\u94C1"&&!_expressThrough?.command){let b=l7.find'],
 ['return t.railJourney={line:c.name,route:u,departedAt:e.now,timing:"distance-v2"','t.railJourney={line:c.name,route:u,departedAt:e.now,timing:"distance-v2"'],
 ['?{cabinLuggage:{carrying:!0,stowed:!1}}:{}},[0,t.railJourney.scene]}function a(c){return c.cabinLuggage',
  '?{cabinLuggage:{carrying:!0,stowed:!1}}:{}};if(_expressThrough){const arrival=_expressThrough.depart+c.seconds*1000;Object.assign(t.railJourney,{express:_expressThrough.express,departMotion:_expressThrough.depart,arriveMotion:arrival,until:e.now+Math.ceil(Math.max(0,arrival-i.motionMs)*i.rate)});}return [0,t.railJourney.scene]}function a(c){return c.cabinLuggage'],
 ['if(n?.type==="farmTrial"&&!a)throw new d0(','if(n?.type==="railLife"&&n.op==="board"&&n.service!=null&&!_xl32Express507.railPilotScope(e))throw new d0("贯通车未开放");if(n?.type==="farmTrial"&&!a)throw new d0('],
 ['G=pt(h,t,n,(K,Y0,n1)=>','G=pt(h,t,n.type==="railLife"&&n.op==="board"&&n.service!=null?(_xl32Express507.railPilotAllows(e,t,h.people[t])?{...n,useTimetable:true}:(()=>{throw new d0("贯通车未向当前角色开放")})()):n,(K,Y0,n1)=>'],
 ['let T=k7(h,t,r);','let T=k7(h,t,r);if(_xl32Express507.railPilotAllows(e,t,h.people[t])){T.xl32Express=true;T.xl32Timetable=true;}'],
 ['if(s&&r.method==="GET")return n.fetch(r,o);','if(s&&r.method==="GET"){const res=await n.fetch(r,o);if(!_xl32Express507.railPilotScope(o)||res.status!==200||!res.headers.get("content-type")?.includes("application/json"))return res;const actor=await A2(r,o);if(typeof actor!=="string"||actor!==_xl32Express507.railPilotScope(o).uid)return res;const data=await res.clone().json();if(!await _xl32Express507.railPilotReadAllows(o,actor,data))return res;const headers=new Headers(res.headers);headers.delete("content-length");return Response.json({...data,xl32Express:true,xl32Timetable:true},{status:res.status,headers});}'],
 ['WORLD63_DUAL_PHASE:o.WORLD63_DUAL_PHASE,WORLD63_VEHICLE_INSTANCE:','WORLD63_DUAL_PHASE:o.WORLD63_DUAL_PHASE,XL32_RAIL:o.XL32_RAIL,XL32_RAIL_PILOT_SCOPE:o.XL32_RAIL_PILOT_SCOPE,WORLD63_VEHICLE_INSTANCE:']
];
const edits=[],delta=anchors.map(([old,next])=>({offset:oldMain.indexOf(old),old,next}));
for(const [a,b] of anchors){if(m.split(a).length!==2)throw Error('anchor '+a);edits.push([m.indexOf(a),a,b]);m=m.replace(a,()=>b)}
let rec=m;for(const [pos,a,b] of edits.slice().reverse())rec=rec.slice(0,pos)+a+rec.slice(pos+b.length);
if(rec!==oldMain)throw Error('server inverse');
const server=m,assets=new Map([...m.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const texts=new Map([...assets].filter(([k])=>/\.(?:js|mjs|html)$/.test(k)).map(([k,b])=>[k,gunzipSync(Buffer.from(b,'base64')).toString('utf8')]));
const originalTexts=new Map(texts),url=/(city2d(?:-[a-z0-9]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,norm=s=>s.replace(url,'$1');
const transit='/city2d-transit.js',map='/city2d.js';
if(norm(texts.get(transit))!==norm(readFileSync(resolve(baseDir,transit.slice(1)),'utf8')))throw Error('transit semantic drift');
let next=src('site/city2d-transit.js'),previous=texts.get(transit);
for(const match of previous.matchAll(url)){const [withVersion,dep]=match;
 const re=new RegExp('(?<![\\w-])'+dep.replace(/[.]/g,'\\.')+'(?:\\?v=[\\w.-]+)?(?=["\\\'])','g');
 next=next.replace(re,()=>withVersion);
}
if(/\?v=[^"'\s]+\?v=/.test(next))throw Error('duplicate import query');
texts.set(transit,next);
const mapBefore=texts.get(map),mapAnchor=' railLife:async a=>{';
if(mapBefore.split(mapAnchor).length!==2)throw Error('map rail callback drift');
texts.set(map,mapBefore.replace(mapAnchor,' expressEnabled:()=>society?.tradeSnapshot()?.xl32Express===true,\n expressScheduled:()=>society?.tradeSnapshot()?.xl32Timetable===true,\n'+mapAnchor));
const newNames=['city2d-rail-spines.js','city2d-rail-express.js','city2d-rail-timetable.js','city2d-rail-express-panel.js'].map(n=>'/'+n);
for(const key of newNames){if(assets.has(key))throw Error('asset exists');texts.set(key,src('site'+key))}
const targets=[transit,map,...newNames],touched=new Set(targets);
const pattern=key=>new RegExp('(?<![\\w-])'+key.slice(1).replace(/[.]/g,'\\.')+'(?:\\?v=[\\w.-]+)?(?=["\\\'])','g');
for(;;){let grew=false;for(const [k,s] of texts)if(!touched.has(k)&&[...touched].some(dep=>pattern(dep).test(s))){touched.add(k);grew=true}if(!grew)break}
const suffix='-xl32through507-'+sha(targets.map(n=>texts.get(n)).join('')).slice(0,12);
for(const k of touched){let s=texts.get(k);for(const d of touched)s=s.replace(pattern(d),x=>x.includes('?v=')?x+suffix:x+'?v=xl32through507'+suffix);texts.set(k,s)}
let out=server,changed=[];
for(const k of touched){
 if(newNames.includes(k))continue;
 const after=texts.get(k),before=originalTexts.get(k),old=assets.get(k);
 if(after===before)continue;
 const payload=gzipSync(after,{level:9}).toString('base64'),a=JSON.stringify(k)+':'+JSON.stringify(old),b=JSON.stringify(k)+':'+JSON.stringify(payload);
 if(out.split(a).length!==2)throw Error('asset anchor');delta.push({offset:oldMain.indexOf(a),old:a,next:b});out=out.replace(a,()=>b);changed.push({name:k,old:sha(before),new:sha(after)});
}
const newPacked=newNames.map(k=>JSON.stringify(k)+':'+JSON.stringify(gzipSync(texts.get(k),{level:9}).toString('base64'))+',').join('');
const newAnchor=JSON.stringify('/city2d-rail-time.js')+':';
if(out.split(newAnchor).length!==2)throw Error('new asset anchor');
delta.push({offset:oldMain.indexOf(newAnchor),old:newAnchor,next:newPacked+newAnchor});out=out.replace(newAnchor,()=>newPacked+newAnchor);
const packed=new Map([...out.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
if(packed.size!==assets.size+newNames.length)throw Error('asset count');
let restored=out.replace(newPacked,'');
for(const {name:k} of changed){restored=restored.replace(JSON.stringify(k)+':'+JSON.stringify(packed.get(k)),()=>JSON.stringify(k)+':'+JSON.stringify(assets.get(k)))}
if(restored!==server)throw Error('unintended server bytes');
if(changed.filter(x=>!targets.includes(x.name)).some(({name:k})=>norm(texts.get(k))!==norm(originalTexts.get(k))))throw Error('noncache drift');
let proof=oldMain;
for(const {offset,old,next} of delta.sort((a,b)=>b.offset-a.offset)){
 if(offset<0||proof.slice(offset,offset+old.length)!==old)throw Error('delta preimage');
 proof=proof.slice(0,offset)+next+proof.slice(offset+old.length);
}
if(proof!==out)throw Error('delta mismatch');
writeFileSync(outPath,out,{flag:'wx'});
if(process.env.XL32_DELTA_FILE)writeFileSync(process.env.XL32_DELTA_FILE,JSON.stringify({source:expected,target:sha(out),delta}),{flag:'wx'});mkdirSync(extractDir,{recursive:true});
for(const [k,b] of packed)writeFileSync(resolve(extractDir,k.slice(1)),gunzipSync(Buffer.from(b,'base64')));
console.log(JSON.stringify({source:expected,target:sha(out),serverEdits:edits.length,added:newNames,staticChanged:changed,staticUnchanged:assets.size-changed.length,suffix},null,2));
