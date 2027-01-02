// Pure static original signed street geometry and source A/B branches, not a game run.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {stageR1263MeasuredTurnLifecycle} from './stage-r1263-measured-turn-lifecycle.mjs';
const H=x=>createHash('sha256').update(x).digest('hex'),read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(H(b),h,p);return b};
const [workerPath,entryPath,mapRoot]=process.argv.slice(2);assert.ok(workerPath&&entryPath&&mapRoot);assert.equal(process.env.CITY_NATIONAL,'1');
const worker=read(workerPath,'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'),entry=read(entryPath,'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d');
const map=new Map();for(const b of [worker,entry])for(const m of b.toString().matchAll(/"\/(city2d-[A-Za-z0-9_.-]+)":"([A-Za-z0-9+/=]+)"/g))map.set(m[1],m[2]);
const raw=n=>gunzipSync(Buffer.from(map.get(n),'base64')).toString(),old=raw('city2d-ambient-motion.js'),candidate=stageR1263MeasuredTurnLifecycle(old);
assert.equal(H(raw('city2d-rebuild-ground.js')),'5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3');
registerHooks({resolve(spec,ctx,next){if(spec.startsWith('xile-static:'))return{url:spec,shortCircuit:true};if(ctx.parentURL?.startsWith('xile-static:')&&spec.startsWith('./'))return{url:'xile-static:'+spec.slice(2).split('?')[0],shortCircuit:true};return next(spec,ctx)},load(url,ctx,next){if(!url.startsWith('xile-static:'))return next(url,ctx);return{source:raw(url.slice(12)),format:'module',shortCircuit:true}}});
const {region,simulate}=await import('xile-static:city2d-region.js'),{expand}=await import('xile-static:city2d-roam.js'),{nativeProjection}=await import('xile-static:city2d-rebuild-native.js'),{openDistrict}=await import('xile-static:city2d-rebuild-district.js'),{combineRebuildDistricts,districtWindow,measuredTile}=await import('xile-static:city2d-rebuild-world.js'),{streetGround}=await import('xile-static:city2d-rebuild-ground.js'),{streetX,streetY}=await import('xile-static:city2d-rebuild-block.js'),{streetRow,localLane}=await import('xile-static:city2d-grid.js'),{roadVehicleFootprint}=await import('xile-static:city2d-traffic.js');
const manifest=JSON.parse(read(mapRoot+'/manifest.json','306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27')),directory=JSON.parse(read(mapRoot+'/directory.json',manifest.directory.digest));assert.equal(manifest.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
const i=9457,j1=11562,j2=11564,x=streetX(i),y1=streetY(j1),y2=streetY(j2),ids=[...new Set([...districtWindow(x,y1),...districtWindow(x,y2)])];assert.ok(ids.includes('YD-XL-XLC-YX'));
const districts=ids.map(id=>{const row=manifest.districts.find(d=>d.id===id);assert.ok(row);return openDistrict(JSON.parse(read(mapRoot+'/districts/'+id+'.json',row.digest)))});
const area=combineRebuildDistricts(districts),legacy=new Set(directory.flatMap(d=>d.doors)),native=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,native);
const tiles=new Map(),world={at(u,v){const a=Math.floor(u/840),b=streetRow(v),k=a+'/'+b;if(!tiles.has(k)){const q=ground.lookup(a,b);tiles.set(k,q.changed?measuredTile(ground,area,a,b):q.tile)}return tiles.get(k)}};
const edge=(a,b,axis,d)=>ground.segment(a-(axis===0&&d===-1?1:0),b-(axis===1&&d===-1?1:0),axis),legal=s=>s&&s.restrictions.length===0&&s.lanes.length===2&&s.lanes.every(q=>q.width===72);
const junctions=[{i,j:j1,axis:0,d:1},{i,j:j2,axis:1,d:1}].map(({i,j,axis,d})=>{const inRoad=edge(i,j,axis,-d),outRoad=edge(i,j,1-axis,axis?-d:d);assert.ok(legal(inRoad)&&!edge(i,j,axis,d)&&legal(outRoad));return {i,j,axis,d,point:[streetX(i),streetY(j)],incoming:inRoad.id,right:outRoad.id,straight:null}});
const links=[ground.segment(i,j1,1),ground.segment(i,j1+1,1)];assert.ok(links.every(legal));assert.deepEqual(links.map(s=>s.id),['street/junction-240844355/junction-240865184','street/junction-240865184/junction-240886013']);
// These are deterministic source branches at real original junctions;
// no vehicle is instantiated or asserted to exist on the official site.
const route='h11562/123/1',shape='compact',body=v=>({...roadVehicleFootprint(v),level:'surface'});
const piece=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const approachSource=s=>piece(s,'function parkApproach(','export function parkTurnStep('),measured=piece(old,'function measuredTurnApproach(','// A native, genuinely surveyed coastline');
const streetRoute=/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/;
const ordinary=old.split('\n').find(s=>s.startsWith('const ordinaryStreet='));
const getApproach=s=>new Function('localLane','streetRoute',ordinary+'\n'+measured+'\n'+approachSource(s)+'\nreturn parkApproach')(localLane,streetRoute);
const oldApproach=getApproach(old),newApproach=getApproach(candidate.source);
const depart=new Function('localLane','streetRoute',ordinary+'\n'+piece(candidate.source,'function releaseCompletedMeasuredTurn(','function parkApproach(')+'\nreturn releaseCompletedMeasuredTurn')(localLane,streetRoute);
const first={route,shape,x:x-130,y:y1+36,angle:0,axis:0,d:1},t=oldApproach(world,first,body(first));assert.ok(t?.measured);
const clear={...first,x:x-36,y:y1+200,axis:1,d:1,angle:Math.PI/2,parkTurn:t},b=body(clear),released=depart(clear,b);
assert.equal(released.parkTurn,undefined);assert.equal(released.continuedMeasuredTurn,true);assert.deepEqual([released.x,released.y,released.angle,released.route],[clear.x,clear.y,clear.angle,clear.route]);assert.equal(clear.parkTurn,t);
const before={...clear,y:y1+125};assert.strictEqual(depart(before,body(before)),before);
for(const changed of [{...b,level:'underpass'},{...b,x:b.x+1},{...b,s:-1},{...b,halfLength:0}])assert.strictEqual(depart(clear,changed),clear);
const bus={...clear,bus:true};assert.strictEqual(depart(bus,body(bus)),bus);
const oldNext={...clear,y:y2-130},newNext={...released,y:y2-130};
assert.equal(oldApproach(world,oldNext,body(oldNext)),undefined);const next=newApproach(world,newNext,body(newNext));assert.ok(next?.measured&&next.x===x&&next.y===y2&&next.axis===1&&next.d===1);
// Verify the original pending-nominal gate as an exact isolated expression.
// A retired analytic target cannot recapture the post-turn local car.
const gate=s=>{const a=s.indexOf('   if((pending.has(key)&&!pending.get(key).unscheduled&&!divert'),b=s.indexOf('continue;',a),expr=s.slice(a+6,b).trim();assert.ok(expr.endsWith(')'));return new Function('pending','key','divert','car','clearClosure','visible','body','streetRoute','world','return '+expr.slice(0,-1))};
const args=[new Map([[route,{unscheduled:false}]]),route,false,newNext,false,()=>true,body(newNext),streetRoute,world];assert.equal(gate(old)(...args),true);assert.equal(gate(candidate.source)(...args),false);
console.log(JSON.stringify({entry:H(entry),worker:H(worker),map:manifest.revision,districts:ids,junctions,links:links.map(s=>({id:s.id,points:s.points,restrictions:s.restrictions})),sourceBefore:candidate.original,sourceAfter:candidate.candidate,firstTurnQueried:true,oldSecondTurnDenied:true,newSecondTurnQueried:true,wholeRearClearRequired:true,oldNominalRecaptures:true,newNominalCannotRecapture:true,preservesPoseAndRoute:true,sourceOnly:true,formalWrites:0,officialAcceptance:false}));

// Independent real v→h→v counterexample with a different column after
// the second right turn. The source owner still uses the original route key.
const {curvedQueuePose,verticalLaneInterpolator}=await import('xile-static:city2d-traffic.js');
const {onRoad,roadCenter}=await import('xile-static:city2d-streets.js'),{section}=await import('xile-static:city2d-corridors.js');
const local=new Function('localLane','streetRoute','onRoad','roadCenter','section','angleBetween',ordinary+'\n'+piece(candidate.source,'function continuedMeasuredFrame(','function parkApproach(')+'\nreturn {continuedMeasuredFrame,continuedMeasuredTarget,continuedMeasuredInterpolator}')(localLane,streetRoute,onRoad,roadCenter,section,(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)));
const ni=12012,nj=6986,ni2=12016,nx=streetX(ni),ny=streetY(nj),nx2=streetX(ni2),vIds=[...new Set([...districtWindow(nx,ny),...districtWindow(nx2,ny)])];assert.ok(vIds.includes('YD-YL-03-D05'));
const vd=vIds.map(id=>{const row=manifest.districts.find(d=>d.id===id);assert.ok(row);return openDistrict(JSON.parse(read(mapRoot+'/districts/'+id+'.json',row.digest)))});
const va=combineRebuildDistricts(vd),vg=streetGround(va,native),vt=new Map(),vw={at(u,v){const a=Math.floor(u/840),b=streetRow(v),k=a+'/'+b;if(!vt.has(k)){const q=vg.lookup(a,b);vt.set(k,q.changed?measuredTile(vg,va,a,b):q.tile)}return vt.get(k)}};
const ve=(i,j,axis,d)=>vg.segment(i-(axis===0&&d===-1?1:0),j-(axis===1&&d===-1?1:0),axis);
const vJunctions=[{i:ni,j:nj,axis:1,d:-1},{i:ni2,j:nj,axis:0,d:1}].map(({i,j,axis,d})=>{const inRoad=ve(i,j,axis,-d),outRoad=ve(i,j,1-axis,axis?-d:d);assert.ok(legal(inRoad)&&!ve(i,j,axis,d)&&legal(outRoad));return {i,j,axis,d,point:[streetX(i),streetY(j)],incoming:inRoad.id,right:outRoad.id,straight:null}});
const vLinks=Array.from({length:ni2-ni},(_,k)=>vg.segment(ni+k,nj,0));assert.ok(vLinks.every(legal));
const vr='v12012/123/-1',vFirst={route:vr,shape,x:nx+36,y:ny+130,axis:1,d:-1,angle:-Math.PI/2},vTurn1=oldApproach(vw,vFirst,body(vFirst));assert.ok(vTurn1?.measured);
const vExit1={...vFirst,x:nx+200,y:ny+36,axis:0,d:1,angle:0,parkTurn:vTurn1},vRelease1=depart(vExit1,body(vExit1));assert.equal(vRelease1.parkTurn,undefined);
const vNext={...vRelease1,x:nx2-130},vTurn2=newApproach(vw,vNext,body(vNext));assert.ok(vTurn2?.measured);
const vExit2={...vNext,x:nx2-36,y:ny+200,axis:1,d:1,angle:Math.PI/2,parkTurn:vTurn2},vRelease2=depart(vExit2,body(vExit2));assert.equal(vRelease2.parkTurn,undefined);assert.equal(vRelease2.route,vr);
const oldWrong=curvedQueuePose(vw,vRelease2,vRelease2.y+30);assert.ok(oldWrong&&Math.abs(oldWrong.x-vRelease2.x)>3000);
const vGood=local.continuedMeasuredTarget(vw,vRelease2,vRelease2.y+30);assert.ok(vGood);assert.equal(vGood.x,vRelease2.x);assert.equal(vGood.y,vRelease2.y+30);
const vInterp=local.continuedMeasuredInterpolator(vw,vRelease2,{...vRelease2,...vGood});assert.ok(vInterp);assert.equal(vInterp(.5).x,vRelease2.x);assert.equal(vInterp(.5).y,vRelease2.y+15);
const hExit2={...newNext,x:x-200,y:y2-36,axis:0,d:-1,angle:Math.PI,parkTurn:next},hRelease2=depart(hExit2,body(hExit2));assert.equal(hRelease2.parkTurn,undefined);assert.equal(hRelease2.route,route);
const hGood=local.continuedMeasuredTarget(world,hRelease2,hRelease2.x-30);assert.ok(hGood);assert.equal(hGood.y,hRelease2.y);assert.equal(hGood.x,hRelease2.x-30);
const hInterp=local.continuedMeasuredInterpolator(world,hRelease2,{...hRelease2,...hGood});assert.ok(hInterp);assert.equal(hInterp(.5).y,hRelease2.y);assert.equal(hInterp(.5).x,hRelease2.x-15);
assert.equal(local.continuedMeasuredTarget(vw,{...vRelease2,continuedMeasuredTurn:false},vRelease2.y+30),null);
assert.equal(local.continuedMeasuredTarget(vw,{...vRelease2,angle:0},vRelease2.y+30),null);
assert.equal(local.continuedMeasuredTarget(vw,vRelease2,vRelease2.y+31),null);
const missing={at:(u,v)=>v>=vRelease2.y+20?undefined:vw.at(u,v)};assert.equal(local.continuedMeasuredTarget(missing,vRelease2,vRelease2.y+30),null);
const oldBranch='const lane=wanted.parkTurn?null:verticalLaneInterpolator(world,current,wanted);';assert.ok(old.includes(oldBranch));assert.ok(candidate.source.includes('localMeasured?continuedMeasuredInterpolator(world,current,wanted):verticalLaneInterpolator(world,current,wanted)'));
console.log(JSON.stringify({vCounterexample:{districts:vIds,junctions:vJunctions,links:vLinks.map(s=>({id:s.id,points:s.points,restrictions:s.restrictions})),originalRoute:vr,oldWrong,newTarget:vGood,actualAccepted:{x:vRelease2.x,y:vRelease2.y},newMidpoint:vInterp(.5),wrongColumnDelta:Math.abs(oldWrong.x-vRelease2.x)},hCounterexample:{actualAccepted:{x:hRelease2.x,y:hRelease2.y},newTarget:hGood,newMidpoint:hInterp(.5),originalRoute:route},unturnedOriginalCurvePreserved:true,unknownTargetRejected:true,sourceOnly:true,officialAcceptance:false}));

// Actual retained native curved street, same road source. No new route is
// persisted; comparator route is only the original pure geometry contract.
let curved=null;
const {layouts}=await import('xile-static:city2d-jobs.js');
for(const [i,j] of layouts.flat()){
 const oldTile=native.at(streetX(i),streetY(j));
 if(!oldTile?.place?.bend||oldTile.avenue||oldTile.network?.spine||oldTile.network?.tunnel||oldTile.network?.closed||oldTile.place?.promenade||oldTile.lake)continue;
 const nearIds=districtWindow(streetX(i),streetY(j)),nativeArea=combineRebuildDistricts(nearIds.map(id=>{const d=manifest.districts.find(q=>q.id===id);return openDistrict(JSON.parse(read(mapRoot+'/districts/'+id+'.json',d.digest)))})),ng=streetGround(nativeArea,native),t=ng.lookup(i,j);
 if(t.changed||!t.tile?.place?.bend)continue;
 const saved=new Map(),nw={at(u,v){const a=Math.floor(u/840),b=streetRow(v),k=a+'/'+b;if(!saved.has(k)){const q=ng.lookup(a,b);saved.set(k,q.changed?measuredTile(ng,nativeArea,a,b):q.tile)}return saved.get(k)}};
 const pos=t.tile.y+200,probe={axis:1,d:1,route:'v'+i+'/1/1',shape:'compact',outer:false};const a=curvedQueuePose(nw,probe,pos),b=curvedQueuePose(nw,probe,pos+30);
 if(!a||!b||!onRoad(nw.at(a.x,a.y),a.x,a.y)||!onRoad(nw.at(b.x,b.y),b.x,b.y))continue;
 const car={...probe,...a,route:'v'+(i-4)+'/123/-1',continuedMeasuredTurn:true},q=local.continuedMeasuredTarget(nw,car,pos+30);
 if(!q)continue;
 assert.ok(Math.abs(q.x-b.x)<1e-8&&Math.abs(q.y-b.y)<1e-8&&Math.abs(q.angle-b.angle)<1e-8);
 const interp=local.continuedMeasuredInterpolator(nw,car,{...car,...q}),m=curvedQueuePose(nw,probe,pos+15);assert.ok(interp&&m&&Math.abs(interp(.5).x-m.x)<1e-8&&Math.abs(interp(.5).angle-m.angle)<1e-8);
 curved={i,j,nearIds,bend:t.tile.place.bend,actualAccepted:a,referenceTarget:b,newTarget:q,newMidpoint:interp(.5),originalUnturnedReference:m};break;
}
assert.ok(curved,'actual native curve required');console.log(JSON.stringify({trueNativeCurve:curved,sourceOnly:true,officialAcceptance:false}));
