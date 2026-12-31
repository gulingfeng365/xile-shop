// Offline candidate builder; no manifest, rights, account or deployment
// mutation. A signed child release must independently include its descriptor.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {historicNativePreflightAuthority,nativeProjection,historicNativeDoor} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {districtWindow,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {streetRow} from '../site/city2d-grid.js';
import {sameRevision} from '../site/city2d-map-contract.js';
import {historicNativeGeometryContract as C} from '../site/city2d-historic-native-sidecar.js';
const repo=fileURLToPath(new URL('../',import.meta.url));
const root=process.env.XILE_SIGNED_MAP_ROOT??join(repo,'development/map-versioning/rebuild/rail-map');
const published=process.env.XILE_PUBLISHED_NATIVE_SITE,targetRevision=process.argv[2],out=process.argv[3];
if(!published||!targetRevision||!out||targetRevision===C.basePin.revision)throw Error('need archived public source, distinct child revision and output folder');
const read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
if(!sameRevision(pin,C.basePin))throw Error('wrong historic parent geometry');
const sha=x=>createHash('sha256').update(x).digest('hex'),view=await openMapSnapshot({pin,read,acceptCandidate:true,limit:24});
const rosterBytes=readFileSync(join(repo,'tools/fixtures/world63-historic-520-original-doors.json'));
if(sha(rosterBytes)!==C.rosterDigest)throw Error('historic original proof mismatch');
const roster=JSON.parse(rosterBytes),oldUse=name=>import(pathToFileURL(join(published,'city2d-'+name+'.js')).href);
const {expand:publicExpand}=await oldUse('roam'),{region:publicRegion,simulate:publicSimulate}=await oldUse('region');
const original=publicExpand(publicRegion(publicSimulate(0)),0,()=>{});
const native=nativeProjection(view,{historicNativePreflight:historicNativePreflightAuthority}).streets(expand(region(simulate(0)),0,()=>{}));
const result=[];let window=null;
for(const raw of roster){
 const {id,p,d}=raw,[x,y]=p,old=original.at(x,y),lot=old.lots.find(q=>q.plotId===id),stop=old.stops[id];
 if(!lot||!stop||stop[0]!==x||stop[1]!==y||!Array.isArray(stop[4])||stop[4].length!==4||
   lot.levels!==raw.levels||lot.use!==(raw.use??'residential')||view.districtAt(x,y)!==d||view.districtFor(id))
  throw Error('historic original source mismatch '+id);
 const ds=districtWindow(x,y),key=ds.join('|');
 if(window?.key!==key){const area=combineRebuildDistricts(await Promise.all(ds.map(k=>view.district(k,pin))));
   window={key,ground:streetGround(area,native)};}
 const {ground}=window,cell=ground.lookup(Math.floor(x/840),streetRow(y)),verified=historicNativeDoor(cell.tile,id);
 let facing=lot.facing??(Math.abs(x-old.x-lot.u)<10?(y-old.y-lot.v>=-6?'S':'N'):x>old.x+lot.u?'E':'W'),approach=null;
 if(verified){
  if(cell.changed||JSON.stringify(verified.point)!==JSON.stringify(p)||JSON.stringify(verified.collisionHull)!==JSON.stringify(stop[4]))
   throw Error('historic dual-source mismatch '+id);
  const anchor=ground.anchors(p).find(a=>[...ground.neighbours(a.node)].length&&
    a.path.every((q,k)=>!k||ground.clear(a.path[k-1],q,8)));
  if(!anchor)throw Error('historic actual footpath unavailable '+id);
  approach=anchor.path;facing=verified.facing;
 }else if(!cell.changed)throw Error('unexplained historic omission '+id);
 result.push({id,district:d,tileKey:old.key,point:p,collisionHull:stop[4],facing,originalUse:lot.use,levels:lot.levels,
   state:verified?'preserved-native':'measured-replaced',approach,
   originalRegisteredUnits:lot.use==='residential'?0:null,formalArchiveRightsAssigned:0,originalPlans:[]});
}
if(result.length!==520||result.filter(r=>r.state==='preserved-native').length!==240)throw Error('historic coverage mismatch');
const body={format:C.format,basePin:C.basePin,targetRevision,sourceProofs:C.sourceProofs,rows:result};
const bodyBytes=Buffer.from(JSON.stringify(body)+'\n');
const descriptor={format:C.format,path:C.path,bytes:bodyBytes.length,digest:sha(bodyBytes),basePin:C.basePin,targetRevision,
 roster:{path:C.rosterPath,bytes:rosterBytes.length,digest:C.rosterDigest}};
mkdirSync(out,{recursive:true});
writeFileSync(join(out,C.path),bodyBytes,{flag:'wx'});writeFileSync(join(out,C.rosterPath),rosterBytes,{flag:'wx'});
writeFileSync(join(out,'candidate-descriptor.json'),JSON.stringify(descriptor,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({candidate:true,officialActivation:false,rows:520,preservedNative:240,measuredReplaced:280,originalPlans:0,formalArchiveRightsAssigned:0,descriptor}));
