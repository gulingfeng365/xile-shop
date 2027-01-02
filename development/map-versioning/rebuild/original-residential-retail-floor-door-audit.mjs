// Actual original R1260 floor/door static geometry evidence only. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function openOriginalFloorDoorAudit({mapRoot,entry,nativeDir}){
 assert.equal(typeof entry,'string');assert.equal(sha(entry),actualEntryPin);for(const [file,digest] of Object.entries(actualNativePins))assert.equal(sha(fs.readFileSync(resolve(nativeDir,file))),digest,'actual R1260 native '+file);
 const names=Object.keys(actualFloorPins),raw=Object.fromEntries(names.map(n=>{
  if(n==='city2d-grid.js'||n==='city2d-nation-data.js')return [n,fs.readFileSync(resolve(nativeDir,n),'utf8')];
  const p=JSON.stringify('/'+n)+':"',a=entry.indexOf(p);assert.ok(a>=0&&entry.indexOf(p,a+1)===-1);const z=a+p.length,e=entry.indexOf('"',z);
  return [n,gunzipSync(Buffer.from(entry.slice(z,e),'base64')).toString('utf8')];
 }));
 for(const n of names)assert.equal(sha(raw[n]),actualFloorPins[n],n);
 // readBlock is pure original signed source. Native district and block
 // layout exact complete code equivalent after removing cache query suffix.
 const norm=s=>s.replace(/\?v=[^'"]+(?=['"])/g,'');
 for(const n of ['city2d-rebuild-district.js','city2d-rebuild-block.js','city2d-grid.js','city2d-nation-data.js']){
  const older=fs.readFileSync(new URL('../../../site/'+n,import.meta.url),'utf8'),actual=fs.readFileSync(resolve(nativeDir,n),'utf8');assert.equal(norm(older),norm(actual),'original geometry source mismatch '+n);
 }
 const u=new Map(),toURI=n=>{if(u.has(n))return u.get(n);let src=raw[n];assert.ok(src,'missing static dependency '+n);
  // Only native pure floor layout, collision mesh and route functions are
  // loaded; not input or creation of a visit, pose, actor, network or game.
  if(n==='city2d-rebuild-floor.js'){const e=src.indexOf('// Stop just before first contact.');assert.ok(e>0);src=src.slice(0,e)+'\nexport {floor,planRoute};\n';}
  src=src.replace(/from '\.\/([^?'\n]+)(?:\?[^']+)?'/g,(m,k)=>"from '"+toURI(k)+"'");const uri='data:text/javascript;base64,'+Buffer.from(src).toString('base64');u.set(n,uri);return uri;};
 const {floor,planRoute}=await import(toURI('city2d-rebuild-floor.js')), {housingFloor}=await import(toURI('city2d-rebuild-housing.js')), {serviceFloor}=await import(toURI('city2d-rebuild-services.js')), {floorClear,clip}=await import(toURI('city2d-rebuild-physics.js')), {fromFloor,toFloor}=await import(toURI('city2d-rebuild-block.js'));
 const {streetGround}=await import(pathToFileURL(resolve(nativeDir,'city2d-rebuild-ground.js')).href);
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot);
 function signedDesigns(){
const specs=new Map();
for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map();for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;counts.set(i,(counts.get(i)??0)+1);}
 for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),x=specs.get(k)??{spec,n:0,districts:0};x.n+=n;x.districts++;specs.set(k,x);}}

return specs;
 }
 function inspectDesigns(){const specs=signedDesigns();
const seen=new Map(),report=[],problems=[];
const sum=(a,b,w=1)=>{for(const [k,v] of Object.entries(b))a[k]=(a[k]??0)+v*w;};
function physical(spec,state,anchor,targets){
 const shape={frontage:spec.frontage,depth:spec.depth,anchor,walls:state.plan.walls,fixtures:state.plan.fixtures.map(f=>f.rect),targets};
 const k=sha(JSON.stringify(shape));if(seen.has(k))return seen.get(k);
 const a=!!anchor&&floorClear(spec,state.plan,anchor),q={checks:{targets:targets.length,anchorFail:a?0:1,blocked:0,disconnected:0,pass:0},failures:[]};
 for(const t of targets){const p=t.point,clear=!!p&&floorClear(spec,state.plan,p);if(!clear){q.checks.blocked++;q.failures.push({kind:t.kind,key:t.key,point:p,reason:'target-blocked'});continue;}
  let f=null,r=null;if(a){f=planRoute(spec,state,anchor,p);r=planRoute(spec,state,p,anchor);}
  if(!f||!r){q.checks.disconnected++;q.failures.push({kind:t.kind,key:t.key,point:p,reason:a?'native-route':'anchor-blocked'});}
  else q.checks.pass++;
 }seen.set(k,q);return q;
}
function check(spec,state,anchor,targets,row,level,scope){const q=physical(spec,state,anchor,targets);sum(row,q.checks);if(q.failures.length&&problems.length<100)problems.push({type:spec.type,specDigest:sha(JSON.stringify(spec)),level,scope,frontage:spec.frontage,depth:spec.depth,beds:spec.bedsPerUnit,grade:spec.grade,levels:spec.levels,perFloor:spec.perFloor,anchor,failures:q.failures.slice(0,8)});}
for(const [k,x] of specs){const spec=x.spec;if(spec.kind!=='housing'&&!['shop','supermarket','multi-tenant-shopping-centre'].includes(spec.type))continue;
 const r={specDigest:sha(k),type:spec.type,kind:spec.kind,buildings:x.n,levels:spec.levels,unitSlots:0,public:{},private:{},service:{},floorError:0,vertical:{pairs:0,missing:0,reached:0}};
 let previous=null;
 for(let level=1;level<=spec.levels;level++){
  try{
   const detached=spec.kind==='housing'&&spec.type==='detached';
   const original=spec.kind==='housing'?housingFloor(spec,level):serviceFloor(spec,level);
   const auth=detached?[spec.unnumbered?'home':'101']:[];
   const st=floor(spec,level,auth),anchor=level===1?st.plan.entry:st.plan.core;
   const stairs=st.stops.filter(t=>t.kind==='stairs'),keys=stairs.map(t=>t.key);
   if(previous){for(const key of previous){r.vertical.pairs++;if(!keys.includes(key))r.vertical.missing++;else r.vertical.reached++;}for(const key of keys){r.vertical.pairs++;if(!previous.includes(key))r.vertical.missing++;else r.vertical.reached++;}}
   previous=keys;
   const stopp=st.stops.filter(t=>['exit','stairs','unit','room'].includes(t.kind)).map(t=>({kind:t.kind,key:t.key??t.unit??t.room??t.label,point:t.point}));
   if(spec.kind==='service')check(spec,st,anchor,stopp,r.service,level,'physical-source-no-permission');
   else if(detached){
    const targets=[...stopp,...st.plan.rooms.map(t=>({kind:'room-target',key:t.id,point:t.point}))];
    r.unitSlots+=original.units.length;check(spec,st,anchor,targets,r.private,level,auth[0]);
   }else{
    check(spec,st,anchor,stopp,r.public,level,'all-private-hidden');
    for(const unit of original.units){
     r.unitSlots++;const key=unit.room??unit.unit??'home',own=floor(spec,level,[key]);
     assert.ok(own.plan.units.length===1,'scope unit count');
     const targets=[...own.stops.filter(t=>t.kind==='unit'&&!t.locked&&t.unit===key).map(t=>({kind:'authorized-door',key,point:t.point})),{kind:'unit-entry',key,point:unit.entry},...own.plan.rooms.filter(t=>t.unit===key).map(t=>({kind:'room-target',key:t.id,point:t.point}))];
     check(spec,own,level===1?own.plan.entry:own.plan.core,targets,r.private,level,key);
    }
   }
  }catch(e){r.floorError++;if(problems.length<100)problems.push({specDigest:r.specDigest,type:spec.type,level,error:e.message});}
 }
 report.push(r);
}

 return {report,problems,cachedExactDesignShapeCount:seen.size,actualTitle:null,actualSiteEntry:null,formalWriteAuthorized:false,mayActivate:false};
 }
const cache=new Map(),same=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-7);
const blank=()=>({buildings:0,framePass:0,aperturePass:0,streetBothPass:0,failedFrame:0,failedAperture:0,failedStreet:0});
function profile(spec){
 const k=JSON.stringify(spec);if(cache.has(k))return cache.get(k);
 const detached=spec.kind==='housing'&&spec.type==='detached',scope=detached?[spec.unnumbered?'home':'101']:[];
 let r={entry:null,threshold:[spec.frontage/2,spec.depth],outside:[spec.frontage/2,spec.depth+24],aperture:false,scope:{publicLocked:0,publicHiddenEntryBlocked:0,privateOneVisible:0,privateOtherEntryBlocked:0,scopeErrors:0}};
 try{const st=floor(spec,1,scope);r.entry=st.plan.entry;
  r.aperture=!!r.entry&&floorClear(spec,st.plan,r.entry)&&same([r.entry[0]],[r.threshold[0]])&&!st.solids.some(w=>clip(w,r.outside,r.entry,8));
  if(spec.kind==='housing'&&!detached){for(let level=1;level<=spec.levels;level++){
    const original=housingFloor(spec,level),pub=floor(spec,level,[]);r.scope.publicLocked+=pub.plan.locked?.length??0;
    if(pub.plan.units.length!==0||pub.plan.rooms.some(x=>Object.hasOwn(x,'unit'))||pub.plan.fixtures.some(x=>Object.hasOwn(x,'unit'))||(pub.plan.locked?.length??0)!==original.units.length)r.scope.scopeErrors++;
    for(const unit of original.units){
     if(!floorClear(spec,pub.plan,unit.entry))r.scope.publicHiddenEntryBlocked++;else r.scope.scopeErrors++;
     const key=unit.room??unit.unit??'home',own=floor(spec,level,[key]);
     if(own.plan.units.length===1&&own.plan.units[0].room===unit.room&&!own.plan.rooms.some(x=>Object.hasOwn(x,'unit')&&x.unit!==key)&&!own.plan.fixtures.some(x=>Object.hasOwn(x,'unit')&&x.unit!==key))r.scope.privateOneVisible++;else r.scope.scopeErrors++;
     for(const other of original.units.filter(x=>x!==unit)){
      if(!floorClear(spec,own.plan,other.entry))r.scope.privateOtherEntryBlocked++;else r.scope.scopeErrors++;
     }
    }
  }}
 }catch(e){r.error=e.message;r.scope.scopeErrors++;}
 cache.set(k,r);return r;
}

function inspectExterior(id){const ref=ctx.artifact.manifest.districts.find(x=>x.id===id);if(!ref)throw Error('unknown original signed district');
 const sh=ctx.artifact.district(ref.id),{view,adminDigest}=ctx.districtFor(ref.id),g=streetGround(view),h=createHash('sha256'),row={district:ref.id,sourceDigest:ref.digest,adminDigest,...blank(),byType:{},examples:[]};
 for(const p of sh.places)for(const rec of p.blocks){const b=readBlock(sh,p,rec),buf=[];
  for(const lot of b.lots){const s=lot.spec;if(s.kind!=='housing'&&!['shop','supermarket','multi-tenant-shopping-centre'].includes(s.type))continue;
   const q=profile(s),t=row.byType[s.type]??(row.byType[s.type]=blank()),add=k=>{row[k]++;t[k]++;};add('buildings');
   const frame=same(fromFloor(lot,q.threshold),lot.threshold)&&same(fromFloor(lot,q.outside),lot.point)&&same(toFloor(lot,lot.point),q.outside)&&same(toFloor(lot,lot.threshold),q.threshold);
   const street=!!lot.sidewalk&&!!lot.point&&[lot.sidewalk,lot.point].every(a=>a[0]-8>=b.envelope[0]&&a[0]+8<=b.envelope[0]+b.envelope[2]&&a[1]-8>=b.envelope[1]&&a[1]+8<=b.envelope[1]+b.envelope[3])&&g.clear(lot.sidewalk,lot.point,8)&&g.clear(lot.point,lot.sidewalk,8);
   add(frame?'framePass':'failedFrame');add(q.aperture?'aperturePass':'failedAperture');add(street?'streetBothPass':'failedStreet');
   if((!frame||!q.aperture||!street)&&row.examples.length<20)row.examples.push({id:lot.id,type:s.type,point:lot.point,threshold:lot.threshold,sidewalk:lot.sidewalk,frame,aperture:q.aperture,street});
   buf.push(JSON.stringify([lot.id,lot.facing,lot.point,lot.threshold,lot.sidewalk,frame,q.aperture,street]));
  }h.update(buf.join('\n')+'\n');
 }row.digest=h.digest('hex');return {...row,formalWriteAuthorized:false,mayActivate:false,actualSiteEntry:null,actualTitle:null};
}

 return Object.freeze({pin:expectedSchoolSourcePin,districts:ctx.artifact.manifest.districts.map(x=>x.id),inspectDesigns,inspectExterior,inspectAllProfiles:()=>{for(const {spec} of signedDesigns().values())if(spec.kind==='housing'||['shop','supermarket','multi-tenant-shopping-centre'].includes(spec.type))profile(spec);return [...cache].map(([s,p])=>({specDigest:sha(s),type:JSON.parse(s).type,...p}));},inspectCheckedProfiles:()=>[...cache].map(([s,p])=>({specDigest:sha(s),type:JSON.parse(s).type,...p}))});
}
