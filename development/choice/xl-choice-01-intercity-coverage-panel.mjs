// Optional public-only original intercity source audit within the same
// transport choice view. Never a journey planner or ticket/service list.
export function mountIntercityCoverageSection(root,{readCoverage}={}){
 if(typeof readCoverage!=='function')throw Error('original public line source reader required');
 const doc=root.ownerDocument,el=(tag,text,attrs={})=>{const x=doc.createElement(tag);if(text!=null)x.textContent=String(text);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 let busy=false,off=false,value=null,serial=0,message='可读取原公开线路来源；不代表当前运营';
 const reasons={'original-line-source-path-unknown':'原线路几何来源缺失','original-line-endpoint-source-unknown':'原起终站未核','no-nearby-original-door-source':'近邻原门来源不足','original-station-walking-connection-unverified':'至少一端原门→站点步行未核'};
 function render(){
  const button=el('button','查看原客运线路来源覆盖',{type:'button'});button.dataset.choiceFocus='intercity-coverage';button.disabled=off||busy;button.addEventListener('click',read);
  const list=el('div',null,{'aria-label':'原线路来源覆盖'});
  if(value){
   list.append(el('p','原客运线路来源 '+value.sourceLineCount+' 条，源路径已知 '+value.knownSourcePathCount+'，源路径缺失 '+value.unknownSourcePathCount+'。'));
   list.append(el('p','原两端站点步行证据：'+(value.twoEndSourceVerifiedCount===null?'完整审阅未提供，不代表0':value.twoEndSourceVerifiedCount+' 条，仅静态站标记，不是整程')+'。'));
   list.append(el('p','实际完整旅程、真实运营、班次、票价、座位、乘车、ETA及到场：未知。'));
   if(value.unknownReasons){const ul=el('ul');for(const [k,n] of Object.entries(value.unknownReasons))ul.append(el('li',(reasons[k]??'原来源未核')+' '+n));list.append(ul)}
   if(value.missingSourceLines.length){const ul=el('ul');for(const l of value.missingSourceLines)ul.append(el('li',l.mode+' '+l.name+'：原线路几何来源缺失'));list.append(ul)}
  }
  root.replaceChildren(el('h3','跨城原线路来源覆盖（只读）'),button,el('p',message,{role:'status','aria-live':'polite'}),list);
 }
 async function read(){
  if(off||busy)return;const n=++serial;busy=true;value=null;message='读取原公开来源…';render();
  try{const r=await readCoverage();if(n!==serial)return;
   if(r?.ok!==true||r.authorizesTravel!==false||!Number.isSafeInteger(r.sourceLineCount)||r.sourceLineCount!==199||
      !Number.isSafeInteger(r.knownSourcePathCount)||!Number.isSafeInteger(r.unknownSourcePathCount)||r.knownSourcePathCount+r.unknownSourcePathCount!==199||
      !Array.isArray(r.missingSourceLines)||r.missingSourceLines.length!==r.unknownSourcePathCount||r.completeJourneyCount!==null||r.operatingTransitCount!==null){message='原线路来源未核，不会估计运营';return}
   value=r;message='原公共来源已读取；不代表运营或可乘车';
  }catch{if(n===serial)message='原来源暂不可用；不估计线路供给'}finally{if(n===serial){busy=false;render()}}
 }
 render();return {update(disabled){off=!!disabled;render()}};
}
