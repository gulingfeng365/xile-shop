(() => {
  'use strict';
  const api=window.XileNpcInteractions, desk=document.getElementById('npc-desk');
  if(!api||!desk)return;
  const host=document.createElement('section');host.className='npc-deep-panel';host.id='npc-deep-panel';host.setAttribute('aria-labelledby','npc-deep-title');
  host.innerHTML='<div class="npc-deep-heading"><div><p class="npc-kicker">持续关系 · 仅限虚构街坊状态</p><h4 id="npc-deep-title">深度互动</h4></div><span id="npc-deep-mood" class="npc-deep-mood"></span></div><div id="npc-deep-stats" class="npc-deep-stats" aria-live="polite"></div><div id="npc-deep-quest" class="npc-deep-quest"></div><div id="npc-deep-prompts" class="npc-deep-prompts" role="group" aria-label="对话选项"></div><form id="npc-deep-form" class="npc-deep-form"><label for="npc-deep-input">你想对这位街坊说</label><textarea id="npc-deep-input" rows="2" maxlength="240" placeholder="例如：你还记得我们上次聊的街口吗？"></textarea><button type="submit" class="npc-action">发送并记录这次谈话</button></form><p id="npc-deep-reply" class="npc-deep-reply" role="status" aria-live="polite"></p><p class="npc-deep-note">关系、需求、共同记忆和任务只保存在本机的虚构世界状态中，不读取账户资料。</p>';
  desk.append(host);
  const role=document.getElementById('npc-role'),stats=document.getElementById('npc-deep-stats'),quest=document.getElementById('npc-deep-quest'),prompts=document.getElementById('npc-deep-prompts'),form=document.getElementById('npc-deep-form'),input=document.getElementById('npc-deep-input'),reply=document.getElementById('npc-deep-reply'),mood=document.getElementById('npc-deep-mood');
  let current=null;
  const uid=()=>{const m=(role?.textContent||'').match(/NPC-\d{3}/);return m?m[0]:(new URLSearchParams(location.search).get('staff')||'NPC-147').toUpperCase();};
  const fixedNow=()=>window.XileWorldTime?.state?.()?.worldMs||Date.now();
  function draw(result){
    current=result;const s=result.state||result,n=result.npc||s.npc||{};mood.textContent=(s.mood||'平静')+' · '+(n.name||result.uid);
    stats.innerHTML=`<span>熟悉度 <b>${s.familiarity||0}</b></span><span>信任 <b>${s.trust||0}</b></span><span>亲近 <b>${s.affinity||0}</b></span><span>精力 <b>${Math.round((s.energy||0)*100)}%</b></span>`;
    const active=(s.activeQuests||[])[0];quest.replaceChildren();if(active){const text=document.createElement('p');text.textContent='当前任务 · '+active.title+'（'+Math.round((active.progress||0)*100)+'%）';const done=document.createElement('button');done.type='button';done.className='npc-quiet-action';done.textContent='标记已完成';done.addEventListener('click',()=>draw(api.complete(result.uid,active.id,'done',{worldMs:fixedNow()})));quest.append(text,done);}else{const text=document.createElement('p');text.textContent='当前没有未完成任务。继续聊天可能会触发新的街区小事。';quest.append(text);}
    prompts.replaceChildren(...['你最近在忙什么？','你还记得我们上次聊的事吗？','需要我帮你做点什么？','我先走了，下次见。'].map(text=>{const b=document.createElement('button');b.type='button';b.className='npc-quiet-action';b.textContent=text;b.addEventListener('click',()=>send(text));return b;}));
    reply.textContent=result.reply||'';
  }
  function open(){const id=uid();if(!/^NPC-\d{3}$/.test(id))return;draw(api.open(id,{worldMs:fixedNow(),place:'service-desk'}));}
  function send(text){if(!current)return;const value=String(text||input.value).trim();if(!value)return;input.value='';draw(api.say(current.uid,value,{worldMs:fixedNow(),place:'service-desk'}));}
  form.addEventListener('submit',e=>{e.preventDefault();send();});
  document.getElementById('npc-cast')?.addEventListener('click',()=>setTimeout(open,0));
  open();
})();
