const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const PHASE = Object.freeze({scheduled:'未开始',open:'投票期间','awaiting-close':'等待关闭',counting:'正在计票',certified:'已认证'});
const OUTCOME = Object.freeze({pass:'测试结果：通过','does-not-pass':'测试结果：未通过','no-valid-ballots':'测试结果：无有效选票'});
const FIELDS = ['registered','cast','valid','yes','no','invalid','blank','abstain'];
const fmt = new Intl.NumberFormat('zh-CN');
const clock = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const validId = x => typeof x==='string' && ID.test(x);
const smallInt = (x, max=200_000_000) => Number.isSafeInteger(x) && x>=0 && x<=max;
const object = x => x && typeof x==='object' && !Array.isArray(x);

export function previewStatusUrl(id) {
  if(!validId(id))throw new TypeError('invalid-test-id');
  return '/api/preview-governance/status?'+new URLSearchParams({id});
}

function time(value) {
  if(value==null)return null;
  if(!smallInt(value,253402300799999))throw new TypeError('invalid-world-time');
  return value;
}

function optionalProgress(n) {
  if(n==null)return null;
  if(!smallInt(n,10000))throw new TypeError('invalid-progress');
  return n;
}

function checkedCounts(source) {
  if(!object(source) || !FIELDS.every(key=>smallInt(source[key])) || source.valid!==source.yes+source.no
    || source.cast!==source.valid+source.invalid+source.blank || source.registered!==source.cast+source.abstain)
    throw new TypeError('invalid-verified-tally');
  return Object.freeze(Object.fromEntries(FIELDS.map(key=>[key,source[key]])));
}

export function parsePreviewStatus(data, id) {
  if(!validId(id)||!object(data)||data.scope!=='test'||data.id!==id||!Object.hasOwn(PHASE,data.phase))
    throw new TypeError('unverified-test-state');
  const opensAt=time(data.opensAt), closesAt=time(data.closesAt);
  if(opensAt!==null&&closesAt!==null&&opensAt>=closesAt)throw new TypeError('invalid-world-time-range');
  const postedNpcBlocks=optionalProgress(data.postedNpcBlocks), plannedNpcBlocks=optionalProgress(data.plannedNpcBlocks);
  if(plannedNpcBlocks!==null&&postedNpcBlocks!==null&&postedNpcBlocks>plannedNpcBlocks)
    throw new TypeError('inconsistent-test-progress');
  const status={id,phase:data.phase,opensAt,closesAt,postedNpcBlocks,plannedNpcBlocks};
  // Before final certification, display only actual progress. Ignore any tally
  // payloads on these phases, including legacy or unexpected pre-close fields.
  if (data.phase!=='certified')return Object.freeze(status);
  if(plannedNpcBlocks!==null&&postedNpcBlocks!==null&&postedNpcBlocks!==plannedNpcBlocks)
    throw new TypeError('incomplete-certified-batches');
  const player=checkedCounts(data.player),politicalNpc=checkedCounts(data.politicalNpc),combined=checkedCounts(data.combined);
  const outcome=combined.valid===0?'no-valid-ballots':combined.yes>combined.no?'pass':'does-not-pass';
  if(!FIELDS.every(key=>player[key]+politicalNpc[key]===combined[key]) || data.outcome!==outcome)
    throw new TypeError('unreconciled-certified-result');
  return Object.freeze({...status,player,politicalNpc,combined,outcome});
}

function start() {
  const $ = id=>document.getElementById(id);
  const form=$('lookup-form'), input=$('poll-id'), renew=$('renew'), result=$('result'), feedback=$('feedback');
  let selection=null, current=null, timeout=null, feedbackStamp=null;
  const preset=new URLSearchParams(location.search).get('id');
  if(validId(preset))input.value=preset; // Prefill from a shared link; never starts a request.
  function announce(text,error=false) {
    if(feedbackStamp===`${error}:${text}`)return;
    feedbackStamp=`${error}:${text}`;
    feedback.textContent=text;
    feedback.dataset.error=String(error);
  }
  function show(s) {
    result.hidden=false;
    $('result-id').textContent=s.id;
    $('phase').textContent=PHASE[s.phase];
    const timeText=[['开放',s.opensAt],['关闭',s.closesAt]].flatMap(([label,ms])=>ms===null?[]:[label+' '+clock.format(ms)]);
    $('game-time').hidden=!timeText.length;
    $('game-time').textContent=timeText.length?'游戏时间（UTC+8）：'+timeText.join('；'):'';
    const count=$('counting'),progress=$('progress');
    count.hidden=s.phase!=='counting'||s.postedNpcBlocks===null;
    progress.hidden=true;
    if(!count.hidden) {
      let text='NPC 已入账 '+fmt.format(s.postedNpcBlocks)+' 批';
      if(s.plannedNpcBlocks!==null&&s.plannedNpcBlocks>0) {
        text+='，共 '+fmt.format(s.plannedNpcBlocks)+' 批';
        progress.max=s.plannedNpcBlocks;
        progress.value=s.postedNpcBlocks;
        progress.hidden=false;
      }
      $('progress-label').textContent=text;
    }
    const certified=$('certified'), tally=$('tally');
    certified.hidden=s.phase!=='certified';
    tally.replaceChildren();
    if(!certified.hidden) {
      $('outcome').textContent=OUTCOME[s.outcome];
      for(const [name,row] of [['真人来源（合成）',s.player],['政治 NPC',s.politicalNpc],['合计',s.combined]]) {
        const tr=document.createElement('tr'), th=document.createElement('th');
        th.scope='row';th.textContent=name;tr.append(th);
        for(const key of FIELDS) {
          const td=document.createElement('td');td.textContent=fmt.format(row[key]);tr.append(td);
        }
        tally.append(tr);
      }
    }
  }
  function schedule() {
    clearTimeout(timeout);
    if(selection&&renew.checked&&!document.hidden) timeout=setTimeout(()=>load(selection,false),15000);
  }
  async function load(id,manual) {
    clearTimeout(timeout);
    current?.abort();
    const controller=new AbortController();current=controller;
    selection=id;
    if(manual){result.hidden=true;announce('正在查询测试场次…');}
    const expiry=setTimeout(()=>controller.abort(),8000);
    try {
      const response=await fetch(previewStatusUrl(id),{signal:controller.signal,method:'GET',mode:'same-origin',
        credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'}});
      if(current!==controller)return;
      if(response.status===404){result.hidden=true;selection=null;announce('找不到这个测试场次。请核对编号。',true);return;}
      if(response.status===401||response.status===403){result.hidden=true;selection=null;announce('访问已失效。请重新打开受保护的测试页。',true);return;}
      if(!response.ok)throw new Error('unavailable');
      const data=await response.json();
      if(current!==controller)return;
      const status=parsePreviewStatus(data,id);
      show(status);
      announce(status.phase==='certified'?'已读取认证结果。':'已读取计票状态。');
      if(status.phase==='certified')selection=null;
    }catch{
      if(current!==controller)return;
      result.hidden=true;
      announce('暂时无法确认此测试场次的结果。可以稍后再查。',true);
    }finally{
      clearTimeout(expiry);
      if(current===controller){current=null;schedule();}
    }
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const id=input.value.trim();
    if(!validId(id)){input.focus();announce('编号只允许字母、数字、点、下划线和短横线，并以字母或数字开头。',true);return;}
    void load(id,true);
  });
  renew.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
}

if(typeof document!=='undefined')start();
