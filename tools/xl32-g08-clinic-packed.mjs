// Read-only transformer for an independently pinned local main module.
// The regional hashes are from the public R525 and R526 edit tuples.
// No provider access, credentials, uploads, deployment, or account reads.
export const clinicHead="case\"study\":case\"clinic\":{let y=n.type===\"study\";if(!y&&l===!0){";
export const clinicGuard="Y((!(\"op\" in n)||Object.hasOwn(n,\"op\")&&[\"clean-start\",\"clean-finish\",\"clean-cancel\"].includes(n.op))&&[\"type\",\"firm\",\"request\"].every(k=>Object.hasOwn(n,k))&&Object.keys(n).every(k=>[\"type\",\"firm\",\"request\",\"op\"].includes(k))&&Number.isSafeInteger(n.firm)&&n.firm>=0&&typeof n.request===\"string\"&&n.request.length>0&&n.request.length<=160,\"医院操作不匹配。请核对所选服务，导诊和转诊不能代替护理确认。\");";
export const beforeSHA="f1588a2a1a3ab5be29e664d961a645f8f81d57e92c34b9314fd5aa844da6a27d";
export const afterSHA="729c7e66b335ae16f1365d3298b62027d6907ab8fd3e530781fcfd59b51e93c1";
const signature="function pt(e,t,n,r,o,i=[],s=null,a=null,A=null,l=!1,xileIssueInstances=false,xileHighwayContext=null){";
const length=1075;
const wrappers=[{"prefix":"const _xlFormalSanitation=(()=>{","length":5794,"sha256":"dcf0d9b253530537ff90669b86e304a41b0b53ac78ce79eecda9bd72425ea515"},{"prefix":"const _xlFormalClinic=(()=>{","length":5786,"sha256":"586cbbea0ed2f25761fc835dd891b9e6aba8460d109eb1858ee9480c16472c65"}];

async function sha(text){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
function requireMatch(ok){if(!ok)throw Error('clinic source or digest mismatch')}
function unique(source,marker){
 const at=source.indexOf(marker);
 requireMatch(at>=0&&at===source.lastIndexOf(marker));
 return at;
}
async function region(source,patched){
 const at=unique(source,clinicHead),fn=unique(source,signature);
 requireMatch(fn<at&&unique(source,'case"study":case"clinic":')===at);
 for(const w of wrappers){
  const start=unique(source,w.prefix);
  requireMatch(start+w.length<=fn&&await sha(source.slice(start,start+w.length))===w.sha256);
 }
 const part=source.slice(at,at+length+(patched?clinicGuard.length:0));
 requireMatch(await sha(part)===(patched?afterSHA:beforeSHA));
 if(patched)requireMatch(unique(source,clinicGuard)===at+clinicHead.length);
 else requireMatch(!source.includes(clinicGuard));
 return at+clinicHead.length;
}
export async function patchClinicMain(source,{expectedMain,expectedTarget,reverse=false}={}){
 requireMatch(typeof source==='string'&&typeof reverse==='boolean'&&/^[a-f0-9]{64}$/.test(expectedMain));
 if(reverse||expectedTarget!==undefined)requireMatch(/^[a-f0-9]{64}$/.test(expectedTarget));
 requireMatch(await sha(source)===(reverse?expectedTarget:expectedMain));
 const pos=await region(source,reverse);
 const cut=(v)=>v.slice(0,pos)+v.slice(pos+clinicGuard.length);
 const add=(v)=>v.slice(0,pos)+clinicGuard+v.slice(pos);
 const body=reverse?cut(source):add(source);
 requireMatch(await region(body,!reverse)===pos);
 requireMatch((reverse?add(body):cut(body))===source);
 const digest=await sha(body);
 if(reverse||expectedTarget!==undefined)requireMatch(digest===(reverse?expectedMain:expectedTarget));
 return {body,report:{expectedMain,expectedTarget:reverse?expectedTarget:digest,reverse,
  beforeSHA,afterSHA,insertedBytes:new TextEncoder().encode(clinicGuard).length}};
}
