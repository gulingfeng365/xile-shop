// Read-only exact composer; no Cloudflare write/route/DB operation.
export const r631Main='f375f5b7c187afa163b13887af4f65a046bbfb97ae5a15e244bc670def603b45';
export const r631Entry='6d739a81a861eb69d96dbb4a6b6f8f40fa7a4524c663e293539a625749caeb9c';
export function composeR631NpcZeroOpening(main,entry,owner){
 const edits=[];
 const once=(old,next)=>{if(main.split(old).length!==2)throw Error('nonunique anchor '+old.slice(0,90));const i=main.indexOf(old);edits.push({offset:i,old,next});};
 const oldStorage="async function d2(e){let{results:t}=await e.prepare(`SELECT version,body,'' AS kind,'' AS entity_id\n   FROM society_world UNION ALL SELECT revision,body,kind,entity_id FROM society_entities`).all(),n=t.find(i=>!i.kind);if(!n)return{version:0};let r=JSON.parse(n.body),o=new Map;if(r.format===2){r.people=Object.create(null);for(let i of en)r[i]=[];for(let i of t)i.kind&&(r[i.kind][i.entity_id]=JSON.parse(i.body),o.set(i.kind+\"/\"+i.entity_id,i.body))}return{version:n.version,state:r,previous:o}}";
 const newStorage="async function d2(e){let x=await e.prepare(\"SELECT 1 ok FROM sqlite_master WHERE type='table' AND name='society_npc_economic_principals'\").first(),y=x?.ok===1?` UNION ALL SELECT actor_revision,actor_json,'__formal_npc_housing',principal_key FROM society_npc_economic_principals WHERE json_type(actor_json,'$.homeTitle')='object' OR (json_type(actor_json,'$.lease')='object' AND json_extract(actor_json,'$.lease.until')>(SELECT json_extract(body,'$.tick') FROM society_world WHERE singleton=1))`:'';let{results:t}=await e.prepare(`SELECT version,body,'' AS kind,'' AS entity_id\n   FROM society_world UNION ALL SELECT revision,body,kind,entity_id FROM society_entities${y}`).all(),n=t.find(i=>!i.kind);if(!n)return{version:0};let r=JSON.parse(n.body),o=new Map;if(x?.ok===1)Object.defineProperty(r,'formalNpcHousing',{value:t.filter(i=>i.kind==='__formal_npc_housing').map(i=>JSON.parse(i.body)),enumerable:false});if(r.format===2){r.people=Object.create(null);for(let i of en)r[i]=[];for(let i of t)i.kind&&i.kind!=='__formal_npc_housing'&&(r[i.kind][i.entity_id]=JSON.parse(i.body),o.set(i.kind+\"/\"+i.entity_id,i.body))}return{version:n.version,state:r,previous:o}}";
 once(oldStorage,newStorage);
 once("function homeInventory(state){\n const occupied=new Set(),demand=new Map();\n for(const person of Object.values(state.people)){","const housingOccupants=s=>Object.values(s.people).concat(s.formalNpcHousing??[]);\nfunction homeInventory(state){\n const occupied=new Set(),demand=new Map();\n for(const person of housingOccupants(state)){");
 once("Object.values(s.people).flatMap(q=>q.birthHome","housingOccupants(s).flatMap(q=>q.birthHome");
 once("check(!Object.values(s.people).some(q=>q.birthHome","check(!housingOccupants(s).some(q=>q.birthHome");
 const loader="let XileFormalEntryEmployerPromise;";
 once(loader,"let XileFormalNpcZeroOpeningPromise;const XileFormalNpcZeroOpening=()=>XileFormalNpcZeroOpeningPromise??=Promise.all([import(\"./pop-formal-entry-employer-runtime.mjs\"),XileFormalPop600k()]).then(([M,P])=>M.createFormalNpcZeroOpeningRuntime(P,{authorize:A2,readClock:m2}));\n"+loader);
 const path='if(i.pathname==="/api/world/world63/society/formal-entry-employer"||i.pathname==="/api/world/world63/society/formal-entry-employer/control")';
 once(path,'if(i.pathname==="/api/world/world63/society/formal-npc-economy-opening/control"){if(!["owner-inspection-npc-zero-open-v1","owner-approved-npc-zero-open-v1"].includes(o.WORLD63_NPC_ECONOMY_ZERO_OPEN))return Response.json({error:"not-open"},{status:404,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});try{return await(await XileFormalNpcZeroOpening())(r,o)}catch{return Response.json({error:"npc-zero-opening-unavailable"},{status:503,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})}}'+path);
 edits.sort((a,b)=>a.offset-b.offset);
 let next=main;for(const x of [...edits].reverse())next=next.slice(0,x.offset)+x.next+next.slice(x.offset+x.old.length);
 let reverse=next,shift=0;const positions=edits.map(x=>{const offset=x.offset+shift;shift+=x.next.length-x.old.length;return {...x,offset}});
 for(const x of [...positions].reverse())reverse=reverse.slice(0,x.offset)+x.old+reverse.slice(x.offset+x.next.length);
 if(reverse!==main||entry.includes('createFormalNpcZeroOpeningRuntime'))throw Error('nonreversible');
 const append='\n'+owner+'\n';return {main:next,entry:entry+append,mainEdits:edits,entryAppend:append};
}
