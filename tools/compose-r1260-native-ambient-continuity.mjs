// R1260 actual source-only native ambient continuity, no formal vehicles or identity.
import{createHash}from'node:crypto';const sha=x=>createHash('sha256').update(x).digest('hex');
export const plans=Object.freeze({
  "ambient": {
    "source": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
    "candidate": "bca05af09bc90afb1a436de615a7a4e983675e9239ebe724e63b92a1b20a86ac",
    "edits": [
      {
        "start": 21259,
        "end": 21359,
        "before": "  if(tile?.rebuild&&(!tile.rebuild.onRoad?.(x,y)||!directionClear(tile.rebuild,x,y,to)))return false",
        "after": "  // An original native ambient route must not continue through an unloaded\n  // native window or a legacy fallback. Actual player movement is separate.\n  if(!tile||tile.rebuild&&(!tile.rebuild.onRoad?.(x,y)||!directionClear(tile.rebuild,x,y,to)))return false",
        "label": "native ambient route cannot traverse missing geometry"
      },
      {
        "start": 53436,
        "end": 53479,
        "before": "export const ordinaryRoadClosureContract=1;",
        "after": "// A native signed tile can be replaced under the same world object/key.\n// Local ordinary ambient silhouettes have no title or formal presence;\n// an old geometry witness cannot become a current solid on an unloaded\n// or changed signed tile. Already painted poses are never relocated.\nfunction nativeAmbientWitness(world,body,scope,memo){\n // Only the real rebuilt world's synchronous loaded, signed district\n // coverage is evidence. A retained native road tile can legitimately\n // lack .rebuild, so never equate it with an unauthorized old fallback.\n if(!scope)return null;\n try{\n if(!world?.at||!body||![body.x,body.y,body.c,body.s,body.halfLength,body.halfWidth].every(Number.isFinite))return {complete:false,points:[],tiles:[],pin:scope.pin?.manifestDigest,area:scope.area};\n const {x,y,c,s,halfLength:l,halfWidth:w}=body,centre=world.at(x,y);\n const rx=Math.abs(c)*l+Math.abs(s)*w,ry=Math.abs(s)*l+Math.abs(c)*w;\n const contained=centre&&[centre.x,centre.y].every(Number.isFinite)&&x-rx>=centre.x&&x+rx<centre.x+840&&y-ry>=centre.y&&y+ry<centre.y+560+(centre.dy??0);\n const points=contained?[[x,y]]:[[x,y],...[[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b])=>[x+a*c*l-b*s*w,y+a*s*l+b*c*w])];\n const tiles=points.map((p,i)=>i===0?centre:world.at(...p));\n const pin=scope.pin?.manifestDigest,area=scope.area;\n let complete=false;\n if(area&&typeof pin==='string'&&/^[a-f0-9]{64}$/.test(pin)&&typeof scope.covers==='function'&&tiles.every(t=>t&&[t.x,t.y,t.dy??0].every(Number.isFinite))){\n  // Cache only a conservative whole-cell envelope proof within the same\n  // actual immutable signed area token, rather than scan districts during\n  // every vehicle physics step. No guessed terrain or position.\n  const left=Math.min(...tiles.map(t=>t.x)),top=Math.min(...tiles.map(t=>t.y)),\n   right=Math.max(...tiles.map(t=>t.x+840)),bottom=Math.max(...tiles.map(t=>t.y+560+(t.dy??0))),key=[left,top,right,bottom].join('/');\n  if(!memo.has(key)){if(memo.size>=256)memo.delete(memo.keys().next().value);memo.set(key,scope.covers(left,top,right,bottom)===true)}\n  complete=memo.get(key)===true;\n }\n return {points,tiles,pin,area,complete};\n }catch{return {complete:false,points:[],tiles:[],pin:scope.pin?.manifestDigest,area:scope.area}}\n}\nfunction nativeAmbientWitnessState(world,entry,scope,memo){\n const witness=entry.nativeWitness;if(!witness)return {kind:'same',witness:null};\n const current=nativeAmbientWitness(world,entry.body,scope,memo);\n if(!current?.complete)return scope?.pin?.manifestDigest&&witness.pin!==scope.pin.manifestDigest?{kind:'invalid'}:{kind:'unknown'};\n if(witness.complete&&witness.pin===current.pin&&witness.area===current.area&&current.tiles.length===witness.tiles.length&&current.tiles.every((t,i)=>t===witness.tiles[i]))return {kind:'same',witness};\n const b=entry.body,car=entry.car;\n try{if(!ordinaryRebuildRoad(world,car.route,false,b,b)||!dryAmbientStreet(world,b,b)||\n    !clearDriveHull(world,[b.halfLength,b.halfWidth],b.x,b.y,Math.atan2(b.s,b.c)))return {kind:'invalid'}}catch{return {kind:'unknown'}};\n return {kind:'verified',witness:current};\n}\nfunction nativeAmbientComplete(world,body,scope,memo){const witness=nativeAmbientWitness(world,body,scope,memo);return !witness||witness.complete}\nexport const ordinaryRoadClosureContract=1;",
        "label": "original native tile/hull witness helper"
      },
      {
        "start": 53519,
        "end": 53569,
        "before": " const previous=new Map(),reserveRebuiltJunctions=",
        "after": " const previous=new Map(),suspendedNative=new Map(),reserveRebuiltJunctions=",
        "label": "private old ambient visual only"
      },
      {
        "start": 53841,
        "end": 53885,
        "before": " let lastTime=null,scope=null,lastView=null;",
        "after": " let lastTime=null,scope=null,lastView=null,knownSceneScope=null,coverageArea=null,coveragePin=null;const coverageMemo=new Map();",
        "label": "actual local road scene identity"
      },
      {
        "start": 54077,
        "end": 54197,
        "before": "contactStop=null,projectSolid=null}={})=>{\n  if(world!==scope){previous.clear();lastTime=null;lastView=null;scope=world}",
        "after": "contactStop=null,projectSolid=null,frameAt=null,sceneScope=null}={})=>{\n  if(world!==scope){previous.clear();suspendedNative.clear();lastTime=null;lastView=null;scope=world;knownSceneScope=null;coverageMemo.clear();coverageArea=coveragePin=null}\n  if(typeof sceneScope==='string'&&sceneScope&&knownSceneScope&&sceneScope!==knownSceneScope){previous.clear();suspendedNative.clear();lastTime=null;lastView=null}\n  if(typeof sceneScope==='string'&&sceneScope)knownSceneScope=sceneScope;",
        "label": "actual world and confirmed role boundary"
      },
      {
        "start": 54244,
        "end": 54366,
        "before": "  const visible=(car,body)=>isVisible(car)||persistentStreet(car)&&bodyInView(viewport,body);\n  if(!Number.isFinite(now)){",
        "after": "  const visible=(car,body)=>isVisible(car)||persistentStreet(car)&&bodyInView(viewport,body);\n  let nativeScope=null;\n  if(typeof world?.crosstownGroundScope==='function')try{nativeScope=world.crosstownGroundScope()??{area:null,pin:null}}catch{nativeScope={area:null,pin:null}}\n  if(nativeScope?.area!==coverageArea||nativeScope?.pin?.manifestDigest!==coveragePin){coverageMemo.clear();coverageArea=nativeScope?.area;coveragePin=nativeScope?.pin?.manifestDigest}\n  const heldVisual=[],sameScene=!!sceneScope&&sceneScope===knownSceneScope&&Number.isFinite(frameAt);\n  for(const [key,old] of previous){\n   if(!persistentStreet(old.car)||!old.nativeWitness)continue;\n   const state=nativeAmbientWitnessState(world,old,nativeScope,coverageMemo);\n   if(state.kind==='same')continue;\n   if(state.kind==='verified'){previous.set(key,{...old,nativeWitness:state.witness});continue}\n   previous.delete(key);\n   // Keep only an actually visible former silhouette during a short\n   // unknown tile window; no collision, target, queue, rider or new spawn.\n   if(state.kind==='unknown'&&sameScene&&bodyInView(lastView,old.body)&&visible(old.car,old.body))suspendedNative.set(key,{entry:old,since:frameAt,scope:sceneScope});\n  }\n  for(const [key,hold] of suspendedNative){\n   if(!sameScene||hold.scope!==sceneScope||frameAt<hold.since||frameAt-hold.since>8000){suspendedNative.delete(key);continue}\n   const state=nativeAmbientWitnessState(world,hold.entry,nativeScope,coverageMemo);\n   if(state.kind==='same'||state.kind==='verified'){\n    previous.set(key,{...hold.entry,nativeWitness:state.witness});suspendedNative.delete(key);continue;\n   }\n   if(state.kind==='invalid'||!visible(hold.entry.car,hold.entry.body)){suspendedNative.delete(key);continue}\n   heldVisual.push({...hold.entry.car,visualOnly:true,historical:true,held:true,stopped:true,brake:true,opacity:Math.max(.12,.75*(1-(frameAt-hold.since)/8000))});\n  }\n  if(!Number.isFinite(now)){",
        "label": "revalidate actual native tile and suspend only prior visual"
      },
      {
        "start": 55339,
        "end": 55386,
        "before": "   return frozen;\n  }\n  const oldView=lastView;",
        "after": "   return frozen.concat(heldVisual);\n  }\n  const oldView=lastView;",
        "label": "visual only during actual clock loss"
      },
      {
        "start": 56860,
        "end": 56910,
        "before": "   if(!wanted.route){output.push(wanted);continue}",
        "after": "   if(!wanted.route){output.push(wanted);continue}\n   if(suspendedNative.has(wanted.route))continue;",
        "label": "no duplicate nominal route while actual geometry unknown"
      },
      {
        "start": 67492,
        "end": 67578,
        "before": "   if(!entry){\n    // The visibility callback in the renderer follows the live camera.",
        "after": "   if(!entry){\n    if(persistentStreet(wanted)&&!nativeAmbientComplete(world,wantedBody,nativeScope,coverageMemo))continue;\n    // The visibility callback in the renderer follows the live camera.",
        "label": "no new unproven native hull"
      },
      {
        "start": 74715,
        "end": 74839,
        "before": "    if(persistentStreet(wanted)&&(!closurePermit(current,entry.body,b)||!dryAmbientStreet(world,entry.body,b)))return false;",
        "after": "    if(persistentStreet(wanted)&&(!nativeAmbientComplete(world,b,nativeScope,coverageMemo)||!closurePermit(current,entry.body,b)||!dryAmbientStreet(world,entry.body,b)))return false;",
        "label": "no movement into a missing native hull window"
      },
      {
        "start": 78620,
        "end": 78715,
        "before": "  previous.clear();for(const [key,entry] of nextFrame)previous.set(key,entry);\n  return output;",
        "after": "  previous.clear();for(const [key,entry] of nextFrame){\n   const witness=persistentStreet(entry.car)?nativeAmbientWitness(world,entry.body,nativeScope,coverageMemo):null;\n   previous.set(key,witness?{...entry,nativeWitness:witness}:entry);\n  }\n  return output.concat(heldVisual);",
        "label": "retain current exact physical witness only, prior visual separate"
      }
    ]
  },
  "city": {
    "source": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "candidate": "251cbc31f37a7d7098817887035fb282f46b8423c90e0c47666bb7fdaa43c8c6",
    "edits": [
      {
        "start": 248826,
        "end": 248929,
        "before": "     isVisible:v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120}):scheduled;",
        "after": "     isVisible:v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120,frameAt:t,sceneScope:footScene?.scope??null}):scheduled;",
        "label": "actual physical render timestamp and verified local scope"
      },
      {
        "start": 249171,
        "end": 249240,
        "before": "   canvas.dataset.queued=moving.reduce((n,v)=>n+Number(!!v.brake),0);",
        "after": "   canvas.dataset.queued=moving.reduce((n,v)=>n+Number(!v.visualOnly&&!!v.brake),0);",
        "label": "held former silhouette is not current vehicle count"
      },
      {
        "start": 249466,
        "end": 249523,
        "before": "    const v=paintVehicles[i],visualOnly=i>=moving.length;",
        "after": "    const v=paintVehicles[i],visualOnly=i>=moving.length||v.visualOnly===true;",
        "label": "historical native silhouette excluded from road body/boarding/eye authority"
      },
      {
        "start": 251247,
        "end": 251423,
        "before": "    actors.push({x:v.x,y:v.y,focus:v.driver?cameraFocus(v):undefined,...(v.bus?busOcclusionBounds(v):null),draw:()=>{\n     if(visualOnly){ctx.save();ctx.globalAlpha*=v.opacity}",
        "after": "    actors.push({x:v.x,y:v.y,focus:!visualOnly&&v.driver?cameraFocus(v):undefined,...(!visualOnly&&v.bus?busOcclusionBounds(v):null),draw:()=>{\n     if(visualOnly){ctx.save();ctx.globalAlpha*=Number.isFinite(v.opacity)?v.opacity:0}",
        "label": "visual-only has no witness focus, actual queue or bus body"
      }
    ]
  }
});
export function composeR1260NativeAmbientContinuity(key,source){const p=plans[key];if(!p||sha(source)!==p.source)throw Error('wrong actual source');let out='',cursor=0;for(const e of p.edits){if(e.start<cursor||source.slice(e.start,e.end)!==e.before)throw Error('anchor');out+=source.slice(cursor,e.start)+e.after;cursor=e.end;}out+=source.slice(cursor);if(sha(out)!==p.candidate)throw Error('candidate SHA');return out;}
import{gunzipSync,gzipSync}from'node:zlib';
export function composeR1260NativeAmbientContinuityEntry(entry){
 if(sha(entry)!=='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724')throw Error('wrong actual original entry');
 const slots={};for(const [k,name] of [['ambient','city2d-ambient-motion.js'],['city','city2d.js']]){
  const p=JSON.stringify('/'+name)+':"',i=entry.indexOf(p);if(i<0||entry.lastIndexOf(p)!==i)throw Error('unique original slot');const start=i+p.length,end=entry.indexOf('"',start),before=entry.slice(start,end),raw=gunzipSync(Buffer.from(before,'base64')).toString('utf8');slots[k]={start,end,before,raw};
 }
 const ambient=composeR1260NativeAmbientContinuity('ambient',slots.ambient.raw),city0=composeR1260NativeAmbientContinuity('city',slots.city.raw);
 const prefix="'./city2d-ambient-motion.js?v=",i=city0.indexOf(prefix);if(i<0||city0.split(prefix).length!==3)throw Error('two current imports');const j=city0.indexOf("'",i+prefix.length),original=city0.slice(i,j+1),edge=original.slice(0,-1)+'-native-scope-'+sha(ambient).slice(0,12)+"'";if(city0.split(original).length!==3)throw Error('same original ambient edges');const city=city0.split(original).join(edge);
 if(city.split(edge).join(original)!==city0)throw Error('cache inverse');
 const rows=[];for(const [k,next] of [['ambient',ambient],['city',city]]){const s=slots[k],after=gzipSync(Buffer.from(next),{level:9,mtime:0}).toString('base64');if(gunzipSync(Buffer.from(after,'base64')).toString('utf8')!==next)throw Error('gzip inverse');rows.push({...s,k,after,rawSha:sha(next)});}
 rows.sort((a,b)=>b.start-a.start);let next=entry;for(const r of rows)next=next.slice(0,r.start)+r.after+next.slice(r.end);let reverse=next;for(const r of [...rows].reverse())reverse=reverse.slice(0,r.start)+r.before+reverse.slice(r.start+r.after.length);if(reverse!==entry)throw Error('packed inverse');
 return {source:next,sha256:sha(next),ambient,city,cacheEdge:{before:original,after:edge},inverseExact:true};
}
