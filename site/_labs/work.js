/* Standalone training desk. Uses real public catalog IDs. No API writes, no
 * private profiles, payouts, global clock, or changes to inventory/relations.
 * Dialogue is a local intent matcher. Raw player messages stay in the DOM. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, text='', style='') => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (style) node.className=style;
    return node;
  };
  const clicker=(label,fn)=>{
    const b=el('button',label); b.type='button'; b.addEventListener('click',fn); return b;
  };
  const storeKey='xile.training.shelf.1';
  const products=new Map((window.XileSupermarket||[]).map(p=>[p.id,p.name]));
  const directory=window.XileNpcDirectory;
  const people=new Map();
  for(let n=1;n<=150;n++){
    const id='NPC-'+String(n).padStart(3,'0'),person=directory?.get(id);
    if(person?.uid===id)people.set(id,person);
  }
  const manager=people.get('NPC-148'), clerk=people.get('NPC-150');
  // Only named contact links and canonical biographies are shared. A practice
  // shift is not evidence that anyone is online or in the store right now.
  const guests=[...people.values()].filter(p=>p!==manager&&p!==clerk);
  // Primary item, acceptable alternative, second requested item, distractor.
  const scenes=[
    ['red-fuji-apples','sugar-mandarins','plain-yogurt','bananas','我要给读书会带点水果。大家各带一样，昨天我抽到了水果碗。'],
    ['milk-toast','whole-wheat-rolls','whole-fresh-milk','cheese-slices','明早要赶第一班车，我想把早饭先备好，免得又空着肚子出门。'],
    ['plain-soda-crackers','roasted-nori-crisps','unsweetened-oolong','unsweetened-soy-milk','下午轮我看展台。带点能分着吃的，省得隔壁那位又忘了吃饭。'],
    ['fresh-shiitake','baby-bok-choy','dried-wheat-noodles','yellow-potatoes','家里汤已经炖好啦，就差一点配菜和面条，回去就能下锅。'],
    ['butter-croissants','red-bean-buns','plain-yogurt','portuguese-egg-tarts','本来约了在公园吃点心，突然下起雨。算啦，坐窗边听雨也不错。'],
    ['crisp-cucumbers','vine-tomatoes','fresh-eggs','carrots','今晚轮到我下厨。想做一盘凉菜，再配一碗蒸蛋。'],
    ['bananas','red-fuji-apples','quick-rolled-oats','plain-yogurt','最近在试着自己做麦片。上回忘记买水果，整碗都是一个味儿。'],
    ['red-bean-buns','portuguese-egg-tarts','unsweetened-soy-milk','milk-toast','刚才在巷口闻到面包香，连走了两个路口都没忘。我又折回来了。']
  ];
  if(!manager||!clerk||!guests.length||scenes.some(s=>s.slice(0,4).some(k=>!products.has(k)))){
    $('feedback').textContent='名册或货架未能加载。请刷新此页后再接班。';return;
  }
  const fresh=(serial=0,previous=[])=>({serial,previous,receipts:[],active:null,closed:false});
  const available=uid=>guests.some(p=>p.uid===uid);
  const asInt=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
  const nextGuest=s=>guests.find((p,i)=>i>=(s.serial*3+s.receipts.length)%guests.length&&!s.receipts.includes(p.uid))
    ||guests.find(p=>!s.receipts.includes(p.uid));
  function recipe(s){
    const a=s.active, index=s.receipts.length, n=Number(a.uid.slice(-3)), hash=(n-1)+s.serial*3+index*2;
    const [main,alt,side,extra,why]=scenes[hash%scenes.length];
    const ids=[main,alt,side,extra], rotation=(n+index)%4;
    const count=1+((n+index+s.serial)%2);
    const items=ids.slice(rotation).concat(ids.slice(0,rotation));
    const switched=index===1&&a.switched,restocked=index===2&&a.restocked;
    const target=switched?alt:main;
    const supply=k=>k===main&&index!==0&&!restocked?0:3;
    return {index,items,main,side,alt,count,target,why,supply,person:people.get(a.uid),
      request:count+' 份'+products.get(target)+'、1 份'+products.get(side),
      needsSwap:index===1&&!switched, needsStock:index===2&&!restocked,
      wants:k=>k===target?count:k===side?1:0};
  }
  function restore(){
    try {
      const s=JSON.parse(sessionStorage.getItem(storeKey)||'null');
      if(!s||!asInt(s.serial,1e7)||!Array.isArray(s.previous)||s.previous.length>3||!s.previous.every(available)||
        !Array.isArray(s.receipts)||s.receipts.length>3||new Set(s.receipts).size!==s.receipts.length||
        !s.receipts.every(available)||typeof s.closed!=='boolean'||(s.closed&&s.receipts.length!==3))return fresh();
      const a=s.active;
      if(a!==null){
        if(!a||s.receipts.length>2||!available(a.uid)||s.receipts.includes(a.uid)||
          typeof a.switched!=='boolean'||typeof a.restocked!=='boolean'||
          (a.switched&&s.receipts.length!==1)||(a.restocked&&s.receipts.length!==2)||
          !a.bag||Array.isArray(a.bag)||typeof a.bag!=='object')return fresh();
        const r=recipe(s);
        if(Object.entries(a.bag).some(([k,v])=>!r.items.includes(k)||!asInt(v,r.supply(k))))return fresh();
      }
      return s;
    } catch {return fresh();}
  }
  const state=restore();
  function save(){
    try{sessionStorage.setItem(storeKey,JSON.stringify(state));}
    catch{$('scope').textContent='暂存不可用，刷新会丢失练习进度。不发工资或改库存。';}
  }
  const modes=['常规备货','先问再换','联系补货'];
  let guest=null,party=null,selected=null,topic='',wordCount=0;
  const log=$('chatlog');
  function line(name,text,mine=false){
    const article=el('article','',mine?'mine':'');
    article.append(el('b',name),el('p',text)); log.append(article);
    while(log.childElementCount>22)log.firstElementChild.remove();
    log.scrollTop=log.scrollHeight;
  }
  function discrepancy(){
    const r=recipe(state);
    for(const key of r.items){
      const delta=(state.active.bag[key]||0)-r.wants(key);
      if(delta>0)return products.get(key)+'多了 '+delta+' 份，先取出来吧。';
    }
    for(const key of [r.target,r.side]){
      const missing=r.wants(key)-(state.active.bag[key]||0);
      if(missing>0)return '还差 '+missing+' 份'+products.get(key)+'。';
    }
    return '';
  }
  function taskTip(r){
    if(r.needsSwap)return products.get(r.main)+'今天到不了货。先问'+guest.name+'能不能改成'+products.get(r.alt)+'，不能自己做主。';
    if(r.needsStock)return products.get(r.main)+'架上没了。找理货员乔粒说一声“补货”，后仓还有。';
    return discrepancy()||'对过了，袋子里刚刚好。可以交给'+guest.name+'了。';
  }
  const life=[
    '我收老车票。盖歪的章我也留着，那种一板一眼的反倒没意思。',
    '我给好吃的零食画了张小地图。今天要是发现新的，还能添一个点。',
    '我常在街口停一停，看大家会从哪条路拐过来。眼前这条路我就画过好几回。',
    '我有两张配成一对的书签，一张夹着开头，另一张等我读到结尾。',
    '我把想买的东西画在小信封上。隔一周还惦记，就给它画颗星。',
    '我在做街角小店的模型，门要能推开。我光是研究门框就折腾了好几晚。'
  ];
  function hobby(person){
    const n=Number(person.uid.slice(-3));
    if(n<=6)return life[n-1];
    if(n===147)return '我爱给旧地图补索引，查到了还要翻翻手写的那一版。';
    if(n===148)return '我会留几只小店的纸袋。回去照着画画，有些店一看提手就能认出来。';
    if(n===149)return '我喜欢把账本按季节排好。唯独书签，看到喜欢的就忍不住想收。';
    if(n===150)return '我喜欢把零食按包装颜色排一遍。远看像一条彩虹，近看才是货架。';
    return ['我在画街边小吃地图，爱走有树影的岔路。','我总是买明信片，写到一半又舍不得寄。',
      '我在做饮料手账，每换一种口味，就换支笔画杯子。','我喜欢拿着小说找地名。看着像是一回事，能对得上又是另一回事。',
      '我最近在做小模型，连包装怎么折边都想弄清楚。','我爱把傍晚的天色配成书签。今天想试试灰紫色。'][(n-7)%6];
  }
  function speak(text){
    if(!state.active||!selected||!text.trim())return;
    text=text.trim().slice(0,120);
    const r=recipe(state),a=state.active,main=products.get(r.main),alt=products.get(r.alt);
    const isGuest=selected===guest;
    const repeated=text===topic; topic=text;wordCount++;
    let response='';
    if(/爱好|兴趣|平时|喜欢做|做什么工作|介绍一下|叫什么|你是谁/.test(text)){
      response='我叫'+selected.name+'。'+hobby(selected);
    }else if(/不换|不要换|别换|不替换|不补货|别补货/.test(text)){
      response='好，先照现在的单子来。'+(isGuest?r.request+'。':taskTip(r));
    }else if(/换|改成|代替|替代/.test(text)){
      if(!isGuest) response=r.needsSwap?'你切到'+guest.name+'那边问一句吧，换成什么得让顾客点头。':taskTip(r);
      else if(r.needsSwap){
        if(r.items.some(k=>k!==r.alt&&k!==r.main&&text.includes(products.get(k)))){
          response='还是换成'+alt+'吧，麻烦你跟我确认一下。';
        }else{
          a.switched=true;response='那就换成'+alt+'，也要 '+r.count+' 份。'+products.get(r.side)+'照旧，别忘了。';save();
        }
      }else if(a.switched)response='咱们刚说好换成'+alt+'啦。数量不变。';
      else response='这回我还是想要'+main+'。'+(r.needsStock?'能请乔粒翻翻后仓吗？':'不用换，谢谢。');
    }else if(/补货|后仓|库存|还有货|仓库|缺货|断货|卖光/.test(text)){
      if(r.needsSwap)response=isGuest?'今天要是没了，你看看能不能给我换个别的？':'后仓我也找过了，没剩下。'+taskTip(r);
      else if(!r.needsStock)response=(a.restocked?'我记得刚补过了。':'现在架上的够了。')+taskTip(r);
      else if(selected===clerk){a.restocked=true;save();response='找到了，在靠墙那箱。刚把 3 份'+main+'放回架上，你拿 '+r.count+' 份就行。';}
      else response=isGuest?'我不着急。帮我问问乔粒，后仓里还剩不剩？':taskTip(r);
    }else if(/为什么|怎么想|什么用|要做什么|去哪|去哪儿|买来/.test(text)){
      response=isGuest?r.why:(selected===clerk?'我盯着架上和后仓的数量，你看好客人要的东西。':'我得把这班的单子逐个对清楚，免得下班的人再跑一趟。');
    }else if(/多少|几份|什么东西|买什么|要什么|清单|再说|哪几|订单|买点|想要/.test(text)){
      response=(isGuest?'我要':'单子上是')+r.request+'。'+(a.switched?'已经换过了，按这份来。':'');
    }else if(/谢谢|辛苦|再见|麻烦你啦/.test(text)){
      response=selected===clerk?'没事儿，你顾前面，我帮你看着后仓。':selected===manager?'辛苦你了。交班时咱们再对一次单。':'该我谢你才是。';
    }else if(/你好|您好|早上好|下午好|晚上好|哈喽|在吗|^嗨|^hi/i.test(text)){
      response=isGuest?'你好呀。'+(wordCount>1?'你手里这份单还是对的。':'麻烦你帮我拿'+r.request+'。'):selected===manager?'欢迎接班。我来对单，你拿不准的就问我。':'我在这儿呢。货架上缺什么，叫我一声。';
    }else if(/核对|对单|少|差|怎么|帮忙|不懂|拿错|错了|下一步|行吗|好了|在哪/.test(text)){
      response=isGuest?(r.needsSwap?'要是没了，可以问问我愿不愿意换。':r.needsStock?'我可以等你找乔粒补货。':discrepancy()||'对，都是我要的。可以交给我了。'):taskTip(r);
    }else if(r.items.some(k=>text.includes(products.get(k)))){
      const item=r.items.find(k=>text.includes(products.get(k)));
      response=r.wants(item)?products.get(item)+'，对，是 '+r.wants(item)+' 份。':'这份单子没选'+products.get(item)+'。';
    }else response=isGuest?'这句我没听明白。你是想问我要几份，还是问能不能换？':selected===manager?'你是要我帮你对单吗？问我“还差什么”就行。':'你是问后仓有没有货吗？报个“补货”，我就去看。';
    line('我 → '+selected.name,text,true);
    line(selected.name,(repeated&&wordCount>1?'嗯，咱们再对一遍。':'')+response);
    renderShelf();suggestions();
  }
  function suggestions(){
    const r=recipe(state);
    const items=selected===guest?
      [r.needsSwap?'能换成'+products.get(r.alt)+'吗？':'要几份？','买来做什么用？','你平时喜欢做什么？']:
      selected===clerk?['帮忙补货','还差什么？','你平时喜欢做什么？']:['帮我核对一下','能换货吗？','辛苦了'];
    $('hints').replaceChildren(...items.map(t=>clicker(t,()=>speak(t))));
    $('words').placeholder='跟'+selected.name+'说句话…';
    $('words').setAttribute('aria-label','跟'+selected.name+'说话');
  }
  function selectSpeaker(i){
    selected=party[i];topic='';wordCount=0;
    [...$('speakers').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    $('bio').textContent=selected.name+'的名片 ↗'; $('bio').href=selected.profileHref;
    $('words').value=''; suggestions();
  }
  function renderShelf(){
    const r=recipe(state),a=state.active;
    $('role').textContent=modes[r.index];
    $('request').textContent=guest.name+'要 '+r.request+'。'+(r.needsSwap?'今天缺货，先问顾客能不能换。':r.needsStock?'架上缺货，找乔粒补货。':a.switched?'已征得同意，按新单装袋。':a.restocked?'乔粒刚从后仓补过货。':'');
    const cards=r.items.map(key=>{
      const count=a.bag[key]||0, limit=r.supply(key), name=products.get(key);
      const card=el('div','','product'+(count?' packed':''));card.dataset.sku=key;
      const img=el('img');img.alt='';img.src='/item-art/'+key+'.svg';
      const row=el('div','','row'),desc=el('div');
      desc.append(el('h3',name),el('small',limit?'架上 '+(limit-count)+' 份':'缺货'));
      row.append(img,desc);card.append(row);
      const step=el('div','','stepper');
      function unit(change){
        const b=clicker(change>0?'＋':'−',()=>{
          if(!state.active||state.active!==a)return;
          const qty=(a.bag[key]||0)+change;
          if(qty<0||qty>r.supply(key))return;
          a.bag[key]=qty;save();renderShelf();
          const updated=$('shelf').querySelector('[data-sku="'+key+'"] [data-action="'+(change>0?'add':'remove')+'"]');
          (updated.disabled?updated.parentElement.querySelector('button:not(:disabled)'):updated)?.focus({preventScroll:true});
        });
        b.dataset.action=change>0?'add':'remove';
        b.setAttribute('aria-label',(change>0?'装入':'取出')+name);
        b.disabled=change<0?!count:count>=limit;
        return b;
      }
      step.append(unit(-1),el('output',String(count)),unit(1));card.append(step);
      return card;
    });
    $('shelf').replaceChildren(...cards);
    $('selected').textContent='袋里 '+Object.values(a.bag).reduce((n,q)=>n+q,0)+' 份';
    $('match').textContent='';
  }
  function desk(){
    const r=recipe(state);
    guest=r.person;party=[guest,manager,clerk];
    $('speakers').replaceChildren(...party.map((p,i)=>clicker(['顾客','店长','理货'][i]+' · '+p.name,()=>selectSpeaker(i))));
    selectSpeaker(0);log.replaceChildren();
    const prefix=state.previous.includes(guest.uid)?'上回也是你帮我装的，今天又碰到了。':'你好。';
    line(guest.name,prefix+r.why+' 麻烦给我拿'+r.request+'。');
    if(r.needsSwap||r.needsStock)line(clerk.name,taskTip(r));
    else if(state.active.switched||state.active.restocked)line(manager.name,state.active.switched?'换货的事已经谈妥，接着装袋就行。':'乔粒已补货了，接着装袋吧。');
    renderShelf();
  }
  function choose(){
    const p=people.get($('guest').value);
    $('start').disabled=!p;$('profile').hidden=!p;
    $('picker-info').textContent=p?p.bio:'找不到可接待的街坊。可搜名字或编号；两位同事及本班已接待的顾客除外。';
    if(p)$('profile').href=p.profileHref;
  }
  function filter(){
    const q=$('find').value.trim().toUpperCase();
    const pool=guests.filter(p=>!state.receipts.includes(p.uid)&&(p.uid.includes(q)||p.name.toUpperCase().includes(q)));
    $('guest').replaceChildren(...pool.map(p=>new Option(p.name+' · '+p.uid,p.uid)));
    if(!q)$('guest').value=nextGuest(state).uid;
    choose();
  }
  function render(){
    const n=state.receipts.length;
    $('queue').hidden=!!state.active;$('desk').hidden=!state.active;
    $('progress').textContent=state.closed?'本班已交接':state.active?'第 '+(n+1)+' 单 / 共 3 单':n?'完成 '+n+' / 3 单':'未接班';
    [...$('dots').children].forEach((i,k)=>i.classList.toggle('done',k<n));
    $('mission').textContent=state.active?'问清需求，装袋后交给顾客。':'和店长、理货员一起，接待三位街坊。';
    if(state.active){desk();return;}
    $('picker').hidden=$('picker-info').hidden=n===3;
    $('step').textContent=n===3?'交接簿':'第 '+(n+1)+' 单 · '+modes[n];
    $('queue-title').textContent=state.closed?'这一班，收工！':n===3?'三单齐了，来交班吧。':n?'下一位，谁来？':'周栗给你留了个工位';
    $('brief').textContent=state.closed?'周栗：三份都对上了。下回遇到这几位，我会提醒你们上回见过。':
      n===3?'周栗：咱俩再对对下面的记录。没问题就把班交给我。':
      n?'周栗：上一单交好啦。接下来这单货架上少了一样，先聊聊再决定怎么办。':
      '“我帮你对单，乔粒管后仓。你挑一位街坊，先问清楚要什么，再动手装袋。”';
    $('journal').replaceChildren(...state.receipts.map((uid,i)=>{
      const r=recipe({active:{uid,switched:i===1,restocked:i===2},serial:state.serial,receipts:state.receipts.slice(0,i)});
      const item=el('li');item.append(el('b','已交付 · '+r.person.name+' / '+modes[i]),el('p',r.request));return item;
    }));
    $('start').textContent=state.closed?'再接一班':n===3?'确认交班':n?'接待下一位':'接班';
    $('start').disabled=false;
    if(n!==3){$('find').value='';filter();}
  }
  $('chat-form').addEventListener('submit',e=>{e.preventDefault();speak($('words').value);$('words').value='';});
  $('find').addEventListener('input',filter);$('guest').addEventListener('change',choose);
  $('start').addEventListener('click',()=>{
    if(state.active)return;
    if(state.closed)Object.assign(state,fresh(state.serial+1,[...state.receipts]));
    else if(state.receipts.length===3)state.closed=true;
    else{
      const uid=$('guest').value;
      if(!available(uid)||state.receipts.includes(uid))return;
      state.active={uid,switched:false,restocked:false,bag:{}};
    }
    save();render();
    if(state.active)$('speakers').firstElementChild.focus({preventScroll:true});
    else $('start').focus({preventScroll:true});
    $('progress').scrollIntoView({block:'start'});
  });
  $('deliver').addEventListener('click',()=>{
    if(!state.active)return;
    const r=recipe(state),issue=taskTip(r);
    if(r.needsSwap||r.needsStock||discrepancy()){
      $('match').textContent=issue; line(manager.name,issue);return;
    }
    state.receipts.push(guest.uid);state.active=null;
    log.replaceChildren();$('words').value='';save();render();
    $('progress').scrollIntoView({block:'start'});$('start').focus({preventScroll:true});
  });
  render();
})();
