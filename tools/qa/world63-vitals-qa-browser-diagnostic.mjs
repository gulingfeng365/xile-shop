
const QA_HOST='qa6.xn--fjqs1p.shop';
const QA_PARAM='vitals-qa-check';
const QA_ID='xile-vitals-qa-check';
const QA_ANCHOR="   const result=await res.json();";
const probeSource="function vitalsQaFlags(status,packet){\n const me=packet?.me,actorPresent=me!==null&&typeof me==='object'&&!Array.isArray(me);\n const cid=actorPresent?me.cid:null;\n const nativeCid=actorPresent&&typeof cid==='string'&&cid.length>0&&cid.length<=128&&cid.trim()===cid;\n const legacyCid=actorPresent&&(!Object.hasOwn(me,'cid')||cid===null);\n const generation=actorPresent?(me.generation===undefined?1:me.generation):null;\n const readable=(row,limit)=>Number.isSafeInteger(row?.max)&&row.max>0&&row.max<=limit&&\n  Number.isSafeInteger(row?.value)&&row.value>=0&&row.value<=row.max;\n return {\n  http200:status===200,accessRejected:status===401||status===403,actorPresent,\n  readOnly:packet?.readOnly===true,\n  scope64:typeof packet?.visualReturnScope==='string'&&/^[a-f0-9]{64}$/.test(packet.visualReturnScope),\n  nativeCid,legacyCid,validGeneration:Number.isSafeInteger(generation)&&generation>=1,\n  validWorldVersion:Number.isSafeInteger(packet?.worldVersion)&&packet.worldVersion>=0,\n  healthPresent:readable(me?.sceneCondition?.health,100),shieldPresent:readable(me?.sceneCondition?.shield,140)\n }\n}\n";
const paintSource=`function publishVitalsQaCheck(status,packet){
 if(location.hostname!==${JSON.stringify(QA_HOST)}||new URLSearchParams(location.search).get(${JSON.stringify(QA_PARAM)})!=='1')return;
 let badge=document.getElementById(${JSON.stringify(QA_ID)});
 if(!badge){badge=document.createElement('output');badge.id=${JSON.stringify(QA_ID)};badge.setAttribute('aria-live','polite');document.body.append(badge)}
 const flags=vitalsQaFlags(status,packet);
 const pass=flags.http200&&flags.actorPresent&&flags.readOnly&&flags.scope64&&(flags.nativeCid||flags.legacyCid)&&
  flags.validGeneration&&flags.validWorldVersion&&flags.healthPresent&&flags.shieldPresent;
 badge.textContent=pass?'血盾接口检查：通过':'血盾接口检查：未通过';
}`;
export function addVitalsQaDiagnostic(source){
 if(typeof source!=='string'||source.includes(QA_ID)||source.split(QA_ANCHOR).length!==2)throw Error('Expected the exact R139 society source once');
 // Follow the existing read only. No extra requests, network logging, storage, or session access.
 return probeSource+'\n'+paintSource+'\n'+source.replace(QA_ANCHOR,QA_ANCHOR+"\n   if(!command)publishVitalsQaCheck(res.status,result);");
}
