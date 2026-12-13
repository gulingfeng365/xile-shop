(() => {
  'use strict';

  // Fixed, first-party links only. NPC dialogue never calls account APIs,
  // writes storage, buys an item, sends a message, or submits a story choice.
  const cast = [
    {
      id: 'archivist', uid: 'NPC-147', name: '林葭', role: '档案志愿者', icon: '档', color: 'moss',
      greeting: '我在给资料卡补索引。你记得一段描写，也可以拿它来找。',
      topics: [
        {
          id: 'finding', label: '我想查《某某》的线索',
          reply: '到研究档案搜地名、章节线索或“某某”。每张卡都有来源，也写明哪一步还没证实。',
          links: [['打开研究档案', '/archive#archive']],
        },
        {
          id: 'evidence', label: '怎么分清候选和实地？',
          reply: '原文直接点名的地点和只靠景物对应的候选，要分开记。核对时也别把新地铁线套回旧年份。',
          links: [['查看考证方法', '/archive#method']],
        },
      ],
    },
    {
      id: 'manager', uid: 'NPC-148', name: '周栗', role: '值班店长', icon: '店', color: 'peach',
      greeting: '货架我来理。你是想看看已经买到的东西，还是找信箱？',
      topics: [
        {
          id: 'bag', label: '我想看我的收藏',
          reply: '登录后打开虚拟背包。点藏品能看大图，“检视”里还有它的详情。',
          links: [['打开虚拟背包', '/account#bag']],
        },
        {
          id: 'mail', label: '我的信放在哪儿？',
          reply: '站内信在信箱，不用查电子邮件。未登录的话，信箱会先请你登录。',
          links: [['打开站内信箱', '/mailbox']],
        },
        {
          id: 'method', label: '我想核对一条线索',
          reply: '先去档案馆看看大家怎么核对出处，再回到条目里比一比原文和实地记录。',
          links: [['查看档案馆的核对方法', '/archive#method']],
        },
      ],
    },
    {
      id: 'teller', uid: 'NPC-149', name: '方澄', role: '原耽银行柜员', icon: '账', color: 'blue',
      greeting: '想核账的话，先看余额，再对最近一条记录。',
      topics: [
        {
          id: 'ledger', label: '哪里看余额和变动？',
          reply: '登录后，账户页会显示服务器保存的联邦币余额和最近的钱包记录。我只能带你去看，不能替你划账。',
          links: [['查看钱包记录', '/account#wallet-ledger']],
        },
        {
          id: 'bank', label: '银行存款在哪里看？',
          reply: '去原耽银行登录查看。存款和钱包可用余额分开显示；你只是打开银行页，不会自动存入或取回。',
          links: [['打开原耽银行', '/bank']],
        },
        {
          id: 'currency', label: '联邦币能换现金吗？',
          reply: '不能。平台里的联邦币只用于虚拟商品，不支持提现或兑换现金。',
          links: [['打开账户说明与钱包', '/account#desk']],
        },
      ],
    },
    {
      id: 'clerk', uid: 'NPC-150', name: '乔粒', role: '集市理货员', icon: '集', color: 'gold',
      greeting: '这一排有纸品，那一排有零食。记得名字的话，直接搜更快。',
      topics: [
        {
          id: 'shelves', label: '我想按类别逛一逛',
          reply: '货架可以按类别切换，也能搜商品名。这里是浏览入口，不会替你加进购物车。',
          links: [['打开商品货架', '/shop#shop']],
        },
        {
          id: 'basket', label: '我已经挑了几样',
          reply: '打开购物车可以核对件数和价格。仅查看不会结账；要不要买，留给你在正式结账页决定。',
          links: [['查看现有购物车', '/cart']],
        },
      ],
    },
  ];

  const byId = (id) => document.getElementById(id);
  const interaction = byId('npc-interaction');
  if (!interaction) return;
  const roster = byId('npc-cast'), desk = byId('npc-desk'), topics = byId('npc-topics');
  const reply = byId('npc-reply'), links = byId('npc-links');
  const tabs = [];
  const profileLinks=byId('npc-profile-links');
  function profile(npc){
    const entry=window.XileNpcDirectory?.get(npc.uid);
    if(entry)return entry;
    const value=encodeURIComponent(npc.uid);
    return {uid:npc.uid,name:npc.name,role:npc.role,profileHref:'/neighbors?player='+value,
      homeHref:'/home?npc='+value,smsHref:'/phone?app=sms&npc='+value,callHref:'/phone?app=calls&npc='+value};
  }
  function anchor(label,href){
    const a=document.createElement('a');a.href=href;a.className='npc-action';a.textContent=label+' →';return a;
  }

  let currentDesk=null;
  function renderReply(topic) {
    topics.querySelectorAll('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.topic === topic.id));
    });
    reply.textContent = (currentDesk?.onDuty!==true?'值班台资料卡：':'')+topic.reply;
    links.replaceChildren(...topic.links.map(([label,href])=>anchor(label,href)));
  }

  function openDesk(index, focusTab = false) {
    const npc = cast[index],person=profile(npc);
    currentDesk=person;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    desk.setAttribute('aria-labelledby', tabs[index].id);
    desk.dataset.color = npc.color;
    byId('npc-icon').textContent = npc.icon;
    byId('npc-role').textContent = person.role+' · '+person.uid+(person.onDuty===false?' · 暂不值班':person.onDuty===true?' · 在岗':' · 排班未能核对');
    byId('npc-name').textContent = person.name;
    byId('npc-greeting').textContent = person.onDuty==null?'未能核对排班。你可以留言或查看服务资料。':person.onDuty===false?'这位街坊暂不在值班台。你可以留言，或先查看服务资料。':person.greeting||npc.greeting;
    if(profileLinks)profileLinks.replaceChildren(
      anchor('街坊名片',person.profileHref),anchor('拜访小屋',person.homeHref),
      anchor(person.onDuty===false?'发短信留言':'打开短信',person.smsHref),anchor('打开电话',person.callHref)
    );
    reply.textContent = person.onDuty!==true?'选一个话题，查看现有服务资料。':'选一个话题，看看' + npc.name + '能帮你找到什么。';
    links.replaceChildren();
    topics.replaceChildren(...npc.topics.map((topic) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.topic = topic.id;
      button.textContent = topic.label;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => renderReply(topic));
      return button;
    }));
    if (focusTab) tabs[index].focus();
  }

  cast.forEach((npc, index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'npc-tab-' + npc.id;
    tab.className = 'npc-tab';
    tab.dataset.color = npc.color;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'npc-desk');
    const token = document.createElement('span');
    token.className = 'npc-token';
    token.textContent = npc.icon;
    token.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = npc.name;
    const role = document.createElement('small');
    role.textContent = npc.role+' · '+npc.uid;
    label.append(name, role);
    tab.append(token, label);
    tab.addEventListener('click', () => openDesk(index));
    tab.addEventListener('keydown', (event) => {
      let next;
      if (event.key === 'ArrowLeft') next = (index + cast.length - 1) % cast.length;
      if (event.key === 'ArrowRight') next = (index + 1) % cast.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = cast.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      openDesk(next, true);
    });
    tabs.push(tab);
    roster.appendChild(tab);
  });

  const requested=(new URLSearchParams(window.location.search).get('staff')||'').trim().toUpperCase();
  const selected=cast.findIndex(npc=>npc.uid===requested||npc.id.toUpperCase()===requested);
  openDesk(selected>=0?selected:0);
  window.addEventListener('xile-duty-clock',()=>{
    const i=cast.findIndex(c=>c.uid===currentDesk?.uid);
    if(i<0||profile(cast[i]).onDuty===currentDesk.onDuty)return;
    const selected=topics.querySelector('[aria-pressed="true"]')?.dataset.topic;
    const focused=document.activeElement?.dataset?.topic;
    openDesk(i);
    const topic=cast[i].topics.find(t=>t.id===selected);
    if(topic)renderReply(topic);
    if(focused)Array.from(topics.children).find(b=>b.dataset.topic===focused)?.focus({preventScroll:true});
  });
  interaction.hidden = false;
  byId('npc-quick-links').hidden = true;
})();
