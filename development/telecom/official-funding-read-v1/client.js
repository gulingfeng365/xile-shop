/* 喜乐联邦通信：站内身份、SIM、短信、通话状态；不使用现实电话线路。 */
(() => {
  'use strict';
  const id = suffix => document.getElementById('telecom-'+suffix);
  const e = Object.fromEntries([
    'status','signed-out','content','refresh','id-card','number','apply-id','apply-sim','communication',
    'sms-form','sms-to','sms-text','sms-submit','sms-list','sms-empty','npc-sms','npc-sms-reply','npc-relation',
    'dial-form','dial-to','dial-voice','dial-text','calls-empty','calls-list','active-call','call-peer','call-status',
    'answer','answer-text','decline','hangup','stop-voice','audio-play','audio'
  ].map(name=>[name,id(name)]));
  if(!e.content)return;
  const endpoint='/api/telecom', states={ringing:'呼叫中',answered:'已接听',declined:'已拒接',ended:'已挂断',expired:'未接通'};
  const oldNpcNames=['岚见','麦穗气泡','遥川','纸月','苏棠','北窗'];
  const days=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const params=new URLSearchParams(location.search);
  let snapshot=null,busy=false,inRead=false,ended=false,npcCall=null,rtc=null,rtcEpoch=0,historySignature='';
  const retries=new Map();
  const iceServers=Object.freeze([{urls:'stun:stun.cloudflare.com:3478'}]);
  let npcUtterance=null;
  const speech=window.speechSynthesis;
  // Use stable, device-local character voicing. Never send NPC dialogue to a remote TTS service.
  const npcVoiceStyles=Object.freeze([
    {label:'低沉沉稳',rate:.87,pitch:.81,voiceBias:0},
    {label:'清亮轻快',rate:1.05,pitch:1.16,voiceBias:1},
    {label:'利落明快',rate:1.10,pitch:1.03,voiceBias:2},
    {label:'温和从容',rate:.93,pitch:1.00,voiceBias:3},
    {label:'温厚爽朗',rate:.99,pitch:.90,voiceBias:1},
    {label:'轻柔舒缓',rate:.88,pitch:1.13,voiceBias:2},
    {label:'活泼带笑',rate:1.03,pitch:1.21,voiceBias:0},
    {label:'冷静简洁',rate:.95,pitch:.88,voiceBias:3}
  ]);
  const signatureNpcVoices={1:0,2:1,3:2,4:3,5:5,6:7,7:4,8:6,147:7,148:4,149:0,150:2};
  function stableVoiceKey(text){let h=0x811c9dc5;for(const ch of String(text)){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193);}return h>>>0;}
  function npcVocalIdentity(npcId,line=''){
    const id=String(npcId),serial=Number(id.slice(4)),seed=stableVoiceKey(id);
    const slot=signatureNpcVoices[serial]??(seed%449)%npcVoiceStyles.length,style=npcVoiceStyles[slot];
    let chosen=[];try{chosen=(speech?.getVoices?.()??[]).filter(v=>v.localService&&/^(?:zh|cmn)(?:[-_]|$)/i.test(v.lang)&&!/hant-hk|[-_]hk|[-_]mo/i.test(v.lang));}catch{}
    const mainland=chosen.filter(v=>/zh[-_](?:cn|hans)|cmn/i.test(v.lang));if(mainland.length)chosen=mainland;
    chosen=[...new Map(chosen.map(v=>[v.voiceURI+'|'+v.name,v])).values()].sort((a,b)=>String(a.voiceURI||a.name).localeCompare(String(b.voiceURI||b.name),'en'));
    const voice=chosen.length?chosen[(style.voiceBias+Math.floor(seed/256)%7)%chosen.length]:null;
    const question=/[？?]\s*$/.test(line),animated=/[！!]\s*$/.test(line);
    const longLine=Array.from(line).length>48;
    return {label:style.label,voice,rate:style.rate+((seed>>>8)%5-2)*.011+(animated ? .032 : 0)-(longLine ? .018 : 0),pitch:style.pitch+((seed>>>12)%5-2)*.018+(question ? .035 : animated ? .022 : 0)};
  }
  function stopNpcVoice(){
    if(!npcUtterance)return;
    npcUtterance=null;
    speech?.cancel?.();
  }
  function playNpcVoice(){
    if(!npcCall||!speech||typeof window.SpeechSynthesisUtterance!=='function')return false;
    const style=npcVocalIdentity(npcCall.peer,npcCall.spoken);if(!style.voice)return false;
    stopNpcVoice();
    const u=new window.SpeechSynthesisUtterance(npcCall.spoken);
    u.lang=style.voice.lang;u.voice=style.voice;u.rate=style.rate;u.pitch=style.pitch;
    npcUtterance=u;
    u.onend=()=>{if(npcUtterance===u)npcUtterance=null;};
    u.onerror=()=>{if(npcUtterance===u){npcUtterance=null;note('设备没有播放 NPC 语音，仍可阅读通话文字。','error');}};
    try{speech.speak(u);return true;}catch{npcUtterance=null;return false;}
  }
  const voiceIntro=id('voice-note');
  if(voiceIntro)voiceIntro.textContent='真人通话需要双方都选择语音并授权麦克风；能否建立直连取决于双方网络。NPC 使用设备的离线中文音色，角色有不同的语速和语调；没有可用音色时仍可看文字。';
  let recentRead=0, outbound=null;
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function normalize(value){
    const raw=String(value??'').trim().toUpperCase();
    if(/^NPC-\d{3}$/.test(raw)&&Number(raw.slice(4))>=1&&Number(raw.slice(4))<=150)return raw;
    if(/^G-[FHX]-\d{6,16}$/.test(raw))return raw;
    if(/^(?:G-)?\d{6,16}$/.test(raw))return 'G-'+raw.replace(/^G-/,'');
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
    e['npc-relation'].textContent=npcName(to)+' · '+to+' · 熟悉度 '+b.familiarity+' / 100 · 好感度 '+b.affinity+' / 100；AI 回复使用你和该 NPC 的近期对话，请勿发送现实个人信息。';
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
  const getKey=body=>JSON.stringify([body.action,body.to??'',body.text??'',body.id??'',body.carrierId??'',body.simId??'',body.expectedVoiceCenti??'']);
  function existing(body){return retries.get(getKey(body))||null;}
  function cleanRtc(){
    rtcEpoch++;
    if(!rtc)return;
    const old=rtc;rtc=null;
    if(old.timeout)clearTimeout(old.timeout);
    if(old.unconfirmed)clearTimeout(old.unconfirmed);
    if(old.voicePulse)clearInterval(old.voicePulse);
    e.audio.muted=false;
    for(const track of old.stream?.getTracks?.()||[])track.stop();
    old.pc?.close?.();
    if(e.audio.srcObject){e.audio.pause?.();e.audio.srcObject=null;}
    e['audio-play'].hidden=e['stop-voice'].hidden=true;
  }
  const voiceConnected=media=>['connected','completed'].includes(media.pc.connectionState||media.pc.iceConnectionState);
  function voiceSwitch(media,allow){
    if(rtc!==media)return;
    for(const t of media.stream.getAudioTracks())t.enabled=allow;
    e.audio.muted=!allow;
  }
  function voiceLease(media,value){
    const t=typeof value==='string'?Date.parse(value):NaN;
    if(Number.isFinite(t))media.paidUntil=Math.max(media.paidUntil||0,t);
  }
  async function voicePulse(media){
    if(rtc!==media)return;
    const local=media.stream.getAudioTracks().some(t=>t.readyState==='live');
    const remote=media.pc.getReceivers().some(r=>r.track?.kind==='audio'&&r.track.readyState==='live');
    const connected=voiceConnected(media)&&local&&remote;
    const now=Date.now(), paid=connected&&now<(media.paidUntil||0);
    voiceSwitch(media,paid);
    if(!paid&&connected&&media.voiceNote!=='正在确认话费，语音暂未传输。'){
      media.voiceNote='正在确认话费，语音暂未传输。';renderCall();
    }
    if(!connected||media.meterBusy||now<(media.nextMeter||0))return;
    media.meterBusy=true;media.nextMeter=now+8000;
    const requestId=media.meterRequest||uid();media.meterRequest=requestId;
    try{
      const data=await api({action:'voice-meter',id:media.id,requestId});
      if(rtc!==media)return;
      if(data?.ok!==true)throw new Error('没有收到通话计费回执。');
      media.meterRequest=null;
      voiceLease(media,data.paidThrough);
      const remaining=(media.paidUntil||0)-Date.now();
      if(remaining>0&&remaining<9000)media.nextMeter=Math.min(media.nextMeter,Date.now()+Math.max(2000,remaining-750));
      const enabled=voiceConnected(media)&&Date.now()<(media.paidUntil||0);
      voiceSwitch(media,enabled);
      if(enabled){media.voiceNote='语音已接通，按已确认费率计费。';renderCall();}
    }catch(err){
      if(rtc!==media)return;
      if(err.http>=400&&err.http<500&&err.http!==408&&err.http!==429){
        const msg=err.message||'不能继续计费，语音已关闭。';
        cleanRtc();note(msg,'error');renderCall();
        // Close the existing call without allowing an automatic switch of cards.
        void api({action:'hangup',id:media.id,requestId:uid()}).catch(()=>{});
      }
    }finally{media.meterBusy=false;}
  }
  function audioEffect(call,description){
    if(!rtc||!call||rtc.id!==call.id)return;
    if(call.state!=='answered')return;
    if(rtc.unconfirmed){clearTimeout(rtc.unconfirmed);rtc.unconfirmed=null;}
    if(rtc.role==='caller'&&!description){cleanRtc();return;}
    if(call.metered===true||rtc.quoted){
      rtc.metered=true;
      const media=rtc;
      voiceLease(media,call.paidThrough);
      voiceSwitch(media,voiceConnected(media)&&Date.now()<(media.paidUntil||0));
      if(!media.voicePulse){
        media.voicePulse=setInterval(()=>{void voicePulse(media);},250);
        void voicePulse(media);
      }
    }else{
      for(const track of rtc.stream.getAudioTracks?.()||[])track.enabled=true;
    }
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
    const local=npcData(),messages=ordered([...data.messages,...cardMessages,...local.messages]),calls=ordered([...data.calls,...local.calls]);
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
  const namesSim={federal:'联邦通信',huacheng:'花城电信',xielian:'谢怜电信'};
  const simChoice=document.querySelector('#telecom-sim-claim-carrier'),simRoster=document.querySelector('#telecom-sim-roster'),simLabel=document.querySelector('#telecom-sim-provider');
  const ownCards=()=>Array.isArray(snapshot?.simCards)?snapshot.simCards:[];
  const currentCard=()=>ownCards().find(x=>x.carrierId===simChoice?.value);
  const nameCard=c=>namesSim[c.carrierId]??'旧主卡';
  const controlsCard={};
  const cardKey=c=>c.simId??'legacy';
  let cardMessages=[],smsPolicy=null,smsLast=0,smsLoading=false,screenUid=null;
  const cardRequests=new Map();
  const cardErrors={AUTH_REQUIRED:'请先登录喜乐账户。',SIM_SMS_UNAVAILABLE:'多卡短信服务暂不可用。',PREPAID_INSUFFICIENT:'这张卡话费不足，请先充值。',SIM_DELIVERY_UNAVAILABLE:'未能送达：请核对号码、SIM 状态或发送频率。',SMS_RATE_CONFIRMATION_REQUIRED:'短信费率有变化，请再确认一次。',WALLET_INSUFFICIENT:'钱包的联邦币余额不足。',SIM_FUNDING_UNAVAILABLE:'这张卡暂不能充值。',REQUEST_CONFLICT:'请求已变更，请重新操作。'};
  async function cardApi(route,body){
    const res=await fetch('/api/telecom/'+route,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(9500)});
    const v=await res.json().catch(()=>null);
    if(!res.ok)throw Object.assign(new Error(cardErrors[v?.error]??'通信服务暂时没有返回成功回执。'),{http:res.status,code:v?.error});
    return v;
  }
  async function cardWrite(route,key,body){
    const full=JSON.stringify([snapshot?.uid,route,key]);
    const prior=cardRequests.get(full);
    if(!prior&&cardRequests.size>=12)cardRequests.delete(cardRequests.keys().next().value);
    const value=prior??{...body,requestId:uid()};cardRequests.set(full,value);
    try{const v=await cardApi(route,value);cardRequests.delete(full);return v;}
    catch(err){if(err.http&&err.http<500&&![408,429].includes(err.http))cardRequests.delete(full);throw err;}
  }
  function refreshCardSms(force=false){
    const user=snapshot?.uid;
    if(!user||smsLoading||(!force&&Date.now()-smsLast<9000))return;
    smsLoading=true;smsLast=Date.now();
    cardApi('sim-sms').then(v=>{
      if(snapshot?.uid!==user)return;
      smsPolicy=v;cardMessages=(v.messages??[]).map(m=>({
        id:m.id,createdAt:m.at,text:m.text,direction:m.direction==='received'?'incoming':'sent',peer:m.peerNumber,
        peerName:ownCards().find(c=>c.simId===m.mySimId)?.number??''
      }));
      renderHistory(snapshot);
    }).catch(()=>{}).finally(()=>{smsLoading=false;});
  }
  for(const kind of ['sms','dial']){
    const label=make('label',kind==='sms'?'发信用卡':'拨出用卡');
    const field=make('select');field.id='telecom-'+kind+'-sim';field.setAttribute('aria-label',label.textContent);
    label.append(field);e[kind+'-form'].prepend(label);controlsCard[kind]=field;
    e[kind+'-to'].removeAttribute('pattern');e[kind+'-to'].setAttribute('maxlength','20');
    e[kind+'-to'].placeholder='G-100001 或 G-H-100001';
  }
  const selection=kind=>ownCards().find(c=>c.state==='issued'&&cardKey(c)===controlsCard[kind].value);
  const fundingBox=make('section');fundingBox.id='telecom-card-funding';fundingBox.hidden=true;
  const fundingTitle=make('h3','分卡话费'),fundingLabel=make('label','充值手机卡'),fundingSelect=make('select');
  const fundingLabel2=make('label','充值金额（联邦币）'),fundingCoins=make('input');
  fundingCoins.type='number';fundingCoins.min='1';fundingCoins.max='10000';fundingCoins.step='1';fundingCoins.value='10';
  fundingLabel.append(fundingSelect);fundingLabel2.append(fundingCoins);
  const fundingButton=make('button','充值');fundingButton.type='button';
  const fundingStatus=make('p');fundingStatus.setAttribute('role','status');
  fundingBox.append(fundingTitle,fundingLabel,fundingLabel2,fundingButton,fundingStatus);
  document.querySelector('#telecom-prepaid')?.after(fundingBox);
  const fundingReadNotice=make('p');fundingReadNotice.id='telecom-card-funding-read';fundingReadNotice.setAttribute('role','status');fundingReadNotice.hidden=true;fundingBox.after(fundingReadNotice);
  let fundingOwner=null,fundingRead=null,fundingNeedsRetry=false;
  async function refreshFunding(){
    const user=snapshot?.uid;if(!user)return;
    // The balance list is an owner-scoped read, not an independent
    // transaction. A later read or changed card roster wins.
    const read={user,version:simVersion};fundingRead=read;
    const current=()=>fundingRead===read&&snapshot?.uid===user&&simVersion===read.version;
    try{
      const data=await cardApi('sim-billing');
      if(!current())return;
      if(!Array.isArray(data?.accounts))throw Error('副卡话费回执不完整。');
      const rows=data.accounts.filter(r=>r.active&&r.funding==='secondary');
      const prev=fundingSelect.value;
      fundingSelect.replaceChildren(...rows.map(r=>{const o=make('option',(namesSim[r.carrierId]??'运营商')+' · '+r.phoneNumber+' · 余额 '+(r.balanceCenti/100).toFixed(2));o.value=r.simId;return o;}));
      if(rows.some(r=>r.simId===prev))fundingSelect.value=prev;
      fundingBox.hidden=!rows.length||(document.body.classList.contains('telecom-embedded')&&document.body.dataset.phoneArea!=='carrier');
      fundingNeedsRetry=false;fundingReadNotice.hidden=true;
    }catch(err){
      if(current()){
        fundingNeedsRetry=true;
        fundingReadNotice.textContent='暂时无法查询分卡话费。请点击刷新通信状态后重试。';
        fundingReadNotice.hidden=!ownCards().some(c=>c.state==='issued'&&!!c.simId&&!c.legacy);
      }
      throw err;
    }finally{if(fundingRead===read)fundingRead=null;}
  }
  fundingButton.addEventListener('click',()=>{
    const coins=Number(fundingCoins.value),simId=fundingSelect.value;
    if(!simId||!Number.isInteger(coins)||coins<1||coins>10000){fundingStatus.textContent='请输入 1 至 10,000 的整数金额。';return;}
    if(!confirm('从游戏钱包向所选手机卡充值 '+coins+' 联邦币？'))return;
    fundingButton.disabled=true;fundingStatus.textContent='';
    cardWrite('sim-billing',[simId,coins],{simId,coins}).then(()=>{fundingStatus.textContent='已确认充值。';return refreshFunding();})
      .catch(err=>{fundingStatus.textContent=err.http?err.message:'未收到回执。再次提交相同金额会核对同一笔充值。';}).finally(()=>{fundingButton.disabled=false;});
  });
  document.addEventListener('xile-telecom-usage-changed',()=>{refreshFunding().catch(()=>{});});
  const catalog=document.querySelector('#telecom-sim-catalog');
  const slots=[...(catalog?.querySelectorAll('[data-xsim-carrier]')??[])];
  const plainNotes={federal:'联邦网络 · 游戏内服务',huacheng:'花城网络 · 游戏内服务',xielian:'谢怜网络 · 游戏内服务'};
  function catalogPaint(rows){
    for(const slot of slots){
     const id=slot.dataset.xsimCarrier,card=rows.find(r=>r.carrierId===id),action=slot.querySelector('[data-xsim-action]');
     slot.dataset.xsimState=card?.state==='revoked'?'revoked':card?'issued':'preview';
     slot.querySelector('[data-xsim-badge]').textContent=card?.state==='revoked'?'已停用':card?'已领取':snapshot?'未领取':'卡样预览';
     slot.querySelector('[data-xsim-number]').textContent=card?.number?String(card.number):'样卡 · 未分配号码';
     slot.querySelector('[data-xsim-note]').textContent=card?(card.state==='revoked'?'此卡不能由玩家自行恢复':'可通话及发短信'):plainNotes[id];
     action.hidden=!!card;action.href=!snapshot?'/account#desk':!snapshot.idCard?'/services#federal-identity':'#carrier';
     action.textContent=!snapshot?'登录后领取':!snapshot.idCard?'先申领身份证':'领取这张卡';
    }
  }
  for(const slot of slots)slot.querySelector('[data-xsim-action]').addEventListener('click',()=>{
    if(!snapshot?.idCard||!simChoice)return;simChoice.value=slot.dataset.xsimCarrier;controls();simChoice.focus();
  });
  let simVersion='';
  function updateCards(manualRead=false){
    const rows=ownCards(),owner=snapshot?.uid??null,version=JSON.stringify([owner,!!snapshot?.idCard,rows]);if(simLabel){const primary=rows.find(r=>r.legacy);simLabel.textContent=primary?(namesSim[primary.carrierId]??'旧号码，待确认运营商'):'暂无主 SIM';}
    if(version===simVersion){
      // Only an explicit refresh retries a failed same-roster read. The
      // ordinary background poll must not start another billing request.
      if(owner&&manualRead&&fundingNeedsRetry&&!fundingRead)refreshFunding().catch(()=>{});
      return;
    }
    simVersion=version;fundingRead=null;fundingNeedsRetry=false;fundingReadNotice.hidden=true;
    if(owner!==fundingOwner){
      fundingOwner=owner;fundingSelect.replaceChildren();fundingBox.hidden=true;fundingStatus.textContent='';
    }
    for(const select of Object.values(controlsCard)){
      const prev=select.value,ready=rows.filter(c=>c.state==='issued');
      select.replaceChildren(...ready.map(c=>{const o=make('option',nameCard(c)+' · '+c.number);o.value=cardKey(c);return o;}));
      if(ready.some(c=>cardKey(c)===prev))select.value=prev;
      select.closest('label').hidden=ready.length===0;
    }
    if(snapshot)refreshFunding().catch(()=>{});else fundingBox.hidden=true;
    catalogPaint(rows);if(!simRoster)return;simRoster.replaceChildren();
    for(const r of rows.filter(x=>!slots.some(y=>y.dataset.xsimCarrier===x.carrierId))){const item=document.createElement('li');item.className='telecom-issued-sim';item.dataset.carrier=r.carrierId??'legacy';item.append(make('strong',namesSim[r.carrierId]??'运营商待确认'),make('code',String(r.number??'—')),make('small',r.state==='revoked'?'已停用':'可通话和发短信'));simRoster.append(item);}

  }
  function controls(){
    const current=shownState(),ready=here()&&!busy;
    e.content.setAttribute('aria-busy',String(busy));
    e.refresh.disabled=busy;
    e['apply-id'].disabled=busy||!!snapshot?.idCard;
    if(simChoice)simChoice.disabled=busy||!snapshot?.idCard;
    e['apply-sim'].disabled=busy||!snapshot?.idCard||!simChoice?.value||!!currentCard();
    e['apply-id'].textContent=snapshot?.idCard?'已申领联邦身份证':'申领联邦身份证';
    e['apply-sim'].textContent=currentCard()?.state==='revoked'?'该卡已停用':currentCard()?'已领取该运营商 SIM':'领取所选运营商 SIM';
    e['sms-submit'].disabled=!ready;
    e['dial-voice'].disabled=!ready||!!current||!!npcCall;
    e['dial-text'].disabled=!ready||!!current||!!npcCall;
    const isNpc=npcAddress(normalize(e['dial-to'].value));
    e['dial-text'].hidden=!stateOnly()||isNpc;
    e['dial-voice'].textContent=isNpc?'打电话给 NPC 玩家':'拨打站内语音';
    renderRelation(relationAddress||e['sms-to'].value||e['dial-to'].value);
    for(const key of ['answer','answer-text','decline','hangup'])e[key].disabled=busy;
  }
  function renderCall(){
    const call=shownState();
    if(!here()){e['active-call'].hidden=true;return;}
    if(!call&&!npcCall&&!outbound){e['active-call'].hidden=true;return;}
    e['active-call'].hidden=false;
    e.hangup.textContent='挂断';
    if(!call&&!npcCall){
      e['call-peer'].textContent=outbound.peer+' · 真人语音';
      e.answer.hidden=e['answer-text'].hidden=e.decline.hidden=e['audio-play'].hidden=e['stop-voice'].hidden=true;
      e.hangup.hidden=!outbound.failed;e.hangup.textContent='关闭提示';
      callNote(outbound.message);controls();return;
    }
    if(call){
      const addr=normalize(call.peer)||'站内玩家';
      e['call-peer'].textContent=(call.peerName?call.peerName+' · ':'')+addr;
      const awaits=incoming(call)&&call.state==='ringing';
      const withMic=!!call.offer&&audioSupported();
      e.answer.hidden=!awaits||(!withMic&&!stateOnly());
      e.answer.textContent=withMic?'接听并启用麦克风':'接听（无语音）';
      e['answer-text'].hidden=!(awaits&&withMic&&stateOnly());
      e.decline.hidden=!awaits;e.hangup.hidden=awaits;
      e['audio-play'].textContent='播放通话声音';
      e['audio-play'].hidden=!rtc?.playBlocked||call.state!=='answered';
      e['stop-voice'].hidden=!(rtc?.id===call.id);
      const label=awaits?'站内来电。'+(withMic?(stateOnly()?'对方请求语音，你也可以只接听呼叫状态。':'接听需要你授权麦克风。'):stateOnly()?'这通来电可以不启用麦克风。':'此浏览器无法接听这通语音。可以拒接后发站内短信。')
        :call.state==='ringing'?'等待对方接听。麦克风不会在接听前传声音。'
        :rtc&&rtc.id===call.id?rtc.voiceNote||'已接听，正在建立语音连接。':!call.offer?'这是无语音呼叫。要听到声音，请挂断后选择「拨打站内语音」。':!call.answer?'对方仅接通了呼叫，没有启用语音。':'接听记录还在，但本机没有语音连接。请双方留在营业厅重新拨打。';
      callNote(label);
    }else{
      e['call-peer'].textContent=npcName(npcCall.peer)+' · '+npcCall.peer+' · NPC 语音 · '+npcVocalIdentity(npcCall.peer).label;
      e.answer.hidden=e['answer-text'].hidden=e.decline.hidden=e['stop-voice'].hidden=true;
      e['audio-play'].textContent='播放 NPC 语音';
      e['audio-play'].hidden=typeof window.SpeechSynthesisUtterance!=='function'||!speech;
      e.hangup.hidden=false;callNote(npcCall.line);
    }
    controls();
  }
  function show(data,manualRead=false){
    if(!data||!normalize(data.uid)||!Array.isArray(data.messages)||!Array.isArray(data.calls))throw new Error('通信服务返回的账户数据不完整。');
    if(screenUid!==data.uid){screenUid=data.uid;cardMessages=[];smsPolicy=null;smsLast=0;cardRequests.clear();}
    snapshot=data;recentRead=Date.now();updateCards(manualRead);refreshCardSms();
    e['signed-out'].hidden=true;e.content.hidden=false;e.communication.hidden=!here();document.body.classList.toggle('telecom-is-ready',here());
    e['id-card'].textContent=typeof data.idCard==='string'&&data.idCard?data.idCard:'未申领';
    e.number.textContent=normalize(data.sim)||'未办理';
    renderHistory(data);controls();
    const call=shownState();
    if(call&&npcCall){stopNpcVoice();npcCall=null;}
    if(call)outbound=null;
    if(rtc&&!rtc.id&&call&&normalize(call.peer)===rtc.peer&&(rtc.role==='caller'?!incoming(call):incoming(call)))rtc.id=call.id;
    if(rtc?.unconfirmed&&rtc.id===call?.id&&(!incoming(call)||call.state==='answered')){clearTimeout(rtc.unconfirmed);rtc.unconfirmed=null;}
    if(rtc?.id&&(!call||rtc.id!==call.id)) {
      const stillActive=data.calls.some(row=>row.id===rtc.id&&(row.state==='answered'||row.state==='ringing'));
      if(!stillActive)cleanRtc();
    }
    if(call?.state==='answered'&&rtc?.id===call.id) {
      if(call.metered===true)voiceLease(rtc,call.paidThrough);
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
    snapshot=null;screenUid=null;cardMessages=[];smsPolicy=null;cardRequests.clear();updateCards();outbound=null;retries.clear();stopNpcVoice();npcCall=null;historySignature='';cleanRtc();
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
      show(data,user);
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
    // Enter the permission request on the original click stack (mobile WebViews
    // may not propagate activation to later callbacks).
    let result;try{result=fn();}catch(err){result=Promise.reject(err);}
    Promise.resolve(result).catch(err=>{
      if(!ended)note(err?.message||'通信操作未能完成。','error');
    }).finally(()=>{busy=false;if(!ended){controls();renderCall();}});
  }
  function valid(raw){
    const address=normalize(raw);
    if(!address){note('请输入站内号码 G-100001、数字 UID 或 NPC-001 至 NPC-150。','error');return null;}
    if(address===normalize(snapshot?.sim)||address===normalize(snapshot?.uid)||ownCards().some(c=>normalize(c.number)===address)){note('不能向自己的站内号码呼叫或发送短信。','error');return null;}
    return address;
  }
  function gather(pc) {
    if(pc.iceGatheringState==='complete')return Promise.resolve();
    return new Promise(resolve=>{
      let timer;
      const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();};
      const check=()=>{if(pc.iceGatheringState==='complete')finish();};
      pc.addEventListener('icegatheringstatechange',check);
      timer=setTimeout(finish,5800);check();
    });
  }
  async function prepare(role,peer,offer=null,callId=null,quoted=false){
    if(!audioSupported())throw new Error(stateOnly()?'此浏览器不能建立语音。可以用无语音呼叫或站内短信。':'此浏览器不能建立语音。可以改发站内短信。');
    cleanRtc();const token=rtcEpoch;
    note('请授权麦克风以发起语音，对方接听前不会传送你的声音。');
    let stream;
    try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});}
    catch(err){
      const reason={
        NotAllowedError:'麦克风权限未开启，或内嵌浏览器不允许访问麦克风。',
        PermissionDeniedError:'麦克风权限未开启，或内嵌浏览器不允许访问麦克风。',
        NotFoundError:'当前设备没有给浏览器提供可用麦克风。',
        DevicesNotFoundError:'当前设备没有给浏览器提供可用麦克风。',
        NotReadableError:'麦克风正被占用或被系统禁止访问。',
        AbortError:'系统中断了麦克风请求。'
      }[err?.name]??'浏览器没有提供麦克风。';
      const next=window.parent!==window?'请用「独立打开营业厅」后，再向浏览器授权麦克风。':'请检查浏览器的网站麦克风权限。';
      throw new Error('尚未拨出：'+reason+next);
    }
    if(ended||token!==rtcEpoch){for(const t of stream.getTracks())t.stop();throw new Error('已取消语音准备。');}
    let next;
    try{
      // Same-site signaling; Cloudflare STUN supplies candidate discovery only.
      // Audio still travels directly between peers and is never sent to STUN.
      const pc=new window.RTCPeerConnection({iceServers});
      next={peer,role,id:callId,stream,pc,quoted,voiceNote:'已接听，正在建立语音连接。',playBlocked:false,remoteSet:false};
      rtc=next;
      e.audio.muted=quoted;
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

  const npcSmsInFlight=new Map();
  function npcSmsStatus(text,error=false){
    const form=e['sms-form'];let state=form.querySelector('[data-npc-sms-status]');
    if(!state){state=document.createElement('p');state.dataset.npcSmsStatus='1';state.setAttribute('role','status');state.style.marginBlock='.4rem';form.append(state);}
    state.hidden=!text;state.textContent=text;state.dataset.state=error?'error':'progress';
  }
  e['sms-text'].addEventListener('input',()=>npcSmsStatus(''));
  e['sms-to'].addEventListener('change',()=>npcSmsStatus(''));
  async function askNpcSms(npcId,text){
    const owner=snapshot?.uid,key=JSON.stringify([owner,npcId,text]);let request=npcSmsInFlight.get(key);
    if(!request){if(npcSmsInFlight.size>=12)npcSmsInFlight.delete(npcSmsInFlight.keys().next().value);request=crypto.randomUUID();npcSmsInFlight.set(key,request);}
    let response,value;
    npcSmsStatus('正在等 '+npcName(npcId)+' 回复…');
    try{
      for(let attempt=0;attempt<2;attempt++){
        response=await fetch('/api/telecom/npc-sms-ai',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Accept:'application/json'},signal:AbortSignal.timeout(22000),body:JSON.stringify({npcId,text,requestId:request})});
        value=await response.json().catch(()=>null);
        if(snapshot?.uid!==owner||ended)return;
        if(response.status!==409||value?.code!=='PENDING'||attempt)break;
        await new Promise(resolve=>setTimeout(resolve,1800));
      }
    }catch{if(snapshot?.uid===owner&&!ended)npcSmsStatus('还没能确认回执，原文已保留。再点发送会核对同一条短信。',true);return;}
    if(snapshot?.uid!==owner||ended)return;
    if(!response.ok||value?.ok!==true||value.requestId!==request||value.npcId!==npcId||typeof value.reply!=='string'||!value.reply.trim()){
      if(response.status===401){npcSmsStatus('');signedOut();return;}
      npcSmsStatus(value?.error??'没有收到 NPC 的回执，短信内容已保留。',true);return;
    }
    npcSmsStatus('');
    const reply=value.reply.trim(),date=typeof value.createdAt==='string'&&Number.isFinite(Date.parse(value.createdAt))?value.createdAt:historyTime(),d=npcData();
    if(!d.messages.some(x=>x.id===request+'-r')){
      npcStep(npcId,'sms',text);
      d.messages.unshift({id:request+'-r',direction:'incoming',peer:npcId,peerName:npcName(npcId),text:reply,createdAt:date},{id:request+'-s',direction:'sent',peer:npcId,peerName:npcName(npcId),text,createdAt:date});
      d.messages=d.messages.slice(0,70);saveNpc();
    }
    npcSmsInFlight.delete(key);relationAddress=npcId;
    e['npc-sms-reply'].textContent=npcName(npcId)+'：'+reply;
    e['npc-sms'].hidden=false;
    if(e['sms-text'].value.trim()===text)e['sms-text'].value='';
    renderHistory(snapshot);renderRelation(npcId);
    note(['ai','profile'].includes(value.source)?'已收到 NPC 的回复。':'已收到 NPC 的备用回复，AI 暂不可用。','success');
  }
  function sms(event){
    event.preventDefault();
    const to=valid(e['sms-to'].value),text=e['sms-text'].value.trim();
    if(!to||!here())return;
    if(!text||[...text].length>600){note('请输入 1 至 600 字的短信。','error');return;}
    if(npcAddress(to)){
      run(async()=>{note('短信已提交，等 '+npcName(to)+' 回复…');await askNpcSms(to,text);});return;
    }
    run(async()=>{
      const card=selection('sms');
      if(card?.simId){
        const tariff=await cardApi('sim-sms');
        const cents=tariff.smsCenti;
        if(!tariff.enabled||!Number.isSafeInteger(cents)||cents<1)throw new Error('暂时无法确认短信资费。');
        const key=[card.simId,to,text,cents];
        if(!cardRequests.has(JSON.stringify([snapshot?.uid,'sim-sms',key]))&&!window.confirm('从 '+card.number+' 发送成功后扣 '+(cents/100).toFixed(2)+' 联邦币。继续？'))return;
        try{
          const receipt=await cardWrite('sim-sms',key,{simId:card.simId,to,text,expectedSmsCenti:cents});
          if(!receipt?.ok||!receipt.receiptId)throw new Error('回执未确认。');
          e['sms-text'].value='';note('已发送站内短信。','success');
          refreshCardSms(true);document.dispatchEvent(new Event('xile-telecom-usage-changed'));return;
        }catch(err){
          if(err.http&&err.http<500)throw err;
          throw new Error('未收到回执，原文已保留。再次点击发送会核对同一条短信。');
        }
      }
      if(/^G-[FHX]-/.test(to))throw new Error('请先登记主卡所属运营商，或改用已登记的手机卡发短信。');
      const base={action:'sms',to,text};
      let expectedSmsCenti;
      if(!existing(base)){
        try{
          const r=await fetch('/api/telecom/billing',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(3200)});
          const v=await r.json();
          if(r.ok&&v?.policy?.smsActive===true){
            const f=v.policy.smsCenti;
            if(!Number.isSafeInteger(f)||f<1){note('无法核对短信费率，请刷新话费设置。','error');return;}
            if(!window.confirm('发送成功后从主 SIM 话费余额扣 '+(f/100).toFixed(2)+' 联邦币。继续发送？'))return;
            expectedSmsCenti=f;
          }
        }catch{/* If the tariff is enabled the server requires price confirmation. */}
      }
      if(await mutate({...base,...(expectedSmsCenti===undefined?{}:{expectedSmsCenti})},'站内短信已发送。')){
        e['sms-text'].value='';
        document.dispatchEvent(new Event('xile-telecom-usage-changed'));
      }
    });
  }
  function dial(event){
    event.preventDefault();
    const to=valid(e['dial-to'].value);
    if(!to||!here()||shownState()||npcCall)return;
    outbound=null;
    if(npcAddress(to)){
      relationAddress=to;
      const result=npcStep(to,'call'),d=npcData();
      const row={id:crypto.randomUUID(),direction:'sent',peer:to,peerName:npcName(to),state:result?.answered===false?'declined':'answered',createdAt:historyTime()};
      d.calls.unshift(row);d.calls=d.calls.slice(0,30);saveNpc();
      renderHistory(snapshot);renderRelation(to);
      if(result?.answered===false){note(npcName(to)+'没有接听：'+result.reply,'error');return;}
      const spoken=result?.reply||'你好，今天过得怎么样？';
      npcCall={peer:to,id:row.id,spoken,line:npcName(to)+'：「'+spoken+'」'};
      renderCall();controls();
      if(playNpcVoice())note('已接通 NPC，对白由设备朗读。','success');
      else note('已接通 NPC。设备没有可用的本地中文音色，先显示通话文字。');
      return;
    }
    const voice=event.submitter?.value!=='text';
    if(!voice&&!stateOnly()){note('站内呼叫需要语音连接。也可发送站内短信。','error');return;}
    run(async()=>{
      const card=selection('dial');
      const cents=snapshot?.voiceRateCenti;
      const quoted=voice&&Number.isSafeInteger(cents)&&cents>0;
      const base={action:'dial',to,...(card?.simId?{simId:card.simId}:{}),...(quoted?{expectedVoiceCenti:cents}:{})};
      if(quoted&&!existing(base)&&!window.confirm('从 '+(card?.number||snapshot?.sim||'所选 SIM')+' 拨打。接通后按 '+(cents/100).toFixed(2)+' 联邦币/每开始一分钟扣话费，从双方语音连接成功起计费，未接通不扣费。继续？'))return;
      if(existing(base)?.offer&&!rtc){note('上一通语音的回执未确认，但本地麦克风已关闭。请先刷新呼叫状态。','error');return;}
      if(!voice&&existing(base)?.offer){
        note('上一通语音回执还未确认。请刷新，或以语音方式再点一次以核对同一通。','error');return;
      }
      if(voice&&existing(base)&&!existing(base).offer){note('上一通无语音呼叫回执未确认，请先刷新或重新点击无语音呼叫查询。','error');return;}
      if(voice){outbound={peer:to,failed:false,message:'正在开启麦克风并准备连接；尚未拨出。'};renderCall();}
      let offer;
      try{offer=voice?(existing(base)?.offer||await prepare('caller',to,null,null,quoted)):undefined;}
      catch(err){
        if(outbound){const msg=err?.message||'语音连接准备失败。';outbound.failed=true;outbound.message=msg.startsWith('尚未拨出')?msg:'尚未拨出：'+msg;renderCall();}
        throw err;
      }
      if(outbound){outbound.message='正在发送语音呼叫，等待服务器确认。';renderCall();}
      const ok=await mutate({...base,...(offer?{offer}:{})},voice?'语音呼叫已拨出，等待对方接听。':'无语音呼叫已拨出。');
      if(!ok){
        if(existing(base))boundUnconfirmed();else cleanRtc();
        if(outbound){outbound.failed=true;outbound.message=e.status.textContent||'服务器没有确认语音呼叫。';}
      }else outbound=null;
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
      const response=voice?(existing(base)?.answer||await prepare('callee',normalize(call.peer),call.offer,call.id,call.metered===true)):undefined;
      const ok=await mutate({...base,...(response?{answer:response}:{})},voice?'已接听，正在建立语音连接。':'已接听，不传输语音。');
      if(!ok){if(existing(base))boundUnconfirmed();else cleanRtc();}
    });
  }
  function endCall(action){
    if(outbound&&!shownState()&&!npcCall){outbound=null;cleanRtc();renderCall();return;}
    if(npcCall&&!shownState()){const d=npcData(),r=d.calls.find(x=>x.id===npcCall.id);if(r)r.state='ended';saveNpc();stopNpcVoice();npcCall=null;renderCall();controls();renderHistory(snapshot);note('已挂断 NPC 玩家电话。','success');return;}
    const call=shownState();if(!call)return;
    cleanRtc();
    run(()=>mutate({action,id:call.id},action==='decline'?'已拒接站内来电。':'已挂断站内电话。'));
  }
  e.refresh.addEventListener('click',()=>read(true));
  e['apply-id'].addEventListener('click',()=>run(()=>mutate({action:'apply-id'},'联邦身份证已发放。')));
  simChoice?.addEventListener('change',controls);
  e['apply-sim'].addEventListener('click',()=>{
    const carrierId=simChoice?.value;if(!Object.hasOwn(namesSim,carrierId)||currentCard()||!snapshot?.idCard)return;
    if(!confirm('领取 '+namesSim[carrierId]+' 的站内 SIM？已有号码不变。'))return;
    run(async()=>{if(await mutate({action:'apply-sim',carrierId},'')){const c=currentCard();note(c?'已领取 '+namesSim[carrierId]+' SIM，可在通话或短信中选用。':'已提交申领，请刷新确认。','success');}});
  });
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
    if(npcCall&&!shownState()){
      if(!playNpcVoice())note('没有可用的本地中文音色。可检查手机的文字转语音设置；通话文字仍在。','error');
      return;
    }
    if(!rtc)return;
    Promise.resolve(e.audio.play()).then(()=>{if(rtc){rtc.playBlocked=false;renderCall();}}).catch(()=>note('浏览器没有播放声音，请检查输出设备。','error'));
  });
  const poll=window.setInterval(()=>{if(Date.now()-recentRead >= (document.hidden?14000:3700))read();},4000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)read();});
  window.addEventListener('pagehide',event=>{stopNpcVoice();cleanRtc();if(!event.persisted){ended=true;window.clearInterval(poll);}});
  window.addEventListener('pageshow',event=>{if(event.persisted)read();});
  read();
})();

