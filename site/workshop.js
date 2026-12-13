const $=id=>document.getElementById(id),route='/api/world/workshop';
const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const stamp=x=>time.format(new Date(x));
let page,locked=false;const pending=new Map();
const elements=(name,text)=>{const n=document.createElement(name);if(text)n.textContent=text;return n;};
const button=(text,action,enabled=true)=>{const n=elements('button',text);n.type='button';n.disabled=!enabled;n.dataset.invalid=String(!enabled);n.onclick=action;return n;};
const hint=s=>{$('status').textContent=s;};
function work(b){locked=b;document.querySelectorAll('main button,main input').forEach(x=>x.disabled=b||x.dataset.invalid==='true');}
async function req(body,params=''){
 const resp=await fetch(route+params,{cache:'no-store',credentials:'same-origin',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const d=await resp.json().catch(()=>null);
 if(!resp.ok||!d?.ok)throw Object.assign(new Error(d?.error||'没有收到手作所的确认。'),{code:resp.status});
 return d;
}
async function load(){
 page=await req();
 $('clock').textContent='街区时间 '+stamp(page.worldMs)+'（UTC+8）';
 $('login').hidden=page.authenticated;$('private').hidden=!page.authenticated;
 $('materials').textContent=page.authenticated?'今天可用材料：'+page.materialsLeft+' / '+page.quota+' 份。用完次日再领。':'登录后可用当天材料。联邦币和商城背包不参与本工坊。';
 $('recipes').replaceChildren(...Object.entries(page.catalog).map(([recipe,r])=>{
  const card=elements('article');card.append(elements('h3',r.name),elements('p',r.note),elements('p','材料 '+r.cost+' 份'));
  if(page.authenticated)card.append(button('制作'+r.name,()=>submit({action:'make',recipe}),page.materialsLeft>=r.cost));
  return card;
 }));
 $('items').replaceChildren(...(page.items.length?page.items.map(x=>{
  const item=elements('article');item.className='product';const title=page.catalog[x.recipe].name;
  item.append(elements('h3',title),elements('p','品相 '+x.condition+' / 5 · '+(x.madeByYou?'自己制作':'由其他玩家制作')+' · 交接 '+x.transfers+' 次'));
  const id=elements('p','编号 '+x.id);id.className='identifier';item.append(id);
  const row=elements('div');row.className='buttons';
  const op=action=>()=>submit({action,itemId:x.id,version:x.version});
  row.append(button('查看履历',()=>readHistory(x.id,title)));
  if(x.gift){
   const code=elements('code',x.gift.code);code.className='code';
   item.append(elements('p','领取码有效至 '+stamp(x.gift.until)+'，请私下转交。'),code);
   row.append(button('撤回领取码',op('withdraw')));
  }else{
   row.append(button('使用一次',op('use'),x.condition>1),button('修整',op('repair'),x.condition<5&&page.materialsLeft>0),
    button('生成领取码',op('offer')));
  }
  item.append(row);return item;
 }):[elements('p','这里还没有手作。')]));
}
async function refresh(){
 if(locked)return;work(true);
 try{await load();hint('');}catch(e){hint(e.message);}finally{work(false);}
}
async function submit(op){
 if(locked||!page?.authenticated)return;
 const k=JSON.stringify(op);if(!pending.has(k)){if(pending.size>=20)pending.delete(pending.keys().next().value);pending.set(k,crypto.randomUUID());}
 work(true);hint('正在保存…');
 try{
  await req({...op,requestId:pending.get(k)});pending.delete(k);
  if(op.action==='accept')$('gift').value='';
  try{await load();hint(({make:'手作完成。',use:'已记录一次使用。',repair:'物品已经修整。',offer:'领取码已生成。',withdraw:'领取码已撤回。',accept:'已领取赠礼。'})[op.action]);}
  catch{hint('已保存，刷新后可查看。');}
 }catch(e){
  if(e.code&&e.code<500&&e.code!==429){pending.delete(k);if(e.code===409||e.code===404)try{await load();}catch{}}
  hint(e.message||'没有收到确认，可以重试。');
 }finally{work(false);}
}
async function readHistory(id,title){
 if(locked)return;
 work(true);
 try{
  const dto=await req(undefined,'?history='+encodeURIComponent(id));
  $('history-title').textContent=title+'的履历';
  $('history').replaceChildren(...dto.history.map(h=>elements('li',stamp(h.at)+' · '+h.label+(h.wasYou?'（你的操作）':''))));
  $('provenance').showModal();
 }catch(e){hint(e.message);}finally{work(false);}
}
$('refresh').onclick=refresh;
$('accept').onsubmit=e=>{e.preventDefault();void submit({action:'accept',code:$('gift').value.trim().toLowerCase()});};
void refresh();
