import {scenario} from './storefront-lease.mjs';

// A reusable owner-panel component; no automatic mounting or network access.
// load() returns a bounded directory page. submit() binds the request to the
// currently authenticated role on the server; no rent, rights or principal
// are ever sent by this view. Reconnect uses the same ID for unknown outcomes.
const formatPeriod=ms=>ms%86400000===0?(ms/86400000)+' 游戏日':ms%3600000===0?(ms/3600000)+' 游戏小时':(ms/1000)+' 游戏秒';
export function mountShopPicker(root,{load,submit,firmId,scope,newId=()=>crypto.randomUUID()}){
  const doc=root.ownerDocument, openedScope=scope();
  let serial=0,disposed=false,pending=false;
  const pendingKeys=new Map();
  const el=(tag,msg='')=>{const n=doc.createElement(tag);n.textContent=msg;return n;};
  // The host supplies an opaque, non-reused session generation, never a user ID.
  function live(){
    if(disposed)return false;
    if(typeof openedScope==='string'&&openedScope.trim()&&scope()===openedScope)return true;
    dispose();return false;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;serial++;pendingKeys.clear();
    if(root.children[0]===heading)root.replaceChildren();
  }
  const heading=el('h3','选择营业店面'),list=el('div'),note=el('p');
  note.setAttribute('aria-live','polite');
  root.replaceChildren(heading,list,note);
  async function refresh(){
    if(!live())return;
    const index=++serial;let rows;
    try{rows=await load();if(!Array.isArray(rows)||rows.length>128)throw Error();}
    catch{if(live()&&index===serial){list.replaceChildren();note.textContent='未能核实商铺挂牌，请稍后重试。';}return;}
    if(!live()||index!==serial)return;
    list.replaceChildren();note.textContent=rows.length?'租金按游戏经过时间计算。':'本页没有经权属核实的空铺。';
    for(const r of rows){
      const box=el('section'),btn=el('button','租下并绑定本企业'),est=el('output'),inputs=[];
      box.append(el('p',r.unitId+' · '+r.letM2+' 平方米 · 每 '+formatPeriod(r.periodMs)+' 租金 '+r.rent+' 联邦币 · 押金 '+r.deposit+' 联邦币'));
      const fields=['预计同期进店人数','预计购买率（%）','单件售价','单件成本','同期其他固定费用'];
      const update=()=>{const v=inputs.map(n=>n.value.trim()===''?NaN:Number(n.value));
        const s=scenario({visits:v[0],conversion:v[1]/100,salePrice:v[2],unitCost:v[3],otherFixed:v[4],rent:r.rent});
        est.textContent=s?'情景预估净收益 '+s.estimatedNet+' 联邦币；保本销量 '+(s.breakEvenUnits??'不可达')+'（不入账）':'填写全部假设后估算，不代表实际成交。';};
      for(const field of fields){
        const label=el('label',field+' '),input=el('input');input.type='number';input.min='0';input.addEventListener('input',update);
        inputs.push(input);label.append(input);box.append(label);
      }
      update();btn.type='button';btn.disabled=!firmId;
      btn.addEventListener('click',async()=>{
        if(!live()||!firmId||pending||index!==serial)return;
        const intent=JSON.stringify([r.id,r.revision,r.unitId,firmId]);
        if(!pendingKeys.has(intent))pendingKeys.set(intent,newId());
        pending=true;btn.disabled=true;note.textContent='正在复核租约与企业…';
        try{
          const out=await submit({listingId:r.id,revision:r.revision,unitId:r.unitId,firmId,requestId:pendingKeys.get(intent)});
          if(!live()||index!==serial)return;
          if(out?.ok===true){
            if(out.unit!==r.unitId||out.firm!==firmId||typeof out.leaseId!=='string'||!out.leaseId.trim())
              throw Error('unmatched receipt');
            await refresh();
            if(live()&&index+1===serial)note.textContent='已收到本企业签约回执，当前租约状态以企业记录为准。'+note.textContent;
          }
          else note.textContent='尚未签约，请刷新挂牌并核实企业资格。';
        }catch{if(live()&&index===serial)note.textContent='回执未确认，请重试；不重复申请。';}
        finally{pending=false;if(live()&&index===serial)btn.disabled=!firmId;}
      });
      box.append(est,btn);list.append(box);
    }
  }
  const ready=refresh();
  return {ready,refresh,dispose};
}
