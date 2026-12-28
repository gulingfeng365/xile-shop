// Standalone view. The existing government UI may mount this AFTER its
// server authorization is approved; no automatic fetch or public route.
const path='/api/world/world63/society';
const labels=Object.freeze({
 awaitingReview:'待核实',underReview:'核实中',deskReviewCompleted:'台内初核完成（未派警）',
 dispatchAssigned:'已分派',departed:'已出发',arrived:'已有到场记录',fieldCompleted:'现场处理完成',
 needsReassignment:'待重新安排',unverifiedProgress:'进度未核验'
});
const scopePattern=/^[a-f0-9]{64}$/;
const cityValid=x=>Number.isSafeInteger(x)&&x>=0&&x<63;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const key=c=>c?.signedIn===true&&c.live===true&&cityValid(c.city)&&c.mayReview===c.city&&
 [1,2].includes(c.role)&&scopePattern.test(c.visualReturnScope??'')&&
 typeof c.characterCid==='string'&&c.characterCid.trim()===c.characterCid&&c.characterCid.length>0&&c.characterCid.length<=128&&
 natural(c.generation)&&c.generation>0&&natural(c.worldVersion)&&c.worldVersion>0&&natural(c.processedWorldMs)
 // Own character identity is a local clear-on-change signal only. Never put
 // CID/generation in URL, headers, DOM, storage or the service response.
 ?JSON.stringify([c.visualReturnScope,c.characterCid,c.generation,c.city,c.role,c.worldVersion,c.processedWorldMs]):null;
const countBand=x=>natural(x?.lower)&&natural(x?.upper)&&x.lower>=5&&x.lower%5===0&&x.upper-x.lower===4;
const count=x=>countBand(x)?x.lower+'–'+x.upper:'未知或小样本隐藏';
const time=x=>natural(x?.lowerGameMinutes)&&x.lowerGameMinutes%5===0&&natural(x.upperExclusiveGameMinutes)&&x.upperExclusiveGameMinutes-x.lowerGameMinutes===5
 ?x.lowerGameMinutes+'–不足'+x.upperExclusiveGameMinutes+' 游戏分钟':'未知或小样本隐藏';

const historicalTime=(x,call=false)=>call&&x?.lowerGameMinutes===60&&x?.upperExclusiveGameMinutes===null
 ?'至少 60 游戏分钟':time(x);

export function governmentPublicSafetyPanel({root,currentContext,fetchImpl=globalThis.fetch}={}){
 if(!root?.ownerDocument||typeof currentContext!=='function'||typeof fetchImpl!=='function')throw new TypeError('government UI context required');
 const doc=root.ownerDocument;let shown=false,disposed=false,serial=0,contextKey=null,controller=null;
 function elt(tag,text){const el=doc.createElement(tag);el.textContent=text;return el}
 function layout(message,report){
  const section=elt('section','');
  section.append(elt('h3','治安 · 政府当值只读汇总'),elt('p',message));
  if(report){
   const headings=elt('dl','');
   const add=(a,b)=>headings.append(elt('dt',a),elt('dd',b));
   add('可核验保留警情',count(report.reports?.countBand));
   for(const [k,label] of Object.entries(labels))add(label,count(report.reports?.progress?.[k]));
   add('到场时间样本',count(report.reports?.response?.arrivalsSampleBand));
   const retainedSample=countBand(report.reports?.response?.arrivalsSampleBand);
   add('呼叫至到场中位数',time(retainedSample?report.reports?.response?.medianCallToArrival:null));
   add('派遣至到场中位数',time(retainedSample?report.reports?.response?.medianDispatchToArrival:null));
   const h=report.closureHistory,historyValid=h?.status==='source-checked'&&h.coverageUnknown===true&&h.coverage==='captured-field-closures-only';
   add('历史采集的现场处理完成',historyValid?count(h.fieldCompletedBand):'未知（历史源不可核验）');
   add('历史到场时间样本',historyValid?count(h.response?.sampleBand):'未知（历史源不可核验）');
   const historySample=historyValid&&countBand(h.fieldCompletedBand)&&countBand(h.response?.sampleBand)&&
    h.fieldCompletedBand.lower===h.response.sampleBand.lower&&h.fieldCompletedBand.upper===h.response.sampleBand.upper;
   add('历史呼叫至到场第50百分位',historicalTime(historySample?h.response?.p50CallToArrival:null,true));
   add('历史派遣至到场第50百分位',historicalTime(historySample?h.response?.p50DispatchToArrival:null));
   add('正式在岗人数','未知（无核验总计）');
   add('完整司法统计','未知（无核验序列）');
   add('居民公共安全满意度','未知（无授权调查）');
   section.append(headings,elt('p','保留警情仅每名角色最后一笔；历史只含已核验采集的现场完成，覆盖率未知。两者会重叠，不能相加，不是全量案件史或犯罪率。耗时均为游戏时钟区间。少于五份记录隐藏。'));
  }
  root.replaceChildren(section);
 }
 function clear(message=null){
  serial++;controller?.abort();controller=null;
  if(shown&&!disposed&&message!==null)layout(message);
  else root.replaceChildren();
 }
 function validContext(){
  try{
   const c=currentContext(),k=key(c);
   if(!k||doc.hidden===true)return null;
   return {k,scope:c.visualReturnScope,city:c.city,worldVersion:c.worldVersion,processedWorldMs:c.processedWorldMs};
  }catch{return null}
 }
 function sync(){
  if(disposed||!shown)return;
  const c=validContext();
  if(!c){contextKey=null;clear('当值身份、正式会话或角色范围已失效。');return}
  if(!contextKey||contextKey!==c.k){
   contextKey=c.k;clear('本市政府身份已变化，请重新查询。');
  }
 }
 function visibleChange(){if(doc.hidden===true){contextKey=null;clear()}else sync()}
 doc.addEventListener?.('visibilitychange',visibleChange);
 async function refresh(){
  if(disposed||!shown)return false;
  sync();const c=validContext();
  if(!c||contextKey!==c.k)return false;
  clear('正在核对本市治安统计…');const n=serial;
  const abort=new AbortController();controller=abort;
  const still=()=>!disposed&&shown&&serial===n&&contextKey===c.k&&validContext()?.k===c.k;
  // Old response must not clear new role's current result; only the latest
  // unresolved request may clear itself on a mismatch.
  function stale(){if(!disposed&&shown&&serial===n){contextKey=validContext()?.k??null;clear('会话或当值范围已变化，请重新查询。')}return false}
  try{
   const response=await fetchImpl(path+'?feed=government-public-safety&city='+c.city,
    {method:'GET',credentials:'same-origin',cache:'no-store',
     headers:{Accept:'application/json','X-Xile-Map-Mode':'national-63','X-Xile-Visual-Scope':c.scope,
      'X-Xile-World-Version':String(c.worldVersion)},signal:abort.signal});
   if(!still())return stale();
   if(!response.ok){clear(response.status===401||response.status===403?'政府查询权限失效。':response.status===409?'正式世界已更新，请刷新当前角色后重试。':'治安统计暂不可用。');return false}
   const data=await response.json();
   if(!still())return stale();
   if(data?.ok!==true||data.audience!=='government-current-city'||data.area?.city!==c.city||
      !natural(data.snapshot?.worldVersion)||data.snapshot.worldVersion===0||
      !natural(data.snapshot?.processedWorldMs)||data.snapshot.worldVersion!==c.worldVersion||data.snapshot.processedWorldMs!==c.processedWorldMs||data.coverage!=='latest-retained-call-per-character-not-a-complete-history'||
      data.privacy?.smallCellsBelow!==5){clear('统计来源或范围未核验。');return false}
   // Render known text fields only, never return arbitrary reply text or store
   // reports/scopes in localStorage. The host invokes sync at each game-context
   // change (role, city, logout, account swap, duty termination).
   layout('已核验本市统计 · 世界版本 '+data.snapshot.worldVersion+'。',data);return true;
  }catch{if(still())clear('治安统计暂不可用。');else stale();return false}
  finally{if(controller===abort)controller=null}
 }
 return Object.freeze({
  open(){if(disposed)return false;shown=true;return refresh()},
  refresh,sync,
  close(){shown=false;contextKey=null;clear()},
  dispose(){disposed=true;shown=false;contextKey=null;clear();doc.removeEventListener?.('visibilitychange',visibleChange)}
 });
}
