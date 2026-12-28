// Exact ordinary game armor legacy state patch; no upload, deploy or writes.
export const packedSteps=[
  {
    "before": "function Ei(actor,itemId){",
    "after": "// Preserve the original location reader's explicit-slot precedence. Only\n// a recognized, already active legacy item with compatible saved max may\n// move through the existing reserve. Raw legacy fields remain untouched.\nfunction G10LegacyAwareArmorSlot838(actor,vitals,slot){\n if(slot==='shield')return {current:vitals.riotShield,legacyKey:null,maskLegacy:false};\n const raw=actor.vitals?.protection,spec=G10ArmorSpec1079(raw?.key);\n const scoped=sd({vitals:{protection:raw}},slot);\n const oldPiece=scoped.ok&&scoped.origin==='protection'?scoped.armor:null;\n const recognized=spec?.slot===slot&&slot!=='shield';\n const maskLegacy=!!oldPiece||recognized;\n if(Object.hasOwn(vitals.armor,slot))return {current:vitals.armor[slot],legacyKey:recognized?spec.id:null,maskLegacy};\n if(!recognized)return {current:undefined,legacyKey:null,maskLegacy};\n const active=sd(actor,slot);\n if(!oldPiece||!active.ok||active.origin!=='protection'||active.armor!==oldPiece||oldPiece.max!==spec.max)\n  return {invalid:true,legacyKey:spec.id,maskLegacy};\n return {current:oldPiece,legacyKey:spec.id,maskLegacy};\n}\n\nfunction Ei(actor,itemId){"
  },
  {
    "before": " const current=item.slot==='shield'?vitals.riotShield:vitals.armor[item.slot];\n const durability=",
    "after": " const slotState=G10LegacyAwareArmorSlot838(actor,vitals,item.slot);\n if(slotState.invalid||slotState.current?.key!==item.id&&slotState.legacyKey===item.id&&!Object.hasOwn(reserve,item.id))\n  return {ok:false,reason:'invalid-legacy-armor',actor};\n const current=slotState.current;\n const durability="
  },
  {
    "before": " const current=slot==='shield'?vitals.riotShield:vitals.armor[slot];\n if(item&&current?.key",
    "after": " const slotState=G10LegacyAwareArmorSlot838(actor,vitals,slot);\n if(slotState.invalid)return {ok:false,reason:'invalid-legacy-armor',actor};\n const current=slotState.current;\n if(item&&current?.key"
  },
  {
    "before": " if(slot==='shield')delete vitals.riotShield;\n else delete vitals.armor[slot];",
    "after": " if(slot==='shield')delete vitals.riotShield;\n // An explicitly empty slot suppresses the historical fallback. Retaining\n // that old record must not make it spring back into the shield after stow.\n else if(slotState.maskLegacy)vitals.armor[slot]=null;\n else delete vitals.armor[slot];"
  },
  {
    "before": "let G={};for(let D of[\"head\",\"torso\"]){let v=i?.armor?.[D]?.key;typeof v==\"string\"&&Object.hasOwn(V3,v)&&V3[v].slot===D&&(G[D]={key:v})}",
    "after": "let G={};for(let D of[\"head\",\"torso\"]){let __g10LegacyLocation=sd(e,D),v=i?.armor?.[D]?.key??(__g10LegacyLocation.ok&&__g10LegacyLocation.origin===\"protection\"?__g10LegacyLocation.armor.key:null);typeof v==\"string\"&&Object.hasOwn(V3,v)&&V3[v].slot===D&&(G[D]={key:v})}"
  }
];
export const exactMain='1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(a===b||s.split(a).length!==2)throw Error('exact legacy armor anchor '+a.slice(0,90));return s.replace(a,b)}
export function patchLegacyArmorMain(main){let out=main;for(const q of packedSteps)out=one(out,q.before,q.after);return out}
export function restoreLegacyArmorMain(main){for(const q of [...packedSteps].reverse())main=one(main,q.after,q.before);return main}
export async function composeLegacyArmorMain(main,parent=exactMain){
 if(await sha(main)!==parent)throw Error('parent changed');
 const out=patchLegacyArmorMain(main);if(restoreLegacyArmorMain(out)!==main)throw Error('full inverse');
 return {main:out,sha:await sha(out),inverse:true,anchors:packedSteps.length,bindingsChanged:0,assetsChanged:0};
}
function chunk(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('fixture source anchor '+a);return s.slice(i,j)}
const slot=(main,name)=>{const ms=[...main.matchAll(new RegExp('"'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"\\s*:\\s*"(H4sI[A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('asset '+name);return ms[0][1]};
const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
function ownerSlices(main){
 const e4=chunk(main,'var e4=(e,t,n)=>','a3=1,').slice(0,-1)+';';
 const locMap=chunk(main,'ed=Object.freeze({head:"head",','),td=Object.freeze(')+');';
 const valid=chunk(main,'function ai(e){','function rd(e){');
 const slotReader=chunk(main,'function O6(e){','function od(e){');
 const legacySlot=chunk(main,'function id(e){','function sd(e,t){');
 const reader=chunk(main,'function sd(e,t){','function ad(e,t,n){');
 const condition=chunk(main,'var j1=(e,t,n)=>','var e4=(e,t,n)=>');
 const gear=chunk(main,'function G10ArmorSpec1079(id){','function Yi(e,t){');
 const view=chunk(main,'let G={};for(let D of["head","torso"]){',',B&&(H.offer=');
 return {reader:e4+'const '+locMap+valid+slotReader+legacySlot+reader,condition,gear,view};
}
export async function extractLegacyArmorFixture(main,parent=exactMain){
 if(await sha(main)!==parent)throw Error('fixture parent changed');
 const out=patchLegacyArmorMain(main),old=ownerSlices(main),next=ownerSlices(out);
 const [catalog,panel,ui,protectionUI]=await Promise.all(['/city2d-gear-catalog.js','/city2d-equipment-panel.js','/city2d-armory-ui.js','/city2d-scene-condition.js'].map(x=>unzip(slot(main,x))));
 const armorCatalog=chunk(catalog,'const armor=(id,name,slot,level,max)=>','export const defense=');
 const armorPanel=chunk(panel,'const wornProjection=','function ownsItem(');
 const renderer=chunk(ui,'function gearAction(spec,a,me){','function beep(');
 const stamp=chunk(ui,'function armorStamp(data){','function render(){');
 const getter=async x=>Object.fromEntries(await Promise.all(Object.entries(x).map(async ([k,v])=>[k,await sha(v)])));
 return {old,next,armorCatalog,armorPanel,renderer,stamp,protectionUI,sourceHashes:{old:await getter(old),next:await getter(next),armorCatalog:await sha(armorCatalog),armorPanel:await sha(armorPanel),renderer:await sha(renderer),stamp:await sha(stamp),protectionUI:await sha(protectionUI)},assetHashes:{catalog:await sha(catalog),panel:await sha(panel),ui:await sha(ui),protectionUI:await sha(protectionUI)}};
}
