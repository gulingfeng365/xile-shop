// Read-only Cloudflare connector code: only use the exported arrow function as a connector script. No writes.
export default async()=>{const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');const unpack=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();const pack=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let t='';for(let i=0;i<b.length;i+=8192)t+=String.fromCharCode(...b.slice(i,i+8192));return btoa(t)};const x=await cloudflare.request({method:'GET',path:'/accounts/'+accountId+'/workers/scripts/xile-world63-official/content/v2'}),s=typeof x==='string'?x:new TextDecoder().decode(x),boundary=s.slice(0,s.indexOf('\r\n'));const parts=s.split(boundary).filter(p=>/name="[^"]+"/.test(p)).map(p=>{const at=p.indexOf('\r\n\r\n');return {name:p.slice(0,at).match(/name="([^"]+)"/)[1],code:p.slice(at+4,-2)}});const main=parts.find(p=>p.code.includes('"/city2d.js":"H4sI')),map=new Map([...main.code.matchAll(/"([^"]+)":"(H4sI[^"]+)"/g)].map(x=>[x[1],x[2]])),host=await unpack(map.get('/city2d-society.js')),pin=await sha(host),mh=await sha(main.code);if(pin!=='d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407'||mh!=='cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518')throw Error('wrong R849 host');const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('not unique');return s.replace(a,()=>b)};const previous=(function(host,pin){// Browser-visible player offer state only. No private bidder IDs or storage.
function capturePlayerOffer(o){
 const nat=v=>Number.isSafeInteger(v)&&v>=0,positive=v=>nat(v)&&v>0;
 const bid=q=>q&&positive(q.id)&&positive(q.price)&&typeof q.accepted==='boolean'?[q.id,q.price,q.accepted]:null;
 if(!o||!positive(o.id)||!nat(o.item)||!positive(o.price)||typeof o.mine!=='boolean')return null;
 let bids=[],mine=null;
 if(o.mine){
  if(!Array.isArray(o.bids)||o.bids.length>8)return null;
  bids=o.bids.map(bid);if(bids.some(x=>!x)||new Set(bids.map(x=>x[0])).size!==bids.length)return null;
 }else if(o.myBid!==undefined){mine=bid(o.myBid);if(!mine)return null}
 return {id:o.id,price:o.price,key:JSON.stringify([o.id,o.item,o.price,o.mine,bids,mine])};
}
function createPlayerMarketGate({current,busy,send,feedback}){
 return (row,command,proof)=>{
  if(!row?.isConnected||!current()||!proof())return false;
  if(busy()){feedback('正在同步挂单，请在当前报价核对后重新选择。');return false}
  return send(command);
 };
}
const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>s===host?pin:'candidate';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique player market anchor');return s.replace(a,()=>b)};
function composePlayerMarketScope(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified player market host');
 const bag='   for(const [item,count] of Object.entries(me.bag||{}))if(count){';
 let s=once(host,bag,`   const marketRole=volunteerScope(),marketSnapshot=data,marketCity=city;
   const marketFrame=${capturePlayerOffer.toString()};
   const playerMarketGate=(${createPlayerMarketGate.toString()})({
    current:()=>world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(marketRole)&&marketSnapshot===data&&marketCity===city&&tab===5&&
      !data.paused&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep,
    busy:()=>busy,send:command=>sync(command),feedback:text=>{notice.textContent=text}
   });
`+bag);
 const sell="     button(box,'上架一份',()=>{if(price.reportValidity())return sync({type:'sell',item:Number(item),price:price.valueAsNumber})},data.paused)";
 s=once(s,sell,`     button(box,'上架一份',()=>{
      if(!price.reportValidity())return false;
      const command={type:'sell',item:Number(item),price:price.valueAsNumber};
      return world63OwnerPlay?playerMarketGate(box,command,()=>!data.me.offer&&data.me.bag?.[item]===count&&
       Number.isSafeInteger(command.price)&&command.price>0):sync(command)
     },data.paused)`);
 const offer='   for(const o of data.offers){';
 s=once(s,offer,`   for(const o of data.offers){
    const quoted=world63OwnerPlay?marketFrame(o):null;
    const sameQuote=()=>{
     if(!quoted||!Array.isArray(data.offers))return false;
     const matches=data.offers.filter(x=>x?.id===quoted.id);
     return matches.length===1&&marketFrame(matches[0])?.key===quoted.key;
    };
    const quoteAction=(root,label,type,args)=>world63OwnerPlay?
     button(root,label,()=>playerMarketGate(root,{type,...args},sameQuote),data.paused):
     action(root,label,type,args);
`);
 const price=`     button(box,'保存新价格',()=>{if(price.reportValidity()&&price.valueAsNumber!==o.price)
      return sync({type:'repriceOffer',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})},data.paused);`;
 s=once(s,price,`     button(box,'保存新价格',()=>{
      if(!price.reportValidity())return false;
      if(world63OwnerPlay){
       if(!quoted||!Number.isSafeInteger(price.valueAsNumber)||price.valueAsNumber<=0||price.valueAsNumber===quoted.price)return false;
       return playerMarketGate(box,{type:'repriceOffer',sale:quoted.id,previousPrice:quoted.price,price:price.valueAsNumber},sameQuote);
      }
      if(price.valueAsNumber!==o.price)return sync({type:'repriceOffer',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})
     },data.paused);`);
 s=once(s,"if(!q.accepted)action(box,'同意 '+q.price+' 联邦币还价','acceptBargain',{sale:o.id,previousPrice:o.price,price:q.price,bid:q.id});",
 "if(!q.accepted)quoteAction(box,'同意 '+q.price+' 联邦币还价','acceptBargain',{sale:o.id,previousPrice:o.price,price:q.price,bid:q.id});");
 s=once(s,"if(mine?.accepted)action(box,'按议价 '+mine.price+' 联邦币买下','purchase',{sale:o.id,price:mine.price,bid:mine.id});",
 "if(mine?.accepted)quoteAction(box,'按议价 '+mine.price+' 联邦币买下','purchase',{sale:o.id,price:mine.price,bid:mine.id});");
 const bargain=`      button(box,'提交还价',()=>{if(price.reportValidity()&&price.value)return sync({
       type:'offerBargain',sale:o.id,previousPrice:o.price,price:price.valueAsNumber
      });},data.paused);`;
 s=once(s,bargain,`      button(box,'提交还价',()=>{
       if(!price.reportValidity()||!price.value)return false;
       if(world63OwnerPlay){
        if(!quoted||!Number.isSafeInteger(price.valueAsNumber)||price.valueAsNumber<=0||price.valueAsNumber>=quoted.price)return false;
        return playerMarketGate(box,{type:'offerBargain',sale:quoted.id,previousPrice:quoted.price,price:price.valueAsNumber},sameQuote)
       }
       return sync({type:'offerBargain',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})
      },data.paused);`);
 s=once(s,"    action(box,o.mine?'撤单':'买下',o.mine?'withdrawOffer':'purchase',{sale:o.id,price:o.price})",
 "    quoteAction(box,o.mine?'撤单':'买下',o.mine?'withdrawOffer':'purchase',{sale:o.id,price:o.price})");
 return {output:s,before:expected,after:sha(s)};
}
;return composePlayerMarketScope(host,pin).output})(host,pin);const candidate=one(one(previous,'marketRole=volunteerScope(),marketSnapshot=data,marketCity=city;','marketRole=volunteerScope(),marketSnapshot=data,g10PlayerMarketCity=city;'),'marketSnapshot===data&&marketCity===city&&','marketSnapshot===data&&g10PlayerMarketCity===city&&');const oldCity=await unpack(map.get('/city2d.js')),oldShell=await unpack(map.get('/open-world.html'));const hh=await sha(candidate);if(hh!=='3a72e6bc9f3f087c5e8078784406ebacb43f60958a5da75ce02ec34526d18d95')throw Error('candidate hash');const find=(src,re)=>{const a=[...src.matchAll(re)];if(a.length!==1)throw Error('cache count '+a.length);return a[0][0]};const cOld=find(oldCity,/\.\/city2d-society\.js\?v=[^'"]+['"]/g),newCity=one(oldCity,cOld,cOld.slice(0,-1)+'-g10-market-'+hh.slice(0,12)+cOld.at(-1)),cH=await sha(newCity),sOld=find(oldShell,/src="\/world63-assets\/city2d\.js\?v=[^"]+"/g),newShell=one(oldShell,sOld,sOld.slice(0,-1)+'-g10-market-'+cH.slice(0,12)+'"');const changes={'/city2d-society.js':candidate,'/city2d.js':newCity,'/open-world.html':newShell};let m=main.code;const newMap={};for(const [k,v] of Object.entries(changes)){let z=await pack(v);newMap[k]=z;m=one(m,'"'+k+'":"'+map.get(k)+'"','"'+k+'":"'+z+'"')};let reverse=m;for(const [k,z]of Object.entries(newMap))reverse=one(reverse,'"'+k+'":"'+z+'"','"'+k+'":"'+map.get(k)+'"');if(reverse!==main.code)throw Error('inverse');const inv=new Map([...m.matchAll(/"([^"]+)":"(H4sI[^"]+)"/g)].map(x=>[x[1],x[2]]));if(inv.size!==map.size||[...map].some(([k,v])=>!Object.hasOwn(changes,k)&&inv.get(k)!==v))throw Error('unrelated asset');return {main:mh,candidateMain:await sha(m),assets:map.size,untouched:map.size-3,modules:parts.length,unchangedModules:parts.length-1,proof:{soc:pin,candidate:hh,city:cH,shell:await sha(newShell)},inverse:true}};
