// Exact existing nonpermanent temporary recovery clock state only. No
// new actions, formal state, permission, world timing, upload or deployment.
export const packedSteps=[
  {
    "before": "function Cd(e,t,n=v2){",
    "after": "// Old temporary recovery records may carry either the explicit recovery\n// deadline or the existing knockdown deadline. These are the same clock\n// contract for every retained character, not new evidence of injury.\nfunction G10TemporaryRecoveryDue838(actor,now,policy){\n if(!Number.isSafeInteger(now)||now<0)return null;\n const injury=actor.combatInjuredAt;\n if(injury!=null&&(!Number.isSafeInteger(injury)||injury<0))return null;\n const due=actor.combatRecoverAt??actor.combatKnockdown?.until??\n  (injury!=null?injury+R8(policy):null);\n // A lone zero deadline may be a legacy sentinel, not proof of an injury.\n if(!Number.isSafeInteger(due)||due<0||due===0&&injury==null&&actor.combatKnockdown?.until!==0||\n  injury!=null&&due<injury||now<due)return null;\n return due;\n}\nfunction G10HasTemporaryRecovery838(actor){\n return actor?.combatKnockdown!=null||actor?.combatInjuredAt!=null||\n  actor?.combatRecoverAt!=null&&actor.combatRecoverAt!==0;\n}\n\nfunction Cd(e,t,n=v2){"
  },
  {
    "before": "function Cd(e,t,n=v2){if(!e||typeof e!=\"object\"||$u(e))return{applied:!1,actor:e};let r=e.combatRecoverAt??e.combatKnockdown?.until??(Number.isSafeInteger(e.combatInjuredAt)?e.combatInjuredAt+R8(n):null);if(!Number.isSafeInteger(t)||!Number.isSafeInteger(r)||t<r)return{applied:!1,actor:e};",
    "after": "function Cd(e,t,n=v2){if(!e||typeof e!=\"object\"||$u(e))return{applied:!1,actor:e};let r=G10TemporaryRecoveryDue838(e,t,n);if(r===null)return{applied:!1,actor:e};"
  },
  {
    "before": "function U6(e,t,n=v2){if(!e||typeof e!=\"object\"||$u(e))return{applied:!1,actor:e};let r=e.combatRecoverAt??(Number.isSafeInteger(e.combatInjuredAt)?e.combatInjuredAt+R8(n):null);if(!Number.isSafeInteger(t)||!Number.isSafeInteger(r)||t<r)return{applied:!1,actor:e};",
    "after": "function U6(e,t,n=v2){if(!e||typeof e!=\"object\"||$u(e))return{applied:!1,actor:e};let r=G10TemporaryRecoveryDue838(e,t,n);if(r===null)return{applied:!1,actor:e};"
  },
  {
    "before": "function Ii(e,t=v2){if(!e||typeof e!=\"object\")return!1;let n=!1,r=e.now??0;",
    "after": "function Ii(e,t=v2){if(!e||typeof e!=\"object\"||!Number.isSafeInteger(e.now)||e.now<0)return!1;let n=!1,r=e.now;"
  },
  {
    "before": "for(let o of Object.values(e.people??{})){if(!o?.combatKnockdown&&!o?.combatRecoverAt&&!o?.combatInjuredAt)continue;",
    "after": "for(let o of Object.values(e.people??{})){if(!G10HasTemporaryRecovery838(o))continue;"
  },
  {
    "before": "for(let i of o?.armory?.case?.units||[]){if(!i?.combatRecoverAt&&!i?.combatInjuredAt&&!i?.combatKnockdown)continue;",
    "after": "for(let i of o?.armory?.case?.units||[]){if(!G10HasTemporaryRecovery838(i))continue;"
  },
  {
    "before": "for(let o of e.npcs??[]){if(!o?.combatRecoverAt&&!o?.combatInjuredAt&&!o?.combatKnockdown)continue;",
    "after": "for(let o of e.npcs??[]){if(!G10HasTemporaryRecovery838(o))continue;"
  },
  {
    "before": "for(let[o,i]of Object.entries(e.streetCombat??{})){if(!i?.combatRecoverAt&&!i?.combatInjuredAt&&!i?.combatKnockdown)continue;",
    "after": "for(let[o,i]of Object.entries(e.streetCombat??{})){if(!G10HasTemporaryRecovery838(i))continue;"
  },
  {
    "before": "let s=o.cid??o.id;Object.assign(o,i.actor),delete o.combatKnockdown,delete o.combatInjuredAt,delete o.combatRecoverAt,delete o.knockedOutUntil,delete o.incident,delete o.deceased,delete o.lifeStatus,s!=null&&(o.cid??=s,o.id??=s),n=!0",
    "after": "Object.assign(o,i.actor),delete o.combatKnockdown,delete o.combatInjuredAt,delete o.combatRecoverAt,delete o.knockedOutUntil,delete o.incident,delete o.deceased,delete o.lifeStatus,n=!0"
  }
];
export const exactParent='1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(a===b||s.split(a).length!==2)throw Error('exact recovery anchor '+a.slice(0,100));return s.replace(a,b)}
export function patchRecoveryMain(main){for(const q of packedSteps)main=one(main,q.before,q.after);return main}
export function restoreRecoveryMain(main){for(const q of [...packedSteps].reverse())main=one(main,q.after,q.before);return main}
export async function composeRecoveryMain(main,parent=exactParent){
 if(await sha(main)!==parent)throw Error('parent moved');const out=patchRecoveryMain(main);
 if(restoreRecoveryMain(out)!==main)throw Error('full inverse');
 return {main:out,sha:await sha(out),inverse:true,anchors:packedSteps.length,bindingsChanged:0,assetsChanged:0};
}
function chunk(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('fixture source anchor '+a);return s.slice(i,j)}
const slot=(main,name)=>{const ms=[...main.matchAll(new RegExp('"'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"\\s*:\\s*"(H4sI[A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('asset '+name);return ms[0][1]};
const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
function slices(main){
 const e4=chunk(main,'var e4=(e,t,n)=>','a3=1,').slice(0,-1)+';';
 const locMap=chunk(main,'ed=Object.freeze({head:"head",','),td=Object.freeze(')+');';
 const valid=chunk(main,'function ai(e){','function rd(e){');
 const slotReader=chunk(main,'function O6(e){','function od(e){');
 const legacySlot=chunk(main,'function id(e){','function sd(e,t){');
 const reader=chunk(main,'function sd(e,t){','function ad(e,t,n){');
 const condition=chunk(main,'var j1=(e,t,n)=>','var e4=(e,t,n)=>');
 const unavailable=chunk(main,'$u=e=>e?.incident?.stage==="dead"','ed=Object.freeze(').slice(0,-1)+';';
 const timing=chunk(main,'Vt=1e4,el=50,M3=Vt*el,v2=Object.freeze(','),Kt=e=>')+');';
 const duration=chunk(main,'R8=e=>Number.isSafeInteger(e?.recoverMs)',';var f2=')+';';
 const terminal=chunk(main,'qt=e=>e?.incident?.stage==="dead"',';function H4(e)')+';';
 const life=chunk(main,'function H4(e){let t=new Map(Object.entries(e.people??{})','var u2=Symbol(');
 const recovery=chunk(main,'function R5(e,t,n=v2){','// Private persisted durability');
 return {reader:e4+'const '+locMap+valid+slotReader+legacySlot+reader,condition,
  policy:'const '+timing+'const '+duration+'const '+unavailable+'const '+terminal+life,recovery};
}
export async function extractRecoveryFixture(main,parent=exactParent){
 if(await sha(main)!==parent)throw Error('fixture parent changed');
 const old=slices(main),next=slices(patchRecoveryMain(main)),hud=await unzip(slot(main,'/city2d-scene-condition.js'));
 const hashes=async x=>Object.fromEntries(await Promise.all(Object.entries(x).map(async ([k,v])=>[k,await sha(v)])));
 return {old,next,hud,sourceHashes:{old:await hashes(old),next:await hashes(next),hud:await sha(hud)}};
}
