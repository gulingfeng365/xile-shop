// Authorized read-only immutable source and byte validation. No live player operations.
async()=>{
const pin={"version":"27efe3b1-0af4-4424-87c1-084dc7b28824","sha":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3","script":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98","map":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4","html":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1","pocket":"a3f7e8684851528dc84ad7a8b46eae539c4ca7c379c00f043e8ff74d4e40e32f"},suffix="-r137-notebook-hold-notice-v1",h=[{"before":" const notebookKey='owned-notebook';","after":" const notebookKey='owned-notebook';\n const notebookHeldNotice='已拿出自己的笔记本。点「翻看」，可打开正式个人记录。';"},{"before":"   reset();key='';shown=false;pad.hidden=true;delete canvas.dataset.item\n  }\n }\n function set(item){","after":"   reset();key='';shown=false;pad.hidden=true;delete canvas.dataset.item;\n   if(byId('status')?.textContent===notebookHeldNotice)tell('')\n  }\n }\n function set(item){"},{"before":"   tell('已拿出自己的笔记本。点「翻看」，可打开正式个人记录。');","after":"   tell(notebookHeldNotice);"}];
const prefix='/accounts/'+accountId+'/workers';
const [q,t]=await Promise.all([cloudflare.request({method:'GET',path:prefix+'/workers/xile-world63-official/versions/'+pin.version,query:{include:'modules'}}),cloudflare.request({method:'GET',path:prefix+'/scripts/xile-world63-official/deployments'})]);
const v=q.result;if(v?.id!==pin.version||v.modules?.length!==1||v.modules[0].name!=='worker.mjs')throw Error('wrong immutable version');
const b=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),raw=b(v.modules[0].content_base64),de=new TextDecoder(),en=new TextEncoder(),worker=de.decode(raw);
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',s)),c=>c.toString(16).padStart(2,'0')).join('');
if(await sha(raw)!==pin.sha||await sha(en.encode(worker))!==pin.sha)throw Error('wrong R137 bytes');
const items=s=>Array.from(s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g),m=>[m[1],m[2]]);
const get=(s,p)=>{const l=items(s).filter(x=>x[0]===p);if(l.length!==1)throw Error('missing unique '+p);return l[0][1];};
const unzip=async z=>new Uint8Array(await new Response(new Blob([b(z)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const zip=async s=>new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const oldMap=de.decode(await unzip(get(worker,'/city2d.js')));
const pocketImport=oldMap.split('\n').find(l=>l.startsWith('import ')&&l.includes('city2d-pocket.js?v='));
if(!pocketImport||!oldMap.includes("const tell=s=>{$('status').textContent=s};"))throw Error('original status or import path not identified');
const beforePath=pocketImport.match(/'\.\/city2d-pocket\.js\?v=[^']+'/)?.[0];if(!beforePath)throw Error('exact import not match');
const plan=[
 {path:'/city2d-pocket.js',before:pin.pocket,edits:h},
 {path:'/city2d.js',before:pin.map,edits:[{before:beforePath,after:beforePath.slice(0,-1)+suffix+"'"}]},
 {path:'/open-world.html',before:pin.html,edits:[{before:'src="'+pin.script+'"',after:'src="'+pin.script+suffix+'"'}]}
];
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique source '+a);return s.replace(a,b);};
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('original bounds '+a);return s.slice(i,j);};
const f=s=>({set:cut(s," function clearNotebook(){"," const intro=dialog.querySelector(':scope > p')"),
 closeHandlers:cut(s,"  document.addEventListener('visibilitychange',()=>{","  window.addEventListener('pageshow',event=>{"),
 noticeDecl:s.split('\n').find(x=>x.includes("const notebookHeldNotice="))??''});
let next=worker;const proof=[],restore=[],snips={};
for(const x of plan){
 const orig=get(worker,x.path),raw=await unzip(orig),s=de.decode(raw);
 if(await sha(raw)!==x.before)throw Error('wrong source '+x.path);
 let p=s;for(const e of x.edits)p=once(p,e.before,e.after);
 let undo=p;for(const e of [...x.edits].reverse())undo=once(undo,e.after,e.before);if(undo!==s)throw Error('text rollback failed');
 if(x.path==='/city2d-pocket.js'){snips.base=f(s);snips.candidate=f(p);if(!s.includes("document.getElementById(id)")&&!s.includes("document.getElementById("))throw Error('missing DOM resolver');}
 if(x.path==='/open-world.html'&&!s.includes('<p role="status" id="status">'))throw Error('real status missing');
 const z=await zip(p);let c='';for(const byte of z)c+=String.fromCharCode(byte);c=btoa(c);
 const back=await unzip(c);if(de.decode(back)!==p)throw Error('gzip mismatch');
 next=once(next,orig,c);restore.push({orig,c});
 proof.push({path:x.path,before:x.before,after:await sha(back),lines:x.edits.map(e=>s.slice(0,s.indexOf(e.before)).split('\n').length),edits:x.edits});
}
const before=items(worker),after=items(next),changed=before.flatMap(([p,x],i)=>x!==after[i]?.[1]?[p]:[]);
if(before.length!==after.length||before.some(([p],i)=>p!==after[i][0])||changed.length!==3||plan.some(x=>!changed.includes(x.path)))throw Error('unintended embedded difference');
let reverse=next;for(const {orig,c} of [...restore].reverse())reverse=once(reverse,c,orig);if(reverse!==worker)throw Error('old Worker not recovered');
const t0=t.result?.deployments?.[0];
return {version:pin.version,traffic:{id:t0?.id,versions:t0?.versions},archive:pin.sha,candidate:await sha(en.encode(next)),rollback:await sha(en.encode(reverse)),mapVersion:pin.script+suffix,
 unchanged:before.length-changed.length,assets:proof,snippets:snips};
}
