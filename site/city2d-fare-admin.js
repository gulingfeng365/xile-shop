// The UI is a projection of the authenticated server's per-line grants.
export const FARE_ADMIN_ENDPOINT='/api/admin/transit/fares';
export function editableFareLines(result){
 if(!Array.isArray(result?.lines))return [];
 const seen=new Set(),rows=[];
 for(const entry of result.lines){
  if(entry?.editable!==true||typeof entry.id!=='string'||!entry.id.length||
     typeof entry.name!=='string'||typeof entry.mode!=='string'||
     !Number.isSafeInteger(entry.revision)||entry.revision<0||
     (entry.fareCoins!==null&&(!Number.isSafeInteger(entry.fareCoins)||entry.fareCoins<0))||seen.has(entry.id))continue;
  seen.add(entry.id);
  const scheduled=Array.isArray(entry.scheduled)?entry.scheduled.filter(s=>Number.isSafeInteger(s?.revision)&&
   Number.isSafeInteger(s.effectiveWorldMs)&&s.effectiveWorldMs>=0&&Number.isSafeInteger(s.fareCoins)&&s.fareCoins>=0):[];
  rows.push({id:entry.id,name:entry.name,mode:entry.mode,revision:entry.revision,fareCoins:entry.fareCoins,scheduled});
 }
 return rows;
}

export function lineFareChange(line,raw){
 if(!line||typeof raw!=='string'||!/^\d+$/.test(raw.trim()))return null;
 const fareCoins=Number(raw);
 return Number.isSafeInteger(fareCoins)&&fareCoins>=0
  ?{lineId:line.id,fareCoins,expectedRevision:line.revision}:null;
}

export function mountFareAdmin(parent,{ownerOverlay=false,active=()=>true,fetcher=fetch}={}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
 const box=el('details');box.className='fare-admin';box.hidden=!ownerOverlay;parent.append(box);
 const summary=el('summary','公交票价管理');
 const info=el('p','每条线路单独调价。只影响新购票，已购车票保持原价。');
 const status=el('p');status.setAttribute('role','status');
 const form=el('form');form.className='fare-admin-form';form.hidden=true;
 const lineChoice=el('select');lineChoice.required=true;
 const lineLabel=el('label','线路 ');lineLabel.append(lineChoice);
 const price=el('input');price.required=true;price.inputMode='numeric';price.maxLength=18;price.autocomplete='off';
 const priceLabel=el('label','新票价（联邦币） ');priceLabel.append(price);
 const current=el('p');
 const save=el('button','保存此线路票价');save.type='submit';
 const reload=el('button','刷新线路');reload.type='button';
 form.append(lineLabel,current,priceLabel,save);
 box.append(summary,info,status,form,reload);
 let lines=[],worldMs=null,generation=0,pending=false;
 const connected=()=>box.isConnected&&active();
 const selected=()=>lines.find(line=>line.id===lineChoice.value);
 function display(){
  const line=selected();
  if(!line){current.textContent='';price.value='';return}
  current.textContent=line.fareCoins===null?'尚未设置正式票价':line.fareCoins===0?'当前免费':'当前价 '+line.fareCoins+' 联邦币';
  if(line.scheduled.length)current.textContent+=' · 已排期 '+line.scheduled.length+' 项'+
   (Number.isSafeInteger(worldMs)?'（最近约 '+Math.max(0,Math.ceil((Math.min(...line.scheduled.map(s=>s.effectiveWorldMs))-worldMs)/60000))+' 游戏分钟后）':'');
  price.value=line.fareCoins===null?'':String(line.fareCoins)
 }
 async function request(options={}){
  return fetcher(FARE_ADMIN_ENDPOINT,{credentials:'same-origin',cache:'no-store',...options})
 }
 function lock(value){
  pending=value;lineChoice.disabled=price.disabled=save.disabled=reload.disabled=value
 }
 async function load(message){
  const seq=++generation,id=lineChoice.value;
  lock(true);
  try{
   const response=await request();
   if(!connected()||seq!==generation)return;
   if(response.status===401||response.status===403){lines=[];form.hidden=true;box.hidden=true;return}
   if(!response.ok)throw Error('read');
   const result=await response.json();
   if(!connected()||seq!==generation)return;
   lines=editableFareLines(result);worldMs=result.worldMs;
   if(!lines.length&&!ownerOverlay){box.hidden=true;return}
   lineChoice.replaceChildren(...lines.map(line=>{const option=el('option',line.mode+' · '+line.name+' ['+line.id+']');option.value=line.id;return option}));
   if(lines.some(line=>line.id===id))lineChoice.value=id;
   box.hidden=false;form.hidden=!lines.length;
   status.textContent=message||(lines.length?'':'当前没有可以调整的线路。');
   display()
  }catch{
   if(connected()&&seq===generation){
    lines=[];form.hidden=true;box.hidden=!ownerOverlay;
    status.textContent=message||'暂时读不到正式线路，未提交修改。'
   }
  }finally{if(connected()&&seq===generation)lock(false)}
 }
 lineChoice.onchange=display;
 reload.onclick=()=>{if(!pending)load()};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!connected()||pending)return;
  const payload=lineFareChange(selected(),price.value);
  if(!payload){status.textContent='请输入非负整数票价。0 表示免费。';return}
  lock(true);
  try{
   const response=await request({method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload)});
   if(!connected())return;
   if(response.status===401||response.status===403){lines=[];form.hidden=true;box.hidden=true;return}
   if(response.status===409){await load('票价已被更新。先核对新版本，再决定是否调整。');return}
   if(response.status===400){status.textContent='服务器未接受这项调价，请核对票价规则。';return}
   if(!response.ok)throw Error('write');
   await load('服务器已接受此线路的调价。')
  }catch{
   if(connected()){
    lines=[];form.hidden=true;status.textContent='未确认保存结果。请刷新后核对，不要直接重复提交。'
   }
  }finally{if(connected())lock(false)}
 };
 if(ownerOverlay)status.textContent='正在核对线路权限…';
 load();
 return box
}
