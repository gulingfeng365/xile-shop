const endpoint='/api/character-stats';
const names=new Map([['fitness','体魄'],['agility','敏捷'],['learning','学习'],['craft','实务'],['social','社交'],['presence','仪表']]);
const metrics=new Map([['staminaCapacity','耐力上限'],['stockingRating','理货适性'],['studyRating','学习适性'],['serviceRating','柜台服务适性']]);
const node=(tag,options={})=>Object.assign(document.createElement(tag),options);

export async function mountCharacterStats(root) {
  if(root.dataset.characterStatsMounted) return;
  root.dataset.characterStatsMounted='1';
  root.classList.add('character-stats');
  const heading=node('h2',{textContent:'角色数值'});
  const intro=node('p',{textContent:'分配一共 36 点，每项可选 2–10。仪表点数不改变捏脸外观。'});
  const status=node('p');status.setAttribute('role','status');
  const form=node('form');form.hidden=true;
  const fields=node('fieldset');
  fields.append(node('legend',{textContent:'分配初始属性'}));
  const inputs=new Map();
  for(const [id,title] of names){
    const input=node('input',{type:'number',inputMode:'numeric',min:'2',max:'10',step:'1',required:true});
    const label=node('label',{textContent:title});
    label.append(input);
    fields.append(label);
    inputs.set(id,input);
  }
  const total=node('output');total.className='character-stats-total';
  total.setAttribute('aria-live','polite');
  const save=node('button',{type:'submit',textContent:'保存角色数值'});
  const refresh=node('button',{type:'button',textContent:'重新加载'});
  const actions=node('div');actions.className='character-stats-actions';actions.append(save,refresh);
  const label=node('p',{textContent:'以下是已保存数值的玩法预估，不会改变余额、工资或投票资格。'});
  const ratings=node('dl');
  form.append(fields,total,actions,label,ratings);
  root.append(heading,intro,status,form);
  let snapshot=null,busy=false,conflict=false,ready=false;
  const choice=()=>Object.fromEntries([...inputs].map(([id,input])=>[id,input.valueAsNumber]));
  const sync=()=>{
    const values=Object.values(choice());
    const valid=values.every(n=>Number.isInteger(n)&&n>=(snapshot?.minimum??2)&&n<=(snapshot?.maximum??10));
    const limit=snapshot?.budget??36;
    const used=valid?values.reduce((a,b)=>a+b,0):NaN;
    total.value=valid?'已分配 '+used+' / '+limit+' 点'+(used>limit?'（超过 '+(used-limit)+' 点）':used<limit?'（剩 '+(limit-used)+' 点）':''):'每项填写 2 到 10 的整数。';
    save.disabled=busy||conflict||!ready||!valid||used!==limit;
    refresh.disabled=busy;
    fields.disabled=busy||!ready;
  };
  const show=item=>{
    if(item?.version!=='character-stats-v1'||!Number.isSafeInteger(item.revision)||
      [...names.keys()].some(k=>!Number.isInteger(item.attributes?.[k]))||
      [...metrics.keys()].some(k=>!Number.isInteger(item.gameplay?.[k]))) throw new Error('INVALID_PROFILE');
    snapshot=item;conflict=false;
    for(const [id,input] of inputs) {
      input.min=String(item.minimum);input.max=String(item.maximum);input.value=String(item.attributes[id]);
    }
    ratings.replaceChildren();
    for(const [id,title] of metrics)
      ratings.append(node('dt',{textContent:title}),node('dd',{textContent:String(item.gameplay[id])}));
    ready=true;
    form.hidden=false;
  };
  const query=(options={})=>fetch(endpoint,{credentials:'same-origin',cache:'no-store',...options});
  const load=async()=>{
    if(busy)return;
    busy=true;sync();status.textContent='正在读取角色数值…';
    try{
      const r=await query();
      if(r.status===401){ready=false;form.hidden=true;status.textContent='登录后可以分配角色数值。';return;}
      if(!r.ok)throw new Error('LOAD_FAILED');
      show(await r.json());
      status.textContent=snapshot.revision?'已读取保存的数值。':'尚未保存；当前显示均衡的初始分配。';
    }catch{
      ready=false;
      status.replaceChildren(document.createTextNode('暂时无法读取角色数值。 '));
      const retry=node('button',{type:'button',textContent:'再试一次'});
      retry.addEventListener('click',load,{once:true});
      status.append(retry);
    }finally{busy=false;sync();}
  };
  for(const input of inputs.values())input.addEventListener('input',sync);
  refresh.addEventListener('click',load);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(save.disabled||!snapshot)return;
    const body=JSON.stringify({revision:snapshot.revision,attributes:choice()});
    busy=true;sync();status.textContent='正在保存…';
    try{
      const r=await query({method:'POST',headers:{'content-type':'application/json'},body});
      if(r.status===409){conflict=true;status.textContent='数值已在另一页面更新。请重新加载后再保存。';return;}
      if(r.status===401){ready=false;status.textContent='登录已过期。请重新登录，再试一次。';return;}
      if(!r.ok) throw new Error('SAVE_FAILED');
      show(await r.json());
      status.textContent='已保存角色数值。';
    }catch{status.textContent='暂未确认保存。可以重试，或重新加载查看服务器上的数值。';}
    finally{busy=false;sync();}
  });
  await load();
}

const mounts=document.querySelectorAll('[data-xile-character-stats]');
if(mounts.length&& !document.querySelector('link[data-character-stats-css]')){
  const style=node('link',{rel:'stylesheet',href:'/character-stats-widget.css?v=1'});
  style.dataset.characterStatsCss='1';
  document.head.append(style);
}
for(const root of mounts) void mountCharacterStats(root);
