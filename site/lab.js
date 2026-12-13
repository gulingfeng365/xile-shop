(() => {
 const panel=document.querySelector('#lab-panel');
 const tabs=new Map([
 ['civic', ['市政演练','civic']],['work',['值班练习','work']],['occupations',['职业体验','occupations']],
 ['population',['计票回放','population-lab']],['market',['市场试算','market']],['city',['2D 街区试走','city-scene']],
 ['services',['公共服务演练','services']],['story',['双线核对','story']],['receipts',['街坊购物演练','receipts']],['policy-validation',['NPC 政策判读','policy-validation']],['charter',['议会分席','civic-constitution']]
 ]);
 function show(){
  const key=location.hash.slice(1), valid=tabs.has(key)?key:'civic', [label,page]=tabs.get(valid);
  for(const a of document.querySelectorAll('nav a')){
   if(a.hash==='#'+valid)a.setAttribute('aria-current','page');
   else a.removeAttribute('aria-current');
  }
  panel.title=label;
  const target='/_labs/'+page;
  if(panel.getAttribute('src')!==target)panel.src=target;
 }
 window.addEventListener('hashchange',show);show();
})();
