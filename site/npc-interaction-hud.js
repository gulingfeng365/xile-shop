/* Reusable open-world NPC interaction HUD. Call XileNpcInteractionHud.open(place, npc). */
(() => {
  'use strict';
  const api=window.XileNpcInteractions;
  if(!api||window.XileNpcInteractionHud)return;
  let host=null,current=null;
  const root=()=>document.getElementById('exp-view')||document.body;
  const fixedNow=()=>window.XileWorldTime?.state?.()?.worldMs||Date.now();
  function create(){
    if(host)return host;
    host=document.createElement('section');host.id='npc-interaction-hud';host.className='npc-interaction-hud';host.setAttribute('role','dialog');host.setAttribute('aria-modal','false');host.setAttribute('aria-labelledby','npc-hud-title');
    host.innerHTML='<header><div><p class="npc-hud-kicker">街坊互动</p><h2 id="npc-hud-title"></h2></div><button type="button" data-npc-close aria-label="关闭街坊互动">×</button></header><p data-npc-hud-reply class="npc-hud-reply" role="status" aria-live="polite"></p><div data-npc-hud-stats class="npc-hud-stats"></div><div data-npc-hud-quest class="npc-hud-quest"></div><div data-npc-hud-prompts class="npc-hud-prompts"></div><form data-npc-hud-form><input data-npc-hud-input maxlength="240" placeholder="说点什么…" aria-label="对街坊说话"><button type="submit">发送</button></form>';
    root().append(host);host.querySelector('[data-npc-close]').addEventListener('click',close);host.querySelector('[data-npc-hud-form]').addEventListener('submit',event=>{event.preventDefault();const input=host.querySelector('[data-npc-hud-input]');if(input.value.trim()&&current){draw(api.say(current.uid,input.value.trim(),{worldMs:fixedNow(),place:current.place}));input.value='';}});return host;
  }
  function draw(result){
    current={...result,place:result.place||current?.place};
    const s=result.state||result;
    const n=s.npc||{};
    const h=create();
    h.querySelector('#npc-hud-title').textContent=(n.name||result.uid)+' · '+(n.role||'街坊');
    h.querySelector('[data-npc-hud-reply]').textContent=result.reply||'';
    h.querySelector('[data-npc-hud-stats]').innerHTML=`<span>熟悉 ${s.familiarity||0}</span><span>信任 ${s.trust||0}</span><span>亲近 ${s.affinity||0}</span><span>${s.mood||'平静'}</span>`;
    const q=h.querySelector('[data-npc-hud-quest]');
    q.replaceChildren();
    const active=(s.activeQuests||[])[0];
    if(active){
      const text=document.createElement('span');
      text.textContent=active.title+' · '+Math.round((active.progress||0)*100)+'%';
      const button=document.createElement('button');
      button.type='button';button.textContent='完成';
      button.addEventListener('click',()=>draw(api.complete(result.uid,active.id,'done',{worldMs:fixedNow(),place:current.place})));
      q.append(text,button);
    }
    const prompts=h.querySelector('[data-npc-hud-prompts]');
    prompts.replaceChildren(...['最近在忙什么？','还记得我吗？','需要帮忙吗？','下次见'].map(text=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=text;
      button.addEventListener('click',()=>draw(api.say(current.uid,text,{worldMs:fixedNow(),place:current.place})));
      return button;
    }));
    h.hidden=false;
    h.querySelector('[data-npc-hud-input]').focus();
    return result;
  }
  function open(placeOrNpc,npcOrOptions){
    let place=placeOrNpc,npc=npcOrOptions,options={};
    if(placeOrNpc&&typeof placeOrNpc==='object'){options={...placeOrNpc};place=options.place;npc=options.npc||options.uid;}
    else if(npcOrOptions&&typeof npcOrOptions==='object'){options={...npcOrOptions};npc=options.npc||options.uid;}
    options.place=place;options.worldMs=options.worldMs||fixedNow();return draw(api.open(place,npc||options));
  }
  function close(){host?.remove();host=null;current=null;}
  window.XileNpcInteractionHud=Object.freeze({open,close});
})();
