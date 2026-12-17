/* 喜乐联邦通信：站内身份、SIM、短信、通话状态；不使用现实电话线路。 */
(() => {
  'use strict';
  const id = suffix => document.getElementById('telecom-'+suffix);
  const e = Object.fromEntries([
    'status','signed-out','content','refresh','id-card','number','sim-inventory','sim-card','sim-detail','apply-id','apply-sim','communication',
    'sms-form','sms-to','sms-text','sms-submit','sms-list','sms-empty','npc-sms','npc-sms-reply','npc-relation',
    'dial-form','voice-route','dial-to','dial-voice','dial-text','voice-availability','secondary-check','secondary-status','secondary-sms','secondary-to','secondary-body','secondary-consent','secondary-price','secondary-send','secondary-history','calls-empty','calls-list','active-call','call-peer','call-status',
    'answer','answer-text','decline','hangup','stop-voice','audio-play','audio'
  ].map(name=>[name,id(name)]));
  if(!e.content)return;
  const endpoint='/api/telecom', states={ringing:'呼叫中',answered:'已接听',declined:'已拒接',ended:'已挂断',expired:'未接通'};
  const oldNpcNames=['岚见','麦穗气泡','遥川','纸月','苏棠','北窗'];
  const days=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const params=new URLSearchParams(location.search);
  let snapshot=null,busy=false,inRead=false,ended=false,npcCall=null,rtc=null,rtcEpoch=0,historySignature='';
  const retries=new Map();
  let recentRead=0;
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function normalize(value){
    const raw=String(value??'').trim().toUpperCase();
    if(/^NPC-\d{3}$/.test(raw)&&Number(raw.slice(4))>=1&&Number(raw.slice(4))<=150)return raw;
    if(/^(?:G-)?\d{6,13}$/.test(raw))return 'G-'+raw.replace(/^G-/,'');
    return null;
  }
  const npcAddress=value=>typeof value==='string'&&value.startsWith('NPC-');
  const npcProfile=value=>window.XileNpcDirectory?.get(value);
  const npcName=value=>npcProfile(value)?.name||oldNpcNames[Number(value.slice(4))-1]||'街坊 '+value;
  let localNpc={key:null,bonds:{},messages:[],calls:[]};
  function npcData(){
    const key=here()&&snapshot?.uid?'xile-npc-contacts-v1:'+snapshot.uid:null;
    if(key===localNpc.key)return localNpc;
    localNpc={key,bonds:{},messages:[],calls:[]};
    if(!key)return localNpc;
    try{
      const saved=JSON.parse(localStorage.getItem(key)||'{}');
      if(saved.bonds&&typeof saved.bonds==='object'&&!Array.isArray(saved.bonds))for(const [u,v] of Object.entries(saved.bonds)){
        if(normalize(u)===u&&npcAddress(u)&&v&&typeof v==='object')localNpc.bonds[u]=v;
      }
      localNpc.messages=Array.isArray(saved.messages)?saved.messages.filter(x=>x?.id&&npcAddress(x.peer)&&typeof x.text==='string').slice(0,70):[];
      localNpc.calls=Array.isArray(saved.calls)?saved.calls.filter(x=>x?.id&&npcAddress(x.peer)).slice(0,30):[];
    }catch{}
    return localNpc;
  }
  function saveNpc(){
    const d=npcData();if(d.key)try{localStorage.setItem(d.key,JSON.stringify({bonds:d.bonds,messages:d.messages,calls:d.calls}));}catch{}
  }
  function npcStep(to,kind,text=''){
    const d=npcData();
    const result=window.XileNpcSocial?.step(to,d.bonds[to],kind,text,Date.now(),npcProfile(to));
    if(result)d.bonds[to]=result.bond;
    return result;
  }
  function renderRelation(address){
    if(!e['npc-relation'])return;
    const to=normalize(address);
    e['npc-relation'].hidden=!(here()&&npcAddress(to));
    if(e['npc-relation'].hidden)return;
    const b=npcData().bonds[to]||{familiarity:0,affinity:50};
    e['npc-relation'].textContent=npcName(to)+' · '+to+' · 熟悉度 '+b.familiarity+' / 100 · 好感度 '+b.affinity+' / 100';
  }
  let relationAddress=null;
  const historyTime=()=>new Date().toISOString();
  const ordered=rows=>rows.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const incoming=row=>row.direction==='incoming';
  const lookedUp=normalize(params.get('to')||params.get('contact'));
  if(lookedUp){e['sms-to'].value=lookedUp;e['dial-to'].value=lookedUp;}
  const activeState=c=>c.state==='ringing'||c.state==='answered';
  const shownState=()=>snapshot?.calls.find(c=>rtc?.id===c.id&&activeState(c))||
    snapshot?.calls.find(c=>c.state==='answered')||snapshot?.calls.find(c=>incoming(c)&&c.state==='ringing')||
    snapshot?.calls.find(c=>!incoming(c)&&c.state==='ringing')||null;
  const here=()=>!!snapshot?.sim;
  const stateOnly=()=>snapshot?.stateOnlyCalls===true;
  const audioSupported=()=>!!(navigator.mediaDevices?.getUserMedia&&typeof window.RTCPeerConnection==='function'&&window.isSecureContext!==false);
  const unavailableVoice=()=>stateOnly()
    ?'当前浏览器无法拨打真人语音。可以发起只传呼叫状态的电话，或发站内短信。'
    :'当前浏览器无法拨打真人语音。可以发站内短信。';
  const note=(text,tone='')=>{
    if(e.status.textContent!==text)e.status.textContent=text;
    if(tone)e.status.dataset.tone=tone;else delete e.status.dataset.tone;
  };
  const callNote=text=>{if(e['call-status'].textContent!==text)e['call-status'].textContent=text;};
  function dateNode(text){
    const d=typeof text==='string'?new Date(text):null;
    if(!d||!Number.isFinite(d.valueOf()))return null;
    const n=make('time',days.format(d));n.dateTime=d.toISOString();return n;
  }
  function uid(){
    if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    const s=Array.from(bytes,i=>i.toString(16).padStart(2,'0')).join('');
    return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join('-');
  }
  const getKey=body=>JSON.stringify([body.action,body.to??'',body.text??'',body.id??'']);
  function existing(body){return retries.get(getKey(body))||null;}
  function cleanRtc(){
    rtcEpoch++;
    if(!rtc)return;
    const old=rtc;rtc=null;
    if(old.timeout)clearTimeout(old.timeout);
    if(old.unconfirmed)clearTimeout(old.unconfirmed);
    for(const track of old.stream?.getTracks?.()||[])track.stop();
    old.pc?.close?.();
    if(e.audio.srcObject){e.audio.pause?.();e.audio.srcObject=null;}
    e['audio-play'].hidden=e['stop-voice'].hidden=true;
  }
  function audioEffect(call,description){
    if(!rtc||!call||rtc.id!==call.id)return;
    if(call.state!=='answered')return;
    if(rtc.unconfirmed){clearTimeout(rtc.unconfirmed);rtc.unconfirmed=null;}
    if(rtc.role==='caller'&&!description){cleanRtc();return;}
    for(const track of rtc.stream.getAudioTracks?.()||[])track.enabled=true;
    if(!rtc.started){
      rtc.started=true;
      const linked=rtc;
      linked.timeout=setTimeout(()=>{
        if(rtc!==linked||linked.pc.connectionState==='connected')return;
        cleanRtc();note('语音未能直连。麦克风已关闭；仍可挂断或发送站内短信。','error');renderCall();
      },26000);
    }
  }
  function renderHistory(data){
    const local=npcData(),messages=ordered([...data.messages,...local.messages]),calls=ordered([...data.calls,...local.calls]);
    const signature=JSON.stringify([
      messages.map(x=>[x.id,x.direction,x.peer,x.peerName,x.text,x.createdAt]),
      calls.map(x=>[x.id,x.direction,x.peer,x.peerName,x.state,x.createdAt])
    ]);
    if(signature===historySignature)return;
    historySignature=signature;
    for(const [rows,list,empty,isSms] of [[messages,e['sms-list'],e['sms-empty'],true],[calls,e['calls-list'],e['calls-empty'],false]]){
      const f=document.createDocumentFragment();
      for(const row of rows.slice(0,35)){
        if(!row||typeof row!=='object')continue;
        const peer=normalize(row.peer)||'站内玩家',kind=isSms?(incoming(row)?'收到':'已发送'):(incoming(row)?'来电':'去电');
        const item=make('li'), head=make('strong',kind+' · '+(typeof row.peerName==='string'&&row.peerName?row.peerName+' · ':'')+peer);
        item.append(head);const dt=dateNode(row.createdAt);if(dt)item.append(dt);
        if(isSms&&typeof row.text==='string')item.append(make('p',row.text));
        if(!isSms)item.append(make('p',states[row.state]||'记录'));
        f.append(item);
      }
      empty.hidden=f.childElementCount>0;list.replaceChildren(f);
    }
  }
  function controls(){
    const current=shownState(),ready=here()&&!busy;
    e.content.setAttribute('aria-busy',String(busy));
    e.refresh.disabled=busy;
    e['apply-id'].disabled=busy||!!snapshot?.idCard;
    e['apply-sim'].disabled=busy||!snapshot?.idCard||here();
    e['apply-id'].textContent=snapshot?.idCard?'已申领联邦身份证':'申领联邦身份证';
    e['apply-sim'].textContent=here()?'站内 SIM 已开通':'办理站内 SIM';
    e['sms-submit'].disabled=!ready;
    const voiceNumber=normalize(snapshot?.sim);
    e['voice-route'].textContent=voiceNumber?'真人通话使用 '+voiceNumber+'。切换副卡短信不会改变通话号码。':'尚无可用于真人通话的站内号码。';
    const isNpc=npcAddress(normalize(e['dial-to'].value));
    const noVoice=!isNpc&&!audioSupported();
    e['dial-voice'].disabled=!ready||!!current||!!npcCall||noVoice;
    e['dial-text'].disabled=!ready||!!current||!!npcCall||!stateOnly()||isNpc;
    e['dial-text'].hidden=!stateOnly()||isNpc;
    const hint=e['voice-availability'];
    if(hint){
      const message=here()&&noVoice?unavailableVoice():'';
      hint.hidden=!message;
      if(hint.textContent!==message)hint.textContent=message;
    }
    e['dial-voice'].textContent=isNpc?'打电话给 NPC 玩家':'拨打站内语音';
    renderRelation(relationAddress||e['sms-to'].value||e['dial-to'].value);
    for(const key of ['answer','answer-text','decline','hangup'])e[key].disabled=busy;
  }
  function renderCall(){
    const call=shownState();
    if(!here()){e['active-call'].hidden=true;return;}
    if(!call&&!npcCall){e['active-call'].hidden=true;return;}
    e['active-call'].hidden=false;
    if(call){
      const addr=normalize(call.peer)||'站内玩家';
      e['call-peer'].textContent=(call.peerName?call.peerName+' · ':'')+addr;
      const awaits=incoming(call)&&call.state==='ringing';
      const withMic=!!call.offer&&audioSupported();
      e.answer.hidden=!awaits||(!withMic&&!stateOnly());
      e.answer.textContent=withMic?'接听并启用麦克风':'接听（无语音）';
      e['answer-text'].hidden=!(awaits&&withMic&&stateOnly());
      e.decline.hidden=!awaits;e.hangup.hidden=awaits;
      e['audio-play'].hidden=!rtc?.playBlocked||call.state!=='answered';
      e['stop-voice'].hidden=!(rtc?.id===call.id);
      const label=awaits?'站内来电。'+(withMic?(stateOnly()?'对方请求语音，你也可以只接听呼叫状态。':'接听需要你授权麦克风。'):stateOnly()?'这通来电可以不启用麦克风。':'此浏览器无法接听这通语音。可以拒接后发站内短信。')
        :call.state==='ringing'?'等待对方接听。麦克风不会在接听前传声音。'
        :rtc&&rtc.id===call.id?rtc.voiceNote||'已接听，正在建立语音连接。':!call.offer?'这是无语音呼叫，只传递接听状态。'
        :!call.answer?(incoming(call)?'你选择了无语音接听。':'对方只接听了呼叫状态，没有启用语音。')
        :'接听记录还在，但本机没有语音连接。可挂断重拨或发送站内短信。';
      callNote(label);
    }else{
      e['call-peer'].textContent=npcName(npcCall.peer)+' · '+npcCall.peer+' · NPC 玩家（文字）';
      e.answer.hidden=e['answer-text'].hidden=e.decline.hidden=e['audio-play'].hidden=e['stop-voice'].hidden=true;
      e.hangup.hidden=false;callNote(npcCall.line);
    }
    controls();
  }
  const simCarriers=new Map([['federal','联邦通信'],['huacheng','花城电信'],['xielian','谢怜电信']]);
  let ownerSimCards=new Map(), ownerSimUid=null;
  let verifiedSecondary=null,secondaryBusy=false,secondaryRetry=null,secondaryContext='';
  const selectedSecondary=()=>{
    const card=ownerSimCards.get(e['sim-card'].value);
    return card?.legacy===false?card:null;
  };
  const secondaryKey=card=>card?JSON.stringify([snapshot?.uid,card.simId]):'';
  function drawSecondary(){
    const card=selectedSecondary(),key=secondaryKey(card);
    if(key!==secondaryContext){
      secondaryContext=key;verifiedSecondary=null;
      e['secondary-status'].textContent='';e['secondary-history'].replaceChildren();
      e['secondary-consent'].checked=false;
    }
    const show=!!(key&&verifiedSecondary?.key===key);
    e['secondary-check'].hidden=!card;
    e['secondary-check'].disabled=secondaryBusy;
    e['secondary-sms'].hidden=!show;
    e['secondary-send'].disabled=!show||secondaryBusy||!e['secondary-consent'].checked;
  }
  async function simRequest(path,body){
    const response=await fetch(path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
    let data;
    try{data=await response.json()}catch{throw Object.assign(new Error('副卡短信暂不可用。'),{http:response.status})}
    if(!response.ok)throw Object.assign(new Error(data.error||'副卡短信暂不可用。'),{http:response.status,data});
    return data;
  }
  async function querySecondary(){
    const card=selectedSecondary(),key=secondaryKey(card);
    if(!card||secondaryBusy)return;
    secondaryBusy=true;drawSecondary();
    try{
      const [state,billing]=await Promise.all([simRequest('/api/telecom/sim-sms'),simRequest('/api/telecom/sim-billing')]);
      if(secondaryKey(selectedSecondary())!==key)return;
      const account=billing.accounts?.find(q=>q.simId===card.simId&&q.carrierId===card.carrierId&&q.phoneNumber===card.number&&q.active===true&&q.legacy===false);
      if(!account)throw Error('没有查到所选卡片的有效话费账户。');
      const rows=Array.isArray(state.messages)?state.messages.filter(q=>q.mySimId===card.simId):[];
      e['secondary-history'].replaceChildren(...rows.map(r=>{
        const li=document.createElement('li');
        li.textContent=(r.direction==='sent'?'发送给 ':'收到自 ')+r.peerNumber+'：'+r.text;
        return li;
      }));
      if(state.enabled!==true||account.funding!=='secondary'||!Number.isSafeInteger(state.smsCenti)||state.smsCenti<=0)
        throw Error('这张副卡的短信服务尚未开放。');
      const rate=state.smsCenti;
      verifiedSecondary={key,rate};
      e['secondary-price'].textContent='我确认从 '+card.number+' 扣 '+rate+' 分联邦币发送这条站内短信';
      e['secondary-consent'].checked=false;
      e['secondary-status'].textContent='可发站内短信；余额 '+account.balanceCenti+' 分联邦币。不支持副卡通话。';
    }catch(err){
      if(secondaryKey(selectedSecondary())===key){
        verifiedSecondary=null;
        e['secondary-status'].textContent=err.http?'副卡短信暂不可用；原站内号码不受影响。':err.message;
      }
    }finally{secondaryBusy=false;drawSecondary();}
  }
  async function sendSecondary(event){
    event.preventDefault();
    const card=selectedSecondary(),key=secondaryKey(card),rate=verifiedSecondary?.rate;
    if(!card||secondaryBusy||verifiedSecondary?.key!==key||!e['secondary-consent'].checked)return;
    const to=e['secondary-to'].value.trim().toUpperCase(),text=e['secondary-body'].value.trim();
    if(!/^G-(?:[FHX]-)?[0-9]{6,16}$/.test(to)||[...text].length<1||[...text].length>600){
      e['secondary-status'].textContent='请输入有效站内号码和 1 至 600 字短信。';return;
    }
    const fingerprint=JSON.stringify([key,to,text]);
    if(secondaryRetry&&secondaryRetry.fingerprint!==fingerprint){
      e['secondary-status'].textContent='上一条回执未确认，请切回原卡并保持原收件人和内容重试。';return;
    }
    const requestId=secondaryRetry?.requestId??uid();
    secondaryBusy=true;drawSecondary();
    try{
      const r=await simRequest('/api/telecom/sim-sms',{simId:card.simId,to,text,requestId,expectedSmsCenti:rate});
      if(r?.ok!==true||!r.receiptId)throw Error('站内短信回执不完整。');
      secondaryRetry=null;
      if(secondaryKey(selectedSecondary())===key){
        e['secondary-body'].value='';e['secondary-consent'].checked=false;
        e['secondary-status'].textContent='已从 '+card.number+' 发送站内短信。';
      }
    }catch(err){
      if(!err.http||err.http===408||err.http===429||err.http>=500){
        secondaryRetry={fingerprint,requestId};
        if(secondaryKey(selectedSecondary())===key)e['secondary-status'].textContent='回执暂未确认，可按原内容重试同一请求。';
      }else{
        secondaryRetry=null;
        if(secondaryKey(selectedSecondary())===key){
          verifiedSecondary=null;e['secondary-consent'].checked=false;
          e['secondary-status'].textContent=err.data?.error==='SMS_RATE_CONFIRMATION_REQUIRED'?'费率已变，请重新查询并确认。':'未发送，未确认扣费。请重新查询副卡短信服务。';
        }
      }
    }finally{secondaryBusy=false;drawSecondary();}
  }
  function showSimDetail(){
    const card=ownerSimCards.get(e['sim-card'].value);
    e['sim-detail'].textContent=!card?'所选卡片已不可用。':(card.legacy&&card.routable===true&&card.number===snapshot?.sim
      ?'这是当前站内通信号码。选择其他卡片不会切换下方的主号码短信或电话。'
      :'这张卡与主号码独立，可以查询它是否开放站内短信。');
    drawSecondary();
  }
  function showOwnedSims(data){
    const selector=e['sim-card'];
    const selected=data?.uid===ownerSimUid?selector.value:'';
    const cards=new Map();
    if(Array.isArray(data?.simCards)) for(const card of data.simCards){
      if(!card||card.state!=='issued'||typeof card.simId!=='string'||!/^SIM-[0-9a-f]{32}$/.test(card.simId)
        ||typeof card.number!=='string'||!/^G-(?:[FHX]-)?[0-9]{6,16}$/.test(card.number)
        ||!simCarriers.has(card.carrierId))continue;
      cards.set(card.simId,card);
    }
    if(ownerSimUid!==null&&data?.uid!==ownerSimUid)secondaryRetry=null;
    ownerSimUid=data?.uid??null;
    const unchanged=cards.size===ownerSimCards.size&&[...cards].every(([key,c])=>{
      const old=ownerSimCards.get(key);
      return old?.number===c.number&&old.carrierId===c.carrierId&&old.legacy===c.legacy&&old.routable===c.routable;
    });
    ownerSimCards=cards;
    if(!unchanged){
      selector.replaceChildren(...[...cards.values()].map(card=>{
        const option=document.createElement('option');
        option.value=card.simId;
        option.textContent=simCarriers.get(card.carrierId)+' · '+card.number;
        return option;
      }));
    }
    selector.value=cards.has(selected)?selected:(cards.keys().next().value??'');
    e['sim-inventory'].hidden=cards.size===0;
    if(cards.size)showSimDetail();
    else {e['sim-detail'].textContent='';drawSecondary();}
  }
  e['sim-card'].addEventListener('change',showSimDetail);
  e['secondary-check'].addEventListener('click',querySecondary);
  e['secondary-consent'].addEventListener('change',drawSecondary);
  e['secondary-sms'].addEventListener('submit',sendSecondary);
  function show(data){
    if(!data||!normalize(data.uid)||!Array.isArray(data.messages)||!Array.isArray(data.calls))throw new Error('通信服务返回的账户数据不完整。');
    snapshot=data;recentRead=Date.now();
    e['signed-out'].hidden=true;e.content.hidden=false;e.communication.hidden=!here();document.body.classList.toggle('telecom-is-ready',here());
    e['id-card'].textContent=typeof data.idCard==='string'&&data.idCard?data.idCard:'未申领';
    e.number.textContent=normalize(data.sim)||'未办理';
    showOwnedSims(data);
    renderHistory(data);controls();
    const call=shownState();
    if(call&&npcCall)npcCall=null;
    if(rtc&&!rtc.id&&call&&normalize(call.peer)===rtc.peer&&(rtc.role==='caller'?!incoming(call):incoming(call)))rtc.id=call.id;
    if(rtc?.unconfirmed&&rtc.id===call?.id&&(!incoming(call)||call.state==='answered')){clearTimeout(rtc.unconfirmed);rtc.unconfirmed=null;}
    if(rtc?.id&&(!call||rtc.id!==call.id)) {
      const stillActive=data.calls.some(row=>row.id===rtc.id&&(row.state==='answered'||row.state==='ringing'));
      if(!stillActive)cleanRtc();
    }
    if(call?.state==='answered'&&rtc?.id===call.id) {
      if(rtc.role==='caller'&&typeof call.answer==='string'&&call.answer.length>24000){cleanRtc();note('语音描述不可用。没有建立语音连接。','error');}
      else if(rtc.role==='caller'&&call.answer&&!rtc.remoteSet){
        const media=rtc;media.remoteSet=true;
        Promise.resolve(media.pc.setRemoteDescription({type:'answer',sdp:call.answer}))
          .then(()=>{if(rtc===media)audioEffect(call,call.answer);})
          .catch(()=>{if(rtc===media){cleanRtc();note('已接听，但音频会话未能建立。','error');renderCall();}});
      }else if(rtc.role==='callee'||!call.answer)audioEffect(call,call.answer);
    }
    renderCall();
  }
  function signedOut(){
    snapshot=null;showOwnedSims(null);retries.clear();npcCall=null;historySignature='';cleanRtc();
    e['signed-out'].hidden=false;e.content.hidden=true;e.communication.hidden=true;document.body.classList.remove('telecom-is-ready');
    e['id-card'].textContent='未申领';e.number.textContent='未办理';
    e['sms-list'].replaceChildren();e['calls-list'].replaceChildren();e['sms-text'].value='';
    e['active-call'].hidden=e['npc-sms'].hidden=true;
    note('请先登录喜乐账户。');
  }
  async function api(body){
    const options={method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{accept:'application/json'}};
    const cap=typeof AbortController==='function'?new AbortController():null;
    let timeout;if(cap){options.signal=cap.signal;timeout=setTimeout(()=>cap.abort(),11500);}
    if(body){options.body=JSON.stringify(body);options.headers['content-type']='application/json';}
    try{
      const res=await fetch(endpoint,options),data=await res.json().catch(()=>null);
      if(!res.ok)throw Object.assign(new Error(typeof data?.error==='string'&&data.error?data.error.slice(0,180):'通信服务暂时无法完成操作。'),{http:res.status});
      return data;
    }finally{if(timeout)clearTimeout(timeout);}
  }
  async function read(user=false){
    if(inRead||busy||ended)return;
    inRead=true;
    if(user)note('正在更新通信状态…');
    try{
      const data=await api();
      if(ended||busy)return;
      show(data);
      if(user)note('通信状态已更新。','success');
      else if(e.status.textContent==='正在读取通信账户…')note('');
    }catch(err){
      if(ended||busy)return;
      if(err.http===401)signedOut();
      else if(user||!snapshot)note('暂时无法读取通信账户。请刷新页面或重试。','error');
    }finally{inRead=false;}
  }
  async function mutate(body, success){
    const key=getKey(body);
    const selected=existing(body)||{...body,requestId:uid()};
    try{
      const data=await api(selected);
      if(data?.ok!==true)throw new Error('没有收到明确的通信回执。');
      retries.delete(key);show(data);if(success)note(success,'success');return true;
    }catch(err){
      const uncertain=!err.http||err.http===408||err.http===429||err.http>=500;
      if(err.http===401){signedOut();return false;}
      if(uncertain){
        if(retries.size>=12&&!retries.has(key))retries.delete(retries.keys().next().value);
        retries.set(key,selected);
        note('通信回执未到，结果暂时不明。可刷新查看，或重新点击同一操作核对同一请求。','error');
      }else{retries.delete(key);note(err.message,'error');}
      return false;
    }
  }
  function run(fn){
    if(ended||busy)return;
    busy=true;controls();
    Promise.resolve().then(fn).catch(err=>{
      if(!ended)note(err?.message||'通信操作未能完成。','error');
    }).finally(()=>{busy=false;if(!ended){controls();renderCall();}});
  }
  function valid(raw){
    const address=normalize(raw);
    if(!address){note('请输入站内号码 G-100001、数字 UID 或 NPC-001 至 NPC-150。','error');return null;}
    if(address===normalize(snapshot?.sim)||address===normalize(snapshot?.uid)){note('不能向自己的站内号码呼叫或发送短信。','error');return null;}
    return address;
  }
  function gather(pc) {
    if(pc.iceGatheringState==='complete')return Promise.resolve();
    return new Promise(resolve=>{
      let timer;
      const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();};
      const check=()=>{if(pc.iceGatheringState==='complete')finish();};
      pc.addEventListener('icegatheringstatechange',check);
      timer=setTimeout(finish,2800);check();
    });
  }
  async function prepare(role,peer,offer=null,callId=null){
    if(!audioSupported())throw new Error(stateOnly()?'此浏览器不能建立语音。可以用无语音呼叫或站内短信。':'此浏览器不能建立语音。可以改发站内短信。');
    cleanRtc();const token=rtcEpoch;
    note('请授权麦克风以发起语音，对方接听前不会传送你的声音。');
    let stream;
    try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});}
    catch{throw new Error(stateOnly()?'未开启麦克风，语音没有发起。可选择无语音呼叫或发送短信。':'未开启麦克风，语音没有发起。可以改发站内短信。');}
    if(ended||token!==rtcEpoch){for(const t of stream.getTracks())t.stop();throw new Error('已取消语音准备。');}
    let next;
    try{
      // No default third-party signaling, STUN, TURN, telephony, or recording service.
      const pc=new window.RTCPeerConnection({iceServers:[]});
      next={peer,role,id:callId,stream,pc,voiceNote:'已接听，正在建立语音连接。',playBlocked:false,remoteSet:false};
      rtc=next;
      for(const track of stream.getAudioTracks()){track.enabled=false;pc.addTrack(track,stream);}
      pc.addEventListener('track',event=>{
        if(rtc!==next)return;
        e.audio.srcObject=event.streams?.[0]||(typeof MediaStream==='function'?new MediaStream([event.track]):null);
        if(e.audio.srcObject)Promise.resolve(e.audio.play()).catch(()=>{if(rtc===next){next.playBlocked=true;renderCall();}});
      });
      const change=()=>{
        if(rtc!==next)return;
        const state=pc.connectionState||pc.iceConnectionState;
        if(state==='connected'||state==='completed'){
          if(next.timeout)clearTimeout(next.timeout);
          next.voiceNote='语音连接已建立。若没有听到，检查设备输出或点击播放。';
        }else if(state==='failed'){
          cleanRtc();note('语音未能直连。麦克风已关闭，可发送站内短信。','error');renderCall();return;
        }else if(state==='disconnected')next.voiceNote='语音连接中断，正在尝试恢复。';
        renderCall();
      };
      pc.addEventListener('connectionstatechange',change);pc.addEventListener('iceconnectionstatechange',change);
      if(offer){if(typeof offer!=='string'||offer.length>24000)throw new Error(stateOnly()?'来电语音描述不可用。仍可选择无语音接听。':'来电语音描述不可用，无法接听。');await pc.setRemoteDescription({type:'offer',sdp:offer});}
      await pc.setLocalDescription(role==='caller'?await pc.createOffer():await pc.createAnswer());
      await gather(pc);
      if(rtc!==next||ended)throw new Error('已取消语音准备。');
      const description=pc.localDescription?.sdp;
      if(typeof description!=='string'||description.length>24000||!/^a=candidate:/m.test(description))throw new Error(stateOnly()?'没有找到可尝试的直连地址。可以发起无语音呼叫。':'没有找到可尝试的直连地址。可以改发站内短信。');
      return description;
    }catch(err){
      if(rtc===next)cleanRtc();else for(const t of stream.getTracks())t.stop();
      throw err;
    }
  }
  function boundUnconfirmed(){
    if(!rtc)return;
    const held=rtc;
    if(held.unconfirmed)clearTimeout(held.unconfirmed);
    held.unconfirmed=setTimeout(()=>{
      if(rtc!==held)return;cleanRtc();renderCall();
      note('未能核实语音信令是否送达。本机麦克风已关闭，请刷新后核对通话状态。','error');
    },18000);
  }
  function sms(event){
    event.preventDefault();
    const to=valid(e['sms-to'].value),text=e['sms-text'].value.trim();
    if(!to||!here())return;
    if(!text||[...text].length>600){note('请输入 1 至 600 字的短信。','error');return;}
    if(npcAddress(to)){
      relationAddress=to;
      const result=npcStep(to,'sms',text);
      const reply=result?.reply||'消息收到啦。'; const date=historyTime(),d=npcData(), key=crypto.randomUUID();
      d.messages.unshift({id:key+'-r',direction:'incoming',peer:to,peerName:npcName(to),text:reply,createdAt:date},
       {id:key+'-s',direction:'sent',peer:to,peerName:npcName(to),text,createdAt:date});
      d.messages=d.messages.slice(0,70);saveNpc();
      e['npc-sms-reply'].textContent=npcName(to)+'：'+reply;
      e['npc-sms'].hidden=false;e['sms-text'].value='';
      renderHistory(snapshot);renderRelation(to);
      note('短信已发送给 NPC 玩家。','success');return;
    }
    run(async()=>{if(await mutate({action:'sms',to,text},'站内短信已发送。'))e['sms-text'].value='';});
  }
  function dial(event){
    event.preventDefault();
    if(/^G-[FHX]-[0-9]{6,16}$/i.test(e['dial-to'].value.trim())){
      note('此页面尚不支持拨打副卡号码。请使用对方的通话号码；如果对方仅有副卡，可使用已开通的副卡短信。','error');
      return;
    }
    const to=valid(e['dial-to'].value);
    if(!to||!here()||shownState()||npcCall)return;
    if(npcAddress(to)){
      relationAddress=to;
      const result=npcStep(to,'call'),d=npcData();
      const row={id:crypto.randomUUID(),direction:'sent',peer:to,peerName:npcName(to),state:result?.answered===false?'declined':'answered',createdAt:historyTime()};
      d.calls.unshift(row);d.calls=d.calls.slice(0,30);saveNpc();
      renderHistory(snapshot);renderRelation(to);
      if(result?.answered===false){note(npcName(to)+'没接：'+result.reply,'error');return;}
      npcCall={peer:to,id:row.id,line:npcName(to)+'：「'+(result?.reply||'你好，今天过得怎么样？')+'」'};
      note('已接通 NPC 玩家，使用文字应答。','success');renderCall();controls();return;
    }
    const voice=event.submitter?.value!=='text';
    if(voice&&!audioSupported()){note(unavailableVoice(),'error');return;}
    if(!voice&&!stateOnly()){note('站内呼叫需要语音连接。也可发送站内短信。','error');return;}
    run(async()=>{
      const base={action:'dial',to};
      if(existing(base)?.offer&&!rtc){note('上一通语音的回执未确认，但本地麦克风已关闭。请先刷新呼叫状态。','error');return;}
      if(!voice&&existing(base)?.offer){
        note('上一通语音回执还未确认。请刷新，或以语音方式再点一次以核对同一通。','error');return;
      }
      if(voice&&existing(base)&&!existing(base).offer){note('上一通无语音呼叫回执未确认，请先刷新或重新点击无语音呼叫查询。','error');return;}
      const offer=voice?(existing(base)?.offer||await prepare('caller',to)):undefined;
      const ok=await mutate({...base,...(offer?{offer}:{})},voice?'语音呼叫已拨出，等待对方接听。':'无语音呼叫已拨出。');
      if(!ok){if(existing(base))boundUnconfirmed();else cleanRtc();}
    });
  }
  function answer(voiceChoice){
    const call=shownState();if(!call||!incoming(call)||call.state!=='ringing')return;
    run(async()=>{
      const base={action:'answer',id:call.id};
      const voice=voiceChoice&&!!call.offer&&audioSupported();
      if(!voice&&!stateOnly()){note('这通电话需要可用的麦克风。也可拒接后发站内短信。','error');return;}
      if(voice&&existing(base)?.answer&&!rtc){note('上一条语音接听未获回执，本机麦克风已关闭。请先刷新通话状态。','error');return;}
      if(!voice&&existing(base)?.answer){note('上一条语音接听的回执未确认。请刷新，或再按一次语音接听核对。','error');return;}
      if(voice&&existing(base)&&!existing(base).answer){note('上一条无语音接听的回执未确认，请先刷新。','error');return;}
      const response=voice?(existing(base)?.answer||await prepare('callee',normalize(call.peer),call.offer,call.id)):undefined;
      const ok=await mutate({...base,...(response?{answer:response}:{})},voice?'已接听，正在建立语音连接。':'已接听，不传输语音。');
      if(!ok){if(existing(base))boundUnconfirmed();else cleanRtc();}
    });
  }
  function endCall(action){
    if(npcCall&&!shownState()){const d=npcData(),r=d.calls.find(x=>x.id===npcCall.id);if(r)r.state='ended';saveNpc();npcCall=null;renderCall();controls();renderHistory(snapshot);note('已挂断 NPC 玩家电话。','success');return;}
    const call=shownState();if(!call)return;
    cleanRtc();
    run(()=>mutate({action,id:call.id},action==='decline'?'已拒接站内来电。':'已挂断站内电话。'));
  }
  e.refresh.addEventListener('click',()=>read(true));
  e['apply-id'].addEventListener('click',()=>run(()=>mutate({action:'apply-id'},'联邦身份证已发放。')));
  e['apply-sim'].addEventListener('click',()=>run(()=>mutate({action:'apply-sim'},'站内 SIM 已开通。')));
  for(const field of ['sms-to','dial-to'])e[field].addEventListener('input',()=>{relationAddress=normalize(e[field].value);renderRelation(relationAddress);});
  e['sms-form'].addEventListener('submit',sms);
  e['dial-form'].addEventListener('submit',dial);
  e['dial-to'].addEventListener('input',controls);
  e.answer.addEventListener('click',()=>answer(true));
  e['answer-text'].addEventListener('click',()=>answer(false));
  e.decline.addEventListener('click',()=>endCall('decline'));
  e.hangup.addEventListener('click',()=>endCall('hangup'));
  e['stop-voice'].addEventListener('click',()=>{cleanRtc();renderCall();note('本机语音和麦克风已关闭。站内呼叫状态未改动。','success');});
  e['audio-play'].addEventListener('click',()=>{
    if(!rtc)return;
    Promise.resolve(e.audio.play()).then(()=>{if(rtc){rtc.playBlocked=false;renderCall();}}).catch(()=>note('浏览器没有播放声音，请检查输出设备。','error'));
  });
  const poll=window.setInterval(()=>{if(Date.now()-recentRead >= (document.hidden?14000:3700))read();},4000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)read();});
  window.addEventListener('pagehide',event=>{cleanRtc();if(!event.persisted){ended=true;window.clearInterval(poll);}});
  window.addEventListener('pageshow',event=>{if(event.persisted)read();});
  read();
})();
