const field=document.getElementById('life-find');
const select=document.getElementById('life-category');
const board=document.getElementById('life-directory');
const feedback=document.getElementById('life-matches');
const clear=document.getElementById('life-clear');
if(field&&select&&board&&feedback&&clear){
  const sections=[...board.querySelectorAll('.life-group')];
  const entries=[...board.querySelectorAll('article')].map(node=>({node,label:node.textContent.normalize('NFKC').toLowerCase()}));
  function filter(){
    const words=field.value.trim().normalize('NFKC').toLowerCase().split(/\s+/u).filter(Boolean);
    let shown=0;
    for(const {node,label} of entries){
      const matches=(!select.value||node.closest('.life-group').dataset.category===select.value)&&words.every(w=>label.includes(w));
      node.hidden=!matches;if(matches)shown++;
    }
    for(const part of sections)part.hidden=!part.querySelector('article:not([hidden])');
    feedback.textContent=shown?((words.length||select.value)?'找到 '+shown+' 个入口。':''):'没有找到入口。换个词，或选择「全部」。';
    clear.hidden=!words.length&&!select.value;
  }
  field.addEventListener('input',filter);select.addEventListener('change',filter);
  clear.addEventListener('click',()=>{field.value='';select.value='';filter();field.focus();});
  filter();
}
