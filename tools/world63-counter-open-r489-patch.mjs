import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const r489Main='c290eed40a2e34158b95970b652410b3e4c51048971667c2366b5cce57864553';
export const r489City2d='e88ac1f32177ae7d5bbc5b8fc998aa0c226e952750ff63039acfbfa9280b2e63';
export const oldHandler=`  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){
   add('营业执照与柜台',async()=>{
    await online.refresh();
    if(!modal.open||here()!==lot.plotId)return;
    shopCounter({id:lot.plotId,kind:development[lot.plotId].kind,society,button,title:$('title'),body:$('body'),actions:$('rides'),modal})
   })
  }`;
export const replacement=`  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){
   add('营业执照与柜台',()=>{
    const title=$('title'),body=$('body'),actions=$('rides'),id=lot.plotId;
    const current=()=>modal.open&&here()===id&&floor===1;
    const live=()=>current()&&society.live()&&development[id]?.phase==='open';
    const failed=error=>({error});
    // Read-only display does not need a walking-presence POST. It displays
    // the last authorized snapshot explicitly, never an invented fresh read.
    const cached=()=>society.tradeSnapshot();
    async function refreshAccounts(){
     try{return await society.compete()||failed('本次刷新未确认，以下仅为上次同步账目。')}
     catch{return failed('账目刷新暂不可用，以下仅为上次同步账目。')}
    }
    const adapter={tradeSnapshot:cached,compete:async command=>{
     if(!command)return refreshAccounts();
     const first=actions.firstElementChild;
     if(!first||!live())return failed('请回到本址一楼服务台再办理。');
     // Preserve actual presence synchronization and the existing authority
     // on every mutation. A changed or closed modal must not dispatch.
     let located=false,timer;try{located=await Promise.race([online.refresh(),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),8000)})])===true}catch{}finally{clearTimeout(timer)}
     if(!located||!live()||actions.firstElementChild!==first)
      return failed('服务台位置尚未确认，未提交操作。');
     return society.compete(command);
    }};
    function show(fresh=false){
     if(!current())return;
     const kind=development[id]?.phase==='open'?development[id].kind:null;
     if(!cached()?.me||!Number.isInteger(kind)||kind<0||kind>3){
      title.textContent='营业执照与柜台';body.textContent='正式账目尚未同步或登记状态已变化，请刷新账目。';
      const retry=button('刷新账目',async()=>{
       retry.disabled=true;body.textContent='正在读取正式账目……';
       const data=await refreshAccounts();
       if(!current()||!actions.contains(retry))return;
       if(data?.me&&cached()?.me){show(true);return}
       body.textContent='账目暂未确认，请稍后重试。';retry.disabled=false;
      });
      actions.replaceChildren(retry);return
     }
     shopCounter({id,kind,society:adapter,button,title,body,actions,modal});
     if(!fresh)body.prepend(document.createTextNode('以下是最近一次同步的账目；若需最新数据，请点击刷新账目。\\n'));
    }
    show()
   })
  }`;
export function patchCounterSource(s){
 if(s.split(oldHandler).length!==2)throw Error('counter anchor changed or ambiguous');
 return s.replace(oldHandler,()=>replacement);
}
const entries=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
export function patchCounterMain(main,{expectedMain=r489Main,expectedCity2d=r489City2d}={}){
 if(sha(main)!==expectedMain)throw Error('wrong active main source');
 const previous=entries(main),path='/city2d.js',old=previous.get(path);
 if(!old)throw Error('asset missing');
 const raw=gunzipSync(Buffer.from(old,'base64')).toString();
 if(sha(raw)!==expectedCity2d)throw Error('active map asset changed');
 const next=patchCounterSource(raw),packed=gzipSync(next,{level:9}).toString('base64'),anchor=JSON.stringify(path)+':'+JSON.stringify(old),newAnchor=JSON.stringify(path)+':'+JSON.stringify(packed);
 if(main.split(anchor).length!==2)throw Error('packed anchor not unique');
 const result=main.replace(anchor,()=>newAnchor),after=entries(result);
 if(after.size!==previous.size||result.replace(newAnchor,()=>anchor)!==main||[...previous].some(([p,v])=>p!==path&&after.get(p)!==v))throw Error('unexpected non-map delta');
 return {main:result,map:next,report:{base:sha(main),candidate:sha(result),assetBefore:sha(raw),assetAfter:sha(next),changed:[path],unchangedAssets:previous.size-1,assetCount:previous.size,serverCodeChanged:false}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,out,expectedMain,expectedCity2d]=process.argv.slice(2);
 const r=patchCounterMain(readFileSync(input,'utf8'),{...(expectedMain?{expectedMain}:{}),...(expectedCity2d?{expectedCity2d}:{})});
 writeFileSync(out,r.main);console.log(JSON.stringify(r.report));
}
