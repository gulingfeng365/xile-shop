(() => {
  'use strict';
  // Store, inventory and arcade all use the same visual catalog.
  const gearNames=Object.freeze(Object.fromEntries((window.XileRangeProps||[])
    .filter(p=>p.section==='range'&&/^range-[a-z0-9-]+$/.test(p.id))
    .map(p=>[p.id,p.name])));
  const isGear=id=>Object.prototype.hasOwnProperty.call(gearNames,id);
  const roundId='game-practice-round';
  const mayAnimate=()=>!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const lastGlow=new WeakMap();
  function glow(node){
    if(!node?.animate||!mayAnimate())return;
    const now=performance.now(),last=lastGlow.get(node);
    if(last!==undefined&&now-last<420)return;
    lastGlow.set(node,now);
    for(const a of node.getAnimations?.()||[])a.cancel();
    node.animate([{opacity:.72,transform:'scale(.82)'},{opacity:0,transform:'scale(1.2)'}],{duration:145,easing:'ease-out'});
  }
  function makeStock(changed){
    let version=0;
    const state={mode:'loading',remaining:null,busy:false,unconfirmed:false};
    const update=(data)=>{Object.assign(state,data);changed(state);};
    const count=value=>Number.isSafeInteger(value)&&value>=0;
    function message(){
      if(state.mode==='guest')return '登录后可使用游戏训练弹';
      if(count(state.remaining))return '游戏训练弹：'+state.remaining+' 发';
      return state.mode==='loading'?'正在读取训练弹…':'暂未读到训练弹余量';
    }
    async function refresh(){
      if(state.busy||typeof fetch!=='function')return;
      const stamp=++version;
      try{
        const res=await fetch('/api/practice-rounds',{cache:'no-store',credentials:'same-origin'});
        const d=await res.json();if(stamp!==version)return;
        if(res.status===401)update({mode:'guest',remaining:null,unconfirmed:false});
        else if(res.ok&&count(d.remaining))update({mode:'ready',remaining:d.remaining});
        else update({mode:'unknown',remaining:null});
      }catch{if(stamp===version)update({mode:'unknown',remaining:null});}
    }
    function canAttempt(){return !state.busy&&state.mode!=='guest'&&(state.remaining!==0||state.unconfirmed);}
    async function spend(gearId,requestId){
      if(!isGear(gearId)||!requestId||!canAttempt())return {ok:false,error:'没有可用的游戏训练弹。'};
      version++;update({busy:true});
      try{
        const res=await fetch('/api/practice-rounds',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({gearId,requestId})});
        const d=await res.json();
        if(res.ok&&d.spent===1&&count(d.remaining)){
          update({mode:'ready',remaining:d.remaining,unconfirmed:false});return {ok:true};
        }
        if(res.status>=400&&res.status<500){
          if(res.status===401)update({mode:'guest',remaining:null,unconfirmed:false});
          else update({...(count(d.remaining)?{mode:'ready',remaining:d.remaining}:{}),unconfirmed:false});
          return {ok:false,error:d.error||'这次未能使用游戏训练弹。'};
        }
        throw Error('unconfirmed');
      }catch{
        update({unconfirmed:true});
        return {ok:false,retry:true,error:'这次发射尚未确认。再次点同一操作可核对，不会重复扣弹。'};
      }finally{update({busy:false});}
    }
    function watch(){
      refresh();
      addEventListener('pageshow',event=>{if(event.persisted)refresh();});
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
    }
    function abandon(){if(!state.busy&&state.unconfirmed){update({unconfirmed:false});refresh();}}
    return {refresh,watch,spend,canAttempt,message,abandon,state};
  }
  async function ownedGear(){
    const res=await fetch('/api/orders',{cache:'no-store',credentials:'same-origin'});
    if(res.status===401)return [];
    if(!res.ok)throw Error('orders unavailable');
    const d=await res.json();
    return [...new Set((Array.isArray(d.inventory)?d.inventory:[]).filter(x=>isGear(x?.id)&&Number(x?.quantity)>0).map(x=>x.id))];
  }
  // The same selected item appears both in the arcade and in the duel lobby.
  // Keep the catalog artwork if the browser cannot start a WebGL renderer.
  async function gearPortrait(selector){
    const id=selector.value;
    if(!isGear(id))return null;
    let portrait;
    try{
      const {sportPortrait}=await import('/three-walk/sport-view.js?v=pad1');
      if(!selector.isConnected||selector.value!==id)return null;
      portrait=sportPortrait(id,'arcade');
    }catch{
      if(!selector.isConnected||selector.value!==id)return null;
      portrait=document.createElement('img');
      portrait.alt='';
      portrait.src='/item-art/'+id+'.svg?v=pad1';
      portrait.style.objectFit='contain';
      portrait.style.aspectRatio='512 / 224';
    }
    portrait.dataset.sku=id;
    portrait.setAttribute('aria-hidden','true');
    return portrait;
  }
  window.XilePracticeRounds=Object.freeze({isGear,gearNames,roundId,makeStock,ownedGear,mayAnimate,glow,gearPortrait});
})();
(() => {
  'use strict';
  const get = (id) => document.getElementById('range-' + id);
  const game = get('game'), arena = get('arena'), board = get('cells'), effects = get('effects');
  if(!game)return;
  const quick=window.self!==window.top&&new URLSearchParams(location.search).get('quick')==='1';
  if(quick)document.body.classList.add('range-quick');
  const fire=get('fire'),prev=get('prev'),next=get('next');
  const device = get('device'), reset = get('reset'), replay = get('replay'), finish = get('finish');
  const waveText = get('wave'), scoreText = get('score'), streakText = get('streak'), accText = get('accuracy');
  const status = get('status'), endScore = get('finish-score');
  const reduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};
  const gear=get('equipment'), gearWrap=get('equipment-wrap'), practice=get('stock'), warmGlow=get('warm-glow');
  function fireEffect(gearId='',useRound=false){
    if(!arena||!effects||!device)return;
    const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ar=arena.getBoundingClientRect(),dr=device.getBoundingClientRect();
    const x=dr.left+dr.width*.66-ar.left,y=dr.top+dr.height*.18-ar.top;
    const add=(className,left=x,top=y)=>{const node=document.createElement('span');node.className=className;node.style.left=left+'px';node.style.top=top+'px';node.dataset.gear=gearId||'free';effects.append(node);return node;};
    const flash=add('range-muzzle-flash');
    const smoke=add('range-muzzle-smoke',x-2,y-7);
    const casing=useRound?add('range-shell-casing',x+dr.width*.16,y+dr.height*.14):null;
    const recoil=typeof device.animate==='function'&&!reduced?device.animate([
      {transform:'translateX(-50%) translateY(0)'},{transform:'translateX(-50%) translateY(3px)',offset:.24},{transform:'translateX(-50%) translateY(0)'}
    ],{duration:125,easing:'cubic-bezier(.2,.8,.3,1)'}):null;
    const remove=node=>{node?.remove();};
    if(typeof flash.animate!=='function'||reduced){
      flash.style.opacity='.86';smoke.style.opacity='.34';if(casing)casing.style.opacity='.8';
      setTimeout(()=>[flash,smoke,casing].forEach(remove),170);return;
    }
    const fx=flash.animate([
      {opacity:0,transform:'translate(-50%,-50%) scale(.16) rotate(-14deg)'},
      {opacity:1,transform:'translate(-50%,-50%) scale(1.08) rotate(8deg)',offset:.22},
      {opacity:0,transform:'translate(-50%,-50%) scale(1.7) rotate(28deg)'}
    ],{duration:155,easing:'cubic-bezier(.2,.7,.3,1)'});
    const sm=smoke.animate([
      {opacity:.64,transform:'translate(-50%,-50%) scale(.25)'},
      {opacity:.25,transform:'translate(-36%,-92%) scale(.92)',offset:.48},
      {opacity:0,transform:'translate(15%,-150%) scale(1.42)'}
    ],{duration:430,easing:'ease-out'});
    fx.onfinish=fx.oncancel=()=>remove(flash);sm.onfinish=sm.oncancel=()=>remove(smoke);
    if(casing){
      const direction=gearId==='range-grayridge-r1'?1:-1;
      const shell=casing.animate([
        {opacity:0,transform:'translate(-50%,-50%) rotate(15deg) scale(.7)'},
        {opacity:1,transform:`translate(calc(-50% + ${direction*3}px),calc(-50% + 3px)) rotate(${direction*38}deg) scale(1)`,offset:.18},
        {opacity:1,transform:`translate(calc(-50% + ${direction*26}px),calc(-50% + 26px)) rotate(${direction*188}deg)`,offset:.74},
        {opacity:0,transform:`translate(calc(-50% + ${direction*32}px),calc(-50% + 34px)) rotate(${direction*245}deg) scale(.86)`}
      ],{duration:650,easing:'cubic-bezier(.18,.72,.32,1)'});
      shell.onfinish=shell.oncancel=()=>remove(casing);
    }
  }
  const round=window.XilePracticeRounds;
  const paid=()=>!quick&&round.isGear(gear.value);
  const stock=round.makeStock(paintStock);
  const patterns = [[0,4,8],[1,3,7],[2,4,6],[0,5,7]];
  const kinds = [['circle','圆形'],['diamond','菱形'],['hex','六边形']];
  const word = ['一','二','三'];
  let wave, score, streak, hits, attempts, position, done, pending, targets;
  let generation = 0, running = null, spark = null, guards=3, unconfirmed=null;
  const guard=get('guard'),guardCount=get('guard-count');
  const buttons = Array.from({length:9}, (_, index) => {
    const e = document.createElement('button');
    e.type = 'button';
    e.className = 'range-cell';
    const shape = document.createElement('span');
    shape.className = 'range-shape';
    shape.setAttribute('aria-hidden','true');
    e.append(shape);
    e.addEventListener('focus', () => {
      if (!done) focusAt(index, false);
    });
    e.addEventListener('click', () => launch(index));
    e.addEventListener('keydown',event=>{if(event.repeat&&['Enter',' '].includes(event.key))event.preventDefault()});
    board.append(e);
    return e;
  });
  function say(message) { status.textContent = message; }
  function paintStock(){
    const label=paid()?stock.message()+' · 每次发射使用 1 发':'免费光球试玩 · 不消耗训练弹';
    if(practice.textContent!==label)practice.textContent=label;
    gear.disabled=pending;
    reset.disabled=pending;
    if(guard)guard.disabled=pending;
    render();
  }
  // Keep the existing pedestal and free mode fully usable without WebGL.
  let painted=null;
  function paintGear(){
    const id=gear.value;
    arena.dataset.equipped=id;
    if(painted===id)return;
    painted=id;
    arena.querySelector('.range-portrait')?.remove();
    if(!round.isGear(id))return;
    round.gearPortrait(gear).then(portrait=>{
      if(!portrait||gear.value!==id||arena.querySelector('.range-portrait'))return;
      portrait.className='range-portrait';
      arena.append(portrait);
    });
  }
  async function loadGear(){
    if(pending||unconfirmed||typeof fetch!=='function')return;
    try{
      const owned=await round.ownedGear();if(pending||unconfirmed)return;
      const last=gear.value;
      for(const opt of [...gear.options].slice(1))opt.remove();
      for(const id of owned){const opt=document.createElement('option');opt.value=id;opt.textContent=round.gearNames[id];gear.append(opt);}
      gear.value=owned.includes(last)?last:'';gearWrap.hidden=!owned.length;
      paintGear();paintStock();
    }catch{}
  }
  function focusAt(index, focus = true) {
    position = index;
    buttons.forEach((button, i) => { button.tabIndex = !done && i === position ? 0 : -1; });
    if (focus) buttons[position].focus();
  }
  function render() {
    waveText.textContent = (wave + 1) + ' / ' + patterns.length;
    scoreText.textContent = String(score);
    streakText.textContent = String(streak);
    accText.textContent = hits + ' / ' + attempts;
    if(guardCount){guardCount.hidden=!guard?.checked;guardCount.textContent='试练护盾：'+guards+' / 3';}
    buttons.forEach((button, i) => {
      const target = targets.get(i);
      if (target) button.dataset.shape = target[0]; else delete button.dataset.shape;
      button.firstElementChild.textContent = target ? '靶' : '';
      button.setAttribute('aria-label', '第' + word[Math.floor(i / 3)] + '行第' + word[i % 3] + '列，' + (target ? target[1] + '靶' : '空位'));
      button.setAttribute('aria-disabled', String(done||pending||(paid()&&!stock.canAttempt())));
    });
    prev.disabled=next.disabled=done||pending;
    fire.setAttribute('aria-label',paid()?'发射 · 使用 1 发训练弹':'发射免费光球');
    fire.setAttribute('aria-disabled',String(done||pending||(paid()&&!stock.canAttempt())));
    focusAt(position, false);
  }
  function fly(to, useRound, onArrival) {
    const a = arena.getBoundingClientRect(), d = device.getBoundingClientRect(), b = to.getBoundingClientRect();
    const ox = d.left + d.width / 2 - a.left, oy = d.top + d.height / 2 - a.top;
    const x = b.left + b.width / 2 - a.left, y = b.top + b.height / 2 - a.top;
    const orb = document.createElement('span');
    orb.className = 'range-orb'+(useRound?' range-game-bullet':'');
    orb.style.left = ox + 'px'; orb.style.top = oy + 'px'; effects.append(orb);
    const stamp = generation;
    function arrive() {
      orb.remove();
      if (stamp !== generation) return;
      running = null;
      onArrival(x,y);
    }
    if (reduce.matches || typeof orb.animate !== 'function') { arrive(); return; }
    const animation = orb.animate([
      {transform:'translate(-50%,-50%)',opacity:1},
      {transform:'translate(-50%,-50%) translate(' + (x-ox) + 'px,' + (y-oy) + 'px)',opacity:1}
    ],{duration:260,easing:'ease-out',fill:'forwards'});
    animation.onfinish = arrive;
    running = animation;
  }
  function flash(x,y) {
    if (reduce.matches) return;
    if (spark) spark.cancel();
    const e = document.createElement('span');
    e.className = 'range-spark'; e.style.left = x + 'px'; e.style.top = y + 'px'; effects.append(e);
    if (typeof e.animate !== 'function') { e.remove(); return; }
    const glow = e.animate([{transform:'translate(-50%,-50%) scale(.6)',opacity:1},{transform:'translate(-50%,-50%) scale(4)',opacity:0}],{duration:280});
    glow.onfinish = glow.oncancel = () => { e.remove(); if (spark === glow) spark = null; };
    spark = glow;
  }
  async function launch(index) {
    if (done || pending) return;
    const useRound=paid(), gearId=gear.value;
    if(useRound&&!stock.canAttempt()){
      say(stock.state.mode==='guest'?'请登录使用已购训练弹，或改选免费光球。':'没有可用的游戏训练弹。可去道具店补充，或改选免费光球。');return;
    }
    if(unconfirmed&&useRound&&(unconfirmed.index!==index||unconfirmed.generation!==generation||unconfirmed.gearId!==gearId)){
      say('请先再点刚才的格子，核对同一次发射；不会重复扣弹。');return;
    }
    pending = true;
    const button = buttons[index], target = targets.get(index);
    button.dataset.pending = 'true';
    paintStock();
    if(useRound){
      const requestId=unconfirmed?.requestId||globalThis.crypto?.randomUUID?.();
      const out=await stock.spend(gearId,requestId);
      unconfirmed=out.retry?{index,generation,gearId,requestId}:null;
      if(!out.ok){pending=false;delete button.dataset.pending;paintStock();say(out.error);return;}
      round.glow(warmGlow);
    }
    fireEffect(gearId,useRound);
    fly(button,useRound,(x,y) => {
      delete button.dataset.pending;
      attempts++;
      pending = false;
      paintStock();
      if (!target) {
        streak = 0;
        if(guard?.checked&&--guards<=0){done=true;render();say('试练出局，立即回家。');window.XileRespawn?.returnHome();return;}
        render(); say('空位。连中归零，再试一个亮靶。');
        return;
      }
      hits++; streak++;
      const bonus = 100 + 20 * Math.min(streak - 1, 5);
      score += bonus;
      targets.delete(index);
      flash(x,y);
      if (targets.size) {
        render();
        say('点亮' + target[1] + '靶，+' + bonus + '分；本轮还剩' + targets.size + '个靶。');
      } else if (wave + 1 < patterns.length) {
        wave++;
        setWave();
        render(); say('本轮完成，进入第' + (wave + 1) + '轮！');
      } else {
        done = true;
        render();
        endScore.textContent = '得分 ' + score + ' · 命中 ' + hits + ' / ' + attempts;
        finish.hidden = false;
        say('四轮完成，本局' + score + '分。');
        replay.focus();
      }
    });
  }
  function setWave() { targets = new Map(patterns[wave].map((index,i) => [index,kinds[i]])); }
  function start(refocus) {
    if(pending)return;
    generation++;
    if (running) running.cancel();
    if (spark) spark.cancel();
    running = spark = null;
    effects.replaceChildren();
    buttons.forEach((button) => { delete button.dataset.pending; });
    wave = score = streak = hits = attempts = 0;guards=3;
    done = pending = false;
    unconfirmed=null;stock.abandon();
    position = 4;
    finish.hidden = true;
    endScore.textContent = '';
    setWave(); render(); say('第1轮，场上有3个亮靶。');
    if (refocus) focusAt(position);
  }
  board.addEventListener('keydown',(event) => {
    if (done || !buttons.includes(event.target)) return;
    const row = Math.floor(position / 3), col = position % 3;
    let next;
    if (event.key === 'ArrowRight') next = row * 3 + Math.min(col+1,2);
    else if (event.key === 'ArrowLeft') next = row * 3 + Math.max(col-1,0);
    else if (event.key === 'ArrowDown') next = Math.min(row+1,2) * 3 + col;
    else if (event.key === 'ArrowUp') next = Math.max(row-1,0) * 3 + col;
    else if (event.repeat && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); return; }
    else return;
    event.preventDefault();
    focusAt(next);
  });
  prev.addEventListener('click',()=>focusAt((position+8)%9,false));
  next.addEventListener('click',()=>focusAt((position+1)%9,false));
  fire.addEventListener('click',()=>launch(position));
  fire.addEventListener('keydown',e=>{if(e.repeat&&['Enter',' '].includes(e.key))e.preventDefault();});
  guard?.addEventListener('change',()=>start(false));
  gear.addEventListener('change',()=>{paintGear();if(unconfirmed&&unconfirmed.gearId!==gear.value){unconfirmed=null;stock.abandon();}paintStock();});
  reset.addEventListener('click',() => start(true));
  replay.addEventListener('click',() => start(true));
  start(false);
  paintStock();
  if(!quick){
    stock.watch();loadGear();
    addEventListener('pageshow',event=>{if(event.persisted)loadGear();});
  }
  game.hidden = false;
})();
