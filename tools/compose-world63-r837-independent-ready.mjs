// Root-owned combination of #1326, #1328 and #1331. This module has no network or deployment API.
import {sceneOps,overlayOps,mainOld,mainNew,activityAppendFromSource} from './world63-r832-selected-compact-activity.mjs';
import {R837_COMPACT_SCENE_PINS as compactPins} from './world63-r837-selected-compact-activity-repin.mjs';
import {composeR837ApricotOriginalRun} from './city2d-r837-apricot-original-run-pack.mjs';
export async function composeR837IndependentReady(modules,compactOps,traffic,trafficProof){
 const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique slot: '+a.slice(0,80));return s.replace(a,()=>b)};
 const apply=(s,ops)=>ops.reduce((v,[a,b])=>once(v,a,b),s);
 const un=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const gz=async s=>{const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=4096)b+=String.fromCharCode(...bytes.subarray(i,i+4096));return btoa(b)};
 const assets=s=>Object.fromEntries([...s.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const check=async(s,h)=>{if(await sha(s)!==h)throw Error('exact SHA pin mismatch '+h)};
 const names=Object.keys(compactOps.pins.allParentModuleHashes).sort();if(JSON.stringify(Object.keys(modules).sort())!==JSON.stringify(names))throw Error('module graph changed');
 for(const n of names)await check(modules[n],compactOps.pins.allParentModuleHashes[n]);
 const base=modules['worker.js'],baseSlots=assets(base);if(Object.keys(baseSlots).length!==266)throw Error('asset count');
 const read=async(s,n)=>{const a=assets(s)[n];if(!a)throw Error('missing '+n);return un(a)};
 const update=async(s,n,fn)=>{const old=assets(s)[n];if(!old)throw Error('missing '+n);const original=await un(old),next=await fn(original),packed=await gz(next);if(await un(packed)!==next)throw Error('compression inverse');return once(s,'"'+n+'":"'+old+'"','"'+n+'":"'+packed+'"')};
 const sceneName='pop-formal-local-scene-runtime.mjs',activityName='pop-formal-national-activity-owner-runtime.mjs';
 const scene=apply(modules[sceneName],compactOps.scene),activity=modules[activityName]+compactOps.append;await check(scene,compactOps.pins.after[sceneName]);await check(activity,compactOps.pins.after[activityName]);
 if(apply(scene,[...compactOps.scene].reverse().map(([a,b])=>[b,a]))!==modules[sceneName]||activity.slice(0,-compactOps.append.length)!==modules[activityName])throw Error('module inverse');
 let main=once(base,compactOps.mainOld,compactOps.mainNew);
 const compactSteps=[['/city2d-formal-local-scene-overlay.js',s=>apply(s,compactOps.overlay)],['/city2d.js',s=>{const a=s.match(/city2d-formal-local-scene-overlay\.js\?v=[^']+/g);if(a?.length!==1)throw Error('overlay pin');return once(s,a[0],a[0]+'-compact-activity-v1')}],['/open-world.html',s=>{const a=s.match(/src="\/world63-assets\/city2d\.js\?v=[^"]+"/g);if(a?.length!==1)throw Error('shell pin');return once(s,a[0],a[0].slice(0,-1)+'-compact-activity-v1"')}]];
 for(let i=0;i<compactSteps.length;i++){const [n,fn]=compactSteps[i],p=compactOps.pins.assets[i];if(n!==p.name)throw Error('asset pin order');await check(await read(main,n),p.parent);main=await update(main,n,fn);await check(await read(main,n),p.candidate)}
 await check(main,compactOps.pins.after['worker.js']);const statsMain=main;
 const soc='/city2d-society.js',panel='/city2d-academic-vocational-panel.js',city='/city2d.js',shell='/open-world.html',socHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
 await check(await read(main,soc),'28d0189ad250874ff5380019e8507d5de7554bda6256db93deec6680a3ffc047');await check(await read(main,panel),'25029acf5b9b7f7c394311947ea1de7e0dcd7c2e577946295556ac66983c4fee');
 const edAnchors=['sessionRejected=true;workforceCapacityReadState.clear?.();ownerLease.revoke()','sessionRejected=true;workforceCapacityReadState.clear?.();observePersonalScope(null)'];const edAfter=a=>a.replace('sessionRejected=true;','sessionRejected=true;clearCampusVocational();');
 main=await update(main,soc,s=>apply(s,edAnchors.map(a=>[a,edAfter(a)])));await check(await read(main,soc),socHash);
 if(apply(await read(main,soc),edAnchors.map(a=>[edAfter(a),a]))!==await read(base,soc))throw Error('education inverse');
 const campusSuffix='-g10campusrev-'+socHash.slice(0,12);
 main=await update(main,city,s=>{const a=s.match(/\/city2d-society\.js\?v=[A-Za-z0-9-]+-g10-six-campus-v1-clinic-availability-v1/g);if(a?.length!==1)throw Error('campus pin');return once(s,a[0],a[0]+campusSuffix)});
 const edCity=await read(main,city);await check(edCity.replace('-compact-activity-v1',''),'781da3cb1c5efe358707ed030b4c80ae1782f8d3aeac8cedcec473bff3b9572e');
 main=await update(main,shell,async s=>{const a=s.match(/src="\/world63-assets\/city2d\.js\?v=[^"]+"/g);if(a?.length!==1)throw Error('shared shell pin');return once(s,a[0],a[0].slice(0,-1)+'-g10campusrev-'+(await sha(edCity)).slice(0,12)+'"')});
 const trafficPins={mainSha:await sha(main),assetCount:266,assets:{}};for(const p of trafficProof.assets){const raw=await read(main,p.name);if(p.name!==city&&p.name!==shell)await check(raw,p.oldSha);trafficPins.assets[p.name]=await sha(raw)}
 const trafficResult=await traffic(main,trafficPins);main=trafficResult.candidate;
 for(const p of trafficProof.assets)if(p.name!==city&&p.name!==shell)await check(await read(main,p.name),p.newSha);
 const finalSlots=assets(main);const changed=Object.keys(baseSlots).filter(n=>baseSlots[n]!==finalSlots[n]).sort(),expected=['/city2d-formal-local-scene-overlay.js',city,shell,soc,'/city2d-apricot-network.js','/city2d-bus-ride-resume.js'].sort();
 if(Object.keys(finalSlots).length!==266||JSON.stringify(changed)!==JSON.stringify(expected))throw Error('nonshared asset drift');
 let recovered=main;for(const n of changed)recovered=once(recovered,'"'+n+'":"'+finalSlots[n]+'"','"'+n+'":"'+baseSlots[n]+'"');recovered=once(recovered,compactOps.mainNew,compactOps.mainOld);if(recovered!==base)throw Error('whole combined inverse');
 const rawProof=[];for(const n of changed)rawProof.push({name:n,before:await sha(await read(base,n)),after:await sha(await read(main,n))});
 const result={...modules,[sceneName]:scene,[activityName]:activity,'worker.js':main};const after={};for(const n of names)after[n]=await sha(result[n]);
 return {modules:result,proof:{after,assets:rawProof,modules:43,unchangedModules:40,assetCount:266,unchangedAssets:260,statsMain:await sha(statsMain),combinedInverse:true,trafficInverse:trafficResult.proof.inverseExact,productionWrites:0}};
}
export async function composeR837Ready(modules,trafficProof){return composeR837IndependentReady(modules,{scene:sceneOps,overlay:overlayOps,mainOld,mainNew,append:activityAppendFromSource(),pins:compactPins},composeR837ApricotOriginalRun,trafficProof)}
