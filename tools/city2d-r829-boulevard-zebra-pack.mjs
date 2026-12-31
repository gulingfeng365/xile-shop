// Read-only packed-composition helper. No deploy, DB, route or binding changes.
export async function composeR829BoulevardZebra(main,pin){
 const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
 const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const gzip=async s=>{const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=4096)b+=String.fromCharCode(...bytes.subarray(i,i+4096));return btoa(b)};
 if(typeof main!=='string'||!pin||await sha(main)!==pin.mainSha)throw Error('exact active main required');
 const slots=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)],hit=slots.filter(m=>m[1]==='/city2d-streets.js');
 if(hit.length!==1||slots.length!==pin.assetCount)throw Error('packed closure mismatch');
 const old=await unzip(hit[0][2]);if(await sha(old)!==pin.oldAssetSha)throw Error('exact streets asset required');
 const marker='export function pedestrianRoadPlace(tile,x,y){',oldExpr='Math.abs(u-(420+d*86))<=10&&',nextExpr='Math.abs(u-(420+d*boulevardZebraOffset(tile)))<=10&&',helper="// Match the current boulevard painter's cross-traffic stop-bar shift.\n// A tram avenue on a widened spine paints both crosswalks farther out;\n// the old fixed ±86 classification marked unpainted asphalt instead.\nexport function boulevardZebraOffset(tile){\n return 86+(tile?.avenue?.tram&&tile.network?.spine?roadSignalGround(tile).bars[0]-109:0);\n}\n";
 if(old.split(marker).length!==2||old.split(oldExpr).length!==2||old.includes('function boulevardZebraOffset('))throw Error('unexpected streets source');
 const next=old.replace(marker,helper+marker).replace(oldExpr,nextExpr),assetSha=await sha(next);
 if(pin.newAssetSha&&pin.newAssetSha!==assetSha)throw Error('candidate asset SHA mismatch');
 const packed=await gzip(next),slot=hit[0][0].replace(hit[0][2],packed),candidate=main.replace(hit[0][0],slot);
 const nextSlots=[...candidate.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];
 if(nextSlots.length!==slots.length||nextSlots.some((x,i)=>x[1]!==slots[i][1]||x[1]!=='/city2d-streets.js'&&x[2]!==slots[i][2])||candidate.replace(slot,hit[0][0])!==main||await unzip(packed)!==next)throw Error('packed reversibility failure');
 return {candidate,oldMainSha:pin.mainSha,mainSha:await sha(candidate),oldAssetSha:pin.oldAssetSha,newAssetSha:assetSha,assetCount:slots.length,unchangedAssets:slots.length-1,changedAssets:['/city2d-streets.js'],inverseExact:true};
}
