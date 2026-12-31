/* 喜乐游戏手机。桌面、通讯录与便笺不发出 API 请求。 */
(() => {
  'use strict';
  const by=id=>document.getElementById('phone-'+id);
  if(!by('home-view'))return;
  const formatClock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const formatDay=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});
  const contactKey='xile-phone-contacts-v1',noteKey='xile-phone-note-v1';
  const shellAdapter=window.XilePhoneShellAdapter||{uniqueRows:rows=>Array.isArray(rows)?rows:[],createTracker:()=>({ingest:()=>[]}),reconnectBlocker:()=>'暂时无法检查通话和草稿'};
  let policeNoticeTracker=shellAdapter.createTracker();
  const views=Object.fromEntries(['home','lock','contacts','notes','route','telecom','police'].map(key=>[key,by(key+'-view')]));
  const routes={
    map:{title:'街区地图',href:'/',copy:'看看便利店、阅读室、原耽银行和各处公共设施在哪里。'},
    neighbors:{title:'街坊名册',href:'/neighbors',copy:'查看 150 位 NPC 玩家的日程和联系方式。'},
    mail:{title:'信箱',href:'/mailbox',copy:'查看账户里的站内信。它与手机里的站内短信分开。'},
    bank:{title:'原耽银行',href:'/bank',copy:'查看存款、联邦卡和虚拟银行流水。进入后仍需自行确认实际操作。'},
    shop:{title:'喜乐超市',href:'/shop#shop',copy:'去货架上看商品、价格和手里的虚拟购物清单。'},
    bag:{title:'我的背包',href:'/account#bag',copy:'查看买到的物品、食品和饮料。'}
  };
  const entryParts={
    handset:{title:'电话与短信',anchor:'handset'},
    calls:{title:'站内电话',anchor:'telecom-calls-title'},
    sms:{title:'站内短信',anchor:'telecom-messaging-title'},
    carrier:{title:'游戏手机卡',anchor:'carrier'}
  };
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const mainPaths=['home','contacts','notes','telecom','carrier','police'];
  let current={app:'home',entry:'handset'},trail=[],locked=false,frame=null,frameReady=false,frameTimer=0,prefill=null,watch=null,frameArea='';
  let telecomEntry='handset',contacts=[],policeFeedPrimed=false;
  function parseUID(raw){
    const match=String(raw||'').trim().match(/^npc[\s-]?(\d{1,3})$/i),n=match?Number(match[1]):0;
    return n>=1&&n<=150?'NPC-'+String(n).padStart(3,'0'):null;
  }
  try{
    const stored=JSON.parse(localStorage.getItem(contactKey)||'[]');
    if(Array.isArray(stored))contacts=[...new Set(stored.map(parseUID).filter(Boolean))].slice(0,30);
    by('note').value=(localStorage.getItem(noteKey)||'').slice(0,1500);
  }catch{}

  function clock(){
    const now=new Date(),stamp=formatClock.format(now),date=formatDay.format(now),iso=now.toISOString();
    for(const key of ['clock','home-clock','lock-clock']){const el=by(key);el.textContent=stamp;el.dateTime=iso;}
    by('home-date').textContent=date;by('lock-date').textContent=date;
  }
  function online(){
    const node=by('network'),offline=navigator.onLine===false;
    node.textContent=offline?'离线':'喜乐站内';
    node.title=offline?'浏览器报告网络离线；本机资料仍可用':'仅为游戏内通信状态';
  }
  const clockTimer=window.setInterval(clock,15000);
  clock();online();
  window.addEventListener('online',online);window.addEventListener('offline',online);

  function showRunning(){
    const status=by('app-status'),active=!!frame;
    by('running').hidden=!active;
    if(active){
      const message=!locked&&(current.app==='telecom'||current.app==='carrier')?'通信应用已打开。':'通信应用留在后台，返回后可继续管理。';
      if(status.textContent!==message)status.textContent=message;
    }
  }
  function show(focus=false){
    const key=locked?'lock':own(routes,current.app)?'route':current.app==='carrier'?'telecom':current.app;
    if(key==='lock'&&views.lock)views.lock.scrollTop=0;
    for(const [name,node] of Object.entries(views))node.hidden=name!==key;
    by('back').disabled=locked||current.app==='home';
    by('home').disabled=locked;
    by('power').setAttribute('aria-label',locked?'解锁手机':'锁定屏幕');
    by('power').title=locked?'解锁':'锁定屏幕';
    by('sleep').setAttribute('aria-label',locked?'解锁手机':'锁定手机');
    by('sleep').title=locked?'解锁':'锁屏';
    by('sleep').querySelector('span').textContent=locked?'解锁':'锁屏';
    const route=routes[current.app];
    if(own(routes,current.app)){
      by('route-title').textContent=route.title;
      by('route-description').textContent=route.copy;
      by('route-open').href=route.href;by('route-open').textContent='前往'+route.title+' ↗';
      if(by('route-arena'))by('route-arena').hidden=current.app!=='shop';
    }
    if(key==='police')readPolice();else clearPolice();
    if(key==='telecom'){
      const spec=entryParts[current.entry]||entryParts.handset;
      by('telecom-title').textContent=spec.title;
      by('telecom-fallback').href='/telecom#'+spec.anchor;
    }
    showRunning();
    if(focus){
      const selectors={home:'.phone-apps a',lock:'#phone-unlock',contacts:'#phone-contacts-title',notes:'#phone-note-title',route:'#phone-route-title',telecom:'#phone-telecom-title',police:'#phone-police-title'};
      views[key]?.querySelector(selectors[key])?.focus({preventScroll:true});
    }
  }
  let policeRead=0;
  const reportRequests=new Map();
  function clearPolice(reset=false){
    policeRead++;
    by('police-events').replaceChildren();
    by('police-status').textContent='';
    if(reset){
      policeFeedPrimed=false;policeNoticeTracker=shellAdapter.createTracker();
      reportRequests.clear();
    }
  }
  function loginRequired(response,serial){
    if(response.status!==401&&response.status!==403)return false;
    if(serial===policeRead){
      clearPolice(true);by('police-status').textContent='请先登录再查看现场事件。';
    }
    return true;
  }
  async function readPolice(message){
    if(locked||current.app!=='police'||document.hidden)return;
    clearPolice();
    const serial=policeRead,status=by('police-status'),list=by('police-events');
    if(!message)status.textContent='正在查看现场事件…';
    try{
      const response=await fetch('/api/world/society?feed=police',{cache:'no-store'});
      if(serial!==policeRead)return;
      if(loginRequired(response,serial))return;
      if(!response.ok)throw Error('共享世界未开放或尚未登录');
      const data=await response.json();
      if(serial!==policeRead)return;
      const invitations=shellAdapter.uniqueRows(data.invitations),reports=shellAdapter.uniqueRows(data.reports);
      const freshInvitations=policeNoticeTracker.ingest('court-invitation',invitations);
      const freshReports=policeNoticeTracker.ingest('police-report',reports);
      const firstFeed=!policeFeedPrimed;policeFeedPrimed=true;
      let notice='';
      if(!firstFeed){
        if(freshInvitations.length&&freshReports.length)notice='收到新的法院邀请和附近事件，请查看下方列表。';
        else if(freshInvitations.length)notice='收到新的法院作证邀请，请查看下方列表。';
        else if(freshReports.length)notice='发现新的附近事件，请查看下方列表。';
      }
      const nextStatus=message||notice||(data.paused?'世界时钟已暂停':!data.atScene?'请先在地图里走到事发地点。':
        invitations.length?'法院邀请你核实到案情况':reports.length?'法典版本 '+data.revision:'附近没有可以提交的事件。');
      if(status.textContent!==nextStatus)status.textContent=nextStatus;
      list.replaceChildren();
      for(const call of invitations){
        const row=document.createElement('article'),label=document.createElement('p'),actions=document.createElement('div');
        label.textContent='第 '+call.number+' 号案 · 你是否亲眼看到当事人主动停下配合？请在宣判前答复。';
        actions.className='phone-actions';
        for(const confirm of [true,false]){
          const button=document.createElement('button');
          button.textContent=confirm?'确认作证':'谢绝作证';
          if(!confirm)button.className='phone-quiet';
          button.disabled=data.paused;
          button.onclick=async()=>{
            for(const b of actions.children)b.disabled=true;
            try{
              const response=await fetch('/api/world/society',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({type:'legal',op:'testify',number:call.number,confirm,request:crypto.randomUUID()})});
              if(loginRequired(response,serial))return;
              const result=await response.json();
              if(serial===policeRead)await readPolice(response.ok?'已提交作证答复':result.error||'提交失败');
            }catch{if(serial===policeRead)await readPolice('未能确认结果，请刷新查看。')}
          };
          actions.append(button);
        }
        row.append(label,actions);list.append(row);
      }
      for(const event of reports){
        const row=document.createElement('article'),name=document.createElement('p'),button=document.createElement('button');
        const rule=data.statutes.find(s=>s.id===event.law);
        name.textContent=event.detail+(event.reported?' · 已受理':!event.enabled||!rule?.enabled?' · 无生效条文':'');
        button.textContent='报警';button.disabled=!!event.reported||data.paused;
        button.onclick=async()=>{
          button.disabled=true;
          let request=reportRequests.get(event.number);
          if(!request){request=crypto.randomUUID();reportRequests.set(event.number,request)}
          try{
            const response=await fetch('/api/world/society',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({type:'legal',op:'report',number:event.number,request})});
            if(loginRequired(response,serial))return;
            const result=await response.json();
            if(response.status<500&&![408,429].includes(response.status)&&reportRequests.get(event.number)===request)reportRequests.delete(event.number);
            if(serial!==policeRead)return;
            await readPolice(response.ok?'已受理，警员出勤':result.error||'接警服务暂不可用');
          }catch{if(serial===policeRead){status.textContent='请求暂未完成，可以重试。';button.disabled=false}}
        };
        row.append(name,button);list.append(row);
      }
    }catch(error){if(serial===policeRead){list.replaceChildren();const message=navigator.onLine===false?'连接中断。恢复网络后可点击刷新重试。':error.message;if(status.textContent!==message)status.textContent=message}}
  }
  by('police-refresh').addEventListener('click',()=>readPolice());
  function stopWatching(){if(watch){watch.disconnect();watch=null;}}
  // Only replace a number we filled ourselves and that has not subsequently been edited.
  // Keep both fields in sync; never redirect a draft, an active call or a manual entry.
  const automatic=new WeakMap(),observed=new WeakSet();
  const recipients=doc=>['telecom-sms-to','telecom-dial-to'].map(key=>doc.getElementById(key)).filter(Boolean);
  function conflict(doc,uid){
    if(!doc)return '';
    if(doc.getElementById('telecom-content')?.getAttribute('aria-busy')==='true')return '正在处理上一次操作';
    if(doc.getElementById('telecom-active-call')?.hidden===false)return '当前还在通话';
    if(doc.getElementById('telecom-sms-text')?.value&&parseUID(doc.getElementById('telecom-sms-to')?.value)!==uid)return '有未发送的短信';
    if(recipients(doc).some(field=>field.value.trim()&&parseUID(field.value)!==uid&&automatic.get(field)!==field.value))return '有手动填写的号码';
    return '';
  }
  function openContact(uid){
    const reason=conflict(frame?.contentDocument,uid);
    by('continue').hidden=!reason;
    if(reason){say(reason+'，未切换到 '+uid+'。请先处理原通话、草稿或手填号码。');by('continue').focus();return;}
    say('');configure('telecom','handset',uid);
  }
  by('continue').addEventListener('click',()=>{by('continue').hidden=true;say('');configure('telecom');});
  function focusWithinFrame(){
    if(!frame||!frameReady||locked||!['telecom','carrier'].includes(current.app))return;
    try{
      stopWatching();
      const doc=frame.contentDocument;
      if(!doc?.getElementById('telecom-main'))return;
      const area={handset:'all',calls:'calls',sms:'messages',carrier:'carrier'}[current.entry];
      if(area&&area!==frameArea){
        frame.contentWindow.postMessage({type:'xile-phone-telecom-area',area},location.origin);
        frameArea=area;
      }
      if(prefill){
        const target=parseUID(prefill);
        if(target){
          const blocked=conflict(doc,target);
          if(blocked)by('frame-status').textContent=blocked+'，未切换到 '+target+'。';
          else{
            for(const field of recipients(doc)){
              if(field.id==='telecom-sms-to'&&field.value!==target){
                const reply=doc.getElementById('telecom-npc-sms');
                if(reply)reply.hidden=true;
              }
              if(!observed.has(field)){
                field.addEventListener('input',()=>{
                  automatic.delete(field);
                  by('frame-status').textContent='发送或拨打前请核对号码。';
                });
                observed.add(field);
              }
              const canUpdate=!field.value.trim()||automatic.get(field)===field.value;
              if(canUpdate)field.value=target;
              field.dispatchEvent(new frame.contentWindow.Event('input',{bubbles:true}));
              if(canUpdate)automatic.set(field,target);
            }
            by('frame-status').textContent='已填入 '+target+'。发送或拨打前请核对号码。';
          }
        }
        prefill=null;
      }
      const anchor=entryParts[current.entry]?.anchor||'handset';
      const node=doc.getElementById(anchor),hidden=node?.closest('[hidden]');
      if(node&&!hidden)node.scrollIntoView?.({block:'start'});
      else if(hidden&&typeof frame.contentWindow.MutationObserver==='function'){
        watch=new frame.contentWindow.MutationObserver(()=>focusWithinFrame());
        watch.observe(hidden,{attributes:true,attributeFilter:['hidden']});
      }
    }catch{
      // Fallback link stays available if the browser cannot inspect the same-origin view.
    }
  }
  function makeFrame(){
    if(frame)return;
    const next=document.createElement('iframe');
    next.title='联邦通信站内电话与短信';
    next.setAttribute('allow',"microphone 'self'");
    next.setAttribute('referrerpolicy','same-origin');
    next.setAttribute('src',current.app==='carrier'?'/telecom?embed=phone#carrier':'/telecom?embed=phone#handset');
    frame=next;frameReady=false;
    const progress=by('frame-status');
    by('frame-reconnect').hidden=false;
    progress.textContent='正在打开通信应用…';
    frameTimer=window.setTimeout(()=>{
      if(frame===next&&!frameReady)progress.textContent='通信还没打开。可点“重新连接”，或用右上角的独立入口。';
    },5000);
    next.addEventListener('load',()=>{
      if(frame!==next)return;
      window.clearTimeout(frameTimer);frameArea='';
      try{frameReady=!!next.contentDocument?.getElementById('telecom-main');}catch{frameReady=false;}
      progress.textContent=frameReady?'已打开站内通信。断线后可重新连接；只有主动操作才会发送短信或拨号。':'通信没有打开。可点“重新连接”，或用右上角的独立入口。';
      if(frameReady)focusWithinFrame();
    });
    by('frame-host').append(next);
  }
  function reconnectFrame(){
    if(!frame||!['telecom','carrier'].includes(current.app))return;
    let doc;
    try{doc=frame.contentDocument;}catch{}
    if(!doc){by('frame-status').textContent='无法检查当前通话和短信草稿，暂不能重新连接。';return;}
    const blocked=shellAdapter.reconnectBlocker({
      busy:doc.getElementById('telecom-content')?.getAttribute('aria-busy')==='true',
      activeCall:doc.getElementById('telecom-active-call')?.hidden===false,
      draft:!!doc.getElementById('telecom-sms-text')?.value,
      manual:recipients(doc).some(field=>field.value.trim()&&automatic.get(field)!==field.value)
    });
    if(blocked){by('frame-status').textContent=blocked+'，请先处理后再重新连接。';return;}
    // A live handset owns retry IDs for ambiguous submissions. Never replace
    // it just to refresh state, including after an interrupted response.
    const refresh=doc.getElementById('telecom-refresh');
    if(refresh&&doc.getElementById('telecom-content')?.hasAttribute('aria-busy')){
      refresh.click();by('frame-status').textContent='已请求更新，请查看通信应用内的状态。';return;
    }
    window.clearTimeout(frameTimer);stopWatching();
    const previous=frame;frame=null;frameReady=false;frameArea='';previous.remove();
    by('frame-reconnect').hidden=true;
    by('frame-status').textContent='正在重新连接通信…';
    makeFrame();
  }
  by('frame-reconnect').addEventListener('click',reconnectFrame);
  function restore(focus){
    show(focus);
    if(!locked&&['telecom','carrier'].includes(current.app)){makeFrame();focusWithinFrame();showRunning();}
    else stopWatching();
  }
  function configure(app,entry='handset',contact=null){
    if(!mainPaths.includes(app)&&!own(routes,app))return;
    if(app==='carrier')entry='carrier';
    if(!own(entryParts,entry))entry='handset';
    if(app!=='telecom'&&app!=='carrier')entry='handset';
    if(app==='telecom'||app==='carrier')telecomEntry=entry;
    prefill=contact?parseUID(contact):null;
    const old=current;
    if(old.app!==app||old.entry!==entry){trail.push(old);if(trail.length>20)trail.shift();current={app,entry};}
    restore(true);
  }
  function back(){
    if(locked||current.app==='home')return;
    prefill=null;current=trail.pop()||{app:'home',entry:'handset'};restore(true);
  }
  function home(){
    if(locked)return;
    prefill=null;current={app:'home',entry:'handset'};trail=[];restore(true);
  }
  function lock(){
    // Hiding a mounted handset view does not hang up a consenting user’s active call.
    locked=!locked;restore(true);
  }
  function releaseFrame(){
    if(!frame)return;
    window.clearTimeout(frameTimer);stopWatching();
    const previous=frame;frame=null;frameReady=false;frameArea='';previous.remove();prefill=null;
    by('frame-reconnect').hidden=true;
    by('frame-status').textContent='通信应用已关闭；下次打开才会重新读取状态。';
    if(current.app==='telecom'||current.app==='carrier'){
      current={app:'home',entry:'handset'};trail=[];show(true);
    }else show(false);
  }
  for(const link of document.querySelectorAll('.phone-device a[data-app]')){
    link.addEventListener('click',ev=>{
      if(ev.defaultPrevented||ev.button!==0||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();if(!locked)configure(link.dataset.app,link.dataset.entry);
    });
  }
  by('back').addEventListener('click',back);
  by('home').addEventListener('click',home);
  for(const button of ['power','sleep'])by(button).addEventListener('click',lock);
  by('unlock').addEventListener('click',()=>{if(locked)lock();});
  by('return-app').addEventListener('click',()=>{if(locked)lock();configure(telecomEntry==='carrier'?'carrier':'telecom',telecomEntry);});
  by('close-app').addEventListener('click',releaseFrame);
  document.addEventListener('keydown',ev=>{
    if(ev.key!=='Escape'||ev.defaultPrevented||ev.target.closest?.('input,textarea,select,[contenteditable]'))return;
    if(!locked&&current.app!=='home'&&ev.target.closest?.('.phone-device')){
      ev.preventDefault();back();
    }
  });

  const target=uid=>'/neighbors?player='+encodeURIComponent(uid);
  function storeContacts(){try{localStorage.setItem(contactKey,JSON.stringify(contacts));return true;}catch{return false;}}
  function say(text){by('contact-status').textContent=text;}
  function drawContacts(){
    const list=by('contacts');list.replaceChildren();
    for(const uid of contacts){
      const row=document.createElement('li'),link=document.createElement('a'),remove=document.createElement('button'),comms=document.createElement('button');
      link.href=target(uid);link.textContent=window.XileNpcDirectory?.get(uid)?.name||'街坊';
      const label=document.createElement('small');label.textContent=uid;link.append(label);
      remove.type=comms.type='button';remove.textContent='移除';comms.textContent='打开通信';
      remove.className=comms.className='phone-quiet';
      remove.setAttribute('aria-label','移除 '+uid);comms.setAttribute('aria-label','为 '+uid+' 打开站内通信');
      remove.addEventListener('click',()=>{
        contacts=contacts.filter(x=>x!==uid);say(storeContacts()?'已从本机通讯录移除。':'本机无法保存。');drawContacts();
        if(!views.contacts.hidden)by('save-contact').focus();
      });
      comms.addEventListener('click',()=>openContact(uid));
      row.append(link,remove,comms);list.append(row);
    }
  }
  // Use the public NPC directory, never the real-account list.
  let names;
  function matches(){
    const query=by('uid').value.trim().toLowerCase();
    if(!query||parseUID(query))return [];
    names??=Array.from({length:150},(_,i)=>{
      const uid='NPC-'+String(i+1).padStart(3,'0');
      return {uid,name:window.XileNpcDirectory?.get(uid)?.name||''};
    });
    return names.filter(p=>p.name.toLowerCase().includes(query)||p.uid.toLowerCase().includes(query));
  }
  function choice(){
    const uid=parseUID(by('uid').value);
    if(uid)return uid;
    const found=matches(),exact=found.filter(p=>p.name===by('uid').value.trim());
    if(exact.length===1)return exact[0].uid;
    return null;
  }
  by('uid').addEventListener('input',()=>{
    const list=by('matches'),found=matches();
    list.replaceChildren();list.hidden=!found.length;by('continue').hidden=true;
    say(found.length>5?'找到 '+found.length+' 位，请再输入几个字。':'');
    for(const {uid,name} of found.slice(0,5)){
      const pick=document.createElement('button');pick.type='button';pick.className='phone-quiet';
      pick.textContent=name+' · '+uid;
      pick.addEventListener('click',()=>{
        by('uid').value=uid;list.replaceChildren();list.hidden=true;say('');
        by('save-contact').focus();
      });
      list.append(pick);
    }
  });
  by('find').addEventListener('submit',ev=>{
    ev.preventDefault();const uid=choice();
    if(!uid){say('请选择一位街坊，或输入完整名字或 NPC 编号。');return;}
    location.assign(target(uid));
  });
  by('save-contact').addEventListener('click',()=>{
    const uid=choice();
    if(!uid){say('请选择一位街坊，或输入完整名字或 NPC 编号。');return;}
    if(contacts.includes(uid)){say(uid+' 已经在通讯录里。');return;}
    if(contacts.length>=30){say('本机通讯录最多保存 30 位街坊。');return;}
    by('matches').hidden=true;by('uid').value=uid;contacts.push(uid);say(storeContacts()?'已存入 '+uid+'。':'仅在当前页面记住了这位街坊；本机无法持久保存。');drawContacts();
  });
  by('save-note').addEventListener('click',()=>{
    try{localStorage.setItem(noteKey,by('note').value.slice(0,1500));by('note-status').textContent='已保存在本机。';}
    catch{by('note-status').textContent='本机无法保存便笺。';}
  });
  drawContacts();
  const launch=new URLSearchParams(location.search),selected=launch.get('app'),guestNpc=parseUID(launch.get('npc'));
  if(guestNpc&&['sms','calls'].includes(selected))configure('telecom',selected,guestNpc);
  else if(selected==='police')configure('police');
  else show(false);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clearPolice();else if(current.app==='police'&&!locked)readPolice();
  });
  window.addEventListener('pagehide',event=>{clearPolice();if(!event.persisted)window.clearInterval(clockTimer);});
  window.addEventListener('pageshow',event=>{if(event.persisted){clock();online();if(!locked&&current.app==='police')readPolice();}});
})();
