(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const parent=$('parliament');
  if(!parent)return;
  const levels=parent.querySelector('.pl-levels');
  const buttons=Array.from(levels.querySelectorAll('button'));
  const svg=$('pl-seats');
  function draw(button){
    const total=Number(button.dataset.seats), independent=Number(button.dataset.reserved);
    const label=button.querySelector('b').textContent;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
    $('pl-title').textContent=label;
    $('pl-scope').textContent=label+' · 参选与任职';
    $('pl-ratio').textContent='每个圆点代表一席。独立人士专席占 '+(100*independent/total).toFixed(1)+'%。';
    $('pl-count').textContent=total;
    $('pl-independent').textContent=independent+' 席';
    $('pl-other').textContent=(total-independent)+' 席';
    svg.setAttribute('aria-label',label+'席位设置：共 '+total+' 席，其中独立人士专席 '+independent+' 席。不是选举结果。');
    // Fit rings by arc length. Cumulative rounding gives exactly total dots,
    // with each ring receiving a proportional share of reserved seats.
    const rings=Math.max(3,Math.round(Math.sqrt(total/4)));
    const radii=Array.from({length:rings},(_,i)=>87+i*128/(rings-1));
    const sum=radii.reduce((a,b)=>a+b,0), dots=document.createDocumentFragment();
    let used=0,allocated=0,running=0;
    for(const r of radii){
      running+=r;
      const n=Math.round(total*running/sum)-used;
      const reserve=Math.round(independent*running/sum)-allocated;
      for(let i=0;i<n;i++){
        const a=(i+.5)*Math.PI/n;
        const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
        dot.setAttribute('cx',(230-r*Math.cos(a)).toFixed(2));
        dot.setAttribute('cy',(228-r*Math.sin(a)).toFixed(2));
        dot.setAttribute('r',Math.min(9.5, .376*Math.PI*r/n, .376*128/(rings-1)).toFixed(2));
        dot.setAttribute('class',i<reserve?'pl-reserved':'pl-remaining');
        dots.append(dot);
      }
      used+=n;allocated+=reserve;
    }
    svg.replaceChildren(dots);
  }
  const selectTier=()=>{
    const tier=new URL(location.href).searchParams.get('tier');
    draw(buttons.find(b=>b.dataset.tier===tier)||buttons[0]);
  };
  for(const b of buttons)b.addEventListener('click',()=>{
    draw(b);
    const u=new URL(location.href);
    u.searchParams.set('tier',b.dataset.tier);
    try{history.replaceState(history.state,'',u)}catch{}
  });
  selectTier();levels.hidden=false;
  window.addEventListener('popstate',selectTier);
  window.addEventListener('pageshow',e=>{if(e.persisted)selectTier()});
})();
