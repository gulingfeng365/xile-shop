// Read-only exact R638 OFF main composer; refuses changed serving baseline.
export const r638Main='fe7f883b926b1fff3a4c3552bff8164d1ae578e26cc5df3c4733adb322a5c16c';
export const moduleName='pop-formal-bakery-first-shift-runtime.mjs';
const path='/api/world/world63/society/formal-npc-bakery-first-shift/control',mode='owner-approved-bakery-first-shift-v1';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
export async function composeR638FirstShift(main,aux){
 if(await sha(main)!==r638Main||await sha(aux)!=='bb5c216e50a03e51562394fac3cef06042008164f39c6a932a2fe6a9e9f0f82e')throw Error('exact R638 OFF or independent auxiliary changed');
 const anchor='if(i.pathname==="/api/world/world63/society/formal-entry-employer"||i.pathname==="/api/world/world63/society/formal-entry-employer/control")';
 if(main.split(anchor).length!==2||main.includes(path)||main.includes(moduleName))throw Error('anchor missing or duplicate');
 const add='if(i.pathname==="'+path+'"){if(o.WORLD63_FORMAL_BAKERY_FIRST_SHIFT_MODE!=="'+mode+'")return Response.json({error:"not-open"},{status:404,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});try{return await (await import("./'+moduleName+'")).createFormalBakeryFirstShiftRuntime({authorize:A2,readClock:m2})(r,o)}catch{return Response.json({error:"bakery-first-shift-unavailable"},{status:503,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})}}';
 const next=main.replace(anchor,add+anchor);if(next.replace(add,'')!==main||next.split(add).length!==2)throw Error('nonreversible');
 return {main:next,mainSha:await sha(next),auxiliaryName:moduleName,auxiliarySha:await sha(aux),rollbackMain:r638Main,add};
}
