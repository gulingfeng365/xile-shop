import test from 'node:test';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
assert.equal(process.env.CITY_NATIONAL,'1','actual national geometry');
assert.ok(process.env.XILE_LEGACY_CROSSING_GAP_PUBLIC_ROOT,'require captured exact old native public assets');
const captured=resolve(process.env.XILE_LEGACY_CROSSING_GAP_PUBLIC_ROOT),root=resolve(captured,'site'),local=n=>import(pathToFileURL(resolve(root,n)).href);
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-crossing-frame-gap-packed-patch.json',import.meta.url),'utf8')),sig=b=>createHash('sha256').update(b).digest('hex');
for(const [file,hash]of Object.entries(manifest.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(captured,file))),hash,'actual old public '+file);
function patch(s,pairs){let z=s;for(const [a,b]of pairs){assert.equal(z.split(a).length,2);z=z.replace(a,()=>b);}
 let inv=z;for(const [a,b]of [...pairs].reverse()){assert.equal(inv.split(b).length,2);inv=inv.replace(b,()=>a);}assert.equal(inv,s);return z;
}
const inverse=ps=>ps.map(([a,b])=>[b,a]).reverse();
const primary={...manifest.variants[0],patches:[]},all=[primary,...manifest.alternateHosts],capturedHost=readFileSync(resolve(root,'city2d.js'),'utf8'),current=all.find(v=>v.before===sig(capturedHost));
assert.ok(current,'current actual old host exact supported independent release order');
let baseHost=capturedHost;
for(const name of [...current.patches].reverse())baseHost=patch(baseHost,inverse(manifest.otherHostPatches[name]));
assert.equal(sig(baseHost),primary.before);
const patchedBase=patch(baseHost,manifest.legacyHost);assert.equal(sig(patchedBase),primary.after);
let old,candidate;
for(const item of all){
 let src=baseHost,already=patchedBase;
 for(const name of item.patches){src=patch(src,manifest.otherHostPatches[name]);already=patch(already,manifest.otherHostPatches[name]);}
 assert.equal(sig(src),item.before);assert.equal(sig(already),item.after);assert.equal(patch(src,manifest.legacyHost),already);
 if(item.patches.length===2){old=src;candidate=already;
  let alternative=baseHost,afterAlternative=patchedBase;
  for(const name of [...item.patches].reverse()){alternative=patch(alternative,manifest.otherHostPatches[name]);afterAlternative=patch(afterAlternative,manifest.otherHostPatches[name]);}
  assert.equal(alternative,src);assert.equal(afterAlternative,already);
 }
}
const ambient=manifest.ambientForValidation,capturedAmbient=readFileSync(resolve(root,'city2d-ambient-motion.js'),'utf8');
let oldAmbient,newAmbient;if(sig(capturedAmbient)===ambient.before){oldAmbient=capturedAmbient;newAmbient=patch(oldAmbient,ambient.pairs);}
else{assert.equal(sig(capturedAmbient),ambient.after);newAmbient=capturedAmbient;oldAmbient=patch(newAmbient,inverse(ambient.pairs));}
assert.equal(sig(oldAmbient),ambient.before);assert.equal(sig(newAmbient),ambient.after);
const link=async(s,n)=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(resolve(root,n))).href+"'")).toString('base64'));
const T=await link(readFileSync(resolve(root,'city2d-traffic.js'),'utf8'),'city2d-traffic.js');
const oldM=await link(oldAmbient,'city2d-ambient-motion.js'),newM=await link(newAmbient,'city2d-ambient-motion.js');
const {region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js'),{streetTop,streetInset}=await local('city2d-grid.js');
const {clearDriveHull}=await local('city2d-drive-ground.js');
const {camera}=await local('city2d-orbit.js');
const world=expand(region(simulate(0)),0,()=>{}),fp=v=>{const b=T.roadVehicleFootprint(v);return b&&{...b,route:v.route,level:T.replayRoadLevel(world,v),kind:v.bus?'bus':'car'}};
const tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);

const {pedestrianRoadPlace}=await local('city2d-streets.js'),{crossing,instruction}=await local('city2d-junction.js'),{waterHullClear}=await local('city2d-drive-ground.js');
const {createRoadClearance,ordinaryApproachGuard,stationaryRoadOverlap}=T,placeAt=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);

function extract(s){
 const a=s.indexOf('function crossingWalkers('),b=s.indexOf('// Only expand the ambient crossing sample.',a);assert.ok(a>=0&&b>a);
 return eval(s.slice(a,b)+';({cross:crossingWalkers'+(s.includes('function sameCrossingScene(')?',same:sameCrossingScene':'')+'})');
}
const oldFoot=extract(old),newFoot=extract(candidate),scope={world,room:'street',scope:'a'.repeat(64)};
const samples=[];
function shape(v){const b=fp(v);return b&&b.level==='surface'&&waterHullClear(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle)?b:null}
function nativeFoot(v,body,gap){
 const reach=body.halfLength+8.25+gap;
 return {x:v.x+body.c*reach,y:v.y+body.s*reach,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'};
}
function run(v,next,foot,ms,q,api,solidOverride,M=newM){
 const motion=M.createAmbientMotion(),clear=createRoadClearance();
 const view={left:v.x-480,right:v.x+480,top:v.y-480,bottom:v.y+480},visible=p=>p.x>view.left-120&&p.x<view.right+120&&p.y>view.top-120&&p.y<view.bottom+120;
 const node=crossing(q),rules=node?new Map([[q,{node,...instruction(node,ms*50,[],[],ms)}]]):new Map(),ctx={world,viewport:view,footprint:fp,isVisible:visible,canAdvance:ordinaryApproachGuard(rules)};
 const first=motion(clear([v],[],ms,fp,null,world),ms,ctx).find(p=>p.route===v.route);
 if(!first||Math.hypot(first.x-v.x,first.y-v.y)>.001)return null;
 const protectedFeet=solidOverride??api.cross([foot],350,placeAt,api.same?.(scope,scope,350));
 const at=ms+350,nextTile=world.at(next.x,next.y),nn=crossing(nextTile);if(nn)rules.set(nextTile,{node:nn,...instruction(nn,at*50,[],[],at)});
 const after=motion(clear([next],protectedFeet,at,fp,null,world),at,{...ctx,solid:protectedFeet}).find(p=>p.route===v.route);
 return {first,after,protectedFeet,step:after&&Math.hypot(after.x-first.x,after.y-first.y),motion,clear,ctx,rules,view};
}

function frameApi(source){
 const a=source.indexOf('function crossingWalkers('),b=source.indexOf('// Only expand the ambient crossing sample.',a),c=source.indexOf('let lastFootFrame=',b),e=source.indexOf(';',c)+1;
 const intro=source.indexOf('  // Use the last painted street actors.',e),start=source.includes('let lastFootFrame=null,lastFootScene')?source.indexOf('  const footScene=',intro):source.indexOf('  const crossers=',intro);
 const end=source.indexOf('  // Snapshot the actual rendered road actors',start);assert.ok(a>=0&&b>a&&e>c&&end>start);
 let worldSource=world,room='street',role='a'.repeat(64),rejected=false,isIndoor=false,roadWalkers=[];
 const body=source.slice(a,b)+source.slice(c,e)+';({frame:t=>{const world=worldSource;'+source.slice(start,end)+'return crossers;},setFeet:p=>roadWalkers=p,setWorld:w=>worldSource=w,setRoom:r=>room=r,setRole:s=>role=s,setReject:r=>rejected=r,setIndoor:v=>isIndoor=v})';
 const world63OwnerPlay=true,indoor=()=>isIndoor,roomKey=()=>room,society={visualReturnScope:()=>role,sessionRejected:()=>rejected};
 return eval(body);
}
const witnesses=[[9405,11561,1050,'v9405/11561/1',7900584,8324184.421960791],[9405,11561,1150,'v9405/11561/-1',7900728,8324537.465763951],[9405,11561,3050,'h11561/9404/1',7900443.891602651,8324468],[9405,11561,3150,'h11561/9406/-1',7900797.405385998,8324252]];
for(const [i,j,ms,id,fx,fy]of witnesses)test('actual original native '+id+' prior real zebra foot, 350ms gap and role/scene isolation',t=>{
 const q=tile(i,j),wide=new Set(q.fourLane?[q.key]:[]),v=T.flows(q,ms,null,wide,world).find(v=>v.route===id),next=T.flows(q,ms+350,null,wide,world).find(v=>v.route===id),body=shape(v),foot={...nativeFoot(v,body,6),x:fx,y:fy};
 assert.ok(Math.hypot(v.x-fx,v.y-fy)>body.halfLength+8.25);
 assert.equal(placeAt(foot.x,foot.y),'zebra');
 const expected={...foot,halfLength:8.25,halfWidth:8.25};
 for(const [mode,M]of [['actual',oldM],['queued',newM]]){
  const r=run(v,next,foot,ms,q,oldFoot,null,M),repair=run(v,next,foot,ms,q,newFoot,null,M);
  assert.ok(r.after&&repair.after);assert.equal(stationaryRoadOverlap(fp(r.after),expected),true);
  assert.equal(stationaryRoadOverlap(fp(repair.after),expected),false);
  assert.equal(repair.protectedFeet.length,1);assert.equal(repair.protectedFeet[0].x,foot.x);assert.equal(repair.protectedFeet[0].y,foot.y);
  const p=repair.after;let continued=null;const neighborTiles=[q,tile(i-1,j),tile(i+1,j),tile(i,j-1),tile(i,j+1)],neighborWide=new Set(neighborTiles.filter(t=>t.fourLane).map(t=>t.key));
  for(let time=ms+400;time<=ms+5000&&!continued;time+=50){
   const nominal=neighborTiles.flatMap(t=>T.flows(t,time,null,neighborWide,world)).find(v=>v.route===id);
   if(!nominal)continue;
   const rules=new Map(neighborTiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,time*50,[],[],time)}]}).filter(([,r])=>r));
   const out=repair.motion(repair.clear([nominal],[],time,fp,null,world),time,{...repair.ctx,canAdvance:ordinaryApproachGuard(rules),solid:[]}).find(v=>v.route===id);
   if(out&&Math.hypot(out.x-p.x,out.y-p.y)>.001)continued={t:time,x:out.x,y:out.y};
  }
  assert.ok(continued,'real subsequent empty frame restores original car movement');
  t.diagnostic(JSON.stringify({mode,id,ms,before:[v.x,v.y],foot:[foot.x,foot.y],old:[r.after.x,r.after.y],candidate:[p.x,p.y],continued}));
 }
 const oldFrame=frameApi(old);oldFrame.frame(ms);oldFrame.setFeet([foot]);assert.equal(oldFrame.frame(ms+350).length,0);
 const fresh=frameApi(candidate);fresh.frame(ms);fresh.setFeet([foot]);const one=fresh.frame(ms+350);assert.equal(one.length,1);assert.deepEqual([one[0].x,one[0].y],[foot.x,foot.y]);fresh.setFeet([]);assert.equal(fresh.frame(ms+400).length,0);
 for(const [name,change,d] of [['role',a=>a.setRole('b'.repeat(64)),350],['room',a=>a.setRoom('other'),350],['world',a=>a.setWorld({at:world.at.bind(world)}),350],['rejected',a=>a.setReject(true),350],['indoor',a=>a.setIndoor(true),350],['negative',a=>{},-1]]){
  const f=frameApi(candidate);assert.equal(f.frame(ms).length,0);f.setFeet([foot]);change(f);assert.equal(f.frame(ms+d).length,0,name);
 }
 const noScope=frameApi(candidate);noScope.setRole(null);noScope.frame(ms);noScope.setFeet([foot]);assert.equal(noScope.frame(ms+350).length,0);
 const short=frameApi(candidate);short.setRole(null);short.frame(ms);short.setFeet([foot]);assert.equal(short.frame(ms+200).length,1);
});
