// Build-time wrapper: authenticated Preview only; production Worker bytes never change.
const xilePreviewHost=/^[a-z0-9-]+\.xile-shop\.pages\.dev$/;
const xilePreviewB64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const xilePreviewJSON=s=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(xilePreviewB64(s)));
const xilePreviewDeny=(request,code)=>{
 const headers={'cache-control':'private, no-store'};
 if(new URL(request.url).pathname==='/api/preview-health') headers['x-xile-preview-stage']=code;
 return new Response('Not found',{status:404,headers});
};
async function xilePreviewAuthorized(req,env){
 const u=new URL(req.url),team=env.XILE_PREVIEW_ACCESS_TEAM,aud=env.XILE_PREVIEW_ACCESS_AUD;
 if(u.protocol!=='https:'||!xilePreviewHost.test(u.hostname)||env.XILE_PREVIEW_MODE!=='isolated-preview-only'||!/^[-a-z0-9]+\.cloudflareaccess\.com$/.test(team??'')||!/^[a-f0-9]{64}$/.test(aud??''))return 'environment';
 const token=req.headers.get('Cf-Access-Jwt-Assertion');
 if(!token||token.length>16000||!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))return 'access-assertion';
 try{
  const [head,body,sig]=token.split('.'), h=xilePreviewJSON(head),p=xilePreviewJSON(body),now=Math.floor(Date.now()/1000);
  const issuer='https://'+team, isAud=Array.isArray(p.aud)&&p.aud.includes(aud);
  if(h.alg!=='RS256')return 'access-algorithm';
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(h.kid??''))return 'access-key-format';
  if(p.iss!==issuer)return 'access-issuer';
  if(!isAud && p.aud!==aud)return 'access-audience';
  if(!Number.isSafeInteger(p.exp)||p.exp<=now)return 'access-expiry';
  if(p.nbf!==undefined&&(!Number.isSafeInteger(p.nbf)||p.nbf>now))return 'access-not-before';
  let jwk;
  // Preview cannot fetch some Cloudflare Access team endpoints from Workerd.
  // CI fetches the exact HTTPS team's public keys after API preflight.
  if(typeof XILE_PREVIEW_JWKS!=='undefined'){
    if(XILE_PREVIEW_JWKS.team!==team||!Number.isSafeInteger(XILE_PREVIEW_JWKS.built_at)
      ||XILE_PREVIEW_JWKS.built_at>now+300||now-XILE_PREVIEW_JWKS.built_at>3_024_000)return 'access-key-bundle';
    jwk=XILE_PREVIEW_JWKS.keys.find(k=>k.kid===h.kid&&k.kty==='RSA');
  }else{
    let cert;
    try{cert=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'error',headers:{accept:'application/json'}});}
    catch{return 'access-key-network';}
    if(!cert.ok)return 'access-key-fetch';
    try{
      const keys=(await cert.json()).keys;
      if(!Array.isArray(keys))return 'access-key-format';
      jwk=keys.find(k=>k?.kid===h.kid&&k.kty==='RSA');
    }catch{return 'access-key-json';}
  }
  if(!jwk)return 'access-key-id';
  if(!/^[A-Za-z0-9_-]{128,1024}$/.test(jwk.n??'')||!/^[A-Za-z0-9_-]{2,16}$/.test(jwk.e??''))return 'access-key-format';
  try{
    const keyData={kty:'RSA',n:jwk.n,e:jwk.e};
    const key=await crypto.subtle.importKey('jwk',keyData,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,xilePreviewB64(sig),new TextEncoder().encode(head+'.'+body))?'ok':'access-signature';
  }catch{return 'access-key-import';}
 }catch{return 'access-verification';}
}
const xilePreviewBase=pages_template_worker_default;
const xilePreviewWorker={async fetch(request,env,ctx){
 const gate=await xilePreviewAuthorized(request,env);
 if(gate!=='ok')return xilePreviewDeny(request,gate);
 const u=new URL(request.url);
 // No app handler (including authenticated GETs or protected HTML) can touch a
 // misbound database before all three synthetic scope records are verified.
 for(const name of ['XILE_DB','XILE_WORLD_DB','XILE_ELECTION_DB']){
   try{
     const row=await env[name]?.prepare("SELECT binding FROM xile_preview_identity WHERE scope='isolated-preview-only'").first();
     if(row?.binding!==name)return xilePreviewDeny(request,'database-marker');
   }catch{return xilePreviewDeny(request,'database-check')}
 }
 if(u.pathname==='/api/preview-npc-v2-witness'||u.pathname==='/api/preview-c38-worker-d1-chain'||u.pathname==='/api/preview-c38-cloud-all500'){
   const token=request.headers.get('X-Xile-Witness-Token')??'';
   if(request.method!=='POST'||!/^[a-f0-9]{6,32}\.xile-shop\.pages\.dev$/.test(u.hostname)
      ||u.search||typeof xilePreviewWitness==='undefined'||Date.now()/1000>=xilePreviewWitness.expires
      ||!/^[a-f0-9]{64}$/.test(token))return xilePreviewDeny(request,'method');
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
   const expected=xilePreviewWitness.tokenPin;
   let difference=0;
   for(let i=0;i<hash.length;i++)difference|=hash[i]^parseInt(expected.slice(i*2,i*2+2),16);
   if(difference)return xilePreviewDeny(request,'method');
   if(u.pathname==='/api/preview-c38-cloud-all500'){
     if(typeof xileC38PreviewChain!=='function'||typeof xileC38PreviewChain.full!=='function')return xilePreviewDeny(request,'method');
     const step=request.headers.get('X-Xile-Full-Step')??'',raw=request.headers.get('X-Xile-Full-Batch')??'';
     if(!['init','batch','finish','cleanup'].includes(step)||(step==='batch'?!/^([0-9]|[1-9][0-9]|1[01][0-9]|12[0-4])$/.test(raw):raw!==''))return xilePreviewDeny(request,'method');
     const result=await xileC38PreviewChain.full(env.XILE_ELECTION_DB,XILE_PREVIEW_BUILD,step,raw?Number(raw):null);
     return Response.json({...result,build:XILE_PREVIEW_BUILD},
      {status:result.ok?200:503,headers:{'cache-control':'private, no-store'}});
   }
   if(u.pathname==='/api/preview-c38-worker-d1-chain'){
     if(typeof xileC38PreviewChain!=='function')return xilePreviewDeny(request,'method');
     const result=await xileC38PreviewChain(env.XILE_ELECTION_DB,XILE_PREVIEW_BUILD);
     return Response.json({...result,build:XILE_PREVIEW_BUILD},
      {status:result.ok?200:503,headers:{'cache-control':'private, no-store'}});
   }
   const data=await xilePreviewWitness.runPreviewNpcShard();
   const c38Baseline=xilePreviewWitness.runC38?await xilePreviewWitness.runC38():null;
   return Response.json({...data,...(c38Baseline?{c38Baseline}:{}),build:XILE_PREVIEW_BUILD},{headers:{'cache-control':'private, no-store'}});
 }
 if(u.pathname==='/api/preview-health'){
   if(request.method!=='GET')return xilePreviewDeny(request,'method');
   return Response.json({build:XILE_PREVIEW_BUILD,scope:'isolated-preview-only',databases:3},{headers:{'cache-control':'private, no-store'}});
 }
 if(typeof xilePreviewGovernance!=='undefined'){
   const governance=await xilePreviewGovernance(request,env);
   if(governance)return governance;
 }
 return xilePreviewBase.fetch(request,env,ctx);
}};
export default xilePreviewWorker;
