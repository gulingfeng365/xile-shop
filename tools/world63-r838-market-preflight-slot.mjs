import {createHash} from 'node:crypto';
export const marketPreflightProof={
  "before": "327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101",
  "after": "1f197cbd025eaa9bdf71d3cd1ec26d21cc2e7e1fcdef3a15e67e98bd0c4aa6c2",
  "marketSha": "b90aa65cd1364e5e69361291b165599189b7dd8f63538dfa4d28dcf2b9f8d9b4"
};
export const marketCounterOld="   const counter=async(op,params,type='stall')=>{\n    await online.refresh();\n    return sync({type,op,...params})\n   };";
export const marketCounterNew="   const marketScope=visualReturnScope,marketCity=city,marketActor=me.cid,marketGeneration=roleGeneration(data);\n   let marketPending=false;\n   const counter=async(op,params,type='stall')=>{\n    // The ordinary formal market must not queue a second click or resume a\n    // different role's old card after the asynchronous location preflight.\n    if(type!=='produce'||!world63OwnerPlay){\n     await online.refresh();\n     return sync({type,op,...params})\n    }\n    const otherModal=()=>Array.from(document.querySelectorAll('dialog[open]')).some(sheet=>sheet!==dialog&&sheet.matches(':modal'));\n    const current=()=>row.isConnected&&dialog.open&&tab===5&&city===marketCity&&\n     !document.hidden&&!otherModal()&&!!marketScope&&visualReturnScope===marketScope&&\n     !!data?.me&&data.me.cid===marketActor&&roleGeneration(data)===marketGeneration&&!data.paused;\n    const fail=message=>{\n     if(row.isConnected&&dialog.open)notice.textContent=message;\n     return {error:message}\n    };\n    if(marketPending||busy||!current())return fail('市集状态正在核对或已改变，本次未提交。');\n    marketPending=true;\n    let interrupted=false;\n    const inspect=()=>{if(!current())interrupted=true};\n    const close=()=>{interrupted=true};\n    document.addEventListener('visibilitychange',inspect);\n    document.addEventListener('focusin',inspect);\n    dialog.addEventListener('close',close);\n    try{\n     notice.textContent='正在核对本次市集操作…';\n     const needsFooting=op!=='eatFruit'&&op!=='cook';\n     const refreshed=await online.refresh();\n     if(interrupted||!current()||busy||needsFooting&&(!refreshed||!online.confirmedFooting()))\n      return fail('位置或市集状态已改变，本次未提交。请重新选择。');\n     // No queued or automatic replay: the existing sync owns the one request\n     // ID, quote, bank debit and response for this explicit action.\n     return await sync({type,op,...params})\n    }catch{\n     return fail('未确认本次市集结果，请重新核对。');\n    }finally{\n     document.removeEventListener('visibilitychange',inspect);\n     document.removeEventListener('focusin',inspect);\n     dialog.removeEventListener('close',close);\n     marketPending=false;\n    }\n   };";
const hash=s=>createHash('sha256').update(s).digest('hex');
export function patchFormalMarketCounter(source,{exact=true,reverse=false}={}){
 const from=reverse?marketCounterNew:marketCounterOld,to=reverse?marketCounterOld:marketCounterNew;
 if(exact&&hash(source)!==(reverse?marketPreflightProof.after:marketPreflightProof.before))throw Error('R838 market counter input');
 if(source.split(from).length!==2)throw Error('market counter unique anchor');
 const result=source.replace(from,to);
 if(exact&&hash(result)!==(reverse?marketPreflightProof.before:marketPreflightProof.after))throw Error('R838 market counter output');
 return result;
}
