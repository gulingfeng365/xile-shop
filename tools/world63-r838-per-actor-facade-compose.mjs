// Exact R838 read-only visual candidate preflight; no upload, deployment or database operation.
export default async()=>{const enc=new TextEncoder(),dec=new TextDecoder();const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s))).map(v=>v.toString(16).padStart(2,'0')).join('');const req=await cloudflare.request({method:'GET',path:'/accounts/'+accountId+'/workers/scripts/xile-world63-official/content/v2'});const body=typeof req==='string'?req:dec.decode(req);const boundary=body.slice(0,body.indexOf('\r\n'));const parts=body.split(boundary).filter(p=>/name="[^"]+"/.test(p)).map(p=>{const split=p.indexOf('\r\n\r\n');return {name:p.slice(0,split).match(/name="([^"]+)"/)[1],code:p.slice(split+4,-2)}});const main=parts.find(p=>p.code&&p.code.includes('"/city2d.js":"H4sI'));if(!main)throw Error('main not found');const mainHash=await sha(main.code);if(mainHash!=="1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d")throw Error('parent changed '+mainHash);
const matches=[...main.code.matchAll(/"([^"]+)":"(H4sI[^"]+)"/g)];if(matches.length!==266||parts.length!==43)throw Error('unexpected part count');const map=new Map(matches.map(m=>[m[1],m[2]]));
const decode=async b=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(b),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());const gzip=async s=>{const a=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let v='';for(let n=0;n<a.length;n+=8192)v+=String.fromCharCode(...a.slice(n,n+8192));return btoa(v)};
const rep=(s,a,b)=>{if(s.split(a).length!==2)throw Error('anchor '+a);return s.replace(a,b)};const fadePatch=s=>{
 s=rep(s,"function stamp(c,l,i,j,a,night,hits,focus,wide){","function stamp(c,l,i,j,a,night,hits,focus){");
 s=rep(s,"const holes=focus.filter(([x,y])=>x-i>=-q.left-76","const holes=focus.filter(([x,y,,,wide])=>x-i>=-q.left-76");
 s=rep(s,"const key=[i,j,wide,...holes.flat()].join(',');","const key=[i,j,...holes.flat()].join(',');");
 s=rep(s,"for(const [x,y] of holes){","for(const [x,y,,,wide] of holes){");
 s=rep(s,`const enabled=fade(),focus=railLayer||!enabled?[]:[[0,0,0,0]],behind=[];
  let wide=false;
  if(enabled)for(const actor of actors)if(actor.focus||actor.pedestrians){
   if(actor.focus?.length)wide=true;
   for(const [u,v] of [...(actor.focus||[]),...(actor.pedestrians||[])]){
    const [dx,dy]=rotate(u-x,v-y,a);
    focus.push([dx,dy*groundPitch,u-x,v-y])
   }
  }`,`const enabled=fade(),playerFocus=[0,0,0,0,false],focus=railLayer||!enabled?[]:[playerFocus],behind=[];
  // Vehicle views widen only their own explicitly supplied points. A
  // car or rescue elsewhere must not widen a walking person's aperture
  // or let a foreground person's building lose its facade behind them.
  if(enabled)for(const actor of actors)if(actor.focus||actor.pedestrians){
   if(actor.focus?.length&&actor.x===x&&actor.y===y)playerFocus[4]=true;
   for(const [points,wide] of [[actor.focus||[],true],[actor.pedestrians||[],false]])for(const [u,v] of points){
    const [dx,dy]=rotate(u-x,v-y,a);
    focus.push([dx,dy*groundPitch,u-x,v-y,wide])
   }
  }
  const ordinaryFocus=focus.filter(p=>!p[4]),hasWide=ordinaryFocus.length!==focus.length;`);
 s=rep(s,`// Keep a wall behind the player opaque, even if their hat overlaps it.
    // Multi-point rescue scenes still need a wide view of the vehicle.
    const reveal=wide?focus:facadeFocus(l,dx,dy,a,focus);
    add(b.x+l.u,b.y+l.v,Math.hypot(l.w/2,2*inset)+52,l.tower?towerExtent(l):facadeHeight(l)+380,(i,j)=>stamp(c,serviceElevation(b,l),i,j,a,night,hits,reveal,wide),`,`// Keep a wall behind each pedestrian opaque, even if their hat
    // overlaps it. Existing vehicle/rescue points retain their broad view,
    // but can no longer grant that exception to unrelated pedestrians.
    const ordinaryReveal=facadeFocus(l,dx,dy,a,ordinaryFocus);
    let reveal=ordinaryReveal;
    if(hasWide){
     const admitted=new Set(ordinaryReveal);
     reveal=focus.filter(p=>p[4]||admitted.has(p))
    }
    add(b.x+l.u,b.y+l.v,Math.hypot(l.w/2,2*inset)+52,l.tower?towerExtent(l):facadeHeight(l)+380,(i,j)=>stamp(c,serviceElevation(b,l),i,j,a,night,hits,reveal),`);
 return s;
};const orbitTwilightPatch=s=>{ s="import {orbitLightMix,twilightColor} from './city2d-twilight-visual.js?v=twilight-r838-v1';\n"+s;
s=rep(s,"night&&(i*3+j)%5<3?'#ffe19c':glass||'#86bbba'","(i*3+j)%5<3?twilightColor(glass||'#86bbba','#ffe19c',night):glass||'#86bbba'");
s=rep(s,"night?'#ffcd72':'#538481'","twilightColor('#538481','#ffcd72',night)");
s=rep(s,"night?'#ffda74':'#ffe7a9'","twilightColor('#ffe7a9','#ffda74',night)");
s=rep(s,"const {a,scale}=cam,hits=[],items=[],W=", "night=orbitLightMix(night);\n  const {a,scale}=cam,hits=[],items=[],W=");return s};
const pins={"/city2d.js":"3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719","/city2d-orbit.js":"920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798","/open-world.html":"8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6"},rows=[];let patched=main.code;const previous={},changed={};
for(const [name,hash] of Object.entries(pins)){const before=await decode(map.get(name));if(await sha(before)!==hash)throw Error('raw mismatch '+name);let after;
if(name==='/city2d-orbit.js'){after=fadePatch(before);if(fadePatch(orbitTwilightPatch(before))!==orbitTwilightPatch(after))throw Error('overlap with #1360 slots');}
else{const q=[...before.matchAll(name==='/city2d.js'?/\.\/city2d-orbit\.js\?v=([^']+)'/g:/(src="\/world63-assets\/city2d\.js\?v=)([^"]+)"/g)];if(q.length!==1)throw Error('one cache anchor '+name);const old=q[0][0];after=rep(before,old,old.slice(0,-1)+'-perfocus-mask-r838-v1'+old.at(-1))}
const next=await gzip(after);previous[name]=map.get(name);changed[name]=next;patched=rep(patched,'"'+name+'":"'+previous[name]+'"','"'+name+'":"'+next+'"');rows.push({name,before:hash,after:await sha(after),gzipBefore:await sha(previous[name]),gzipAfter:await sha(next)})}
let inverse=patched;for(const [n,s] of Object.entries(previous))inverse=rep(inverse,'"'+n+'":"'+changed[n]+'"','"'+n+'":"'+s+'"');if(inverse!==main.code)throw Error('inverse mismatch');const updated=new Map([...patched.matchAll(/"([^"]+)":"(H4sI[^"]+)"/g)].map(m=>[m[1],m[2]]));if(updated.size!==266||[...map].some(([n,v])=>!Object.hasOwn(previous,n)&&updated.get(n)!==v))throw Error('unrelated asset changed');return {mainBefore:mainHash,mainAfter:await sha(patched),modules:parts.length,assetBefore:map.size,assetAfter:updated.size,unchanged:263,otherModules:42,inverseExact:true,commutesWith1360Orbit:true,rows,staticOriginal:[...['/city2d-towers.js','/city2d-streets.js','/city2d-projection.js','/city2d-world-calendar.js']].map(n=>({name:n,unchanged:updated.get(n)===map.get(n)}))}};
