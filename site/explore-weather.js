/* 喜乐天气：使用虚构街区 UTC+08 游戏钟，不读取定位或外部天气。 */
(() => {
  'use strict';
  const view=document.getElementById('exp-view');
  const mount=document.getElementById('exp-weather-mount');
  const waypoint=document.querySelector('.exp-game .exp-waypoint-bar');
  if(!view||(!mount&&!waypoint))return;
  const modeLabels={auto:'跟随游戏时钟',clear:'预览晴天',cloud:'预览多云',rain:'预览下雨'};
  const labels={clear:'晴天',cloud:'多云',rain:'下雨'};
  const blurbs={clear:'光线明亮，远楼轮廓清楚。',cloud:'云层增厚，远处街景颜色变淡。',rain:'云层压低，雨雾让远楼轮廓变淡。'};
  const profile=(id,colors,night,skyMix,sun,cloud,fogStart,fogScale,fogLimit,fog,ambient,shade,ground)=>
    Object.freeze({id,colors:Object.freeze(colors),night:Object.freeze(night),skyMix,sun,cloud,fogStart,fogScale,fogLimit,
      fog:Object.freeze(fog),ambient,shade,ground});
  const profiles=Object.freeze({
    clear:profile('clear',[],[],0,1,1,13,.049,10,[210,218,204],1,'','#9bab86'),
    cloud:profile('cloud',['#73899a','#97aab6','#b6c2c9','#d5d5ce'],['#3b4b63','#626f80','#89929b','#a4a8a8'],.67,.32,.86,10,.055,11,[185,199,200],.96,'rgba(61,76,96,.07)','#929f8c'),
    rain:profile('rain',['#576d85','#788b9d','#98a8b6','#b9bebf'],['#283752','#4c5b72','#65758b','#7d8f9c'],.85,.10,.58,7,.062,12,[165,184,199],.89,'rgba(48,67,90,.135)','#859686')
  });
  const cycle=['clear','cloud','clear','cloud','rain','cloud','clear','rain'];
  const windowMs=3*60*60*1000,offsetMs=8*60*60*1000,maxBurst=2300,count=21;
  const at=(epoch=Date.now())=>{
    const authoritative=window.XileWorldTime?.state?.()?.worldMs;
    const source=Number.isFinite(authoritative)?authoritative:(Number.isFinite(epoch)?epoch:Date.now());
    const n=Math.floor((source+offsetMs)/windowMs);
    return cycle[(n%cycle.length+cycle.length)%cycle.length];
  };
  const storeKey='xile-explore-weather-v1';
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const save=()=>{
    try{localStorage.setItem(storeKey,JSON.stringify({mode,fx}));}
    catch(_){/* Continue with in-session settings. */}
  };
  let mode='auto', fx=true;
  try{
    const raw=JSON.parse(localStorage.getItem(storeKey)||'null');
    if(raw&&own(modeLabels,raw.mode))mode=raw.mode;
    if(raw&&typeof raw.fx==='boolean')fx=raw.fx;
  }catch(_){/* Use safe defaults if storage is blocked/corrupt. */}
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const make=(tag,klass,label)=>{
    const el=document.createElement(tag);if(klass)el.className=klass;if(label)el.textContent=label;return el;
  };
  const pane=make('section','exp-weather');pane.setAttribute('aria-label','游戏天气');
  const summary=make('p','exp-weather-readout');
  const name=make('strong');name.id='exp-weather-current';name.setAttribute('role','status');name.setAttribute('aria-atomic','true');
  const advice=make('small');
  summary.append(name,advice);
  const settings=make('div','exp-weather-settings');
  const modeText=make('label','exp-weather-mode','天气模式');
  const picker=make('select');picker.id='exp-weather-mode';picker.setAttribute('aria-describedby','exp-weather-note');
  for(const [value,label] of Object.entries(modeLabels)){
    const o=make('option','',label);o.value=value;picker.append(o);
  }
  modeText.append(picker);
  const fxText=make('label','exp-weather-fx');
  const checkbox=make('input');checkbox.type='checkbox';checkbox.id='exp-weather-fx';
  const fxCopy=document.createTextNode('静态天气（不开雨丝）');
  fxText.append(checkbox,fxCopy);
  settings.append(modeText,fxText);
  const note=make('p','exp-weather-note','天气只作用于游戏画面。开启雨丝时，切到雨天会短暂显示；不会影响行走、费用或账户。');
  note.id='exp-weather-note';
  pane.append(summary,settings,note);
  if(mount)mount.replaceChildren(pane);else waypoint.before(pane);
  let current,stopTimer=0,overlay;
  function hideRain(){
    clearTimeout(stopTimer);stopTimer=0;
    overlay?.remove();overlay=null;
    if(view.dataset.weatherRain==='true')view.dataset.weatherRain='false';
  }
  function playRain(){
    hideRain();
    if(motion?.matches||!fx||document.hidden||current?.weather!=='rain')return;
    overlay=make('div','exp-weather-rain');overlay.setAttribute('aria-hidden','true');
    for(let i=0;i<count;i++){
      const drop=make('span');
      drop.style.setProperty('--drop-x',((i*137.508)%100).toFixed(1)+'%');
      drop.style.setProperty('--drop-y',((i*43+11)%107-8)+'%');
      drop.style.setProperty('--drop-length',(9+(i*7)%17)+'px');
      drop.style.setProperty('--drop-opacity',(.30+(i%4)*.09).toFixed(2));
      overlay.append(drop);
    }
    view.insertBefore(overlay,view.firstElementChild?.nextSibling||null);
    view.dataset.weatherRain='true';
    stopTimer=setTimeout(hideRain,maxBurst);
  }
  function refresh(withBurst=true){
    const reduced=!!motion?.matches, weather=mode==='auto'?at():mode;
    const prev=current, changed=!prev||weather!==prev.weather;
    const visuals=fx&&!reduced;
    if(!prev||changed||mode!==prev.mode||visuals!==prev.rainEffects||reduced!==prev.reduced){
      current=Object.freeze({weather,mode,style:profiles[weather],rainEffects:visuals,reduced});
      view.dataset.weather=weather;
      if(picker.value!==mode)picker.value=mode;
      checkbox.checked=!visuals;
      checkbox.disabled=reduced;
      fxCopy.nodeValue=reduced?'已按系统设置停用雨丝':'静态天气（不开雨丝）';
      name.textContent='游戏天气：'+labels[weather]+(mode==='auto'?'':'（预览）');
      advice.textContent=blurbs[weather];
      if(!visuals||weather!=='rain')hideRain();
      else if(changed&&withBurst)playRain();
      window.dispatchEvent(new CustomEvent('xile:weather',{detail:current}));
    }
  }
  picker.addEventListener('change',()=>{
    if(!own(modeLabels,picker.value))return;
    mode=picker.value;save();refresh();
  });
  checkbox.addEventListener('change',()=>{
    if(motion?.matches)return;
    fx=!checkbox.checked;save();refresh();
  });
  const motionChange=()=>refresh(false);
  if(typeof motion?.addEventListener==='function')motion.addEventListener('change',motionChange);
  else motion?.addListener?.(motionChange);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)hideRain();
    else refresh(false);
  });
  window.addEventListener('xile:world-time',()=>{if(mode==='auto')refresh(false);});
  const ticker=setInterval(()=>{if(!document.hidden&&mode==='auto')refresh();},10000);
  window.addEventListener('pagehide',hideRain);
  const api=Object.freeze({at,state:()=>current});
  window.XileExploreWeather=api;
  refresh();
})();
