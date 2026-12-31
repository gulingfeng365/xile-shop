// Lab authorization guard. It runs before all route matching and asset fallback.
const xileLabAssets = new Set([
 'civic.html','civic.css','civic.js',
 'work.html','work.css','work.js',
 'occupations.html','occupations.css','occupations.js','occupation-engine.js','occupation-catalog.js',
 'national-life.html',
 'population-lab.html','population-lab.css','population-lab.js','population-lab.json',
 'market.html','market.js',
 'city-scene.html','city2d.css','city2d.js','city2d-art.js','city2d-world.js','city2d-fixture.js'
]);
const xileLabAliases = new Map([
 ['civic','civic'],['work','work'],['occupations','occupations'],
 ['population-lab','population'],['market','market']
]);
const xileLabRootAssets = new Set([
 'city2d-urban-apartment-panel.js','city2d-urban-apartment-catalogue.js',
 'civic.css','civic.js','work.css','work.js','occupations.css','occupations.js','occupation-engine.js','occupation-catalog.js',
 'population-lab.css','population-lab.js','population-lab.json','market.js','city2d-world.js','city2d-fixture.js'
]);
function xileLabRoute(request) {
 const url=new URL(request.url);
 let path=url.pathname;
 for(let i=0;i<5;i++){
  let decoded;try{decoded=decodeURIComponent(path);}catch{return null;}
  if(decoded===path)break;path=decoded;
 }
 const pieces=[];
 for(const part of path.replaceAll('\\','/').toLowerCase().split('/')){
  if(!part||part==='.')continue;
  if(part==='..'){pieces.pop();continue;}
  pieces.push(part);
 }
 const normalized='/'+pieces.join('/');
 if(normalized==='/api/world/lab-access')return {access:true};
 if(normalized==='/lab'||normalized==='/lab.html'||normalized==='/lab.css'||normalized==='/lab.js'){
  return {asset:normalized==='/lab'?'/lab.html':normalized,
    unsafe:path!==normalized&&url.pathname!==normalized}; 
 }
 if(pieces.includes('_labs')){
  if(pieces.length!==2||pieces[0]!=='_labs')return {gone:true};
  const file=pieces[1], chosen=file.includes('.')?file:file+'.html';
  if(!xileLabAssets.has(chosen))return {gone:true};
  return {asset:'/_labs/'+chosen,frame:true,unsafe:path!==normalized&&url.pathname!==normalized};
 }
 if(pieces.length===1){
  const raw=pieces[0], page=raw.endsWith('.html')?raw.slice(0,-5):raw;
  if(xileLabAliases.has(page))return {alias:xileLabAliases.get(page)};
  if(xileLabRootAssets.has(raw))return {gone:true};
 }
 if(normalized==='/api/bank' && url.searchParams.get('view')==='market')return {allowOwnerPass:true};
 return null;
}
async function xileLabGate(request,env){
 const route=xileLabRoute(request);
 if(!route)return null;
 const head={'cache-control':'private, no-store','vary':'Cookie','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff'};
 const missing=()=>route.access?json({available:false},404,head):new Response('找不到这个页面。',{status:404,headers:{...head,'content-type':'text/plain; charset=utf-8'}});
 if(!['GET','HEAD'].includes(request.method)||route.gone||route.unsafe||!env.XILE_OWNER_UID)return missing();
 try{
  const {user}=await currentUser(request,env);
  if(user?.id!==env.XILE_OWNER_UID)return missing();
  if(route.access)return json({available:true},200,head);
  if(route.allowOwnerPass)return null;
  if(route.alias)return new Response(null,{status:303,headers:{...head,location:'/lab#'+route.alias}});
  if(!env.ASSETS)return missing();
  const u=new URL(request.url);
  const asset=route.asset.endsWith('.html')?route.asset.slice(0,-5):route.asset;
  u.pathname=asset;u.search='';
  const r=await env.ASSETS.fetch(new Request(u,{method:request.method,headers:request.headers}));
  if(!r.ok)return missing();
  const h=new Headers(r.headers);
  for(const [k,v] of Object.entries(head))h.set(k,v);
  h.delete('etag');h.delete('last-modified');
  if(route.asset.endsWith('.html')){
    h.set('content-security-policy',route.frame?"frame-ancestors 'self'":"frame-ancestors 'none'");
  }
  return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:h});
 }catch{return missing();}
}
