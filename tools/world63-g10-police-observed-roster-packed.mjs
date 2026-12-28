// Exact R838 independent observed police roster source candidate; no upload,
// deployment, formal roster or permission operation. Six isolated/pilot
// modules carry the same inlined routines; review with their owners separately.
export const routineSteps=[
  {
    "before": "  if(f.crew.length!==5)return {...f,crew:undefined};\n  const crew=Array.from(f.crew,(entry,slot)=>{\n   const q=publicCandidate(entry,i,slot);\n   if(!q)return null;",
    "after": "  // Police observations can be partial. Keep each verified fixed slot,\n  // distinguish an explicit null entry from missing/invalid evidence, and\n  // never convert either into an occupied slot or proof of vacancy.\n  const police=f.sector===1&&i%12===1&&f.city===Math.floor(i/12);\n  if(f.crew.length!==5&&(!police||f.crew.length>5))return {...f,crew:undefined};\n  const crew=Array.from(police?{length:5}:f.crew,(_,slot)=>{\n   const entry=f.crew[slot],q=publicCandidate(entry,i,slot);\n   if(!q)return police?(entry===null?null:undefined):null;"
  },
  {
    "before": "  return {...f,crew:crew.every(Boolean)?crew:undefined};",
    "after": "  return {...f,crew:police?crew:crew.every(Boolean)?crew:undefined};"
  },
  {
    "before": "function exactCivilianRoster(p,f,n){",
    "after": "function exactPoliceRoster(p,f,n){\n return p.index!=null&&Number.isSafeInteger(p.index)&&p.id==='civic-'+p.index&&\n  p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&\n  n?.id===p.id&&n.index===p.index&&n.name===p.name;\n}\nfunction exactCivilianRoster(p,f,n){"
  },
  {
    "before": "p.id==='civic-'+p.index&&p.index===p.firm*5+p.slot&&f?.sector===1&&f.city===p.city&&\n  f.open&&!f.sealed&&n?.id===p.id&&n.index===p.index&&!n.detained&&!n.resting&&!cover);",
    "after": "exactPoliceRoster(p,f,n)&&f.open&&!f.sealed&&!n.detained&&!n.resting&&!cover);"
  },
  {
    "before": "if(!other||staff?.id!==other.id||staff.index!==other.index||staff.detained||staff.resting||\n   staff.coverStart!=null||changes[other.id]?.until>from)return false;",
    "after": "if(!other||!exactPoliceRoster(other,f,staff)||staff.detained||staff.resting||\n   staff.coverStart!=null||changes[other.id]?.until>from)return false;"
  },
  {
    "before": " // A scoped server roster can omit distant crews. In the nationwide scene\n // this is unknown, not a licence to create an occupied civilian work slot.\n // Legacy/offline previews and the independently governed police routine\n // keep their established behavior.\n // Internal legacy daybook uses raw household rows, not the public\n // company DTO. The renderer explicitly asks for observed roster evidence.\n if(national&&(observedRoster||companies.length)&&p.index!=null&&p.firm%12!==1&&\n  (observedRoster||f?.city!==undefined||f?.sector!==undefined)&&!exactCivilianRoster(p,f,n))return;",
    "after": " // A scoped server roster can omit distant crews. In the nationwide scene\n // missing or invalid evidence is unknown, not an occupied civilian or\n // police slot. Preserve true observed identities even in a partial roster.\n // Legacy/offline previews and the internal raw household daybook keep\n // their established behavior; neither supplies formal attendance proof.\n if(national&&(observedRoster||companies.length)&&p.index!=null&&\n  (observedRoster||f?.city!==undefined||f?.sector!==undefined)&&\n  !(p.firm%12===1?exactPoliceRoster(p,f,n):exactCivilianRoster(p,f,n)))return;"
  }
];
export const serverSteps={
  "pop-campus-vocational-runtime.mjs": {
    "sha": "a87f4db475c8d9cf8f0b22da0c58edf95f797d6cf9ffc29588f85d1dc9deaf5b",
    "steps": [
      {
        "before": "function c3(e,t,o){",
        "after": "function __g10ExactPoliceRoster(p,f,n){return p.index!=null&&Number.isSafeInteger(p.index)&&p.id===\"civic-\"+p.index&&p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&n?.id===p.id&&n.index===p.index&&n.name===p.name}function c3(e,t,o){"
      },
      {
        "before": "L&&(i||n.length)&&t.index!=null&&t.firm%12!==1&&(i||a?.city!==void 0||a?.sector!==void 0)&&!c3(t,a,c)",
        "after": "L&&(i||n.length)&&t.index!=null&&(i||a?.city!==void 0||a?.sector!==void 0)&&!(t.firm%12===1?__g10ExactPoliceRoster(t,a,c):c3(t,a,c))"
      },
      {
        "before": "e.id===\"civic-\"+e.index&&e.index===e.firm*5+e.slot&&t?.sector===1&&t.city===e.city&&t.open&&!t.sealed&&o?.id===e.id&&o.index===e.index&&!o.detained&&!o.resting&&!r",
        "after": "__g10ExactPoliceRoster(e,t,o)&&t.open&&!t.sealed&&!o.detained&&!o.resting&&!r"
      },
      {
        "before": "!M||v?.id!==M.id||v.index!==M.index||v.detained||v.resting",
        "after": "!M||!__g10ExactPoliceRoster(M,o,v)||v.detained||v.resting"
      }
    ]
  },
  "pop-retail-pilot-runtime.mjs": {
    "sha": "f317f47a10df5b6bb42f2e844ccc63c85b6102689635f36c213926beb101173f",
    "steps": [
      {
        "before": "function v8(e,t,n){",
        "after": "function __g10ExactPoliceRoster(p,f,n){return p.index!=null&&Number.isSafeInteger(p.index)&&p.id===\"civic-\"+p.index&&p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&n?.id===p.id&&n.index===p.index&&n.name===p.name}function v8(e,t,n){"
      },
      {
        "before": "C&&(s||o.length)&&t.index!=null&&t.firm%12!==1&&(s||a?.city!==void 0||a?.sector!==void 0)&&!v8(t,a,l)",
        "after": "C&&(s||o.length)&&t.index!=null&&(s||a?.city!==void 0||a?.sector!==void 0)&&!(t.firm%12===1?__g10ExactPoliceRoster(t,a,l):v8(t,a,l))"
      },
      {
        "before": "e.id===\"civic-\"+e.index&&e.index===e.firm*5+e.slot&&t?.sector===1&&t.city===e.city&&t.open&&!t.sealed&&n?.id===e.id&&n.index===e.index&&!n.detained&&!n.resting&&!r",
        "after": "__g10ExactPoliceRoster(e,t,n)&&t.open&&!t.sealed&&!n.detained&&!n.resting&&!r"
      },
      {
        "before": "!D||G?.id!==D.id||G.index!==D.index||G.detained||G.resting",
        "after": "!D||!__g10ExactPoliceRoster(D,n,G)||G.detained||G.resting"
      }
    ]
  },
  "pop-service-pilot-runtime.mjs": {
    "sha": "4818873e368021e40baf370934f36c59a70a49cec95c24ad32543f22a0cf6b4d",
    "steps": [
      {
        "before": "function E8(e,t,n){",
        "after": "function __g10ExactPoliceRoster(p,f,n){return p.index!=null&&Number.isSafeInteger(p.index)&&p.id===\"civic-\"+p.index&&p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&n?.id===p.id&&n.index===p.index&&n.name===p.name}function E8(e,t,n){"
      },
      {
        "before": "C&&(s||o.length)&&t.index!=null&&t.firm%12!==1&&(s||a?.city!==void 0||a?.sector!==void 0)&&!E8(t,a,l)",
        "after": "C&&(s||o.length)&&t.index!=null&&(s||a?.city!==void 0||a?.sector!==void 0)&&!(t.firm%12===1?__g10ExactPoliceRoster(t,a,l):E8(t,a,l))"
      },
      {
        "before": "e.id===\"civic-\"+e.index&&e.index===e.firm*5+e.slot&&t?.sector===1&&t.city===e.city&&t.open&&!t.sealed&&n?.id===e.id&&n.index===e.index&&!n.detained&&!n.resting&&!r",
        "after": "__g10ExactPoliceRoster(e,t,n)&&t.open&&!t.sealed&&!n.detained&&!n.resting&&!r"
      },
      {
        "before": "!k||I?.id!==k.id||I.index!==k.index||I.detained||I.resting",
        "after": "!k||!__g10ExactPoliceRoster(k,n,I)||I.detained||I.resting"
      }
    ]
  },
  "pop-catalog-staffing-runtime.mjs": {
    "sha": "4b27037c729d6e0e8004ea8089eecd1b8ed90a4da76ef9ef0c12e3de83431e18",
    "steps": [
      {
        "before": "function exactCivilianRoster(p, f, n) {",
        "after": "function __g10ExactPoliceRoster(p,f,n){return p.index!=null&&Number.isSafeInteger(p.index)&&p.id===\"civic-\"+p.index&&p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&n?.id===p.id&&n.index===p.index&&n.name===p.name}\nfunction exactCivilianRoster(p, f, n) {"
      },
      {
        "before": "if (national && (observedRoster || companies.length) && p.index != null && p.firm % 12 !== 1 && (observedRoster || f?.city !== void 0 || f?.sector !== void 0) && !exactCivilianRoster(p, f, n)) return;",
        "after": "if (national && (observedRoster || companies.length) && p.index != null && (observedRoster || f?.city !== void 0 || f?.sector !== void 0) && !(p.firm % 12 === 1 ? __g10ExactPoliceRoster(p,f,n) : exactCivilianRoster(p, f, n))) return;"
      },
      {
        "before": "p.id === \"civic-\" + p.index && p.index === p.firm * 5 + p.slot && f?.sector === 1 && f.city === p.city && f.open && !f.sealed && n?.id === p.id && n.index === p.index && !n.detained && !n.resting && !cover",
        "after": "__g10ExactPoliceRoster(p,f,n) && f.open && !f.sealed && !n.detained && !n.resting && !cover"
      },
      {
        "before": "!other || staff?.id !== other.id || staff.index !== other.index || staff.detained || staff.resting",
        "after": "!other || !__g10ExactPoliceRoster(other,f,staff) || staff.detained || staff.resting"
      }
    ]
  },
  "pop-named-market-runtime.mjs": {
    "sha": "0e01ddb3c339b3974d2b05589659b70c2894adb5491679a9697738874f2197b4",
    "steps": [
      {
        "before": "function _2(e,t,o){",
        "after": "function __g10ExactPoliceRoster(p,f,n){return p.index!=null&&Number.isSafeInteger(p.index)&&p.id===\"civic-\"+p.index&&p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&n?.id===p.id&&n.index===p.index&&n.name===p.name}function _2(e,t,o){"
      },
      {
        "before": "M&&(s||A.length)&&t.index!=null&&t.firm%12!==1&&(s||i?.city!==void 0||i?.sector!==void 0)&&!_2(t,i,a)",
        "after": "M&&(s||A.length)&&t.index!=null&&(s||i?.city!==void 0||i?.sector!==void 0)&&!(t.firm%12===1?__g10ExactPoliceRoster(t,i,a):_2(t,i,a))"
      },
      {
        "before": "e.id===\"civic-\"+e.index&&e.index===e.firm*5+e.slot&&t?.sector===1&&t.city===e.city&&t.open&&!t.sealed&&o?.id===e.id&&o.index===e.index&&!o.detained&&!o.resting&&!r",
        "after": "__g10ExactPoliceRoster(e,t,o)&&t.open&&!t.sealed&&!o.detained&&!o.resting&&!r"
      },
      {
        "before": "!S||Y?.id!==S.id||Y.index!==S.index||Y.detained||Y.resting",
        "after": "!S||!__g10ExactPoliceRoster(S,o,Y)||Y.detained||Y.resting"
      }
    ]
  },
  "pop-pilot-runtime.mjs": {
    "sha": "82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4",
    "steps": [
      {
        "before": "function exactCivilianRoster(p, f, n) {",
        "after": "function __g10ExactPoliceRoster(p,f,n){return p.index!=null&&Number.isSafeInteger(p.index)&&p.id===\"civic-\"+p.index&&p.index===p.firm*5+p.slot&&p.firm%12===1&&f?.city===p.city&&f.sector===1&&n?.id===p.id&&n.index===p.index&&n.name===p.name}\nfunction exactCivilianRoster(p, f, n) {"
      },
      {
        "before": "if (national && (observedRoster || companies.length) && p.index != null && p.firm % 12 !== 1 && (observedRoster || f?.city !== void 0 || f?.sector !== void 0) && !exactCivilianRoster(p, f, n)) return;",
        "after": "if (national && (observedRoster || companies.length) && p.index != null && (observedRoster || f?.city !== void 0 || f?.sector !== void 0) && !(p.firm % 12 === 1 ? __g10ExactPoliceRoster(p,f,n) : exactCivilianRoster(p, f, n))) return;"
      },
      {
        "before": "p.id === \"civic-\" + p.index && p.index === p.firm * 5 + p.slot && f?.sector === 1 && f.city === p.city && f.open && !f.sealed && n?.id === p.id && n.index === p.index && !n.detained && !n.resting && !cover",
        "after": "__g10ExactPoliceRoster(p,f,n) && f.open && !f.sealed && !n.detained && !n.resting && !cover"
      },
      {
        "before": "!other || staff?.id !== other.id || staff.index !== other.index || staff.detained || staff.resting",
        "after": "!other || !__g10ExactPoliceRoster(other,f,staff) || staff.detained || staff.resting"
      }
    ]
  }
};
export const exactParent={"main":"1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d","city":"3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719","shell":"8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6","routine":"2a60e816ac1b91ba8b5b1ee56936805d199ede72dfaefc3488d0472652cd9013","society":"327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101"};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(a===b||s.split(a).length!==2)throw Error('exact police roster anchor mismatch '+a.slice(0,100));return s.replace(a,b)}
function patch(s,p){for(const q of p)s=one(s,q.before,q.after);return s}
function restore(s,p){for(const q of [...p].reverse())s=one(s,q.after,q.before);return s}
// Canonical source moved the converter into routine; deployed R838 keeps
// the exact old converter in society. Patch each actual owner in place.
export const patchPoliceRosterCanonical=s=>patch(s,routineSteps);
export const restorePoliceRosterCanonical=s=>restore(s,routineSteps);
export const patchPoliceRosterRoutine=s=>patch(s,routineSteps.slice(2));
export const restorePoliceRosterRoutine=s=>restore(s,routineSteps.slice(2));
export const patchPoliceRosterConverter=s=>patch(s,routineSteps.slice(0,2));
export const restorePoliceRosterConverter=s=>restore(s,routineSteps.slice(0,2));
export function extractPoliceRosterConverter(source){
 const start=source.indexOf('const standardCrewActivities='),end=source.indexOf('import {describe}',start);
 if(start<0||end<=start||source.indexOf('function sceneCompaniesFromCrew',start)<start)throw Error('exact converter owner not found');
 return source.slice(start,end)
}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const paths={routine:'/city2d-routine.js',society:'/city2d-society.js',city:'/city2d.js',shell:'/open-world.html'};
const slot=(main,n)=>{const ms=[...main.matchAll(new RegExp('"'+esc(n)+'"\\s*:\\s*"(H4sI[A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('exact packed slot '+n);return ms[0][1]};
const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const zip=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let a='';for(let i=0;i<b.length;i+=24576)a+=String.fromCharCode(...b.subarray(i,i+24576));return btoa(a)};
function cache(s,n,h){const q=[...s.matchAll(new RegExp(esc(n)+'\\?v=[^"\'\\s<>]+','g'))];if(q.length!==1||q[0][0].includes('-g10policeroster-'))throw Error('cache '+n);const a=q[0][0],b=a+'-g10policeroster-'+h.slice(0,12);return {text:one(s,a,b),a,b}}
export async function composePoliceRosterMain(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('parent main changed');
 let changed=main;const old={},b64={},next={},packed={},hashes={};
 for(const [k,path] of Object.entries(paths)){b64[k]=slot(main,path);old[k]=await unzip(b64[k]);if(await sha(old[k])!==expect[k])throw Error('asset parent changing '+k)}
 next.routine=patchPoliceRosterRoutine(old.routine);hashes.routine=await sha(next.routine);if(restorePoliceRosterRoutine(next.routine)!==old.routine)throw Error('routine inverse');
 next.society=patchPoliceRosterConverter(old.society);hashes.society=await sha(next.society);if(restorePoliceRosterConverter(next.society)!==old.society)throw Error('society inverse');
 const city=cache(old.city,'city2d-routine.js',hashes.routine),city2=cache(city.text,'city2d-society.js',hashes.society);next.city=city2.text;hashes.city=await sha(next.city);if(one(one(next.city,city2.b,city2.a),city.b,city.a)!==old.city)throw Error('city inverse');
 const shell=cache(old.shell,'city2d.js',hashes.city);next.shell=shell.text;hashes.shell=await sha(next.shell);if(one(next.shell,shell.b,shell.a)!==old.shell)throw Error('shell inverse');
 for(const k of Object.keys(paths)){packed[k]=await zip(next[k]);if(await unzip(packed[k])!==next[k])throw Error('gzip mismatch');changed=one(changed,b64[k],packed[k])}
 let back=changed;for(const k of Object.keys(paths).reverse())back=one(back,packed[k],b64[k]);if(back!==main)throw Error('full main inverse mismatch');
 return {main:changed,sha:await sha(changed),assets:hashes,inverse:true,sourceAnchors:routineSteps.length};
}
export async function composePoliceRosterServerModules(modules,profiles=serverSteps){
 const candidates={},proof={};
 for(const [name,p] of Object.entries(profiles)){
  const s=modules[name];if(typeof s!=='string'||await sha(s)!==p.sha||s.includes('__g10ExactPoliceRoster'))throw Error('server parent anchor '+name);
  const after=patch(s,p.steps);
  if(restore(after,p.steps)!==s)throw Error('server inverse '+name);
  candidates[name]=after;proof[name]={before:p.sha,after:await sha(after),anchors:p.steps.length,inverse:true};
 }
 return {modules:candidates,proof};
}

export async function extractPoliceRosterFixture(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('parent main changed');
 const routine=slot(main,paths.routine),society=slot(main,paths.society);
 if(await sha(await unzip(routine))!==expect.routine||await sha(await unzip(society))!==expect.society)throw Error('fixture asset changed');
 const jobs=await unzip(slot(main,'/city2d-jobs.js')),start=jobs.indexOf('export function resident('),end=jobs.indexOf('\n}',start)+2;
 if(start<0||end<=start)throw Error('exact public resident function not found');
 const resident=jobs.slice(start,end);return {routine,society,resident,residentSha:await sha(resident)};
}
