(()=>{
  const input=document.querySelector('#desk-find'),summary=document.querySelector('#desk-summary');
  const cards=Array.from(document.querySelectorAll('#desk-items a'));
  function render(){
    const terms=input.value.trim().toLowerCase().split(/\s+/);
    let found=0;
    for(const card of cards){
      const text=(card.textContent+card.dataset.key).toLowerCase();
      card.hidden=!terms.every(word=>text.includes(word));
      if(!card.hidden)found++;
    }
    summary.textContent=found?found+' 个办事窗口':'没有匹配的窗口。换个关键词，或清空搜索。';
  }
  input.addEventListener('input',render);
  addEventListener('pageshow',render);render();
})();
