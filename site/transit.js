(() => {
  'use strict';
  const api='/api/world/transit', byId=id=>document.getElementById(id);
  const box=byId('panel'),refresh=byId('refresh');
  const embedded=document.body.hasAttribute('data-city2d-transit');
  const readOnly=document.body.hasAttribute('data-world63-auth-readonly');
  const ownerTransit=document.body.hasAttribute('data-world63-owner-transit');
  const confirmedTransitClock=data=>data?.clockVerified===true&&Number.isSafeInteger(data.rate)&&data.rate>0;
  if(embedded){
    let sameOriginMap=false;
    try{sameOriginMap=window.parent!==window&&window.parent.location.origin===window.location.origin}
    catch{ /* Cross-origin embedding is not the map handoff. */ }
    if(!sameOriginMap){refresh.hidden=true;byId('connection').textContent='请从街区地图内打开四站班表。';return}
  }
  const status={reserved:'已预留',moving:'行驶中',transfer:'换乘中',arrived:'已到达',cancelled:'已取消'};
  const el=(name,text='',cls='')=>{
    const n=document.createElement(name);
    if(text)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const button=(text,action,cls='')=>{
    const b=el('button',text,cls);b.type='button';b.onclick=action;return b;
  };
  // Only the server snapshot supplies world dates. Timers ask for a fresh
  // snapshot, never assigning a station or calculating a local world time.
  let officialCalendar=null;
  const calendar=ms=>new Date(ms+(officialCalendar?.shift??0)+28800000).toISOString();
  async function loadDisplayCalendar(){
    try{
      const r=await fetch('/api/world/clock',{cache:'no-store',credentials:'same-origin'});
      const k=await r.json(),v=k?.calendar;
      const shift=v?.displayInstantMs-k?.worldMs;
      if(r.ok&&Number.isSafeInteger(k?.worldMs)&&Number.isSafeInteger(shift)&&
        Number.isSafeInteger(v?.displayInstantMs)&&typeof v?.localIso==='string'&&v.localIso.endsWith('+08:00')&&
        Date.parse(v.localIso)===v.displayInstantMs&&typeof v.revision==='string')
       return {shift};
    }catch{/* Keep original clock display if no valid calendar accompanies it. */}
    return null;
  }
  const hh=ms=>calendar(ms).slice(11,16);
  const md=ms=>calendar(ms).slice(5,10).replace('-','/');
  function notice(text=''){
    byId('notice').textContent=text;
    byId('notice').hidden=!text;
  }
  let data,goal='dh',start='bus',locked=false,timer;
  const station=k=>data.stops[k];
  const stamp=ms=>(calendar(ms).slice(0,10)===calendar(data.worldMs).slice(0,10)?'':md(ms)+' ')+hh(ms);
  function chooser(prompt,selected,keys,change){
    const label=el('label',prompt),select=el('select');
    select.setAttribute('aria-label',prompt);
    for(const k of keys)select.add(new Option(station(k),k,false,k===selected));
    select.onchange=()=>change(select.value);
    label.append(select);return label;
  }
  function draw(){
    const {signedIn,active,choices,worldMs,history}=data;
    const paused=embedded&&!(data.rate>0);
    const missingAdmission=ownerTransit&&data.clockVerified!==true;
    const writesDisabled=readOnly||ownerTransit&&!confirmedTransitClock(data);
    byId('hour').textContent=hh(worldMs);
    byId('date').textContent=officialCalendar?calendar(worldMs).slice(0,10).replaceAll('-','/')+' · 游戏历 UTC+8':md(worldMs)+' · 世界时间';
    byId('connection').textContent=signedIn?'我的交通站 · 已同步':'游客查班 · 登录后可预留';
    const card=el('section','','box');
    if(missingAdmission||data.clockVerified===false)card.append(el('p','无法确认正式班表的时钟状态，仍可查看行程。','note'));
    else if(paused)card.append(el('p','世界时间已暂停，可查看行程，暂不能预留或取消。','note'));
    if(readOnly)card.append(el('p','全国地图内目前只读，可查看原四站班表与自己的行程。','note'));
    if(active){
      const top=el('div','','top');
      top.append(el('h2','我的行程'),el('span',status[active.state],'badge'));card.append(top);
    }else{
      start=data.station;
      const keys=Object.keys(data.stops);
      if(goal===start||!keys.includes(goal))goal=Object.keys(choices)[0]||keys.find(k=>k!==start);
      const controls=el('div','','line');
      if(signedIn){
        const origin=el('label','出发站');origin.append(el('span',station(start),'station'));controls.append(origin);
      }else controls.append(chooser('出发站',start,keys,k=>{start=k;load()}));
      controls.append(el('span','→','arrow'),chooser('目的站',goal,keys.filter(k=>k!==start),k=>{goal=k;draw()}));
      card.append(controls);
    }
    const legs=active?.legs||choices[goal];
    if(legs){
      const first=legs[0],last=legs.at(-1),line=el('div','','routehead');
      if(active)line.append(el('span',station(first.from)+' → '+station(last.to),'note'));
      else line.append(el('h2',legs.length===1?'直达':'换乘 '+(legs.length-1)+' 次'));
      line.append(el('span','抵达 '+stamp(last.arrival),'badge'));card.append(line);
      const ol=el('ol');
      for(const l of legs){
        const current=active&&l.departure<=worldMs&&worldMs<l.arrival;
        const li=el('li','',current?'current':''),body=el('div');
        body.append(el('div',stamp(l.departure)+' – '+stamp(l.arrival),'timing'),el('div',station(l.from)+' → '+station(l.to),'hop'));
        const label=active?(current?'在途':l.arrival<=worldMs?'已到':'待乘'):'余 '+l.left+' 席';
        li.append(el('span',l.line,'number '+({F:'ferry',D:'direct'}[l.line[0]]||'')),body,el('span',label,'end'));ol.append(li);
      }
      card.append(ol);
      const actions=el('div','','actions');
      if(!signedIn){
        const login=el('a','登录后从银杏路出发 ↗','join');login.href='/account#desk';if(embedded)login.target='_top';actions.append(login);
      }else if(!active){
        if(!writesDisabled&&!paused)card.append(el('p','免费预留。确认后会按班次自动乘车和换乘，离线也能抵达。首班发车前可取消。','note'));
        if(!paused&&!writesDisabled)actions.append(button('预留并自动乘车',()=>submit({op:'reserve',services:legs.map(l=>l.id)}),'primary'));
      }else{
        card.append(el('p',active.state==='reserved'?'已留座。发车后自动乘车，离线也会按班次抵达。':'自动乘车中。抵达后可从终点继续出发。','note'));
        if(active.state==='reserved'&&!paused&&!writesDisabled)actions.append(button('取消全程预留',()=>submit({op:'cancel',ticket:active.id})));
      }
      if(actions.children.length)card.append(actions);
    }else card.append(el('p','未来 24 小时暂无可预留的班次。请稍后刷新或改选目的站。','note'));
    box.replaceChildren(card);
    if(signedIn&&history.length){
      const list=el('section','','history box');list.append(el('h2','最近行程'));
      for(const t of history){
        const row=el('div','','row'),left=el('div'),a=t.legs[0],b=t.legs.at(-1);
        left.append(el('div',station(a.from)+' → '+station(b.to)),el('div',md(a.departure)+' '+hh(a.departure)+' · '+t.legs.map(l=>l.line).join(' / '),'small'));
        row.append(left,el('span',status[t.state]));list.append(row);
      }
      box.append(list);
    }
  }
  function lock(value){
    locked=value;refresh.disabled=value;
    box.querySelectorAll('select,button').forEach(n=>n.disabled=value);
  }
  function schedule(){
    clearTimeout(timer);
    if(document.hidden||!data.active||!(data.rate>0))return;
    const times=data.active.legs.flatMap(l=>[l.departure,l.arrival]);
    const next=times.find(ms=>ms>data.worldMs);
    if(next)timer=setTimeout(()=>load(),Math.max(4000,(next-data.worldMs)/data.rate+450));
  }
  async function load(message=''){
    if(locked)return;
    clearTimeout(timer);lock(true);
    try{
      const r=await fetch(api+'?from='+encodeURIComponent(start),{cache:'no-store',credentials:'same-origin'});
      const d=await r.json();
      if(!r.ok||!d.ok)throw Error(d.error||'读取失败。');
      if(embedded)officialCalendar=await loadDisplayCalendar();
      data=d;draw();schedule();notice(message);
    }catch{
      data=null;box.replaceChildren();
      byId('connection').textContent='暂无最新行程';
      byId('hour').textContent='--:--';byId('date').textContent='世界时间';
      notice((message?message+' ':'')+'暂时未能获取班表，请刷新。');
    }finally{lock(false)}
  }
  async function submit(action){
    if(readOnly||locked||ownerTransit&&!confirmedTransitClock(data))return;
    if(embedded){
      if(!data?.signedIn||!(data.rate>0))return;
      const prompt=action.op==='reserve'
        ?'确认免费预留该行程，并在发车后自动乘车和换乘？'
        :'确认取消这张行程的全程预留？';
      if(!window.confirm(prompt))return;
    }
    clearTimeout(timer);lock(true);
    const requestId=crypto.randomUUID(),body=JSON.stringify({...action,requestId});
    notice('正在核对行程…');
    let message='结果待核实，请查看服务器返回的行程。';
    try{
      for(let i=0;i<2;i++){
        try{
          const r=await fetch(api,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body});
          if(r.status===503&&i===0)continue;
          const d=await r.json();
          if(r.ok&&d.ok)message=action.op==='cancel'?'已取消预留。':'已预留全程座位。';
          else if(d.error)message=d.error;
          break;
        }catch{if(i>0)break}
      }
    }finally{lock(false);await load(message)}
  }
  refresh.onclick=()=>load();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else load()});
  window.addEventListener('pageshow',e=>{if(e.persisted)load()});
  load();
})();
