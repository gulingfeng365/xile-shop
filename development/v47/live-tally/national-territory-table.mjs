// Read-only national territorial registry. C38 polling buckets and simulation
// place names are deliberately not a source of statutory territory.
import {normalizeTerritoryManifest,territoryManifestRoot} from './chamber-directory.mjs';

const TIERS=Object.freeze(['federal','state','city','district']);
const TIER_LABELS=Object.freeze({federal:'联邦',state:'州',city:'市',district:'区'});
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HASH=/^[a-f0-9]{64}$/;
const WORLD_MAX_MS=253402271999999;
const F=Object.freeze;
const valid=(x,re)=>typeof x==='string'&&re.test(x)&&x.normalize('NFC')===x;
const validTime=x=>Number.isSafeInteger(x)&&x>=0&&x<=WORLD_MAX_MS;
const order=(a,b)=>a<b?-1:a>b?1:0;
const noRows=F([]);
const wait=F({title:'全国政区表',status:'awaiting-official-directory',revision:null,version:null,asOfWorldMs:null,rows:noRows});
const unavailable=F({...wait,status:'directory-unavailable'});
const failure=code=>Object.assign(new Error('territory-table:'+code),{code});

// Validation only: never authorizes, signs, persists or activates the draft.
export async function prepareNationalTerritoryDraft(input){
 const manifest=normalizeTerritoryManifest(input);
 return F({status:'unsigned-draft',manifest,root:await territoryManifestRoot(manifest)});
}

function html(view){
 const esc=s=>s.replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const heading='<h1>全国政区表</h1>';
 let main;
 if(view.status==='official'){
  const rows=view.rows.map(r=>'<tr><th scope="row">'+esc(r.id)+'</th><td>'+r.level+'</td><td>'+esc(r.parentId??'—')+
   '</td><td>'+r.lineage.map(esc).join(' › ')+'</td></tr>').join('');
  main='<p>政区版本：'+esc(view.revision)+'</p><div class="sheet"><table><caption>已核定的联邦、州、市、区</caption>'+
   '<thead><tr><th scope="col">编号</th><th scope="col">层级</th><th scope="col">上级编号</th><th scope="col">隶属链</th></tr></thead>'+
   '<tbody>'+rows+'</tbody></table></div>';
 }else main='<p>'+({ 'awaiting-official-directory':'目前没有已核定的全国政区目录。', 'directory-unavailable':'暂时无法核验全国政区目录。' }[view.status])+'</p>';
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>全国政区表</title><style>body{max-width:68rem;margin:2rem auto;padding:0 1rem;font:1rem/1.55 system-ui,sans-serif}'+
  '.sheet{overflow:auto}table{border-collapse:collapse;width:100%}caption{text-align:left;padding:.5rem 0}'+
  'td,th{text-align:left;border:1px solid #aaa;padding:.55rem .75rem}</style></head><body><main>'+heading+main+'</main></body></html>';
}

// Verify the D1 manifest via the existing createChamberTerritoryDirectory
// with trusted key bindings. The pin must be read from server-controlled
// configuration, never URL parameters or a request body. null means absent.
export function createNationalTerritoryTable({directory,readApprovedPin}={}){
 if(typeof directory?.read!=='function'||typeof readApprovedPin!=='function')throw failure('missing-trusted-bindings');

 async function approved(pin){
  if(!pin||!valid(pin.revision,ID)||!valid(pin.expectedRoot,HASH)||!validTime(pin.frozenWorldMs))throw failure('invalid-approved-pin');
  const {revision,expectedRoot,frozenWorldMs}=pin;
  const result=await directory.read({revision,expectedRoot,frozenWorldMs});
  const d=result?.verifierDirectory;
  if(d?.approved!==true||d.revision!==revision||d.frozenWorldMs!==frozenWorldMs||
    !Array.isArray(d.units)||d.units.length<4||d.units.length>8192||typeof result?.readTerritory!=='function')throw failure('invalid-approved-directory');
  return {revision,expectedRoot,frozenWorldMs,d,result};
 }

 async function snapshot(){
  const pin=await readApprovedPin();
  if(pin===null)return wait;
  const {revision,expectedRoot,frozenWorldMs,d,result}=await approved(pin);
  let version;
  const rows=d.units.map(({id,tier,parentId})=>{
   const entry=result.readTerritory(tier,id);
   const ancestry=entry?.lineage;
   const tierIndex=TIERS.indexOf(tier);
   if(tierIndex<0||!valid(id,ID)||entry?.official!==true||entry.root!==expectedRoot||
      !Number.isSafeInteger(entry.version)||entry.version<1||!Array.isArray(ancestry)||
      ancestry.length!==tierIndex+1||
      ancestry.some((x,i)=>x.tier!==TIERS[i]||x.parentId!==(ancestry[i-1]?.id??null)||!valid(x.id,ID))||
      ancestry.at(-1)?.id!==id||ancestry.at(-1)?.parentId!==parentId)throw failure('unverified-territorial-lineage');
   if(version===undefined)version=entry.version;
   if(version!==entry.version)throw failure('inconsistent-directory-version');
   return F({id,tier,level:TIER_LABELS[tier],parentId,lineage:F(ancestry.map(p=>p.id))});
  });
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw failure('duplicate-directory-id');
  rows.sort((a,b)=>TIERS.indexOf(a.tier)-TIERS.indexOf(b.tier)||order(a.id,b.id));
  return F({title:'全国政区表',status:'official',revision,version,asOfWorldMs:frozenWorldMs,rows:F(rows)});
 }

 // Closed-over signed scope only. This is a territorial lookup, not an
 // assertion that a given person is eligible or allowed to publish.
 async function resolveScope({id,tier}={}){
  if(!valid(id,ID)||!TIERS.includes(tier))return null;
  const pin=await readApprovedPin();
  if(pin===null)return null;
  const {result,revision,expectedRoot,frozenWorldMs}=await approved(pin);
  const x=result.readTerritory(tier,id);
  if(!x)return null;
  if(x.official!==true||x.root!==expectedRoot||x.lineage?.at(-1)?.id!==id||
     x.lineage.at(-1).tier!==tier)throw failure('unverified-territory-scope');
  return F({id,tier,directoryRevision:revision,directoryRoot:expectedRoot,frozenWorldMs,
    lineage:F(x.lineage.map(p=>p.id))});
 }

 async function handle(request){
  const page=/\btext\/html\b/i.test(request.headers.get('Accept')??'');
  const h=new Headers({'Content-Type':(page?'text/html':'application/json')+'; charset=utf-8',
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Accept'});
  if(page)h.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'");
  if(request.method!=='GET'&&request.method!=='HEAD'){
   h.set('Allow','GET, HEAD');return new Response(null,{status:405,headers:h});
  }
  const send=(view,status)=>new Response(request.method==='HEAD'?null:(page?html(view):JSON.stringify(view)),{status,headers:h});
  try{return send(await snapshot(),200);}
  catch{return send(unavailable,503);}
 }
 return F({snapshot,resolveScope,handle});
}
