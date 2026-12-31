import {createHash} from 'node:crypto';
import {readOtherFacilityDistrict} from './xl-map-02-d-other-facility-references.mjs';
import {renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const PATH='/candidate-other-facility-reference',pins=['revision','manifestDigest','districtId'],same=(a,b)=>pins.every(k=>a?.[k]===b?.[k]),id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/.test(s);
const headers={'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'",'X-Content-Type-Options':'nosniff'},deny=status=>new Response(null,{status,headers});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createOtherFacilityPreviewHandler({manifest,expectedManifestDigest,authorize,readCurrentPin,readDistrict}={}){
 const {digest,...body}=manifest??{};
 if(!hex(digest)||digest!==expectedManifestDigest||h(body)!==digest||body.scope!=='other-facility-reference-national-index-v1'||body.formalWriteAuthorized!==false||body.actualFacilityCount!==null||body.templates?.length!==7||[authorize,readCurrentPin,readDistrict].some(f=>typeof f!=='function'))throw Error('original source-bound preview required');
 return async req=>{
  const u=new URL(req.url),svg=u.pathname===PATH+'/svg';if(!svg&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const q=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),buildingId=u.searchParams.get('buildingId'),templateId=u.searchParams.get('templateId'),levelText=u.searchParams.get('level'),level=levelText===null?null:Number(levelText),extras=['buildingId','templateId','level'].filter(k=>u.searchParams.has(k));
  if([...u.searchParams.keys()].length!==pins.length+extras.length||[...pins,...extras].some(k=>u.searchParams.getAll(k).length!==1)||!/^[a-f0-9]{40}$/.test(q.revision)||!hex(q.manifestDigest)||!id(q.districtId)||buildingId!==null&&!id(buildingId)||templateId!==null&&!id(templateId)||buildingId&&templateId||level!==null&&(!Number.isSafeInteger(level)||level<1||String(level)!==levelText)||svg&&(!(buildingId||templateId)||level===null))return deny(400);
  try{
   if(await authorize(req,q)!==true)return deny(403);if(!same(q,await readCurrentPin(q.districtId))||q.manifestDigest!==digest||q.revision!==manifest.revision)return deny(409);
   const ref=manifest.districts.find(d=>d.districtId===q.districtId);if(!ref)return deny(404);
   const d=readOtherFacilityDistrict({manifest,expectedManifestDigest:digest,districtId:q.districtId,json:await readDistrict({districtId:q.districtId,digest:ref.digest})});
   if(!same(q,await readCurrentPin(q.districtId)))return deny(409);if(await authorize(req,q)!==true)return deny(403);if(!d)return deny(503);
   const selected=buildingId?d.sourceRows.find(r=>r.id===buildingId):templateId?manifest.templates.find(t=>t.referenceTemplateId===templateId):null;
   if((buildingId||templateId)&&!selected)return deny(404);
   const p=selected?.plan,placement=p?.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',levels=p?(placement==='existing-envelope'?p.existingPlateFloorPlans:p.unplacedAlternative?.levelPlans):[];
   if(level!==null&&!levels.some(f=>f.level===level))return deny(404);
   if(svg){const image=renderCandidateFloorSVG(p,placement,level);return image?new Response(image,{headers:{...headers,'Content-Type':'image/svg+xml; charset=utf-8'}}):deny(404)}
   const qs=extra=>esc(PATH+'?'+new URLSearchParams({...q,...extra})),hidden=pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(q[k])+'">').join(''),sel=buildingId?{buildingId}:templateId?{templateId}:{};
   const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>其他非住宅功能候选</title><style>body{font:16px system-ui;max-width:960px;margin:auto;padding:1rem;box-sizing:border-box;overflow-wrap:anywhere}img{width:100%;height:auto;display:block}nav a{margin:.5em;display:inline-block}select,button{max-width:100%}</style><h1>其他非住宅功能候选 · '+esc(q.districtId)+'</h1><p>实际地权、使用性质、经营容量、人员设备、新入口未知。无实际实体源类型仅供模板参考，不生成设施记录。</p><form method="get">'+hidden+'<label>原地图源设施 <select name="buildingId">'+d.sourceRows.map(r=>'<option value="'+esc(r.id)+'"'+(r.id===buildingId?' selected':'')+'>'+esc(r.sourceAuthoredSlot.sourceName)+' · '+esc(r.id)+'</option>').join('')+'</select></label><button>查看原源候选</button></form><form method="get">'+hidden+'<label>无源参考模板 <select name="templateId">'+manifest.templates.map(t=>'<option value="'+esc(t.referenceTemplateId)+'"'+(t.referenceTemplateId===templateId?' selected':'')+'>'+esc(t.programme)+'</option>').join('')+'</select></label><button>查看无源模板</button></form>'+(selected?'<h2>'+esc(selected.programme)+'</h2><p>'+(templateId?'无源参考：没有原建筑ID、地址或原地块。':selected.sourceAuthoredSlot.sourceLabelOnly?'原地图为retail且精确作者标记住宿字样；不代表实际旅馆业务或客房登记。':'原精确编写地标；未核实际邮政业务。')+'</p><nav aria-label="候选楼层">'+levels.map(f=>'<a href="'+qs({...sel,level:f.level})+'">'+f.level+'层</a>').join('')+'</nav>':'')+(level!==null?'<img alt="未获批准的功能参考平面" src="'+esc(PATH+'/svg?'+new URLSearchParams({...q,...sel,level}))+'">':'')+'</html>';
   return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
