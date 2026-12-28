// Isolated GET-only candidate preview over D's existing per-district reader.
// The owning map console supplies authorized pins and never loads whole map.
const path='/candidate-building-plan';
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const keys=['world','revision','manifestDigest','archiveManifestDigest','mapShardDigest','districtId'];
const same=(a,b)=>keys.every(k=>a?.[k]===b?.[k]);
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
const query=(pin,extra)=>new URLSearchParams({...pin,...extra});
const anchor=(pin,extra,text)=>'<a href="'+esc(path+'?'+query(pin,extra))+'">'+esc(text)+'</a>';
function preview(pin,index,building,placement,level,handoff){
 const b=building&&index.buildings.find(x=>x.buildingId===building),options=index.buildings.map(x=>'<option value="'+esc(x.buildingId)+'"'+(x.buildingId===building?' selected':'')+'>'+esc(x.buildingId+' · '+x.programme)+'</option>').join('');
 const floors=b?[[b.existingLevels,'existing-envelope','原包络候选'],[b.unplacedLevels,'unplaced-alternative','未放置候选']].flatMap(([levels,p,label])=>levels.map(n=>anchor(pin,{buildingId:building,placement:p,level:n},label+' '+n+'层'))).join(' '):'';
 const links=handoff===null?'<p role="status">功能容量/经济空间来源不可用，请刷新来源版本；本页不显示旧权威容量。</p>':handoff.length?'<nav aria-label="只读容量交接">'+handoff.map(x=>'<a href="'+esc(x.href)+'">'+esc(x.kind==='functional-capacity'?'查看本区功能房间容量情景':'查看本行业经济空间约束')+'</a>').join('')+'</nav>':'';
 const image=placement&&level?'<img alt="候选楼层，仅审阅" src="'+esc(path+'/svg?'+query(pin,{buildingId:building,placement,level}))+'"><p>'+anchor(pin,{buildingId:building,placement,level},'刷新本楼层')+'</p>':'';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>非住宅建筑候选</title><style>body{font:16px system-ui;margin:auto;padding:12px;max-width:1000px;background:#f6f8fc;color:#182e42}img{display:block;width:100%;height:auto;max-width:960px;margin:14px auto}select{max-width:100%;width:min(100%,420px)}a{display:inline-block;margin:4px;padding:8px;background:#deebff;color:#123855}p{overflow-wrap:anywhere}</style><h1>非住宅建筑候选 · '+esc(pin.districtId)+'</h1><p>仅作规划审阅。绿线是候选门点，不是已开通道路。未放置方案不能施工或进入。设备、人员、正式运营容量均未知。</p><form method="get" action="'+path+'">'+keys.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<label>建筑 <select name="buildingId">'+options+'</select></label><button>查看楼层</button></form><p>原区可审阅建筑 '+index.buildings.length+' 栋；边界排除 '+index.excludedBoundaryBuildings+'；交互标记 '+index.legacyInteractions.length+'（实际占地未知，不按物理建筑展示）</p><nav>'+floors+'</nav>'+links+image+'<p>地图版本 '+esc(pin.revision)+' · 区摘要 '+esc(index.archiveDigest)+'</p></html>';
}
export function createCandidatePlanPreviewHandler({authorize,readCurrentPin,reader,readOwnerHandoffLinks=null}={}){
 if(typeof authorize!=='function'||typeof readCurrentPin!=='function'||typeof reader?.readDistrictIndex!=='function'||typeof reader?.readBuildingFloor!=='function')throw Error('owner scoped reader required');
 return async req=>{
  const u=new URL(req.url),svg=u.pathname===path+'/svg';if(!svg&&u.pathname!==path)return deny(404);if(req.method!=='GET')return deny(405);
  const allowed=[...keys,'buildingId','placement','level'];
  if([...u.searchParams.keys()].some(k=>!allowed.includes(k)||u.searchParams.getAll(k).length!==1)||keys.some(k=>u.searchParams.getAll(k).length!==1))return deny(400);
  const pin=Object.fromEntries(keys.map(k=>[k,u.searchParams.get(k)])),buildingId=u.searchParams.get('buildingId'),placement=u.searchParams.get('placement'),levelText=u.searchParams.get('level'),level=levelText===null?null:Number(levelText);
  if(pin.world!=='YD'||!/^YD-[A-Z0-9-]+$/.test(pin.districtId)||!/^([0-9a-f]{40})$/.test(pin.revision)||!['manifestDigest','archiveManifestDigest','mapShardDigest'].every(k=>hex(pin[k]))||
   buildingId!==null&&!/^[A-Za-z0-9:_-]{1,100}$/.test(buildingId)||(placement!==null||level!==null||svg)&&(!buildingId||!['existing-envelope','unplaced-alternative'].includes(placement)||!Number.isSafeInteger(level)||level<1||String(level)!==levelText))return deny(400);
  try{
   if(await authorize(req,pin)!==true)return deny(403);
   if(!same(pin,await readCurrentPin(pin.districtId)))return deny(409);
   const data=svg?await reader.readBuildingFloor({...pin,buildingId,placement,level,format:'svg'}):await reader.readDistrictIndex(pin);
   if(!same(pin,await readCurrentPin(pin.districtId)))return deny(409);
   if(await authorize(req,pin)!==true)return deny(403);
   if(!same(pin,await readCurrentPin(pin.districtId)))return deny(409);
   if(!data||data.revision!==pin.revision||data.districtId!==pin.districtId||data.formalWriteAuthorized!==false)return deny(404);
   if(svg){
    if(data.scope!=='isolated-plan-floor-v1'||data.buildingId!==buildingId||data.placement!==placement||data.level!==level||data.format!=='svg'||data.actualOperatingCapacity!==null||data.placedInActualMap!==false||data.actualWalkabilityVerified!==false||typeof data.payload!=='string'||!data.payload.startsWith('<svg'))return deny(404);
    return new Response(data.payload,{headers:{...headers,'Content-Type':'image/svg+xml; charset=utf-8'}});
   }
   if(data.scope!=='isolated-plan-index-v1')return deny(404);
   if(buildingId&&!data.buildings.some(b=>b.buildingId===buildingId))return deny(404);
   if(level!==null&&!data.buildings.find(b=>b.buildingId===buildingId)?.[placement==='existing-envelope'?'existingLevels':'unplacedLevels'].includes(level))return deny(404);
   let handoff=[];
   if(readOwnerHandoffLinks!==null){
    try{
     const selected=data.buildings.find(b=>b.buildingId===buildingId),rows=await readOwnerHandoffLinks({districtId:pin.districtId,revision:pin.revision,manifestDigest:pin.manifestDigest,archiveManifestDigest:pin.archiveManifestDigest,buildingId:selected?.buildingId??null,programme:selected?.programme??null,placement,level});
     if(!Array.isArray(rows)||new Set(rows.map(x=>x.kind)).size!==rows.length||rows.some(x=>{
      if(typeof x.href!=='string'||!x.href.startsWith('/')||x.href.startsWith('//'))return true;
      const l=new URL(x.href,'http://candidate.local'),expected=x.kind==='functional-capacity'?'/candidate-functional-capacity/preview':x.kind==='economic-space'?'/candidate-economic-space-handoff/preview':null;
      return l.origin!=='http://candidate.local'||l.pathname!==expected||l.searchParams.get('districtId')!==pin.districtId||l.searchParams.get('revision')!==pin.revision||x.kind==='functional-capacity'&&![l.searchParams.get('specializedManifestDigest'),l.searchParams.get('baseManifestDigest')].includes(pin.archiveManifestDigest)||x.kind==='economic-space'&&(!selected||selected.classification?.source!=='original-fixed-worksite-sector-registry'||String(selected.classification.sector)!==l.searchParams.get('sector'));
     }))handoff=null;else handoff=rows;
    }catch{handoff=null}
    if(!same(pin,await readCurrentPin(pin.districtId)))return deny(409);
    if(await authorize(req,pin)!==true)return deny(403);
    if(!same(pin,await readCurrentPin(pin.districtId)))return deny(409);
   }
   return new Response(preview(pin,data,buildingId,placement,level,handoff),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
