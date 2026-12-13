(() => {
 'use strict';
 const DAY=86400000, OFFSET=28800000, MIN=60000;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const defaultBond=()=>({familiarity:0,affinity:50,pressure:0,last:0,contact:0,day:-1,gain:0,calls:[]});
 const integer=(v,f)=>Number.isSafeInteger(v)?v:f;
 function step(uid,input,kind,text,now,profile){
  const n=Number(uid.slice(4))||1, old={...defaultBond(),...input}, day=Math.floor((now+OFFSET)/DAY);
  const elapsed=Math.max(0,now-integer(old.last,0));
  let pressure=Math.max(0,(Number(old.pressure)||0)-elapsed/(6*MIN));
  const calls=(Array.isArray(old.calls)?old.calls:[]).filter(x=>Number.isFinite(x)&&x<=now&&now-x<=12*MIN).slice(-8);
  let familiarity=clamp(integer(old.familiarity,0),0,100),affinity=clamp(integer(old.affinity,50),0,100);
  let gain=old.day===day?clamp(integer(old.gain,0),0,8):0;
  const contact=integer(old.contact,0);
  const calmRegards=/先忙|不打扰|方便时|有空再|抱歉|不好意思|晚点再|改天|谢谢/.test(text||'');
  const place=profile?.place??null, busy=place==='archive'||place==='bank';
  const minute=Math.floor((now+OFFSET)%DAY/MIN),rest=minute<425||minute>1380;
  const tolerant=3.8+(n%4)*.42+familiarity/145;
  const hint=profile?.hint||'我一般会按自己的作息在街区走走，方便时再聊。';
  let reply,answered=true,delta=0,increase=0,reason='ready';
  if(kind==='call'){
   pressure+=1.85;calls.push(now);
   if(calls.length>=3&&pressure>tolerant){
    answered=false;delta=-(calls.length>=5?7:4);reason='annoyed';
    reply=calls.length>=5?'现在不方便，我先不接了。请别再连着拨。':'你刚才连续拨了几次，我有点烦。晚点再联系，好吗？';
   }else if(rest&&calls.length>=2){
    answered=false;reason='resting';reply='这时候我在休息，明天方便的话再聊。';
   }else if(calls.length>=2){
    delta=-1;reason='warning';reply='我刚接过你的电话。还有急事吗？不急的话发条短信就好。';
   }else if(busy||rest){
    reason='busy';reply='我现在只能说两句。'+hint;
   }else{
    increase=3;delta=2;reply=(profile?.greeting||'你好，有空聊两句。')+' '+hint;
   }
  }else{
   pressure+=calmRegards?.2:.55;
   if(calmRegards){pressure=Math.max(0,pressure-.85);reply='好，谢谢你留时间给我。等我方便了再聊。';increase=1;delta=2;}
   else if(pressure>tolerant+1){reason='warning';reply='我看到消息了。先别连着发，等我忙完再聊。';}
   else if(/超市|商品|苹果|购物|货架|银行|存款|借款|读书|档案|线索/.test(text||'')){reply=hint;increase=2;delta=1;}
   else{reply=busy||rest?'消息收到了。我这会儿不方便通电话，短信留给我就好。':(profile?.greeting||'收到啦。')+' '+hint;increase=2;delta=1;}
  }
  const acceptsGrowth=now-contact>=3*MIN&&answered&&gain<8;
  if(acceptsGrowth&&increase){increase=Math.min(increase,8-gain);familiarity=clamp(familiarity+increase,0,100);gain+=increase;}
  else increase=0;
  if(delta>0&&!acceptsGrowth)delta=0;
  affinity=clamp(affinity+delta,0,100);
  return {bond:{familiarity,affinity,pressure:clamp(pressure,0,20),last:now,contact:increase?now:contact,day,gain,calls:calls.slice(-8)},reply,reason,answered};
 }
 window.XileNpcSocial={step,defaultBond};
})();
