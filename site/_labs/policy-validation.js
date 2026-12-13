import {axis,interpret,trial} from '/_labs/policy-engine.js?v=m47';
const $=x=>document.getElementById(x);
const element=(name,label)=>{const n=document.createElement(name);n.textContent=label;return n;};
const percentage=(n,d)=>d?new Intl.NumberFormat('zh-CN',{style:'percent',maximumFractionDigits:1}).format(n/d):'无分母';
const url='/api/world/policy-trials';let pending=null,writing=false;
const freeze=$('freeze'),savedStatus=$('saved-status');
async function call(body){
 const res=await fetch(url,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const dto=await res.json().catch(()=>null);if(!res.ok||!dto?.ok)throw Object.assign(new Error(dto?.error||'验证记录暂不可用。'),{status:res.status});return dto;
}
async function list(){
 try{const {trials}=await call();$('saved').replaceChildren(...(trials.length?trials.map(t=>element('li','种子 '+t.seed+' · '+t.population+' 位合成 NPC · 合成赞成 '+t.summary.totals.yes+'、反对 '+t.summary.totals.no+' · 文本摘要 '+t.sourceDigest.slice(0,12))):[element('li','还没有冻结记录。')]));}
 catch(e){$('saved').replaceChildren(element('li',e.message));}
}
freeze.onclick=async()=>{
 if(!pending||writing)return;writing=true;freeze.disabled=true;
 try{await call(pending);pending=null;await list();savedStatus.textContent='已保存结构化判读和合成结果。';}
 catch(e){if(e.status&&e.status<500&&e.status!==429)pending=null;savedStatus.textContent=e.message;}
 finally{writing=false;freeze.disabled=!pending;}
};
function render(event){
 event.preventDefault();
 if(writing)return;
 const current={text:$('motion').value,size:Number($('size').value),seed:Number($('seed').value)};
 $('result').hidden=true;$('interpretation').hidden=true;
 const arg=interpret(current.text);
 if(arg.status==='invalid'){$('status').textContent='请填写不超过 750 字、14 条措施的游戏内提案。';return;}
 $('interpretation').hidden=false;
 $('dimensions').replaceChildren(...arg.known.map(k=>{const n=element('span',axis[k.key]+'：'+(k.magnitude>0?'增加':k.magnitude<0?'减少':'维持'));n.className='dim';return n;}));
 $('evidence').replaceChildren(...arg.known.map(k=>element('li','已识别：「'+k.text+'」')),
   ...arg.unknown.map(k=>element('li','待核对：「'+k.text+'」'+k.reason+'。')),
   ...(arg.conflicts??[]).map(k=>element('li',axis[k]+'的方向冲突，请拆分。')));
 if(arg.status!=='classified'){
  $('status').textContent=arg.status==='neutral'?'提案未识别出明确的政策变化，未计算选票。':'仍有歧义，未计算选票。';return;
 }
 try{
  const {size,seed}=current,r=trial({scores:arg.scores,seed,size});
  const x=r.totals,active=x.eligible-x.abstain;
  $('result').hidden=false;
  if(!pending||['text','size','seed'].some(k=>pending[k]!==current[k]))pending={...current,requestId:crypto.randomUUID(),confirm:true};
  freeze.disabled=false;
  $('status').textContent='已按固定种子完成合成核算。';
  $('summary').textContent='模拟登记 '+x.eligible.toLocaleString('zh-CN')+' 人；投票率 '+percentage(active,x.eligible)+'。赞成 '+x.yes+'、反对 '+x.no+'、无效 '+x.invalid+'、未投 '+x.abstain+'。有效票中的赞成比例 '+percentage(x.yes,x.yes+x.no)+'。';
  $('districts').replaceChildren(...r.districts.map(d=>element('p',d.name+' · '+d.eligible+' 人 · 赞成 '+d.yes+' · 反对 '+d.no+' · 无效 '+d.invalid+' · 未投 '+d.abstain)));
 }catch{$('status').textContent='参数无效，未计算选票。';}
}
$('check').addEventListener('submit',render);
for(const id of ['motion','size','seed'])$(id).addEventListener('input',()=>{if(!writing){pending=null;freeze.disabled=true;if(!$('result').hidden)$('status').textContent='输入已改动，请重新判读。';}});
void list();
