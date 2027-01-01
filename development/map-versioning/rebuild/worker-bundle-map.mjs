// Integration point for the existing authenticated Worker, not a Worker
// entry or a preview. No filesystem, network client, test identity, storage
// binding, release authority or entitlement is implemented here.
import {expectRevision,requirePin} from '../../../site/city2d-map-contract.js';

const bytes=new TextEncoder();
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
  n=>n.toString(16).padStart(2,'0')).join('');
const sha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const check=ok=>{if(!ok)throw Error('unavailable national release')};
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const refused=status=>new Response(null,{status,headers});
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const scenePaths=new Set(['scene/pose','scene/metro','scene/air','scene/link','scene/search','scene/guide','scene/crowd']);

function policy(csp,prefix) {
  const parts=csp?.split(';');
  const match=parts?.filter(s=>/^\s*connect-src\s/i.test(s))??[];
  check(match.length===1&&!/['"]none['"]|,|\*/.test(match[0])&&!match[0].includes('/world63-map/'));
  parts[parts.indexOf(match[0])]=match[0].trimEnd()+' '+prefix;
  return parts.join(';');
}

// bundleDigest must come from the pinned owner deployment, never from a
// request or the descriptor itself. readActive must validate the current
// authoritative #32 activation (or return null while this map is inactive).
// The original scene owner still validates the character, pin and sequence
// at its own commit point. A verified account alone cannot move or board.
export async function createReviewedMapAssets({bundle,bundleDigest,origin,readActive,authorize,readAsset,scene}) {
  const data=structuredClone(bundle);
  check(sha(bundleDigest)&&await digest(bytes.encode(JSON.stringify(data)+'\n'))===bundleDigest&&
    data.format==='xl-map-02-owner-handoff-v1'&&data.status==='candidate'&&data.releaseApproved===false&&
    data.authorizesWrite===false&&[readActive,authorize,readAsset,scene].every(fn=>typeof fn==='function'));
  const pin=Object.freeze({...requirePin(data.pin)}),prefix='/world63-map/'+pin.revision+'/';
  check(/^xl-map-02-[0-9a-f]{24}$/.test(pin.revision)&&data.prefix===prefix&&
    new URL(origin).origin===origin&&new URL(origin).protocol==='https:');
  const browser='/world63-assets/national/'+pin.revision+'/';
  check(data.browser?.prefix===browser&&data.browser.links?.length===3);
  const allowed=new Set(['manifest.json','directory.json']);
  for(const id of data.districtIds){
    check(/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(id));
    allowed.add('districts/'+id+'.json');
  }
  check(allowed.size===298&&data.resources.length===298&&data.districtIds.length===296);
  const files=new Map();
  for(const row of data.resources){
    check(allowed.delete(row.path)&&sha(row.digest)&&Number.isSafeInteger(row.bytes)&&row.bytes>0&&
      row.bytes<=(row.path==='directory.json'?32:16)*1024*1024);
    files.set(row.path,row);
  }
  check(files.get('manifest.json').digest===pin.manifestDigest&&files.get('directory.json').digest===data.directoryDigest);
  async function active(env) {
    const current=await readActive(env);
    if(current===null)return null;
    check(current?.status==='verified-active'&&current.bundleDigest===bundleDigest&&sha(current.releaseDigest));
    expectRevision(current.pin,pin);
    return current.releaseDigest;
  }
  // Decorate only the successful authorized original response. Leave auth
  // errors, redirects, legacy APIs and all unrelated controls untouched.
  async function page(request,response,env) {
    const url=new URL(request.url);
    if(url.pathname!=='/open-world'||request.method!=='GET'||response.status!==200)return response;
    try {
      check(url.origin===origin);
      const release=await active(env);
      if(!release)return response;
      const user=await authorize(request,env);
      if(typeof user!=='string'||!user.length)return refused(401);
      const h=new Headers(response.headers);
      check(/^text\/html(?:;|$)/i.test(h.get('Content-Type')));
      let text=await response.text();
      check(text.split('</head>').length===2&&text.includes('data-world63-owner-play')&&
        text.includes('data-nation="63"')&&!text.includes('nationalMapBinding'));
      // Keep the exact authorized shell including its live owner decorations.
      // Only switch its three public startup links into the new namespace.
      const seen=new Set();
      text=text.replace(/\b(href|src)="\/world63-assets\/(city2d(?:-build)?\.(?:css|js))(?:\?[^"]*)?"/g,
        (old,attr,name)=>{
          const links=data.browser.links.filter(src=>src.startsWith(browser+name+'?'));
          check(links.length===1&&!seen.has(name)&&/\?v=[A-Za-z0-9_.-]+$/.test(links[0]));
          seen.add(name);
          return attr+'="'+links[0]+'"';
        });
      check(seen.size===3);
      if(origin==='https://xn--fjqs1p.shop'){
        const start='<script type="module" src="'+browser+'city2d.js?';
        if(text.split(start).length===2){
          const recovery='<script defer src="'+browser+'city2d-entry-recovery.js?v=1"></script>';
          text=text.replace(start,recovery+start)
            .replace('id="world63LoadingText" role="status">正在同步你的位置和世界时间。','id="world63LoadingText" role="status">正在下载街区地图。');
        }
      }
      const config=json({mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest});
      const body=text.replace('</head>','<script id="nationalMapBinding" type="application/json">'+config+'</script></head>');
      h.set('Content-Security-Policy',policy(h.get('Content-Security-Policy'),origin+prefix));
      h.set('Cache-Control',headers['Cache-Control']);
      for(const key of ['Content-Length','Content-Encoding','ETag','Content-MD5','Digest'])h.delete(key);
      check(await active(env)===release);
      return new Response(body,{headers:h});
    }catch{return refused(503)}
  }
  async function map(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith('/world63-map/'))return null;
    if(url.origin!==origin||!url.pathname.startsWith(prefix)||url.search)return refused(404);
    const path=url.pathname.slice(prefix.length),ref=files.get(path);
    if(!ref&&!scenePaths.has(path))return refused(404);
    if(!(ref?['GET','HEAD']:['GET','POST']).includes(request.method))return refused(405);
    try {
      const user=await authorize(request,env);
      if(typeof user!=='string'||!user.length)return refused(401);
      const release=await active(env);
      if(!release)return refused(404);
      if(ref){
        // Never turn request paths into arbitrary keys. Bind the approved
        // immutable object and recheck its exact decoded bytes on each read.
        const payload=await readAsset(prefix+ref.path,env);
        check(payload instanceof ArrayBuffer||payload instanceof Uint8Array);
        const copy=new Uint8Array(payload instanceof ArrayBuffer?payload.slice(0):payload);
        check(copy.byteLength===ref.bytes&&await digest(copy)===ref.digest&&await active(env)===release);
        return new Response(request.method==='HEAD'?null:copy,{headers:{...headers,
          'Content-Type':'application/json; charset=utf-8','ETag':'"'+ref.digest+'"'}});
      }
      if(request.headers.get('If-Match')!=='"'+pin.manifestDigest+'"')return refused(412);
      if(request.method==='POST'&&(request.headers.get('Origin')!==origin||
        request.headers.get('Content-Type')!=='application/json'))return refused(403);
      const reply=await scene(request,env,{user,action:path.slice(6),pin,bundleDigest,releaseDigest:release});
      check(reply instanceof Response&&!reply.redirected&&reply.status>=200&&
        /^application\/json(?:;|$)/i.test(reply.headers.get('Content-Type'))&&await active(env)===release);
      return new Response(reply.body,{status:reply.status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
    }catch{return refused(503)}
  }
  return Object.freeze({page,map});
}
