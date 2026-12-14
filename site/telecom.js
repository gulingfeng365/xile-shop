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
  const localChineseVoice=()=>speech?.getVoices?.().find(v=>v.localService&&/^zh(?:[-_]|$)/i.test(v.lang));
  function stopNpcVoice(){
    if(!npcUtterance)return;
    npcUtterance=null;
    speech?.cancel?.();
  }
  function playNpcVoice(){
    if(!npcCall||!speech||typeof window.SpeechSynthesisUtterance!=='function')return false;
    const voice=localChineseVoice();if(!voice)return false;
    stopNpcVoice();
    const u=new window.SpeechSynthesisUtterance(npcCall.spoken);
    u.lang=voice.lang;u.voice=voice;u.rate=.96;
    npcUtterance=u;
    u.onend=()=>{if(npcUtterance===u)npcUtterance=null;};
    u.onerror=()=>{if(npcUtterance===u){npcUtterance=null;note('设备没有播放 NPC 语音，仍可阅读通话文字。','error');}};
    try{speech.speak(u);return true;}catch{npcUtterance=null;return false;}
  }
  const voiceIntro=id('voice-note');
  if(voiceIntro)voiceIntro.textContent='真人通话需要双方都选择语音并授权麦克风；能否建立直连取决于双方网络。NPC 的回答可由设备上的中文语音朗读，不会录入你的声音。';
  let recentRead=0, outbound=null;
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
      e['call-peer'].textContent=npcName(npcCall.peer)+' · '+npcCall.peer+' · NPC 合成语音';
      e.answer.hidden=e['answer-text'].hidden=e.decline.hidden=e['stop-voice'].hidden=true;
      e['audio-play'].textContent='播放 NPC 语音';
      e['audio-play'].hidden=typeof window.SpeechSynthesisUtterance!=='function'||!speech;
      e.hangup.hidden=false;callNote(npcCall.line);
    }
    controls();
  }
  function show(data){
    if(!data||!normalize(data.uid)||!Array.isArray(data.messages)||!Array.isArray(data.calls))throw new Error('通信服务返回的账户数据不完整。');
    snapshot=data;recentRead=Date.now();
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
    snapshot=null;outbound=null;retries.clear();stopNpcVoice();npcCall=null;historySignature='';cleanRtc();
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
      timer=setTimeout(finish,5800);check();
    });
  }
  async function prepare(role,peer,offer=null,callId=null){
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
      const base={action:'dial',to};
      if(existing(base)?.offer&&!rtc){note('上一通语音的回执未确认，但本地麦克风已关闭。请先刷新呼叫状态。','error');return;}
      if(!voice&&existing(base)?.offer){
        note('上一通语音回执还未确认。请刷新，或以语音方式再点一次以核对同一通。','error');return;
      }
      if(voice&&existing(base)&&!existing(base).offer){note('上一通无语音呼叫回执未确认，请先刷新或重新点击无语音呼叫查询。','error');return;}
      if(voice){outbound={peer:to,failed:false,message:'正在开启麦克风并准备连接；尚未拨出。'};renderCall();}
      let offer;
      try{offer=voice?(existing(base)?.offer||await prepare('caller',to)):undefined;}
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
      const response=voice?(existing(base)?.answer||await prepare('callee',normalize(call.peer),call.offer,call.id)):undefined;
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
