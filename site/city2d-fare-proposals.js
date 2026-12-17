import {lineFareChange} from './city2d-fare-admin.js';
export const FARE_PROPOSALS_ENDPOINT='/api/transit/fare-proposals';
const states={pending:'待审',approved:'已批准',rejected:'未通过',withdrawn:'已撤回',stale:'需重新提交'};
export function fareProposalView(result){
 const lines=new Map();
 for(const row of Array.isArray(result?.lines)?result.lines:[]){
  if(typeof row?.id==='string'&&row.id&&typeof row.name==='string'&&typeof row.mode==='string'&&
    Number.isSafeInteger(row.revision)&&row.revision>=0&&(row.canPropose===true||row.canApprove===true))
   lines.set(row.id,row)
 }
 const proposals=(Array.isArray(result?.proposals)?result.proposals:[]).filter(p=>lines.has(p?.lineId)&&
  typeof p.id==='string'&&p.id&&Number.isSafeInteger(p.baseRevision)&&p.baseRevision>=0&&
  Number.isSafeInteger(p.fareCoins)&&p.fareCoins>=0&&Object.hasOwn(states,p.status));
 return {lines,proposals};
}
function reasonFor(raw){
 return typeof raw==='string'&&raw.trim().length>0&&raw.trim().length<=400?raw.trim():null
}
export function proposeFare(line,price,why){
 const base=line?.canPropose===true&&lineFareChange(line,price),reason=reasonFor(why);
 return base&&reason?{action:'propose',...base,reason}:null
}
export function decideFare(proposal,line,action,why){
 const reason=reasonFor(why);
 return proposal?.canDecide===true&&line?.canApprove===true&&line.id===proposal.lineId&&
  proposal.status==='pending'&&proposal.baseRevision===line.revision&&
  reason&&['approve','reject'].includes(action)?{action,proposalId:proposal.id,expectedRevision:proposal.baseRevision,reason}:null
}

export function mountFareProposal(parent,{active=()=>true,fetcher=fetch}={}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
 const box=el('details');box.hidden=true;box.className='fare-proposals';parent.append(box);
 const summary=el('summary','公交调价提案与审核');
 const guide=el('p','每条线路单独提案。提交不改变票价，批准生效后才适用于新购票。');
 const status=el('p');status.setAttribute('role','status');
 const pane=el('div'),reload=el('button','刷新提案');reload.type='button';
 box.append(summary,guide,status,pane,reload);
 const connected=()=>box.isConnected&&active();
 const req=(opts={})=>fetcher(FARE_PROPOSALS_ENDPOINT,{credentials:'same-origin',cache:'no-store',...opts});
 let version=0,pending=false;
 function lock(value){
  pending=value;reload.disabled=value;
  for(const n of pane.querySelectorAll('button,input,textarea,select'))n.disabled=value
 }
 function label(text,input){const label=el('label',text+' ');label.append(input);return label}
 function why(){const input=el('textarea');input.required=true;input.rows=2;input.maxLength=400;return input}
 async function mutate(payload){
  if(!connected()||pending)return;
  if(!payload){status.textContent='请核对版本、整数票价和填写的理由。';return}
  lock(true);
  try{
   const response=await req({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   if(!connected())return;
   if(response.status===401||response.status===403){pane.replaceChildren();box.hidden=true;return}
   if(response.status===409){await load('状态已经变化。请核对最新提案，不会自动重试。');return}
   if(response.status===400){status.textContent='服务端未接受此次操作，请核对提案条件。';return}
   if(!response.ok)throw Error('post');
   await load(payload.action==='propose'?'调价提案已提交，现行票价未变。':'审核结果已保存。')
  }catch{
   if(connected()){pane.replaceChildren();status.textContent='未确认提交结果。请先刷新核对。'}
  }finally{if(connected())lock(false)}
 }
 async function load(message){
  const token=++version;
  lock(true);
  try{
   const response=await req();
   if(!connected()||token!==version)return;
   if(!response.ok){pane.replaceChildren();box.hidden=true;return}
   const data=await response.json();
   if(!connected()||token!==version)return;
   const {lines,proposals}=fareProposalView(data);
   box.hidden=!lines.size;pane.replaceChildren();status.textContent=message||'';
   const editable=[...lines.values()].filter(line=>line.canPropose===true);
   if(editable.length){
    const form=el('form'),choice=el('select'),price=el('input'),reason=why(),submit=el('button','提交调价提案');
    price.required=true;price.inputMode='numeric';price.maxLength=18;price.autocomplete='off';
    for(const line of editable){
     const option=el('option',line.mode+' · '+line.name+' ['+line.id+']');option.value=line.id;choice.append(option)
    }
    const refresh=()=>{const n=lines.get(choice.value)?.fareCoins;price.value=Number.isSafeInteger(n)?String(n):''};
    choice.onchange=refresh;refresh();submit.type='submit';
    form.append(label('线路',choice),label('拟议票价（联邦币）',price),label('调价理由',reason),submit);
    form.onsubmit=e=>{e.preventDefault();mutate(proposeFare(lines.get(choice.value),price.value,reason.value))};
    pane.append(form)
   }
   if(proposals.length){
    pane.append(el('h4','调价提案记录'));
    for(const p of proposals.slice(0,60)){
     const line=lines.get(p.lineId),item=el('section');
     item.append(el('p',line.name+' · '+p.fareCoins+' 联邦币 · '+states[p.status]));
     if(p.canDecide===true&&line.canApprove===true&&p.status==='pending'&&p.baseRevision===line.revision){
      const reason=why(),approve=el('button','批准提案'),reject=el('button','驳回提案');
      approve.type=reject.type='button';item.append(label('审核理由',reason),approve,reject);
      approve.onclick=()=>mutate(decideFare(p,line,'approve',reason.value));
      reject.onclick=()=>mutate(decideFare(p,line,'reject',reason.value))
     }
     pane.append(item)
    }
   }
  }catch{
   if(connected()&&token===version){pane.replaceChildren();box.hidden=true}
  }finally{if(connected()&&token===version)lock(false)}
 }
 reload.onclick=()=>{if(!pending)load()};
 load();return box
}
