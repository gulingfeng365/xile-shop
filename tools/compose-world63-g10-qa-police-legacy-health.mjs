/* R750 one-anchor successor. No production access, upload, deployment or data writes.
   Existing #1147 eight-anchor packed composer must not be replayed. The only
   addition permits the existing absent-health rule under uninjured QA conditions. */
async function composeR750QaPoliceLegacyHealth(parts){
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const old="  !p.deceased&&p.lifeStatus!=='deceased'&&Number.isFinite(p.health)&&p.health>0&&!p.suspended&&!p.incident&&",next="  !p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&\n  !Object.hasOwn(p,'combatKnockdown')&&!Object.hasOwn(p,'combatInjuredAt')&&!Object.hasOwn(p,'combatRecoverAt')&&p.sceneHazard?.rescue==null&&\n  (!Object.hasOwn(p,'health')||Number.isSafeInteger(p.health)&&p.health>=1&&p.health<=100)&&";
if(parts.length!==35||new Set(parts.map(p=>p.name)).size!==35)throw Error('R750 35-module parent required');
const p=parts.find(p=>p.name==='worker.js');if(!p||await hash(p.body)!=='78db7f975cb25581ce1172f2bf9c3629e35dc3f938e66bf22bd11b4db641c433')throw Error('R750 exact main SHA required');
const prefix="function activePerson(p,w,officer=false){\n return !!p&&p.cid===w.cid&&p.generation===w.generation&&\n",suffix="\n  (!officer||p.firm===1&&p.role===w.role&&p.work&&!p.work.done);\n}";
const a=prefix+old+suffix,b=prefix+next+suffix;
if(p.body.split(a).length!==2||p.body.includes(b))throw Error('exact single old activePerson anchor required');
const main=p.body.replace(a,()=>b);if(main.split(b).length!==2||main.replace(b,()=>a)!==p.body)throw Error('byte exact reverse failed');
const assets=s=>[...s.matchAll(/"\/([^"]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(x=>x[0]);
const before=assets(p.body),after=assets(main);if(before.length!==after.length||!before.every((v,i)=>v===after[i]))throw Error('existing gzip asset changed');
return {parts:parts.map(q=>q===p?{...q,body:main}:q),report:{parent:await hash(p.body),candidate:await hash(main),unchangedModules:34,unchangedAssets:before.length,oldAnchorUnique:true,reverseExact:true,sourceOnly:true}};
}
export {composeR750QaPoliceLegacyHealth};
